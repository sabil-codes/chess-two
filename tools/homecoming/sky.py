# Paints the soft things around the homecoming sky with numpy: the far valley and its town, the blades of grass at the
# edge of his eye, film grain. The night itself is night.py, the chessmen are men.py. sky.py <dir> [names]
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom
OUT=sys.argv[1]; only=sys.argv[2:] 
def want(n): return not only or n in only
def noise(h,w,cell,rng,wrap=False):
    gh,gw=int(h/cell)+3,int(w/cell)+3; g=rng.standard_normal((gh,gw)); y=np.arange(h)/cell; x=np.arange(w)/cell
    return map_coordinates(g,np.meshgrid(y+.5,x+.5,indexing='ij'),order=3,mode='reflect')
def fbm(h,w,cell,rng,oct=6,gain=.5): 
    a=1;s=np.zeros((h,w));t=0
    for o in range(oct): s+=a*noise(h,w,max(1.5,cell/2**o),rng); t+=a*a; a*=gain
    return s/np.sqrt(t)
def warp(a,dx,dy): h,w=a.shape; y,x=np.mgrid[0:h,0:w].astype(float); return map_coordinates(a,[y+dy,x+dx],order=1,mode='nearest')
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def save(n,rgb,a=None,q=86,aq=88):
    im=np.clip(rgb,0,1); im=(im*255+np.random.default_rng(1).uniform(-.5,.5,im.shape)).round().clip(0,255).astype('uint8'); 
    if a is not None: im=np.dstack([im,(np.clip(a,0,1)*255).round().astype('uint8')])
    Image.fromarray(im).save(f'{OUT}/{n}.webp',quality=q,alpha_quality=aq,method=6,exact=True)
if want('far'):
    H,W=560,2880; r=np.random.default_rng(9); x=np.arange(W); rgb=np.zeros((H,W,3)); A=np.zeros((H,W)); Y=np.arange(H)[:,None]
    def ridge(base,amp,cell,sd): q=np.random.default_rng(sd); return base+amp*fbm(1,W,cell,q,5,.45)[0]
    for base,amp,cell,c,sd in((150,34,620,(.050,.075,.125),3),(205,24,420,(.032,.050,.088),4),(262,12,300,(.018,.029,.054),5)):
        t=ridge(base,amp,cell,sd); m=ss(-1.2,1.2,Y-t[None]); fog=np.exp(-np.clip(Y-t[None],0,None)/70.)[...,None]; cc=np.array(c); rgb=rgb*(1-m[...,None])+m[...,None]*(cc*(1.35-.45*fog)); A=np.maximum(A,m)
    # the town: warm lights, dense along the valley floor, and the school's field lit up
    L=np.zeros((H,W,3)); 
    for _ in range(900):
        k=r.uniform()**2.2; yy=int(290+k*120+r.normal(0,4)); cx=W*(.60+.0*k)+r.normal(0,1)*W*(.09+.17*k); 
        if r.uniform()<.25: cx=W*.33+r.normal(0,1)*W*.05
        xx=int(cx); 
        if not(4<xx<W-4 and 0<yy<H-3): continue
        
        b=(.25+.9*r.pareto(3))*(.55+.6*k); c=np.array([(1,.70,.38),(1,.80,.55),(.80,.88,1)][r.choice(3,p=[.62,.28,.10])]); L[yy,min(xx,W-1)]+=c*b
    fx,fy=int(W*.565),330
    for dx in(-34,-12,12,34): L[fy-14,fx+dx]+=np.array([.95,1,1])*9
    gl=np.zeros((H,W)); gl[fy,fx-40:fx+40]=1; 
    L=sum(w*np.dstack([G(L[...,k],s) for k in range(3)]) for w,s in((3.4,.9),(5,2.4),(16,9)))+G(gl,16)[...,None]*np.array([.75,.9,.8])*2.2
    town=np.exp(-((np.arange(W)/W-.58)/.20)**2)[None,:,None]*np.exp(-((Y-315)/70.)**2)[...,None]*np.array([.105,.070,.040])
    mist=(np.exp(-((Y-300)/36.)**2)*(.5+.22*fbm(H,W,500,r,5)))[...,None]*np.array([.045,.06,.09])
    rgb=rgb+town+mist+L; A=np.maximum(A,np.clip(L.max(-1)*1.2,0,1)); A*=1
    save('far',rgb,A,q=80,aq=86)
if want('blades'):
    w,h=1800,620; im=Image.new('L',(w,h)); d=ImageDraw.Draw(im); r=np.random.default_rng(4)
    for i in range(120):
        u=r.uniform(-.03,1.03); edge=abs(u-.5)*2; L=h*(.10+.72*edge**2.2)*r.uniform(.5,1.1); x0=u*w; lean=(u-.5)*-150*r.uniform(-.3,1.3)+r.normal(0,40); wd=r.uniform(5,15); P=[];Q=[]
        for j in range(15): t=j/14; X=x0+lean*t*t; Y_=h+20-L*t; ww=wd*(1-t**1.5); P.append((X-ww,Y_)); Q.append((X+ww,Y_))
        d.polygon(P+Q[::-1],fill=int(r.uniform(150,255)))
    a=np.asarray(im).astype(float)/255; a=.6*G(a,7)+.4*G(a,13); save('blades',np.ones((h,w,1))*np.array([.010,.018,.024]),np.clip(a*1.25,0,1),q=60,aq=66)
if want('grain'):
    r=np.random.default_rng(6); g=G(r.normal(0,1,(256,256)),.55,mode='wrap'); g/=g.std(); Image.fromarray(np.dstack([np.where(g>0,255,0).astype('uint8')]*3+[np.clip(np.abs(g)*16,0,60).astype('uint8')])).save(f'{OUT}/grain.png',optimize=True)
