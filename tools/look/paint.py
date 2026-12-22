#!/usr/bin/env python3
"""Paint V3 target pictures with codex (docs/V3-MASTER-PLAN.md, phase 0).

  tools/look/paint.py jobs.json [--jobs 3] [--force] [name ...]

jobs.json: [{"name", "out" (repo path), "images": [repo paths], "prompt"}]. Codex runs through
tools/look/codex.sh, so no browser can open. At most 3 at once.
"""
import concurrent.futures as cf, json, os, pathlib, re, signal, subprocess, sys, tempfile, time

REPO = pathlib.Path(__file__).resolve().parents[2]
GEN = pathlib.Path.home() / '.codex' / 'generated_images'
MODEL = os.environ.get('TARGET_MODEL', 'gpt-6.2-astra')
TAIL = """

No text, labels, letters, numbers, arrows, logos, borders or interface anywhere in the picture.
Save the generated image itself as sheet.png in the current directory. Do not composite, mask or paste any part of the inputs into it. If you have no image generation tool, say so plainly and do not draw it with code.
"""

def paint(job, scratch, force):
    out = REPO / job['out']
    if out.exists() and not force:
        return f"have {job['out']}"
    d = scratch / job['name']; d.mkdir(parents=True, exist_ok=True)
    args = []
    for i, im in enumerate(job['images']):
        p = d / f'image-{i + 1}.png'
        subprocess.run(['magick', str(REPO / im), str(p)], check=True)
        args += ['-i', str(p)]
    (d / 'prompt.txt').write_text(job['prompt'] + TAIL)
    sheet = d / 'sheet.png'; sheet.unlink(missing_ok=True)
    log = d / 'codex.log'; t0 = time.time()
    with open(log, 'w') as lf, open(d / 'prompt.txt') as pf:
        proc = subprocess.Popen([str(REPO / 'tools/look/codex.sh'), '--skip-git-repo-check', '-s', 'workspace-write',
                                 '-C', str(d), '-m', MODEL, '--add-dir', str(GEN), *args, '-'],
                                stdin=pf, stdout=lf, stderr=subprocess.STDOUT, start_new_session=True)
        got = None
        while time.time() - t0 < 900:
            m = re.search(r'session id:\s*([0-9a-f-]{20,})', log.read_text(errors='replace'))
            made = sorted((GEN / m.group(1)).glob('*.png')) if m and (GEN / m.group(1)).is_dir() else []
            cand = sheet if sheet.exists() else made[-1] if made else None
            if cand:
                a = cand.stat().st_size; time.sleep(2)
                if a and a == cand.stat().st_size:
                    got = cand; break
            if proc.poll() is not None and not cand:
                break
            time.sleep(3)
        if proc.poll() is None:
            try: os.killpg(proc.pid, signal.SIGTERM)
            except ProcessLookupError: pass
    if not got:
        return f"FAILED {job['name']} (see {log})"
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['magick', str(got), '-resize', '1600x1600>', '-quality', '88', str(out)], check=True)
    return f"ok {job['out']} ({int(time.time() - t0)} s)"

def main():
    a = sys.argv[1:]; force = '--force' in a
    a = [x for x in a if x != '--force']
    n = 3
    if '--jobs' in a:
        i = a.index('--jobs'); n = min(3, int(a[i + 1])); del a[i:i + 2]
    if not a:
        print(__doc__); return 1
    jobs = json.loads(pathlib.Path(a[0]).read_text())
    if a[1:]: jobs = [j for j in jobs if j['name'] in a[1:]]
    scratch = pathlib.Path(os.environ.get('LOOK_SCRATCH') or tempfile.mkdtemp(prefix='driftwood-paint-'))
    fail = 0
    with cf.ThreadPoolExecutor(n) as ex:
        for r in ex.map(lambda j: paint(j, scratch, force), jobs):
            print(r, flush=True); fail |= r.startswith('FAILED')
    return int(fail)

if __name__ == '__main__':
    sys.exit(main())
