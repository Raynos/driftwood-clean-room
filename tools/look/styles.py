#!/usr/bin/env python3
"""Art-direction spike: the same golden frames repainted in several styles (bible §11.4b, as targets).

  tools/look/styles.py                      # every style in tools/look/styles/*.txt x the FRAMES below
  tools/look/styles.py a-tidecel b-anime    # some styles
  FRAMES=golden/castaway-camp-d tools/look/styles.py

Writes docs/look/styles/<style>/<frame>.jpg. The layout is kept (lens, horizon, landmarks), the
rendering style is replaced. Uses tools/look/target.py's painter (codex through tools/look/codex.sh,
no browsers). These are for Jake to choose a direction; they never set a light number (law 3).
"""
import concurrent.futures as cf, os, pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import target as T

STYLES = T.REPO / 'tools' / 'look' / 'styles'
OUTROOT = T.REPO / 'docs' / 'look' / 'styles'
FRAMES = os.environ.get('FRAMES', 'golden/castaway-camp-d golden/castaway-camp-night-d golden/sunset-sea-d golden/lanternroot-d').split()

LAYOUT = """Use the screenshot as a registered layout plate: keep this exact lens, perspective, crop, horizon, subject scale and the screen positions of every major landmark, terrain contour, prop, building and character. Keep every place, building, prop and person in the frame; do not add or remove buildings or move the viewpoint. Re-render every surface, material, character, the sky, the water and the light completely in the art direction below: the rendering style may change entirely, the layout may not."""

SPIRIT = """Throughout, keep the spirit of a bright, joyful, wind-swept sea adventure: big expressive shapes, strong readable silhouettes, a saturated sea and sky, a sense of breeze and play. This is the ultimate AAA PS5 version of the game: a frame that would sell the game on its store page."""


def prompt(style: str, name: str) -> str:
    return '\n\n'.join([
        T.GAME,
        'This frame:\n' + (T.PROMPTS / f'{name}.txt').read_text().strip(),
        LAYOUT,
        'Art direction: ' + (STYLES / f'{style}.txt').read_text().strip(),
        SPIRIT,
        T.SAVE,
    ]) + '\n'


def main() -> int:
    styles = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted(p.stem for p in STYLES.glob('*.txt'))
    force = '--force' in sys.argv
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH') or tempfile.mkdtemp(prefix='driftwood-styles-'))
    print(f'scratch: {scratch}', flush=True)
    jobs = []
    for s in styles:
        for f in FRAMES:
            jobs.append((s, f))

    def run(job):
        s, f = job
        name = f.split('/')[-1]
        T.OUT = OUTROOT / s            # paint() writes OUT/<name>.jpg
        out = OUTROOT / s / f'{name}.jpg'
        out.parent.mkdir(parents=True, exist_ok=True)
        orig = T.prompt_for
        T.prompt_for = lambda n, s=s: prompt(s, n)
        try:
            return f'{s}: ' + T.paint(f, scratch / s, force)
        finally:
            T.prompt_for = orig
    fail = 0
    # paint() reads the module globals at call time, so run serially per style but 4 styles at once
    by_style = {}
    for s, f in jobs:
        by_style.setdefault(s, []).append(f)

    def run_style(s):
        res = []
        for f in by_style[s]:
            name = f.split('/')[-1]
            d = scratch / s
            d.mkdir(parents=True, exist_ok=True)
            res.append(paint_one(s, f))
        return res
    with cf.ThreadPoolExecutor(4) as ex:
        for rs in ex.map(run_style, by_style):
            for r in rs:
                print(r, flush=True)
                fail |= 'FAILED' in r
    return fail


def paint_one(style: str, frame: str) -> str:
    """T.paint with this style's prompt and output folder, without touching shared globals."""
    import types
    mod = types.SimpleNamespace(**{k: getattr(T, k) for k in dir(T) if not k.startswith('__')})
    name = frame.split('/')[-1]
    out_dir = OUTROOT / style
    out_dir.mkdir(parents=True, exist_ok=True)
    g = dict(T.paint.__globals__)
    g['OUT'] = out_dir
    g['prompt_for'] = lambda n: prompt(style, n)
    fn = type(T.paint)(T.paint.__code__, g)
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH_DIR', tempfile.gettempdir())) / 'driftwood-styles' / style
    scratch.mkdir(parents=True, exist_ok=True)
    return f'{style}: ' + fn(frame, scratch, '--force' in sys.argv)


if __name__ == '__main__':
    sys.exit(main())
