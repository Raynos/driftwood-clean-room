#!/usr/bin/env python3
"""Concept sheets for the asset remaster (docs/REMASTER-PLAN.md, phase 4b, step 2).

  tools/look/concept.py hero nana pip ...          # names in docs/look/assets/concept/briefs.json
  tools/look/concept.py --all [--set npcs] [--jobs 3] [--force]
  tools/look/concept.py --print nana               # show the prompt, paint nothing

For each name codex (gpt-6.2-astra, through tools/look/codex.sh, every browser plugin off) is given
the model's lineup front and three-quarter views (docs/look/assets/now/<set>/<name>-front.jpg,
tools/look/lineup.mjs) and one painted frame of the declared look as a style plate, and paints one
sheet: front, three-quarter, back and a face close-up, no text. It lands in
docs/look/assets/concept/<name>.jpg. At most 3 jobs at once.
"""
import concurrent.futures as cf
import json
import os
import pathlib
import re
import signal
import subprocess
import sys
import tempfile
import time

REPO = pathlib.Path(__file__).resolve().parents[2]
NOW = REPO / 'docs' / 'look' / 'assets' / 'now'
OUT = REPO / 'docs' / 'look' / 'assets' / 'concept'
STYLE = REPO / 'docs' / 'look' / 'targets' / 'talking-d.jpg'
CODEX = REPO / 'tools' / 'look' / 'codex.sh'
GEN = pathlib.Path.home() / '.codex' / 'generated_images'
MODEL = os.environ.get('TARGET_MODEL', 'gpt-6.2-astra')
TIMEOUT = 15 * 60

LOOK = """Anime cel under wild skies: high-fidelity anime characters. Detailed anime faces with layered eyes and highlights, fine brows and expressive mouths; sculpted hair in clean clumps with shine bands; costumes with trims, embroidery, sashes, pouches and fabric folds; soft anime gradient shading with a crisp two-tone shadow edge and a coloured rim light; appealing stylised proportions with a large head and a distinct silhouette; rounded smooth forms, never faceted polygons; thin clean coloured outlines."""


def prompt_for(name: str, brief: str) -> str:
    return f"""Three images are attached. model-front.png and model-side.png show the current low-polygon in-game 3D model of one character from Driftwood Isle, a stylised third-person action adventure in a browser (a small zone of tropical islands in a turquoise sea), standing on a turntable. style.png is a painted frame of the game in its declared look; the old woman in it shows how a character is drawn in that look.

The character: {brief}

Paint one character concept sheet (a model sheet for a 3D modeller) of this character redesigned in the declared look: {LOOK}

On one landscape sheet with a plain pale neutral background, in a relaxed standing pose with the arms a little away from the body: a full-body front view, a full-body three-quarter view, a full-body back view, and a large close-up of the face. Keep the same person in every view: the same role, the same colours and the same silhouette idea as the model (its hat, hair, beard, garments and what it carries), with the detail the look asks for added inside that silhouette. Keep the big-headed stylised proportions of a game character, not a realistic adult. Flat even studio light, no scenery, no props on the ground.

No text, labels, letters, numbers, arrows, logos, borders or UI anywhere on the sheet.

Save the generated image itself as sheet.png in the current directory. Do not composite, mask or paste any part of the inputs into it. If you have no image generation tool, say so plainly and do not draw it with code.
"""


def newest_png(d, since):
    if not d or not d.is_dir():
        return None
    pngs = [p for p in d.glob('*.png') if p.stat().st_mtime >= since]
    return max(pngs, key=lambda p: p.stat().st_mtime) if pngs else None


def steady(p):
    a = p.stat().st_size
    time.sleep(1.5)
    return a > 0 and p.stat().st_size == a


def find_front(name: str):
    for s in ('hero', 'npcs', 'foes', 'creatures', 'bosses', 'props'):
        f = NOW / s / f'{name}-front.jpg'
        if f.exists():
            return f, NOW / s / f'{name}-tq.jpg'
    return None, None


def paint(name: str, brief: str, scratch: pathlib.Path, force: bool) -> str:
    out = OUT / f'{name}.jpg'
    if out.exists() and not force:
        return f'have {out.relative_to(REPO)}'
    front, side = find_front(name)
    if not front:
        return f'FAILED {name}: no lineup front view (run tools/look/lineup.mjs)'
    d = scratch / name
    d.mkdir(parents=True, exist_ok=True)
    subprocess.run(['magick', str(front), str(d / 'model-front.png')], check=True)
    subprocess.run(['magick', str(side if side.exists() else front), str(d / 'model-side.png')], check=True)
    subprocess.run(['magick', str(STYLE), str(d / 'style.png')], check=True)
    (d / 'prompt.txt').write_text(prompt_for(name, brief))
    sheet = d / 'sheet.png'
    sheet.unlink(missing_ok=True)
    t0 = time.time()
    log = open(d / 'codex.log', 'w')
    proc = subprocess.Popen(
        [str(CODEX), '--skip-git-repo-check', '-s', 'workspace-write', '-C', str(d), '-m', MODEL, '--add-dir', str(GEN),
         '-i', str(d / 'model-front.png'), '-i', str(d / 'model-side.png'), '-i', str(d / 'style.png'), '-'],
        stdin=open(d / 'prompt.txt'), stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
    )
    got = None
    session = None
    while time.time() - t0 < TIMEOUT:
        if session is None:
            m = re.search(r'session id:\s*([0-9a-f-]{20,})', (d / 'codex.log').read_text(errors='replace'))
            session = m.group(1) if m else None
        cand = sheet if sheet.exists() else newest_png(GEN / session, t0) if session else None
        if cand and steady(cand):
            got = cand
            break
        if proc.poll() is not None:
            cand = sheet if sheet.exists() else newest_png(GEN / session, t0) if session else None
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
        return f'FAILED {name} (no image; see {d / "codex.log"})'
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(['magick', str(got), '-resize', '1600x1600>', '-quality', '86', str(out)], check=True)
    return f'ok {out.relative_to(REPO)} ({int(time.time() - t0)} s)'


def main() -> int:
    args = sys.argv[1:]
    force = '--force' in args
    jobs = 3
    if '--jobs' in args:
        jobs = min(3, int(args[args.index('--jobs') + 1]))
        del args[args.index('--jobs'):args.index('--jobs') + 2]
    briefs = json.loads((OUT / 'briefs.json').read_text())
    names = list(briefs) if '--all' in args else [a for a in args if not a.startswith('--')]
    if not names:
        print(__doc__)
        return 1
    if '--print' in args:
        for n in names:
            print(prompt_for(n, briefs[n]))
        return 0
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH') or tempfile.mkdtemp(prefix='driftwood-concept-'))
    scratch.mkdir(parents=True, exist_ok=True)
    print(f'scratch: {scratch}', flush=True)
    fail = 0
    with cf.ThreadPoolExecutor(jobs) as ex:
        for r in ex.map(lambda n: paint(n, briefs.get(n, n), scratch, force), names):
            print(r, flush=True)
            fail |= r.startswith('FAILED')
    return fail


if __name__ == '__main__':
    sys.exit(main())
