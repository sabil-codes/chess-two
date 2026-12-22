# Paints the soft things of the homecoming sky with numpy: the night plate, the clouds and the clouds that turn into
# pieces, the glow inside each star piece, the far valley, the blades of grass at the edge of his eye, film grain.
import numpy as np, json, re, sys, os
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom
OUT=sys.argv[1]; G24=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','render','glyphs.json'))); only=sys.argv[2:] 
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
# ---- SVG outline -> points (only the commands the glyphs use)
def path(d):
    T=re.findall(r'[a-zA-Z]|-?(?:\d+\.\d+|\.\d+|\d+)',d); i=0; subs=[]; cur=[0,0]; cmd=None; pts=[]
    # arcs written like "0 0 12.55" need their flags split off
    def num():
        nonlocal i; v=float(T[i]); i+=1; return v
    while i<len(T):
        if re.match('[a-zA-Z]',T[i]): cmd=T[i]; i+=1
        c=cmd
        if c in'zZ': subs.append(pts); pts=[]; continue
        if c in'mM': x,y=num(),num(); cur=[x,y] if c=='M' or not subs and not pts and c=='M' else [cur[0]+x,cur[1]+y]; pts=[tuple(cur)]; cmd='l' if c=='m' else 'L'
        elif c in'lL': x,y=num(),num(); cur=[x,y] if c=='L' else [cur[0]+x,cur[1]+y]; pts.append(tuple(cur))
        elif c in'hH': x=num(); cur=[x if c=='H' else cur[0]+x,cur[1]]; pts.append(tuple(cur))
        elif c in'vV': y=num(); cur=[cur[0],y if c=='V' else cur[1]+y]; pts.append(tuple(cur))
        elif c in'cC':
            p=[num() for _ in range(6)]; b=[0,0] if c=='C' else cur; P=[tuple(cur)]+[(b[0]+p[k],b[1]+p[k+1]) for k in(0,2,4)]
            for t in np.linspace(0,1,13)[1:]: pts.append(tuple(sum(w*np.array(q) for w,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),P))))
            cur=list(P[3])
        elif c in'aA':
            r=num(); r2=num(); num(); s=T[i]; la=int(float(num())); 
            tok=T[i]; sw=None; i+=1; sw=int(float(tok))
            x,y=num(),num(); e=(x,y) if c=='A' else (cur[0]+x,cur[1]+y); S=np.array(cur,float); E=np.array(e,float); m=(S+E)/2; dv=E-S; q=np.hypot(*dv); rr=max(r,q/2+1e-6); h=np.sqrt(max(0,rr*rr-q*q/4)); nrm=np.array([-dv[1],dv[0]])/max(q,1e-9); C_=m+nrm*h*(1 if la!=sw else -1)*-1*(-1)
            a0=np.arctan2(*(S-C_)[::-1]); a1=np.arctan2(*(E-C_)[::-1]); 
            if sw and a1<a0: a1+=2*np.pi
            if not sw and a1>a0: a1-=2*np.pi
            for t in np.linspace(0,1,13)[1:]: a=a0+(a1-a0)*t; pts.append((C_[0]+rr*np.cos(a),C_[1]+rr*np.sin(a)))
            cur=[e[0],e[1]]
    if pts: subs.append(pts)
    return subs
def fixarcs(d):  # split packed arc flags such as "0 0 12.55 6.85" -> "0 0 1 2.55 6.85"
    def f(m):
        n=re.findall(r'-?(?:\d+\.\d+|\.\d+|\d+)',m.group(2)); o=[]; k=0; s=m.group(2)
        out=''; pos=0; res=[]
        while pos<len(s):
            vals=[]
            for j in range(7):
                mm=re.compile(r'[\s,]*([01])' if j in(3,4) else r'[\s,]*(-?(?:\d+\.\d+|\.\d+|\d+))').match(s,pos)
                if not mm: break
                vals.append(mm.group(1)); pos=mm.end()
            if len(vals)<7: break
            res+=vals
        return m.group(1)+' '.join(res)+' '
    return re.sub(r'([aA])([^a-zA-Z]*)',f,d)
SH={k:path(fixarcs(v)) for k,v in G24.items()}
def mask(k,n,pad=.08):
    s=4; im=Image.new('L',(n*s,n*s)); d=ImageDraw.Draw(im); q=n*s*(1-2*pad)/24; o=n*s*pad
    for p in SH[k]: d.polygon([(x*q+o,y*q+o) for x,y in p],fill=255)
    return np.asarray(im.resize((n,n),Image.LANCZOS)).astype(float)/255
if want('shapes'):
    Image.fromarray((np.hstack([mask(k,200) for k in'prnbqk'])*255).astype('uint8')).save('/tmp/shapes.png'); json.dump({k:[[list(map(lambda c:round(float(c),2),p)) for p in s] for s in v] for k,v in SH.items()},open('/tmp/shapes.json','w'))
if want('night'):
    H=W=2048; r=np.random.default_rng(11); y,x=np.mgrid[0:H,0:W]/H
    u=(x-.5)*np.cos(.62)+(y-.5)*np.sin(.62); v=-(x-.5)*np.sin(.62)+(y-.5)*np.cos(.62)
    f=fbm(H,W,520,r,7,.55); f2=fbm(H,W,260,r,7,.6); f3=fbm(H,W,700,r,5,.5)
    v2=v+.045*f; band=np.exp(-(v2/.155)**2)*(.75+.35*np.clip(.5+.4*f3,0,2)); core=np.exp(-(v2/.06)**2)*np.exp(-((u-.08)/.42)**2)
    dust=.72*ss(.05,1.15,.42*f2+.22*fbm(H,W,120,np.random.default_rng(77),6,.6)+.95*np.exp(-((v2+.012)/.030)**2)-.22)
    base=np.array([.042,.070,.144])*(1+.10*f3)[...,None]; mw=band*(1-.62*dust)
    col=base+mw[...,None]*np.array([.098,.130,.208])+ (core*(1-.75*dust))[...,None]*np.array([.085,.070,.080])+np.clip(f,0,3)[...,None]*band[...,None]*np.array([.010,.004,.020])
    st=np.zeros((H,W,3)); n=9000; p=r.uniform(0,1,(n*3,2)); den=.25+1.5*np.exp(-((-(p[:,0]-.5)*np.sin(.62)+(p[:,1]-.5)*np.cos(.62))/.16)**2); p=p[r.uniform(0,1.75,len(p))<den][:n]
    b=.03+.20*r.pareto(1.7,len(p)).clip(0,3); tint=np.array([[.78,.88,1],[1,.94,.86],[.92,.95,1]])[r.integers(0,3,len(p))]
    for (px,py),bb,tt in zip(p,b,tint):
        X,Y=px*(W-3)+1,py*(H-3)+1; ix,iy=int(X),int(Y); fx,fy=X-ix,Y-iy
        for dx,dy,w in((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)): st[iy+dy,ix+dx]+=tt*bb*w*1.5
    st=st+1.1*np.dstack([G(st[...,k],1.1) for k in range(3)])
    save('night',col+st+r.normal(0,.0045,(H,W,1)),q=84)
def cloudlit(D,r,k=1.0):   # light from the upper left, thin edges glow, thick parts go dark
    L=.35*G(D,7)+.65*G(D,20); sh=np.clip(.5+((L-np.roll(np.roll(L,-26,0),-20,1))*-1.25),0,1.2); thick=ss(.2,1.3,G(D,18))
    return np.clip(.50+.50*sh*(1-.35*thick)+.20*(1-thick),0,1.3)*k
CC=np.array([.44,.52,.69])
def cloud(n,h,w,seed,shape,th=.0,flat=1.0):
    r=np.random.default_rng(seed); y,x=np.mgrid[0:h,0:w]; f=fbm(h,w,w*.22,r,7,.54); wx=fbm(h,w,w*.16,r,4)*w*.02; wy=fbm(h,w,w*.16,r,4)*w*.02; f=warp(f,wx,wy)
    D=np.clip(shape*1.25+.55*f-.72-th,0,2.2); ed=ss(0,.10,np.minimum(np.minimum(x,w-1-x)/w,np.minimum(y,h-1-y)/h)); D*=ed
    D=.75*G(D,2.2)+.25*D; A=1-np.exp(-1.15*D); I=cloudlit(D,r); save(n,I[...,None]*CC,A*.74,q=70,aq=72)
if want('clouds'):
    for i,(h,w,s) in enumerate([(420,1400,3),(380,1200,8),(520,1500,15),(300,1100,21)]):
        y,x=np.mgrid[0:h,0:w]; u=x/w*2-1; v=y/h*2-1; r=np.random.default_rng(s+100)
        sh=np.exp(-(u/.62)**2-(v/.42)**2)+.5*np.exp(-((u-.35)/.3)**2-((v+.1)/.25)**2)+.45*np.exp(-((u+.4)/.32)**2-((v-.12)/.22)**2); cloud(f'cloud{i}',h,w,s,sh)
if want('morph'):
    for k,seed in(('n',31),('q',47)):
        n=760; r=np.random.default_rng(seed); y,x=np.mgrid[0:n,0:n]; u=x/n*2-1; v=y/n*2-1; f=fbm(n,n,170,r,7,.56); fine=fbm(n,n,60,r,6,.6)
        blob=np.exp(-((u+.05)/.62)**2-((v-.05)/.36)**2)+.5*np.exp(-((u-.4)/.32)**2-((v+.15)/.24)**2)
        M=mask(k,n,.13); d=.6*G(M,8)+.4*G(M,22); wx,wy=G(f,4)*7,G(np.roll(f,99,0),4)*7
        for j in range(6):
            t=j/5*.86; S=warp(d,wx*(1+3*(1-t)),wy*(1+3*(1-t))); amp=.55*(1-t)+.42*t
            D=np.clip((1-t)**1.3*(blob*1.25-.72)+ (t**.8)*(S*1.75-.66)+amp*f*(.55+.45*(1-t))+.30*t*fine,0,2.0); D*=ss(0,.09,np.minimum(np.minimum(x,n-1-x),np.minimum(y,n-1-y))/n)
            D=.8*G(D,2.6)+.2*D; save(f'cloud_{k}{j}',cloudlit(D,r,1+.18*t)[...,None]*CC,(1-np.exp(-1.35*D))*.8,q=66,aq=70)
if want('glow'):
    n=300; r=np.random.default_rng(5); W=np.zeros((2*n,6*n,4))
    for i,k in enumerate('prnbqk'):
        M=mask(k,n,.10); f=fbm(n,n,70,r,5,.6); inn=G(M,3.2)*M; edge=np.clip(G(M,2.5)-G(M,7),0,1); a=np.clip(G(M,4.5)*(.62+.24*f)+.25*G(M,14),0,1)
        W[:n,i*n:i*n+n,:3]=np.array([.86,.88,1.0])*(.80+.12*f)[...,None]; W[:n,i*n:i*n+n,3]=a*.62
        e2=np.clip(G(M,10)-G(M,3)*.9,0,1)
        A=np.clip(G(M,3)*(.86+.08*f),0,1); W[n:,i*n:i*n+n,:3]=np.array([.012,.020,.050]); W[n:,i*n:i*n+n,3]=A*.80
    save('glow',W[...,:3],W[...,3],q=78,aq=84)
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
