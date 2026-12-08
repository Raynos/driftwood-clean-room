import json, math, sys
# analyze.py <trace.json>: per scenario, the camera's worst per-frame steps and what it did
d = json.load(open(sys.argv[1]))
if isinstance(d, str): d = json.loads(d)
def ang(a, b):
    x = (b - a) % (2 * math.pi)
    return x - 2 * math.pi if x > math.pi else x
for name, rows in d.items():
    if not isinstance(rows, list) or len(rows) < 3 or not isinstance(rows[0], dict): continue
    dts = [rows[i]['t'] - rows[i-1]['t'] for i in range(1, len(rows))]
    st = []
    for i in range(1, len(rows)):
        a, b = rows[i-1], rows[i]; dt = max(1e-3, b['t'] - a['t'])
        lens = math.dist((a['cx'], a['cy'], a['cz']), (b['cx'], b['cy'], b['cz']))
        hero = math.dist((a['hx'], a['hy'], a['hz']), (b['hx'], b['hy'], b['hz']))
        st.append(dict(t=b['t'], over=(lens - hero), yawr=abs(ang(a['yaw'], b['yaw'])) / dt, dl=b['lens'] - a['lens'], ddist=b['dist'] - a['dist'], mode=b['mode']))
    lensmin = min(r['lens'] for r in rows); lensmax = max(r['lens'] for r in rows)
    w = max(st, key=lambda s: s['over']); y = max(st, key=lambda s: s['yawr']); jl = max(st, key=lambda s: abs(s['dl']))
    print(f"{name}: {len(rows)} frames, dt med {sorted(dts)[len(dts)//2]*1000:.1f} ms; lens {lensmin:.2f}..{lensmax:.2f} m")
    print(f"  worst lens step over hero {w['over']:.3f} m at {w['t']:.2f}s ({w['mode']}); worst yaw rate {y['yawr']:.2f} rad/s at {y['t']:.2f}s; worst lens-distance jump {jl['dl']:.3f} m at {jl['t']:.2f}s ({jl['mode']})")
    big = [s for s in st if abs(s['dl']) > 0.25 or s['over'] > 0.25]
    print(f"  frames with a >0.25 m lens jump: {len(big)}" + (f" e.g. {[(round(s['t'],2), round(s['dl'],2), s['mode']) for s in big[:6]]}" if big else ''))
    fb = [r for r in rows if r.get('foeBearing') is not None]
    if fb:
        offs = [abs(ang(r['yaw'], r['foeBearing'])) for r in fb]
        print(f"  yaw off the foe's bearing: start {offs[0]:.2f}, min {min(offs):.2f}, end {offs[-1]:.2f}; framed {sum(1 for r in fb if r.get('framed'))}/{len(fb)} frames")
    modes = []
    for r in rows:
        if not modes or modes[-1][0] != r['mode']: modes.append([r['mode'], r['t']])
    print('  modes', [(m, round(t, 2)) for m, t in modes][:10])
