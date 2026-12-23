# Colour, glow and size for the Blender pictures, and the little strips of changing faces. grade.py out/ plates/ [width]
import numpy as np, sys, os, json
from PIL import Image
from scipy.ndimage import gaussian_filter as G
import cv2
SRC,OUT=sys.argv[1:3]; WD=int(sys.argv[3]) if len(sys.argv)>3 else 2048
CFG={'wide':dict(e=1.25,sat=.80,con=1.08),'behind':dict(e=1.05,sat=.8,con=1.06),'pano':dict(e=1.0,sat=.80,con=1.06),'side':dict(e=.80,sat=.84,con=1.12),'near':dict(e=1.0,sat=.84,con=1.12)}
BOX={'side_g':(.34,.58,.20,.58),'side_h':(.39,.68,.08,.48),'near_g':(.38,.645,.0,.34),'near_h':(.61,.82,.05,.34)}
for k,v in(('side_gb','side_g'),('side_hb','side_h'),('near_gb','near_g'),('near_hb','near_h')): BOX[k]=BOX[v]   # blinks: the same boxes as the mouths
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
TIE={'near':((1308,1057,30,20),(1332,1030,15,11))}   # satin that caught the moon like a steel button: x, y, half width, half height at 2048 wide
def tie(g,shot):
    if shot not in TIE: return g
    h,w=g.shape[:2]; k=2048/w; yy,xx=np.mgrid[0:h,0:w]*k; m=np.zeros((h,w),np.float32)
    for x,y,a,b in TIE[shot]: m=np.maximum(m,np.clip((1.06-np.hypot((xx-x)/a,(yy-y)/b))/.12,0,1))
    g[...,:3]*=(1-.62*m)[...,None]; return g
def sv(n,a,q=80):
    g=np.random.default_rng(3).normal(0,.006,a.shape[:2]+(1,)); im=np.dstack([np.clip(a[...,:3]+g,0,1),a[...,3]]); im=(im*255).round().astype('uint8')
    if im[...,3].min()==255: im=im[...,:3]
    Image.fromarray(im).save(f'{OUT}/{n}.webp',quality=q,alpha_quality=90,method=6)
for s in CFG:
    for n in(s,s+'_grass'):   # the people layer and, since Dec 23, the grass layer under it
        a=rd(n)
        if a is None: continue
        sv(n,tie(grade(a,s),s) if n==s else grade(a,s),80)
for n,names in(('side_g',['side_g1','side_g2']),('side_h',['side_h1','side_h2']),('near_g',['near_g1','near_g2']),('near_h',['near_h1','near_h2']),('near_t',[f'near_t{k}' for k in(2,5,10,15,19,22,24)]+['near_tg1','near_tg2']),('side_gb',['side_gb']),('side_hb',['side_hb']),('near_gb',['near_gb']),('near_hb',['near_hb'])):
    b=BOX.get(n,BOX['near_g']); s=n.split('_')[0]; base=rd(s); fr=[]
    for m in names:
        o=rd(m)
        if o is None or base is None: break
        h,w=base.shape[:2]; x0,x1,y0,y1=round(b[0]*w),round(b[1]*w),round((1-b[3])*h),round((1-b[2])*h)
        full=base.copy(); yb=y1 if b[2]<=0 else y1-2; full[y0+2:yb,x0+2:x1-2]=o[y0+2:yb,x0+2:x1-2]
        g=tie(grade(full,s),s)[y0:y1,x0:x1]; hh,ww=g.shape[:2]; yy,xx=np.mgrid[0:hh,0:ww]; big=1e6; d=np.minimum(np.minimum(xx,ww-1-xx),np.minimum(yy,(big if b[2]<=0 else hh-1)-yy))/34; f=np.clip(d-.1,0,1); f=f*f*(3-2*f)
        diff=np.abs(full[...,:3]-base[...,:3]).max(-1)*np.maximum(full[...,3],base[...,3])+np.abs(full[...,3]-base[...,3]); m_=np.clip(G((diff>.035).astype(np.float32),9)*5,0,1)[y0:y1,x0:x1]   # only where the face really changed
        g[...,3]=g[...,3]*f*m_; fr.append(g)
    if len(fr)==len(names): sv(n,np.hstack(fr),78)
json.dump({'BOX':{**{k:[b[0],round(1-b[3],4),round(b[1]-b[0],4),round(b[3]-b[2],4)] for k,b in BOX.items() if k in('side_g','side_h','near_g','near_h')}}},open(OUT+'/box.json','w'))
