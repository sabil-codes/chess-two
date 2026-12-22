# Colour, glow and size for the Blender pictures, and the little strips of changing faces. grade.py out/ plates/ [width]
import numpy as np, sys, os, json
from PIL import Image
from scipy.ndimage import gaussian_filter as G
import cv2
SRC,OUT=sys.argv[1:3]; WD=int(sys.argv[3]) if len(sys.argv)>3 else 2048
CFG={'wide':dict(e=1.25,sat=.80,con=1.08),'behind':dict(e=1.05,sat=.8,con=1.06),'over':dict(e=.80,sat=.68,con=1.10),'side':dict(e=.80,sat=.72,con=1.10),'heads':dict(e=.66,sat=.62,con=1.08)}
BOX={'side_g':(.34,.58,.20,.58),'side_h':(.39,.68,.08,.48),'heads_g':(.10,.37,.35,.78),'heads_h':(.60,.90,.18,.60)}
def rd(n):
    p=f'{SRC}/{n}.png'
    if not os.path.exists(p): return None
    a=cv2.imread(p,cv2.IMREAD_UNCHANGED).astype(np.float32)/65535; a=a[...,[2,1,0,3]]; h=round(WD*a.shape[0]/a.shape[1]); return cv2.resize(a,(WD,h),interpolation=cv2.INTER_AREA)
def grade(a,shot):
    c=CFG[shot]; al=a[...,3:]; rgb=a[...,:3]**2.0*c['e']; lum=(rgb*[.25,.6,.15]).sum(-1,keepdims=True)
    rgb=lum+(rgb-lum)*c['sat']; rgb=rgb*np.array([.90,.99,1.16]); 
    pm=rgb*al; b=np.dstack([G(pm[...,k],WD/170) for k in range(3)]); rgb=rgb*.90+b*.30*np.array([.9,1,1.15])
    rgb=np.clip(rgb,0,None); rgb=rgb/(1+.22*rgb); g=rgb**(1/2.0); g=np.clip(.42+(g-.42)*c['con'],0,1)
    g=np.maximum(g,0)+np.array([.010,.016,.030])*(1-g); return np.dstack([g,a[...,3]])
def sv(n,a,q=80):
    g=np.random.default_rng(3).normal(0,.006,a.shape[:2]+(1,)); im=np.dstack([np.clip(a[...,:3]+g,0,1),a[...,3]]); im=(im*255).round().astype('uint8')
    if im[...,3].min()==255: im=im[...,:3]
    Image.fromarray(im).save(f'{OUT}/{n}.webp',quality=q,alpha_quality=90,method=6)
for s in CFG:
    a=rd(s)
    if a is None: continue
    if s in('over','heads'): a[...,3]=1
    sv(s,grade(a,s),78 if s in('over','heads') else 80)
for n,names in(('side_g',['side_g1','side_g2']),('side_h',['side_h1','side_h2']),('heads_g',['heads_g1','heads_g2']),('heads_h',['heads_h1','heads_h2']),('heads_t',[f'heads_t{k}' for k in(3,8,15,22,29,34,37)]+['heads_tg1','heads_tg2'])):
    b=BOX.get(n,BOX['heads_g']); s=n.split('_')[0]; base=rd(s); fr=[]
    for m in names:
        o=rd(m)
        if o is None or base is None: break
        h,w=base.shape[:2]; x0,x1,y0,y1=round(b[0]*w),round(b[1]*w),round((1-b[3])*h),round((1-b[2])*h)
        full=base.copy(); full[y0+2:y1-2,x0+2:x1-2]=o[y0+2:y1-2,x0+2:x1-2]
        if s=='heads': full[...,3]=1
        g=grade(full,s)[y0:y1,x0:x1]; hh,ww=g.shape[:2]; yy,xx=np.mgrid[0:hh,0:ww]; d=np.minimum(np.minimum(xx,ww-1-xx),np.minimum(yy,hh-1-yy))/34; f=np.clip(d-.1,0,1); f=f*f*(3-2*f)
        diff=np.abs(full[...,:3]-base[...,:3]).max(-1)*np.maximum(full[...,3],base[...,3])+np.abs(full[...,3]-base[...,3]); m_=np.clip(G((diff>.035).astype(np.float32),9)*5,0,1)[y0:y1,x0:x1]   # only where the face really changed
        g[...,3]=g[...,3]*f*m_; fr.append(g)
    if len(fr)==len(names): sv(n,np.hstack(fr),78)
json.dump({'BOX':{**{k:[b[0],round(1-b[3],4),round(b[1]-b[0],4),round(b[3]-b[2],4)] for k,b in BOX.items()}}},open(OUT+'/box.json','w'))
