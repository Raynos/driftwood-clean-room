#!/usr/bin/env python3
"""Remaster targets (bible §11.9, Jake's method): a registered edit of a golden frame, painted by codex.

  tools/look/target.py golden/castaway-camp-d golden/port-barnacle-d ...   # ids under docs/media, no .jpg
  tools/look/target.py --all                                               # every desktop golden frame
  tools/look/target.py --jobs 3 --force golden/castaway-camp-d
  tools/look/target.py --print golden/castaway-camp-d                     # show the prompt, paint nothing

Each frame needs tools/look/prompts/<name>.txt: the game state and three to five screen-percent
anchors ("the stall's roof at x 40-62%, its top at y 38%"). The prompt sent is: what the game is,
that file, the §11.9 registered-edit text word for word, the declared look from docs/LOOK.md, HUD
off, and the save instruction. codex (gpt-6.2-astra, through tools/look/codex.sh, which keeps every
browser plugin off) paints mockup.png; the PNG is taken from the job's folder or from
~/.codex/generated_images/<session id>/, and codex is killed once it lands (it can hang copying).
A result within RMSE 0.03 of the source is the source pasted back and is rejected. The target is
written to docs/look/targets/<name>.jpg at the source's size, quality 84. At most 3 jobs at once.

Always flip the target against its capture before keeping it (bible §11.9.1): redo one that moved
the horizon, reframed, zoomed, or added buildings, paths or people. A target steers form, material,
density and dressing; it never sets a light number (law 3).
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
MEDIA = REPO / 'docs' / 'media'
OUT = REPO / 'docs' / 'look' / 'targets'
PROMPTS = REPO / 'tools' / 'look' / 'prompts'
CODEX = REPO / 'tools' / 'look' / 'codex.sh'
GEN = pathlib.Path.home() / '.codex' / 'generated_images'
MODEL = os.environ.get('TARGET_MODEL', 'gpt-6.2-astra')
TIMEOUT = 15 * 60

GAME = """The attached image golden.png is a screenshot of Driftwood Isle, a stylised third-person action adventure in a browser (three.js): a small zone of tropical islands, reefs and sandbars in a turquoise sea under a ringed planet, and below the sea floor the Dry Deep, a world of caves and ruins whose sky is the underside of the sea held up overhead."""

# Bible §11.9.1, word for word.
REGISTERED = """Edit the single supplied game screenshot directly. Use it as a registered layout plate, like replacing shaders and meshes over the same depth buffer. Preserve this exact lens, perspective, crop, horizon, subject scale, pose, overlap, and screen positions of all major trunks, terrain contours, props and architecture. Do not redesign, reframe, zoom, populate, add paths or buildings, or move the viewpoint to make it more cinematic. Spend the detail budget inside the existing silhouettes."""

SAVE = """There is no HUD in this frame: add no HUD, text, logo, labels or UI.

Save the generated image itself as mockup.png in the current directory, same aspect ratio. Do not composite, mask or paste any part of the input into it. If you have no image generation tool, say so plainly and do not draw it with code."""


def declared_look() -> str:
    """The V2 look as declared atop docs/LOOK.md (its section 'The V2 look, declared'), as plain text."""
    text = (REPO / 'docs' / 'LOOK.md').read_text()
    m = re.search(r'^## The V2 look, declared.*?\n(.*?)^## ', text, re.S | re.M)
    body = m.group(1) if m else ''
    lines = []
    for ln in body.strip().splitlines():
        ln = re.sub(r'^>\s?', '', ln).replace('**', '').replace('`', '')
        if ln.startswith('From ') and 'word for word' in ln:
            continue
        lines.append(ln)
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)).strip()


def prompt_for(name: str) -> str:
    pf = PROMPTS / f'{name}.txt'
    if not pf.exists():
        raise FileNotFoundError(f'no prompt file {pf.relative_to(REPO)}')
    return '\n\n'.join([
        GAME,
        'This frame:\n' + pf.read_text().strip(),
        REGISTERED,
        'Make it the ultimate AAA PS5 version of Driftwood Isle: ' + declared_look(),
        SAVE,
    ]) + '\n'


def rmse(a: pathlib.Path, b: pathlib.Path) -> float:
    err = subprocess.run(['magick', 'compare', '-metric', 'RMSE', str(a), str(b), 'null:'], capture_output=True, text=True).stderr
    try:
        return float(err.strip().split('(')[-1].rstrip(')'))
    except ValueError:
        return 1.0


def newest_png(d: pathlib.Path, since: float):
    if not d or not d.is_dir():
        return None
    pngs = [p for p in d.glob('*.png') if p.stat().st_mtime >= since]
    return max(pngs, key=lambda p: p.stat().st_mtime) if pngs else None


def steady(p: pathlib.Path) -> bool:
    """the file has stopped growing"""
    a = p.stat().st_size
    time.sleep(1.5)
    return a > 0 and p.stat().st_size == a


def paint(frame: str, scratch: pathlib.Path, force: bool) -> str:
    name = frame.split('/')[-1]
    src = MEDIA / f'{frame}.jpg'
    out = OUT / f'{name}.jpg'
    if not src.exists():
        return f'NO SUCH FRAME {frame}'
    if out.exists() and not force:
        return f'have {out.relative_to(REPO)}'
    try:
        prompt = prompt_for(name)
    except FileNotFoundError as e:
        return f'FAILED {frame}: {e}'
    d = scratch / name
    d.mkdir(parents=True, exist_ok=True)
    golden = d / 'golden.png'
    subprocess.run(['magick', str(src), str(golden)], check=True)
    (d / 'prompt.txt').write_text(prompt)
    mock = d / 'mockup.png'
    mock.unlink(missing_ok=True)
    t0 = time.time()
    log = open(d / 'codex.log', 'w')
    proc = subprocess.Popen(
        [str(CODEX), '--skip-git-repo-check', '-s', 'workspace-write', '-C', str(d), '-m', MODEL,
         '--add-dir', str(GEN), '-i', str(golden), '-'],
        stdin=open(d / 'prompt.txt'), stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
    )
    got = None
    session = None
    while time.time() - t0 < TIMEOUT:
        if session is None:
            m = re.search(r'session id:\s*([0-9a-f-]{20,})', (d / 'codex.log').read_text(errors='replace'))
            session = m.group(1) if m else None
        cand = mock if mock.exists() else newest_png(GEN / session, t0) if session else None
        if cand and steady(cand):
            got = cand
            break
        if proc.poll() is not None:
            # it may have written the file as it exited
            cand = mock if mock.exists() else newest_png(GEN / session, t0) if session else None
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
        return f'FAILED {frame} (no image; see {d / "codex.log"})'
    if got != mock:
        subprocess.run(['cp', str(got), str(mock)], check=True)
    # codex sometimes hands back the screenshot it was given, or pastes it over its painting
    r = rmse(golden, mock)
    if r < 0.03:
        return f'FAILED {frame}: the result is the source frame (RMSE {r:.3f}; see {d / "codex.log"})'
    size = subprocess.run(['magick', 'identify', '-format', '%wx%h', str(src)], capture_output=True, text=True).stdout
    w, h = (int(v) for v in size.split('x'))
    # the model paints at its own size: scale to cover, then crop the overflow evenly
    subprocess.run(['magick', str(mock), '-resize', f'{w}x{h}^', '-gravity', 'center', '-extent', f'{w}x{h}',
                    '-quality', '84', str(out)], check=True)
    return f'ok {out.relative_to(REPO)} (RMSE to source {r:.3f}, {int(time.time() - t0)} s)'


def all_frames() -> list:
    return sorted(f'golden/{p.stem}' for p in (MEDIA / 'golden').glob('*-d.jpg'))


def main() -> int:
    args = sys.argv[1:]
    force = '--force' in args
    jobs = 3
    if '--jobs' in args:
        jobs = min(3, int(args[args.index('--jobs') + 1]))
        del args[args.index('--jobs'):args.index('--jobs') + 2]
    frames = all_frames() if '--all' in args else [a for a in args if not a.startswith('--')]
    if not frames:
        print(__doc__)
        return 1
    if '--print' in args:
        for f in frames:
            print(prompt_for(f.split('/')[-1]))
        return 0
    OUT.mkdir(parents=True, exist_ok=True)
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH') or tempfile.mkdtemp(prefix='driftwood-target-'))
    scratch.mkdir(parents=True, exist_ok=True)
    print(f'scratch: {scratch}', flush=True)
    fail = 0
    with cf.ThreadPoolExecutor(jobs) as ex:
        for r in ex.map(lambda f: paint(f, scratch, force), frames):
            print(r, flush=True)
            fail |= r.startswith(('FAILED', 'NO SUCH'))
    return fail


if __name__ == '__main__':
    sys.exit(main())
