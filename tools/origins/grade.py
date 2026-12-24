# Colour, glow and size for the pictures Blender made, the strips of walkers, and places.js. grade.py $OR_WORK/out site/origins [name ...]
import numpy as np, sys, os, json, glob, cv2
from PIL import Image
G=lambda a,s: cv2.GaussianBlur(a,(0,0),s)
SRC,SITE=sys.argv[1:3]; ONLY=sys.argv[3:]; ART=SITE+'/art'; os.makedirs(ART,exist_ok=True)
# e: light, sat: strength of colour, lift: how much night is left in the shadows, q: file quality
D=dict(e=1.12,sat=.86,con=1.0,lift=1.0,q=84)
CFG=dict(dawn=dict(e=1.25,sat=.8),throne=dict(e=1.0,sat=.9),court1=dict(e=1.35),court2=dict(e=1.35),cell=dict(e=1.1),door=dict(e=1.1,sat=.8),workshop=dict(e=1.75),quarrel=dict(e=1.35),before=dict(e=1.25),verdict=dict(e=1.25),years0=dict(hi=.93,e=1.35),years1=dict(hi=.93,e=1.1),years2=dict(hi=.93,e=1.35),years3=dict(hi=.93,e=1.1,sat=.78),crypt=dict(e=1.4),lodge=dict(e=1.12,hi=.85),library=dict(e=1.5),under=dict(e=1.4),monks=dict(e=1.35),ringhand=dict(e=1.2),dug=dict(e=1.0),sandtop=dict(e=1.0),last=dict(e=1.3,hi=.93),**{'last.dark':dict(e=7.5,hi=0,sat=.7)},brothers=dict(e=1.15,hi=.85),peace=dict(e=1.2),dig=dict(e=.92,sat=.8,hi=.6),slide=dict(e=1.1),ghat=dict(e=1.15),palace=dict(hi=.9,e=1.05))
def conf(n): b=n.split('.')[0]; return {**D,**CFG.get(b,CFG.get(b.rstrip('0123'),{})),**CFG.get(n,{})}
def rd(p): a=cv2.imread(p,-1).astype(np.float32)/65535; return a[...,[2,1,0,3]] if a.shape[2]==4 else np.dstack([a[...,::-1],np.ones(a.shape[:2],np.float32)])
def grade(a,c,bloom=1):
    al=a[...,3:]; x=np.clip(a[...,:3],0,1)**2.0*c['e']; lum=(x*np.array([.25,.62,.13],np.float32)).sum(-1,keepdims=True)
    # strong oranges and blues are calmed more than the quiet colours
    sp=(x.max(-1,keepdims=True)-x.min(-1,keepdims=True))/(x.max(-1,keepdims=True)+1e-4); x=lum+(x-lum)*(c['sat']*(1-.16*sp*sp))
    if bloom: pm=x*al; w=a.shape[1]; b=G(np.clip(pm-.10,0,None),w/220)*.55+G(np.clip(pm-.22,0,None),w/55)*.40; x=x+b*np.array([1.0,.93,.86],np.float32)
    x=np.clip(x,0,None)
    if c.get('hi'): m=x.max(-1,keepdims=True)+1e-6; n=np.where(m<.55,m,.55+.45*(1-np.exp(-(m-.55)/.9))); x=x*(1-c['hi'])+x*(n/m)*c['hi']*(1-np.clip((m-.6)/1.0,0,1)*np.array([0,.13,.40],np.float32))   # a flame keeps its colour instead of burning out to white
    x=x/(1+.16*x); g=np.sqrt(x); g=np.clip(g,0,1); g=g+np.array([.013,.015,.027],np.float32)*c['lift']*(1-g)**3
    return np.dstack([np.clip(g,0,1),a[...,3]])
HD=int(os.environ.get('OR_HDW','2560'))   # pictures rendered this wide (OR_RES) go to art-hd as they are, and to art at 1920 wide; narrower ones only to art
def save(n,a,q,full=None):
    r=np.random.default_rng(3).normal(0,.0045,a.shape[:2]+(1,)); im=(np.dstack([np.clip(a[...,:3]+r,0,1),a[...,3]])*255).round().astype('uint8'); im=im if im[...,3].min()<255 else im[...,:3]; pi=Image.fromarray(im)
    if full and full>=HD-8:
        os.makedirs(ART+'-hd',exist_ok=True); pi.save(f'{ART}-hd/{n}.webp',quality=q,alpha_quality=88,method=6); k=1920/full; pi=pi.resize((max(1,round(pi.width*k)),max(1,round(pi.height*k))),Image.LANCZOS)
    pi.save(f'{ART}/{n}.webp',quality=q,alpha_quality=88,method=6)
def fullw(s):   # how wide the whole picture of a shot is (a moving man's picture is a crop of it)
    f=f'{SRC}/{s}.png'
    if s.startswith('quarrel') and s!='quarrel00' and os.path.exists(f): return 2*cv2.imread(f,cv2.IMREAD_UNCHANGED).shape[1]   # half a picture: one of the two nobles
    if os.path.exists(f): return cv2.imread(f,cv2.IMREAD_UNCHANGED|cv2.IMREAD_IGNORE_ORIENTATION).shape[1] if os.path.getsize(f) else 0
    return 0
def grains(a):   # sand close to: grains, not fog
    r=np.random.default_rng(8); h,w=a.shape[:2]; f=lambda s,k: (lambda x:k*x/x.std())(G(r.normal(0,1,(h,w)).astype(np.float32),s)); return np.dstack([a[...,:3]*np.clip(1+f(.9,.07)+f(1.8,.035)+f(9,.01),.4,1.6)[...,None],a[...,3:]])
def soft(n,a):   # a moving piece brings its reflection along: let that fade before the edge of its little picture
    s,m=n.split('.'); i,k=int(m[1:-1]),m[-1]; e=json.load(open(f'{SRC}/{s}.json'))['move'][i][k]; x0,y0,x1,y1=e['box']; h,w=a.shape[:2]; st=lambda v: (lambda u:u*u*(3-2*u))(np.clip(v,0,1))
    y=np.linspace(y0,y1,h); b=.30 if y1<.999 else .62; f=1-st((y-(e['at'][1]+b*(y1-e['at'][1])))/((.96-b)*(y1-e['at'][1])+1e-6)); x=np.linspace(0,1,w); g=st(x/.10)*st((1-x)/.10); a=a.copy(); a[...,3]*=(f[:,None]*g[None,:]).astype(np.float32); return a
FW={}
for p in sorted(glob.glob(SRC+'/*.png')):
    n=os.path.basename(p)[:-4]; s=n.split('.')[0]
    if n.startswith(('sp_','light_')) or (ONLY and s not in ONLY) or n.endswith('.near'): continue
    if n==s and os.path.exists(f'{SRC}/{s}.near.png') and os.path.exists(f'{SRC}/{s}.bg.png'):   # a shot in two layers: the near things, cut out of the whole picture, and what is behind them
        c=conf(n); g=grade(rd(p),c); m=rd(f'{SRC}/{s}.near.png')[...,3]; m=np.clip(G(m,.8)*1.25,0,1); g[...,3]=m; save(s+'_near',g,c['q'],g.shape[1]); continue
    if ONLY==[] and not os.path.exists(f'{SRC}/{s}.ok'): continue
    c=conf(n); a=rd(p); a=grains(a) if n=='sandtop' else a
    if n=='dug' and os.path.exists(SRC+'/sandtop.png'): t=rd(SRC+'/sandtop.png'); m=G(np.clip(1.6-np.abs(a[...,:3]-t[...,:3]).sum(-1)*7,0,1),2)[...,None]; a=a*(1-m)+grains(a)*m   # the same grains, but not on the wood
    a=soft(n,a) if '.m' in n and n.split('.')[1][1:2].isdigit() else a; save(n.replace('.','_'),grade(a,c,'.m' not in n and s!='brushy'),c['q'],FW.setdefault(s,fullw(s)) or (HD if s=='courtmen' else a.shape[1]))
def strip(name,files,dark,sat,q=80):
    if not all(os.path.exists(f) for f in files) or (ONLY and name not in ONLY): return
    F=[]
    for f in files: a=rd(f); g=grade(a,dict(e=dark,sat=sat,lift=.6),0); F.append(g)
    save(name,np.hstack(F),q)
strip('sp_walk',[f'{SRC}/sp_walk_{i}.png' for i in range(8)],.50,.7); strip('sp_spear',[f'{SRC}/sp_spear_{i}.png' for i in range(8)],.50,.7); strip('sp_flag',[f'{SRC}/sp_flag_{i}.png' for i in range(8)],.55,.8); strip('sp_eleph',[f'{SRC}/sp_eleph_{i}.png' for i in range(12)],.62,.75)
# the runner is a shape against the moonlit town: almost no colour, a little blue on his edges
f=[f'{SRC}/sp_run_{i}.png' for i in range(10)]
if all(os.path.exists(x) for x in f) and not ONLY or 'sp_run' in ONLY:
    F=[]
    for x in f: a=rd(x); l=(a[...,:3]**2).mean(-1,keepdims=True); warm=a[...,:3]**2; k=.72*warm*np.array([.55,.62,1.0])+.28*l*np.array([.6,.8,1.5]); F.append(np.dstack([np.sqrt(np.clip(k*.62,0,1)),a[...,3]]))
    save('sp_run',np.hstack(F),80)
L=[[f'{SRC}/light_{t}{s}.png' for t in 'prnbqk'] for s in(0,1)]
if all(os.path.exists(x) for r in L for x in r) and (not ONLY or 'lights' in ONLY): save('lights',np.vstack([np.hstack([cv2.resize(rd(x),(256,256),interpolation=cv2.INTER_AREA) for x in r]) for r in L]),84)
P={}
for p in sorted(glob.glob(SRC+'/*.json')):
    n=os.path.basename(p)[:-5]
    if n.startswith('light_'): continue
    d=json.load(open(p)); keep={k:v for k,v in d.items() if k!='board' or n in('squaring','dug','court2','courtmen')}
    for i,m in enumerate(keep.get('move',[])):   # how far the man leans in each picture: the film straightens one picture into the other
        for k in 'ab':
            f=f'{SRC}/{n}.m{i}{k}.png'
            if k not in m or not os.path.exists(f): continue
            al=rd(f)[...,3]>.9; ys=np.where(al.any(1))[0]
            if len(ys)<20: continue
            h=ys[-1]-ys[0]; c=lambda lo,hi: np.mean([(lambda x:(x[0]+x[-1])/2)(np.where(al[y])[0]) for y in range(int(ys[0]+lo*h),int(ys[0]+hi*h)) if al[y].any()]); m[k]['lean']=round(float((c(.12,.30)-c(.80,.95))/(.665*h)),4)
    if keep: P[n]=keep
open(SITE+'/places.js','w').write('// Written by tools/origins/grade.py: where things are on the pictures (0-1 across, 0-1 down, and how far from the camera).\n;(function(r){ var P = '+json.dumps(P,separators=(',',':'))+'; r.SqOriginsPlaces = P; if (typeof module === \'object\' && module.exports) module.exports = P; })(typeof window !== \'undefined\' ? window : globalThis);\n')
