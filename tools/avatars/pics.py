import json, subprocess, os
from concurrent.futures import ThreadPoolExecutor
M = ['chud_m','chud_f','chud_nb','normie_m','normie_f','normie_nb','magnum','checkcaru','danny','ray','skin_paleo','skin_labcoat','skin_astro','skin_knight','skin_racer']
PAR = {'magnum','checkcaru','danny','ray'}
def spec(n):
    k, _, b = n.partition('_')
    if k == 'chud': return {'body': b, 'tier': 0}
    if k == 'normie': return {'body': b, 'tier': 1}
    if n in PAR: return {'skin': n}
    return {'skin': n[5:]}
os.makedirs('/home/claude/review/pics', exist_ok=True)
def job(a):
    n, view = a
    d = f'/tmp/pk_{n}_{view}.json'
    subprocess.run(['node', 'dumpskin.js', json.dumps(spec(n)), 'idle', '0', '1.7', d], check=True, capture_output=True)
    yaw = -0.35 if view == 'front' else 3.14159 - .55  # avatar3d BACK_YAW: from behind, turned right
    A = {"sides": [{"glb": f"/home/claude/chess-two/site/avatars3d/{n}.glb", "dump": d, "pos": [0, 0, 0], "yaw": yaw}],
         "cam": [0, .6, 2.45], "look": [0, .5, 0], "fov": 26, "res": [300, 420], "samples": 14, "floor": False, "world": .9,
         "out": f"/home/claude/review/pics/{n}-{view}.png"}
    r = subprocess.run(['/home/claude/bpyenv/bin/python', 'skinview.py', '--', json.dumps(A)], capture_output=True, text=True)
    return n, view, 'DONE' in r.stdout
with ThreadPoolExecutor(4) as ex:
    for o in ex.map(job, [(n, v) for n in M for v in ('front', 'back')]): print(o, flush=True)
