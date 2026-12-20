import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
E=json.load(open('/home/claude/mh/export-cast.json'))
ks=sys.argv[1:] or list(E)
def run(k):
    v=dict(E[k]); v['out']='/tmp/ex_'+k; v['export']=f'/home/claude/mh/glb/{k}.glb'
    r=subprocess.run(['/home/claude/bpyenv/bin/python','/home/claude/mh/mh_build2.py',json.dumps(v)],capture_output=True,text=True)
    return k,[l for l in (r.stdout+r.stderr).splitlines() if 'EXPORT' in l or ('rror' in l and 'Draco' not in l and 'MeshOpt' not in l and 'disabled' not in l)][-3:]
with ThreadPoolExecutor(5) as ex:
    for o in ex.map(run,ks): print(o, flush=True)
