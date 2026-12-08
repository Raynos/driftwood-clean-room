import json, sys
d = json.load(open(sys.argv[1])); d = json.loads(d) if isinstance(d, str) else d
print(len(d['hits']), 'boom hits under 60%')
for k, rows in enumerate(d['runs']):
    worst = (0, None)
    for i in range(1, len(rows)):
        dl = rows[i][1] - rows[i-1][1]
        if dl < worst[0]: worst = (dl, rows[i])
    lens = [r[1] for r in rows if r[0] > 0.3]
    print(f"run {k}: lens {min(lens):.2f}..{max(lens):.2f} after 0.3 s; worst lens drop {worst[0]:.2f} m at {worst[1] and worst[1][0]} s {worst[1] and worst[1][2]} hero {worst[1] and worst[1][4:]}")
