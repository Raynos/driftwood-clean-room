#!/usr/bin/env python3
"""Paint surface-tile candidates with the codex image tool (gpt-6.2-astra through tools/look/codex.sh,
which keeps every browser plugin off; never call codex bare).

    tools/tex/gen.sh sand grass planks ...         # one candidate each: shots/texsrc/<name>.<k>.png
    tools/tex/gen.sh --n 3 --jobs 3 sand            # three candidates
    tools/tex/gen.sh --all --n 2                    # every tile in prompts.py, two candidates each

Each job sends public/tex/prompts/<name>.txt on stdin to codex in a scratch folder; the PNG is taken
from that folder or from ~/.codex/generated_images/<session id>/ and codex is killed once it lands
(it can hang copying), as tools/look/target.py does. Candidates are numbered after the ones already
in shots/texsrc (git-ignored: paintings are large and can be repainted). Then pick with
tools/tex/bake.py --check (2x2 repeat boards) and bake the chosen one.
"""
import concurrent.futures as cf
import os
import pathlib
import re
import signal
import subprocess
import sys
import tempfile
import time

REPO = pathlib.Path(__file__).resolve().parents[2]
PROMPTS = REPO / 'public' / 'tex' / 'prompts'
SRC = REPO / 'shots' / 'texsrc'
CODEX = REPO / 'tools' / 'look' / 'codex.sh'
GEN = pathlib.Path.home() / '.codex' / 'generated_images'
MODEL = os.environ.get('TEX_MODEL', 'gpt-6.2-astra')
TIMEOUT = 12 * 60


def newest_png(d, since):
    if not d or not d.is_dir():
        return None
    pngs = [p for p in d.glob('*.png') if p.stat().st_mtime >= since]
    return max(pngs, key=lambda p: p.stat().st_mtime) if pngs else None


def steady(p):
    a = p.stat().st_size
    time.sleep(1.5)
    return a > 0 and p.stat().st_size == a


def paint(name, k, scratch):
    out = SRC / f'{name}.{k}.png'
    d = scratch / f'{name}.{k}'
    d.mkdir(parents=True, exist_ok=True)
    want = d / f'{name}.png'
    t0 = time.time()
    log = open(d / 'codex.log', 'w')
    proc = subprocess.Popen(
        [str(CODEX), '--skip-git-repo-check', '-s', 'workspace-write', '-C', str(d), '-m', MODEL, '--add-dir', str(GEN), '-'],
        stdin=open(PROMPTS / f'{name}.txt'), stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
    )
    got = session = None
    while time.time() - t0 < TIMEOUT:
        if session is None:
            m = re.search(r'session id:\s*([0-9a-f-]{20,})', (d / 'codex.log').read_text(errors='replace'))
            session = m.group(1) if m else None
        cand = want if want.exists() else newest_png(GEN / session, t0) if session else None
        if cand and steady(cand):
            got = cand
            break
        if proc.poll() is not None:
            cand = want if want.exists() else newest_png(GEN / session, t0) if session else None
            got = cand if cand and cand.stat().st_size > 0 else None
            break
        time.sleep(3)
    if proc.poll() is None:
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
    log.close()
    if not got:
        return f'FAILED {name}.{k} (no image; see {d / "codex.log"})'
    subprocess.run(['cp', str(got), str(out)], check=True)
    size = subprocess.run(['magick', 'identify', '-format', '%wx%h', str(out)], capture_output=True, text=True).stdout
    return f'ok {out.relative_to(REPO)} {size} ({int(time.time() - t0)} s)'


def main():
    args = sys.argv[1:]
    n, jobs = 1, 3
    if '--n' in args:
        i = args.index('--n'); n = int(args[i + 1]); del args[i:i + 2]
    if '--jobs' in args:
        i = args.index('--jobs'); jobs = min(4, int(args[i + 1])); del args[i:i + 2]
    names = sorted(p.stem for p in PROMPTS.glob('*.txt')) if '--all' in args else [a for a in args if not a.startswith('--')]
    if not names:
        print(__doc__)
        return 1
    SRC.mkdir(parents=True, exist_ok=True)
    work = []
    for name in names:
        have = [int(m.group(1)) for p in SRC.glob(f'{name}.*.png') if (m := re.match(rf'{re.escape(name)}\.(\d+)\.png$', p.name))]
        base = max(have, default=0)
        work += [(name, base + i + 1) for i in range(n)]
    scratch = pathlib.Path(os.environ.get('TEX_SCRATCH') or tempfile.mkdtemp(prefix='driftwood-tex-'))
    print(f'scratch: {scratch}; {len(work)} jobs, {jobs} at once', flush=True)
    fail = 0
    with cf.ThreadPoolExecutor(jobs) as ex:
        for r in ex.map(lambda w: paint(w[0], w[1], scratch), work):
            print(r, flush=True)
            fail |= r.startswith('FAILED')
    return fail


if __name__ == '__main__':
    sys.exit(main())
