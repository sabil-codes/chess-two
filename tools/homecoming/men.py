# Six chessmen carved out of numbers (signed distances), then sprinkled with stars: men.py <out.js> [out.npz]
# Each star: where it sits on the piece, which way the surface faces there, and how bright it is by itself. 1 = one square.
import numpy as np,sys,base64
from scipy.interpolate import CubicSpline, PchipInterpolator
N=3000; rng=np.random.default_rng(4)
smin=lambda a,b,k: np.minimum(a,b)-np.clip(k-np.abs(a-b),0,None)**2/(4*k)
smax=lambda a,b,k: -smin(-a,-b,k)
L=lambda *a: np.sqrt(sum(q*q for q in a))
def seg(px,py,P,closed):  # distance to a polyline and inside test
    P=np.asarray(P,float); A=P; B=np.roll(P,-1,0)
    if not closed: A=P[:-1]; B=P[1:]
    d=np.full(px.shape,9.); ins=np.zeros(px.shape,bool)
    for a,b in zip(A,B):
        e=b-a; t=np.clip(((px-a[0])*e[0]+(py-a[1])*e[1])/(e@e+1e-12),0,1); d=np.minimum(d,np.hypot(px-a[0]-t*e[0],py-a[1]-t*e[1]))
        if closed: c=(a[1]>py)!=(b[1]>py); xi=a[0]+(py-a[1])/(b[1]-a[1]+1e-12)*(b[0]-a[0]); ins^=c&(px<xi)
    return np.where(ins,-d,d) if closed else d
def smooth(P,n=140):
    P=np.asarray(P,float); Q=np.vstack([P,P[:1]]); t=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T)**.5)]; s=np.linspace(0,t[-1],n,endpoint=False); return np.stack([CubicSpline(t,Q[:,k],bc_type='periodic')(s) for k in(0,1)],1)
# the turned part, shared by all: a foot, a hollow, a slim stem that flares under a collar
def profile(pts): # (y, r) control points; repeated y makes a sharp edge
    return np.array([[-.6,0]]+[[r,y] for y,r in pts]+[[-.6,pts[-1][0]]])   # closed far behind the axis, so the axis is no surface
def lathe(P): return lambda x,y,z: seg(L(x,z),y,P,True)
def curve(keys): # keys: list of runs, each run a list of (y,r) joined smoothly; runs meet with a crease
    out=[]
    for run in keys:
        r=np.array(run,float)
        if len(r)<3: out+=[tuple(q) for q in r]; continue
        t=np.r_[0,np.cumsum(np.hypot(*np.diff(r,axis=0).T))]; s=np.linspace(0,t[-1],9*len(r)); a=PchipInterpolator(t,r[:,0])(s); b=PchipInterpolator(t,r[:,1])(s); out+=list(zip(a,b))
    return profile([(a,max(b,.001)) for a,b in out])
def base(R,h,neck,nr): # foot rings up to y=h, stem radius nr at y=neck
    return [[(0,R),(.03,R*1.02),(.07,R*.99)],[(.085,R*.92),(.13,R*.93),(.165,R*.80)],[(.175,R*.72),(.20,R*.71)],[(.21,R*.62),(.21+.10*neck,R*.40),(.21+.30*neck,nr*1.16),(neck*.72,nr*.96),(neck,nr*1.04)]]
men={}
def ball(cy,r): return lambda x,y,z: L(x,y-cy,z)-r
p=lathe(curve(base(.33,.4,.62,.112)+[[(.63,.20),(.655,.225),(.68,.20)],[(.685,.13),(.72,.12)]])); men['p']=(lambda x,y,z: smin(p(x,y,z),ball(.88,.185)(x,y,z),.03),1.08)
b0=lathe(curve(base(.36,.4,1.02,.108)+[[(1.03,.215),(1.055,.24),(1.08,.215)],[(1.085,.15),(1.10,.17),(1.125,.17),(1.14,.13)],[(1.15,.135),(1.24,.195),(1.36,.185),(1.50,.095),(1.565,.035)],[(1.57,.03),(1.585,.03)]]))
def bish(x,y,z):
    d=smin(b0(x,y,z),ball(1.625,.050)(x,y,z),.015); c,s=np.cos(.62),np.sin(.62); u=(x-.10)*c+(y-1.43)*s; v=-(x-.10)*s+(y-1.43)*c   # the cut in the mitre
    return smax(d,-np.maximum(np.abs(v)-.017,-(u+.045)),.012)
men['b']=(bish,1.68)
r0=lathe(curve(base(.37,.4,.80,.165)+[[(.81,.245),(.835,.265),(.86,.245)],[(.865,.20),(.92,.215),(.97,.27)],[(.98,.285),(1.19,.292)],[(1.19,.205)],[(1.085,.20)]]))
def rook(x,y,z):
    d=r0(x,y,z); a=np.arctan2(z,x); w=np.abs((a/(2*np.pi)*6+.5)%1-.5)/6*2*np.pi*L(x,z)-.040; return smax(d,-smax(w,-(y-1.085),.01),.012)
men['r']=(rook,1.20)
q0=lathe(curve(base(.39,.4,1.22,.112)+[[(1.23,.235),(1.258,.262),(1.285,.235)],[(1.29,.165),(1.31,.185),(1.335,.185),(1.35,.14)],[(1.36,.145),(1.50,.175),(1.63,.255),(1.69,.285)],[(1.70,.262),(1.66,.20),(1.70,.12),(1.745,.05)]]))
def queen(x,y,z):
    d=q0(x,y,z); a=np.arctan2(z,x); w=((a/(2*np.pi)*9)%1-.5)/9*2*np.pi*.28; d=smax(d,-(L(w,y-1.735,(L(x,z)-.27)*.5)-.058),.012); return smin(d,ball(1.795,.055)(x,y,z),.012)
men['q']=(queen,1.85)
k0=lathe(curve(base(.41,.4,1.34,.120)+[[(1.35,.25),(1.38,.278),(1.41,.25)],[(1.415,.175),(1.435,.195),(1.46,.195),(1.475,.15)],[(1.485,.155),(1.62,.18),(1.76,.235),(1.80,.245)],[(1.815,.232),(1.86,.17),(1.895,.07),(1.90,.05)]]))
def king(x,y,z):
    fl=lambda u,v:np.maximum(np.abs(u)-(.026+.35*np.clip(np.abs(v)-.02,0,.06)*.55),np.abs(v)-.105)   # a cross with arms that widen
    cr=np.maximum(np.minimum(fl(x,y-2.005),fl(y-2.012,x*1.22)),np.abs(z)-.030); return np.minimum(k0(x,y,z),cr)
men['k']=(king,2.12)
n0=lathe(curve(base(.37,.4,.30,.25)[:3]+[[(.21,.27),(.24,.285),(.27,.27)],[(.275,.25),(.30,.24)]]))
# the horse, seen from its right side: x forward, y up
H=smooth([(.215,.29),(.222,.38),(.165,.50),(.085,.62),(.075,.72),(.115,.775),(.185,.765),(.255,.735),(.315,.705),(.365,.715),(.405,.765),(.402,.825),(.365,.885),(.295,.965),(.225,1.055),(.165,1.135),(.125,1.185),(.085,1.215),(.075,1.325),(.030,1.245),(-.035,1.205),(-.125,1.140),(-.205,1.035),(-.262,.895),(-.285,.735),(-.275,.56),(-.262,.40),(-.255,.29)],260)
def knight(x,y,z):
    d=seg(x,y,H,True); az=np.abs(z)
    # how thick it is: broad at the foot of the neck, slim at the crest of the mane and at the muzzle, full at the cheek
    T=.235-.085*np.clip((y-.35)/.5,0,1); T=T+.030*np.exp(-((x-.10)/.11)**2-((y-.90)/.12)**2); T=T-.035*np.clip((x-.20)/.2,0,1)*np.clip((y-.6)/.1,0,1); T=T-.045*np.clip((-x-.05)/.2,0,1); T=T-.05*np.clip((y-1.12)/.12,0,1)
    r=np.clip(-d,0,None); q=np.clip(r/(.62*T+.02),0,1); w=T*np.sqrt(np.clip(1-(1-q)**2.3,0,1)); body=np.where(d<0,np.minimum(1,.8)*(az-w),L(np.clip(d,0,None),az))
    body=smax(body,-(L(x-.215,y-.965,(az-.150)*1.2)-.040),.03)                                     # the eye's hollow
    body=np.minimum(body,L(x-.213,y-.962,az-.106)-.026)                                             # the eye
    body=smax(body,-(L(x-.372,y-.808,az-.098)-.021),.015)                                            # the nostril
    m=seg(x,y,[(.40,.758),(.33,.762),(.265,.790)],False); body=smax(body,-(L(m,np.clip(.06-az,0,None))-.010),.012)       # the mouth
    ch=seg(x,y,smooth([(.12,.79),(.18,.83),(.19,.90),(.15,.97),(.08,.98),(.02,.92),(.03,.83)],50),True); body=body-.016*np.exp(-(ch/.028)**2)*(ch<.02)   # the cheek
    s=np.arctan2(y-.72,x+.02); mane=np.clip((-d<.135)*(x<.06)*(y>.42),0,1)*np.clip((.135+d)/.05,0,1); body=body+.013*mane*(np.cos((y*1.0-x*1.25)*46)*.5+.5)-.010*mane      # the mane, combed back
    ear=L((x-.070)*1.5,(y-1.235)*.62,az-.052)-.038; body=smin(body,ear,.02)
    return smin(n0(x,y,z),smax(body,-(y-.27),.01),.02)
men['n']=(knight,1.33)
def sample(f,h,n):
    e=.02; out=[]; tot=0
    while tot<n*7:
        q=rng.uniform([-.46,0,-.46],[.46,h+.02,.46],(300000,3)); d=f(*q.T); q=q[np.abs(d)<e]
        for _ in range(4):
            g=np.stack([f(*(q+o).T)-f(*(q-o).T) for o in np.eye(3)*.002],1)/.004; g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; q=q-g*f(*q.T)[:,None]
        ok=(np.abs(f(*q.T))<.002)&(q[:,1]>.004); q=q[ok]; g=g[ok]; out.append(np.hstack([q,g])); tot+=len(q)
    A=np.vstack(out); rng.shuffle(A); q,g=A[:,:3],A[:,3:]
    # edges and creases get more stars and brighter ones: how quickly the surface turns just around here
    c=np.zeros(len(q)); 
    for o in np.vstack([np.eye(3),-np.eye(3)])*.018:
        t=o-g*(g@o)[:,None]; a=q+t; ga=np.stack([f(*(a+w).T)-f(*(a-w).T) for w in np.eye(3)*.002],1)/.004; ga/=np.linalg.norm(ga,axis=1,keepdims=True)+1e-9; c=np.maximum(c,1-(ga*g).sum(1))
    c=np.clip(c/.55,0,1); w=.22+1.0*c
    # spread them evenly: keep a star only if no kept one is too close (closer allowed on edges)
    lo,hi=.004,.09
    for _ in range(14):
        R=(lo+hi)/2; keep=spread(q,R/np.sqrt(w))
        if len(keep)>n: lo=R
        else: hi=R
    keep=spread(q,lo/np.sqrt(w))[:n]; return q[keep],g[keep],c[keep]
def spread(q,rad):
    from scipy.spatial import cKDTree
    t=cKDTree(q); alive=np.ones(len(q),bool); nb=t.query_ball_point(q,rad,workers=4); keep=[]
    for i in range(len(q)):
        if alive[i]:
            keep.append(i); alive[nb[i]]=False
    return np.array(keep)
D=[]
for k in'prnbqk':
    f,h=men[k]; q,g,c=sample(f,h,N); print(k,len(q),'edge',round(float((c>.4).mean()),2),flush=True); o=rng.permutation(len(q)); D.append((q[o],g[o],c[o]))
buf=b''
for q,g,c in D: 
    assert len(q)==N; a=np.zeros((N,10),'u1'); a[:,:6]=(np.clip(q/2.5,-1,1)*32767).round().astype('<i2').view('u1').reshape(N,6); a[:,6:9]=(g*127).round().astype('i1').view('u1'); a[:,9]=(c*255).astype('u1'); buf+=a.tobytes()
open(sys.argv[1],'w').write("// site/homecoming/men.js: the six chessmen of the homecoming sky as stars. Made by tools/homecoming/men.py; do not edit.\n// "+str(N)+" stars for each of p r n b q k, 10 bytes a star: x y z (16 bit, 32767 = 2.5 squares), the way the surface faces (3 x 8 bit), how sharp the edge is there.\n;(function(r){ r.SqHomecomingMen = { n: "+str(N)+", data: '"+base64.b64encode(buf).decode()+"' }; if (typeof module === 'object' && module.exports) module.exports = r.SqHomecomingMen; })(typeof window !== 'undefined' ? window : globalThis);\n")
if len(sys.argv)>2: np.savez(sys.argv[2],**{k:np.hstack([q,g,c[:,None]]) for k,(q,g,c) in zip('prnbqk',D)})
