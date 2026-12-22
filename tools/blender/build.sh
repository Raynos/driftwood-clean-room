#!/usr/bin/env bash
# build.sh: the one runner for the Blender kit (lane K; docs/REMASTER-PLAN.md Phase 4c).
# Scripts are the source, the GLBs they export are committed, a .blend never is.
#
#   bash tools/blender/build.sh <set>...           build into the cache, meshopt into public/models/kit/, write the digest
#   bash tools/blender/build.sh --check <set>...   rebuild into the cache and compare the geometry digest (nothing written)
#   bash tools/blender/build.sh --list             the sets in tools/blender/targets.json
#   flags: --all (every set) --no-lock; any other --flag=value goes to the set script (e.g. --only=crate,barrel --lod=0)
#
# Blender runs headless under the model lock (Cycles bakes):
#   lockf -k -t 300 ~/projects/localai/.model.lock blender -b --factory-startup -noaudio --python-exit-code 1 -P <script> -- <cache> <flags>
# then every `build` file must exist, each `meshopt` pair goes through gltf-transform (level medium), and
# tools/blender/digest.mjs writes (or with --check compares) tools/blender/digest/<set>.json.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
MANIFEST=tools/blender/targets.json
BLENDER="${BLENDER:-$(jq -r '.blender.path' "$MANIFEST")}"
LOCK="$HOME/$(jq -r '.lock' "$MANIFEST" | sed 's#^~/##')"
SHARED="$HOME/$(jq -r '.cache' "$MANIFEST" | sed 's#^~/##')"
CHECK=0 ALL=0 USELOCK=1 LIST=0
TARGETS=() PASS=()
for a in "$@"; do
  case "$a" in
    --check) CHECK=1 ;; --all) ALL=1 ;; --no-lock) USELOCK=0 ;; --list) LIST=1 ;;
    --*) PASS+=("$a") ;;
    *) TARGETS+=("$a") ;;
  esac
done
if [ "$LIST" = 1 ]; then jq -r '.targets | to_entries[] | "\(.key)\t\(.value.about)"' "$MANIFEST"; exit 0; fi
if [ "$ALL" = 1 ]; then TARGETS=(); while IFS= read -r t; do TARGETS+=("$t"); done < <(jq -r '.targets | keys[]' "$MANIFEST"); fi
[ ${#TARGETS[@]} -gt 0 ] || { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
want="$(jq -r '.blender.version' "$MANIFEST")"
have="$("$BLENDER" --version 2>/dev/null | head -1 | awk '{print $2}')"
[ "$have" = "$want" ] || echo "build.sh: WARNING Blender $have, targets.json pins $want" >&2

FAILED=()
for T in "${TARGETS[@]}"; do
  [ "$(jq --arg t "$T" '.targets | has($t)' "$MANIFEST")" = true ] || { echo "build.sh: no set \"$T\"" >&2; exit 2; }
  BUILD="$SHARED/$T/$([ "$CHECK" = 1 ] && echo check || echo build)"
  case "$BUILD" in "$SHARED"/*/check|"$SHARED"/*/build) rm -rf -- "$BUILD" ;; esac
  mkdir -p "$BUILD"
  script=$(jq -r --arg t "$T" '.targets[$t].script' "$MANIFEST")
  cmd=("$BLENDER" -b --factory-startup -noaudio --python-exit-code 1 -P "$script" -- "$BUILD" ${PASS[@]+"${PASS[@]}"})
  if [ "$USELOCK" = 1 ]; then cmd=(lockf -k -t 300 "$LOCK" "${cmd[@]}"); fi
  LOG="$BUILD.log"
  t0=$(date +%s); rc=0
  echo "── $T $([ "$CHECK" = 1 ] && echo '(check)')"
  PYTHONDONTWRITEBYTECODE=1 "${cmd[@]}" >"$LOG" 2>&1 || rc=$?
  grep -E '^\[|Error|Traceback|  File "|Exception' "$LOG" | tail -60 || true
  echo "build.sh: $T: Blender exit $rc after $(( $(date +%s) - t0 )) s (log: $LOG)"
  [ "$rc" = 0 ] || { FAILED+=("$T"); continue; }
  missing=0
  while IFS= read -r f; do [ -s "$BUILD/$f" ] || { echo "build.sh: $T produced no $f" >&2; missing=1; }; done < <(jq -r --arg t "$T" '.targets[$t].build[]' "$MANIFEST")
  [ "$missing" = 0 ] || { FAILED+=("$T"); continue; }
  if [ ${#PASS[@]} -gt 0 ] && [ "$CHECK" = 0 ]; then echo "build.sh: partial build (${PASS[*]}): left in $BUILD, nothing copied"; continue; fi
  if [ "$CHECK" = 1 ]; then
    node tools/blender/digest.mjs "$BUILD/$T.glb" "$BUILD/$T.phone.glb" --compare "tools/blender/digest/$T.json" || FAILED+=("$T")
    continue
  fi
  while IFS=$'\t' read -r from to; do
    mkdir -p "$(dirname "$to")"
    # (a phone's normals in 8 bits: a fifth off the download, and no difference to see)
    BITS=10; case "$to" in *kit/*.phone.glb) BITS=8 ;; esac
    npx -y @gltf-transform/cli meshopt "$BUILD/$from" "$to" --level medium --quantize-normal $BITS >/dev/null
    ls -la "$to"
  done < <(jq -r --arg t "$T" '.targets[$t].meshopt[] | "\(.[0])\t\(.[1])"' "$MANIFEST")
  while IFS=$'\t' read -r from to; do
    [ -n "$from" ] || continue
    mkdir -p "$(dirname "$to")"; cp "$BUILD/$from" "$to"; ls -la "$to"
  done < <(jq -r --arg t "$T" '(.targets[$t].copy // [])[] | "\(.[0])\t\(.[1])"' "$MANIFEST")
  node tools/blender/digest.mjs "$BUILD/$T.glb" "$BUILD/$T.phone.glb" --write "tools/blender/digest/$T.json"
done
if [ ${#FAILED[@]} -gt 0 ]; then echo "build.sh: FAILED: ${FAILED[*]}" >&2; exit 1; fi
echo "build.sh: $([ "$CHECK" = 1 ] && echo checked || echo built) ${TARGETS[*]}"
