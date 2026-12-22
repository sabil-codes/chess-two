# The night of the homecoming scene: ink, airglow and the Milky Way as it looks far from a city (far stars by the thousand,
# thin dark rifts, a warm middle). No clouds. night.py <dir> [preview.png]
import numpy as np,sys
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates
N=2048; OUT=sys.argv[1]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noise(cell,r):
    g=r.standard_normal((int(N/cell)+4,)*2); y=np.arange(N)/cell+1; return map_coordinates(g,np.meshgrid(y,y,indexing='ij'),order=3,mode='reflect')
def fbm(cell,seed,o=8,gain=.5):
    r=np.random.default_rng(seed); s=0;a=1;t=0
    for k in range(o):
        c=cell/2**k
        if c<1.6: break
        s=s+a*noise(c,r); t+=a*a; a*=gain
    return s/np.sqrt(t)
def ridged(cell,seed,o=7,gain=.55):
    r=np.random.default_rng(seed); s=0;a=1;t=0;w=1
    for k in range(o):
        c=cell/2**k
        if c<1.6: break
        n=np.clip(1-np.abs(noise(c,r))*1.25,0,1)**2; s=s+a*n*w; w=np.clip(n*1.6,0,1); t+=a; a*=gain
    return s/t
y,x=np.mgrid[0:N,0:N]/N-.5; A=.62
wx,wy=fbm(620,1,6)*.030,fbm(620,2,6)*.030; fx,fy=fbm(150,3,6)*.010,fbm(150,4,6)*.010
X,Y=x+wx+fx,y+wy+fy
u0=x*np.cos(A)+y*np.sin(A); v0=-x*np.sin(A)+y*np.cos(A)
u=X*np.cos(A)+Y*np.sin(A); v=-X*np.sin(A)+Y*np.cos(A)
wid=.085+.055*np.exp(-((u-.06)/.22)**2)
halo=np.exp(-np.abs(v0/.21)**1.7); band=np.exp(-np.abs(v/wid)**1.9); core=np.exp(-(v/.075)**2-((u-.06)/.20)**2)
cl=np.clip(.78+.17*fbm(230,5,8,.58)+.07*fbm(50,6,6,.6),.3,1.6)
# the rift: a dark river down the middle that splits, with threads running off it
c1=-.012+.020*np.sin(u*9+.6)+.012*fbm(300,7,5); riv=np.exp(-np.abs((v-c1)/(.020+.012*np.clip(fbm(260,8,5),-1,1.5)))**1.8)
th=ridged(330,9)*ss(.13,.0,np.abs(v+.005)); th2=ridged(120,10)
D=.36*riv*np.clip(.55+.75*fbm(120,11,7,.62),0,1.7)+1.0*np.clip(th-.36,0,1)+.45*np.clip(th2-.36,0,1)*band
T=np.exp(-.72*np.clip(D,0,3)[...,None]*np.array([.86,1.0,1.16]))      # dust takes the blue first
base=np.array([.027,.046,.104])*(1+.16*fbm(900,12,4))[...,None]+np.array([.010,.030,.036])*(.5+.5*np.clip(fbm(1100,13,3),-1,1))[...,None]*.55
light=halo[...,None]*np.array([.036,.058,.110])+(band*cl)[...,None]*np.array([.150,.182,.268])+(core*cl)[...,None]*np.array([.245,.195,.165])
neb=np.zeros((N,N,3))
for (uu,vv,s,c) in((-.17,.035,.018,(.085,.028,.055)),(.20,-.045,.013,(.075,.026,.045)),(-.33,-.03,.016,(.03,.045,.09)),(.01,.058,.010,(.07,.03,.05))):
    d=np.exp(-(((u-uu)/s)**2+((v-vv)/(s*.8))**2)); neb+=(d*np.clip(.7+.6*fbm(50,int(900+uu*100),5),0,2))[...,None]*np.array(c)
col=base+(light+neb)*T
# far stars, thousands of them, thicker where the band is and thinner behind the dust
r=np.random.default_rng(21); dens=(.16+.30*halo+1.35*band*cl+.9*core)*(.18+.82*T[...,1]); lam=dens*.120; k=r.poisson(lam); I=np.zeros((N,N,3)); yy,xx=np.nonzero(k)
b=.020*(r.pareto(1.55,len(yy))+.5); b=np.clip(b,0,.55); t=r.normal(0,1,len(yy)); tint=np.stack([1+.16*t,1+.02*t,1-.16*t],1); I[yy,xx]=b[:,None]*tint*2.3
I=.55*I+1.5*np.dstack([G(I[...,c],.75) for c in range(3)]); I+=1.0*np.dstack([G(I[...,c],5) for c in range(3)])
col=col*.92+I; col=col/(1+.35*col); 
if len(sys.argv)>2: Image.fromarray((np.clip(col[::2,::2]*1.0,0,1)*255).astype('uint8')).save(sys.argv[2])
q=np.clip(col,0,1)*255+r.uniform(-.5,.5,col.shape); Image.fromarray(q.round().clip(0,255).astype('uint8')).save(OUT+'/night.webp',quality=82,method=6)
