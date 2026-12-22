# The music and the sounds of the origins film, written for it second by second. Every sound is made here in code: no recordings, no samples.
# Two tunes. Vidhan's: four even notes, D A D A, always on the beat. Anant's: one bowed line that slides and stops where it likes. They are heard apart
# until the last scene, where they turn out to fit together. The night the door is left open it is Vidhan's tune that plays: that is the only answer the film gives.
# Everything stays low and round (asked for: nothing high or shrill): plucked strings D2 to D4, a bowed voice around D3, skin drums, a drone, low strings.
# music.py <film.js> <out folder>    writes music.wav (then: ffmpeg -i music.wav -b:a 128k music.mp3)
import numpy as np, sys, os, json, subprocess, wave
from scipy.signal import butter, sosfilt, fftconvolve
FILM,OUT=sys.argv[1:3]; SR=44100; F=json.loads(subprocess.check_output(['node','-e','const f=require(process.argv[1]);console.log(JSON.stringify({d:f.DUR,l:f.LINES}))',os.path.abspath(FILM)])); DUR=F['d']; N=int(SR*DUR); rng=np.random.default_rng(12)
lp=lambda x,f,o=2: sosfilt(butter(o,f,'low',fs=SR,output='sos'),x,axis=0)
hp=lambda x,f,o=2: sosfilt(butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
bp=lambda x,a,b,o=2: hp(lp(x,b,o),a,o)
P={n:i for i,n in enumerate(['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'])}
def M(s): return P[s[:-1]]+12*(int(s[-1])+1)
hz=lambda m: 440*2**((m-69)/12)
dry=np.zeros((N+SR*12,2)); wet=np.zeros((N+SR*12,2))
def put(t,x,g=1,pan=0,send=.35):
    a=max(0,int(t*SR)); x=x[:len(dry)-a]; y=np.column_stack([x*(1-max(0,pan)),x*(1+min(0,pan))])*g; dry[a:a+len(y)]+=y; wet[a:a+len(y)]+=y*send
_c={}
def string(m,dur,buzz=0,bright=1,bend=0,bt=.12):   # a plucked gut string, twice, a hair apart. buzz: how slowly its upper notes open, as on a tanpura
    k=(round(m,3),dur,buzz,bright,bend,bt)
    if k in _c: return _c[k]
    n=int(dur*SR); T=np.arange(n)/SR; f0=hz(m); x=np.zeros(n); top=1500+900*bright; b=bend*np.exp(-T/bt)
    for d in(-.018,.021):
        ph=2*np.pi*np.cumsum(f0*2**((b+d)/12))/SR
        for h in range(1,40):
            if h*f0>top: break
            a=abs(np.sin(np.pi*h*.17))/h**(1.05 if buzz else 1.25)*np.exp(-(h*f0/top)**2*1.6); tau=(2.6 if buzz else 1.35)*(98/f0)**.35/(1+.055*h**1.25)
            e=np.exp(-T/tau)
            if buzz: td=.05+.55*buzz/np.sqrt(h); e=e*(1-np.exp(-T/td))*1.5+.35*np.exp(-T/tau)*(h<3)
            x+=a*e*np.sin(h*np.sqrt(1+.00006*h*h)*ph+h)
    at=int(.004*SR); x[:at]*=np.linspace(0,1,at); r=int(.12*SR); x[-r:]*=np.linspace(1,0,r); x=x+.35*bp(x,150,420,1); x=x/np.abs(x).max(); _c[k]=x; return x
def pluck(t,s,v=.5,dur=3.2,pan=0,bend=0,send=.4): m=M(s) if isinstance(s,str) else s; put(t+rng.normal(0,.006),string(m,dur,0,v,bend)+0,v**1.3*.30,pan,send)
def drone(t0,t1,v=.5,notes=('A2','D3','D3','D2'),step=1.12):   # the four strings of the drone, over and over
    t=t0; i=0
    while t<t1: k=min(1,(t-t0)/3+.35)*min(1,max(.25,(t1-t)/3)); put(t+rng.normal(0,.015),string(M(notes[i%4]),6.5,.8,.5),v*k*.085,(-.25,.1,.25,0)[i%4],.5); t+=step*(1.25 if i%4==3 else 1); i+=1
def dum(t,v=.6,f=66):
    n=int(1.1*SR); T=np.arange(n)/SR; ph=2*np.pi*np.cumsum(f*(1+.55*np.exp(-T/.035)))/SR; x=np.sin(ph)*np.exp(-T/.30)+.35*np.sin(1.59*ph)*np.exp(-T/.10); x+=lp(rng.normal(0,1,n),320)*np.exp(-T/.018)*1.6; x[:60]*=np.linspace(0,1,60); put(t+rng.normal(0,.004),x,v*.36,0,.30)
def tak(t,v=.5,f=178,pan=.15):
    n=int(.35*SR); T=np.arange(n)/SR; x=np.sin(2*np.pi*f*T)*np.exp(-T/.050)+.5*np.sin(2*np.pi*f*1.51*T)*np.exp(-T/.032)+lp(rng.normal(0,1,n),1300)*np.exp(-T/.012)*.8; x[:40]*=np.linspace(0,1,40); put(t+rng.normal(0,.004),x,v*.15,pan,.35)
def bow(notes,v=.5,pan=-.12,send=.55,rel=.7):   # one breath: [(second, note), ... (second, None)]. It slides from note to note
    t0=notes[0][0]; t1=notes[-1][0]+rel; n=int((t1-t0)*SR); T=np.arange(n)/SR; p=np.full(n,float(M(notes[0][1])))
    for (a,s) in notes[1:]:
        if s: k=np.clip((T-(a-t0)+.10)/.26,0,1); k=k*k*(3-2*k); p=p*(1-k)+M(s)*k
    age=np.clip((T-.35)/.6,0,1); p=p+.16*age*np.sin(2*np.pi*(4.6*T+.12*np.sin(2*np.pi*.4*T)))+lp(rng.normal(0,1,n),3)*.5; f=hz(p); ph=2*np.pi*np.cumsum(f)/SR; x=np.zeros(n)
    form=lambda q: .25+np.exp(-((q-430)/210)**2)+.75*np.exp(-((q-880)/260)**2)+.25*np.exp(-((q-1500)/400)**2)
    for h in range(1,16): fh=f*h; x+=form(fh)*np.exp(-(fh/2300)**4)/h**.85*np.sin(h*ph+h*h)
    e=np.minimum(1,T/.28)**1.5*np.clip((t1-t0-T)/rel,0,1)**1.3; e*=.82+.18*np.sin(2*np.pi*.23*T+1); x=x*e+bp(rng.normal(0,1,n),500,1500)*e*.05; put(t0,x/3.0,v*.20,pan,send)
def low(t0,t1,notes,v,shape=1.2):   # a few low strings together
    n=int((t1-t0)*SR); T=np.arange(n)/SR; e=np.sin(np.pi*np.arange(n)/n)**shape; L=np.zeros(n); R=np.zeros(n)
    for s in notes:
        for c in range(4):
            f=hz(M(s)+rng.normal(0,.07)); w=2*np.pi*np.cumsum(f*(1+.0022*np.sin(2*np.pi*(4.2+.5*c)*T+c*1.7)))/SR; x=sum(np.sin(h*w+c*h)/h**1.35*np.exp(-(h*f/1000)**2) for h in range(1,10)); L+=x*(1 if c%2 else .55); R+=x*(.55 if c%2 else 1)
    k=v*.040; a=int(t0*SR); y=np.column_stack([L*e,R*e])*k; dry[a:a+n]+=y; wet[a:a+n]+=y*.6
def air(t0,t1,a,b,v,sway=.25,rise=1.0,send=.2,pan=0):   # wind, water, rain, sand
    n=int((t1-t0)*SR); T=np.arange(n)/SR; x=bp(rng.normal(0,1,n+SR),a,b)[SR:]; x/=x.std(); g=np.interp(T,np.arange(0,t1-t0+1,1/ max(.2,sway*2)),rng.uniform(.45,1,len(np.arange(0,t1-t0+1,1/max(.2,sway*2))))); e=np.minimum(1,T/rise)*np.clip((t1-t0-T)/rise,0,1); put(t0,x*g*e,v*.05,pan,send)
def tock(t,v=.5,f=300,pan=0):   # a chessman set down on wood
    n=int(.22*SR); T=np.arange(n)/SR; x=np.sin(2*np.pi*f*T)*np.exp(-T/.026)+.6*np.sin(2*np.pi*f*2.32*T)*np.exp(-T/.014)+.5*np.sin(2*np.pi*f*.52*T)*np.exp(-T/.045)+lp(rng.normal(0,1,n),1600)*np.exp(-T/.005)*.5; x[:20]*=np.linspace(0,1,20); put(t,x,v*.16,pan,.30)
def glide(t0,d,v=.5,stop=True):   # and one that slides: thrown, then slowed by the wood
    n=int(d*SR); T=np.arange(n)/SR; k=(1-T/d)**1.6; x=bp(rng.normal(0,1,n),170,720); x/=x.std(); y=bp(rng.normal(0,1,n),110,260); y/=y.std(); put(t0,(x*k**1.2+y*k**.6*.8)*np.minimum(1,T/.03),v*.030,0,.25)
    if stop: tock(t0+d*.80,v*.35,260)
seq=lambda t0,step,s,v,dur=2.6,pan=.12,acc=(1,.72,.85,.72): [pluck(t0+i*step,w,v*acc[i%len(acc)],dur,pan) for i,w in enumerate(s.split()) if w!='-']

# ---- the title and the army
drone(.6,20.5,.62); low(2.6,9.5,('D2','A2'),.55); low(7.5,14.5,('D2','A2','D3','F3'),.75); air(2.8,13.6,90,420,.75,.3,1.5)
for i in range(10): t=4.2+i*.98; dum(t,.40+.025*i,60); (i%2 and dum(t+.49,.24+.015*i,64)); tak(t+.735,.16+.01*i,150,-.2)
seq(4.2,.98,'D3 - A2 - C3 Bb2 A2 -',.42,3.5)
for i in range(38): put(3.4+i*.245+rng.normal(0,.03),lp(rng.normal(0,1,2600),420)*np.exp(-np.arange(2600)/700),.045*min(1,i/9)*min(1,(38-i)/8),rng.uniform(-.4,.4),.3)
# ---- the throne
low(12.8,20.6,('D2','A2','D3'),.95); low(15.5,20.6,('F3','A3'),.45); dum(13.1,.62,56); dum(16.4,.36,56); seq(13.4,1.12,'D3 F3 E3 D3 A2 D3',.40,3.6)
# ---- three boards, three sets of rules: the same tune in three scales that do not agree
for j,s in enumerate(('D3 F#3 A3 G3 F#3 E3 F#3 D3','D3 Eb3 G3 F3 Eb3 D3 C3 D3','D3 E3 Ab3 F#3 E3 F#3 D3 A2')): t=20+j*2.4; seq(t,.3,s,.52,1.6,(-.2,.2,0)[j]); dum(t,.44,70); [tak(t+.3*q,.26 if q%2 else .34,(178,200,160)[j]) for q in(2,3,5,6,7)]; tock(t+1.02,.5,(300,260,340)[j])
# ---- the quarrel: everybody drums, nobody listens
for i in range(17):
    t=27.2+i*.6; q=i%4; (q in(0,2) and dum(t,.36,72)); tak(t+.30,.30); (q==3 and [tak(t+.15*z,.26,200) for z in(1,3)]); (i>9 and tak(t+.45,.24,150,-.2))
seq(27.2,.6,'D3 - Eb3 D3 - C3 - Eb3 D3 - F3 Eb3 D3 - - -',.36,1.4); low(32.5,37.8,('D2','Eb2'),.45); tock(33.0,.8,240); [tock(33.2+.13*i+rng.uniform(0,.06),.42,rng.uniform(230,340),rng.uniform(-.3,.3)) for i in range(6)]
# ---- two brothers. his tune: four even notes. the other's: one long one
drone(37.8,54,.50); low(37.8,46.4,('D2','A2'),.45); pluck(38.0,'D3',.45,4); pluck(40.2,'A2',.38,4); bow([(41.4,'F3'),(43.0,'E3'),(44.6,None)],.32)
seq(46.0,.45,'D3 A3 D3 A3 D3 A3 D3 A3',.50,1.8,.2); [tock(46.0+.9*i,.40,330,.2) for i in range(4)]
bow([(49.7,'A3'),(50.9,'Bb3'),(51.5,'A3'),(52.3,'G3'),(53.0,'F3'),(54.0,None)],.62)
# ---- before the king: the floor goes out from under it
low(53.6,64.2,('D2','D3','Eb2'),.85); low(57.2,64,('Ab2',),.45); dum(53.9,.55,52); dum(57.5,.66,50); dum(61.4,.66,48); dum(63.5,.30,46)
# ---- sixty-four squares
low(64.4,74,('D2','A2','D3'),.45); seq(64.6,.464,'D3 A3 D3 A3 D3 A3 D3 A3 F3 A3 F3 A3 G3 A3 E3 A3 D3 A3',.46,1.7,.18)
for i in range(8): tock(64.9+.464*i,.42,300+12*(i%2),.15*(-1)**i)
for i in range(16): tock(69.2+.055*i+rng.uniform(0,.02),.16,rng.uniform(260,360),rng.uniform(-.3,.3)); tock(69.5+.055*i,.13,rng.uniform(240,330),rng.uniform(-.3,.3))
tock(70.6,.6,250); pluck(72.6,'D3',.42,4)
# ---- nothing at all
air(73.4,85.6,140,620,.62,.35,1.6,.2); drone(74,86,.46,('A2','D3','E3','D2')); bow([(74.4,'D3'),(75.3,'E3'),(76.2,'F#3'),(78.0,None)],.40); bow([(78.6,'A3'),(80.0,'B3'),(80.8,'A3'),(82.2,'F#3'),(83.4,'E3'),(85.0,None)],.62); glide(80.2,3.1,1.1); low(77,86,('D2','A2','F#3'),.40)
# ---- the two games on the carpet
[tock(85.9+.3*i+.15,.55,290) for i in range(3)]; tock(87.95,.6,260); [tock(88.7+.3*i+.15,.55,300) for i in range(3)]; seq(85.6,.6,'D3 A3 D3 A3 D3 A3 D3 -',.40,2,.2); low(85.2,96,('D2','A2'),.45); low(90.6,96.2,('Eb2',),.35); pluck(90.4,'D3',.36,4); pluck(93.9,'A2',.30,4)
low(95.4,103.2,('D2','A2'),.55); bow([(98.2,'F3'),(98.9,'E3'),(99.7,None)],.30); low(99.6,103.6,('Eb2','D2','Ab2'),.95,1.0); dum(100.0,.44,50); dum(102.5,.80,46)
# ---- the cell. then the door, and the four even notes, very quiet
air(103.6,118.4,80,300,.45,.2,2,.3); bow([(104.4,'D3'),(106.2,'Eb3'),(107.4,'D3'),(109.4,None)],.34); low(103.8,111,('D2',),.55)
low(110.2,118.6,('D2','A2','F#3'),.62); n=int(1.6*SR); T=np.arange(n)/SR; put(110.35,(bp(rng.normal(0,1,n),90,260)*np.sin(np.pi*T/1.6)**2),.26,.1,.4); tock(110.3,.7,180)
for i,(s,v) in enumerate((('D3',.40),('A3',.34),('D3',.34),('A3',.28))): pluck(112.4+i*.95,s,v,4.5,.2,0,.6)
pluck(116.9,'D3',.26,4,.2,0,.6)
# ---- he runs
for i in range(14):
    t=118.2+i*.31; k=min(1,.35+i*.08)*min(1,(15-i)/5); dum(t,.34*k,74); tak(t+.155,.22*k,165); put(t+.02,lp(rng.normal(0,1,1800),600)*np.exp(-np.arange(1800)/420),.12*k,-.3+.05*i,.3)
seq(118.2,.31,'D3 D3 A2 D3 F3 D3 A2 D3 G3 D3 A2 D3 A3 G3 F3 D3',.46,1.2); low(118,125,('D2','A2'),.65); bow([(121.2,'A3'),(122.6,'C4'),(123.3,'A3'),(124.6,None)],.46)
# ---- fifty years: three beats to a bar. both tunes nearly meet, but one of them is somewhere else
b=.683; t0=124.6; drone(124.4,142.6,.42)
for i,(r,f,th) in enumerate((('D2','A2','F3'),('Bb2','F3','D3'),('C3','G3','E3'),('D2','A2','F3'),('G2','D3','Bb3'),('F2','C3','A3'),('C3','G3','E3'),('D2','A2','F#3'))): t=t0+i*3*b; pluck(t,r,.46,3.6,-.1); pluck(t+b,f,.32,2.6,.1); pluck(t+2*b,th,.34,2.6,.15); dum(t,.24,64); tak(t+2*b,.13); low(t-.4,t+3*b+.7,(r,f),.34)
bow([(126.6,'A3'),(128.0,'Bb3'),(128.7,'A3'),(130.0,'G3'),(131.2,'E3'),(132.0,None)],.52); bow([(132.7,'F3'),(134.0,'A3'),(135.2,'C4'),(136.2,'Bb3'),(137.2,'A3'),(138.0,None)],.56); bow([(138.6,'G3'),(139.6,'A3'),(140.6,'F#3'),(142.0,None)],.52)
air(129.2,133.6,120,520,.60,.8,.5); air(133.2,137.6,420,1700,.42,.6,.5); air(137.2,142.2,90,380,.55,.3,.6)
for a in(125.3,130.1,134.2,138.3): glide(a,1.7,.8)
# ---- the palace: his four notes, and a gap where the answer should be
for i in range(3): t=142.6+i*2.7; [pluck(t+.45*j,s,.42-.05*i,3.0,.2,0,.7) for j,s in enumerate(('D3','A3','D3'))]
low(142,151,('D2','A2'),.42); low(146,151.4,('Bb2',),.32)
# ---- the lamp goes out
pluck(150.9,'D3',.34,4,0,0,.7); bow([(151.2,'A3'),(152.0,'G3'),(152.7,'F3'),(153.1,None)],.34,rel=.35); air(154.0,162.0,130,760,.85,.4,2.2,.35); low(153.4,160.4,('D2',),.50); dum(153.05,.26,48)
# ---- somebody brushes the sand away
for i in range(6): n=int(.52*SR); T=np.arange(n)/SR; put(159.45+.62*i,bp(rng.normal(0,1,n),260,1150)*np.sin(np.pi*T/.52)**1.5,.13,(-.3 if i%2 else .3),.2)
drone(160.4,175.4,.44); seq(160.6,.82,'D3 A2 D3 E3 F#3 A3',.40,3.2,.05,(1,)); low(161,170.6,('D2','A2','F#3'),.42); air(166,175,80,260,.30,.3,1); pluck(169.3,'A3',.36,3); pluck(170.0,'D3',.40,3); tock(172.55,.5,280); seq(173.9,.333,'A2 D3 -',.4,1.4)
# ---- every secret society in the world: two seconds to a picture, three beats
b=2/3; t0=174.5
for i in range(8):
    t=t0+i*2; k=min(1,.55+i*.075); dum(t,.62*k,66); dum(t+1.5*b,.36*k,70); dum(t+2*b,.44*k,66); [tak(t+q*b,.34*k,(178,150)[i%2],.2) for q in(.5,1,2.5)]; (i>3 and [tak(t+q*b,.22*k,205,-.25) for q in(.25,.75,1.75,2.25,2.75)])
    r,s=(('D2','D3 A3 D3 F3 A3 F3'),('Bb2','D3 Bb3 D3 F3 Bb3 F3'),('C3','E3 G3 E3 C3 G3 E3'),('D2','D3 A3 D3 F3 A3 F3'),('G2','D3 Bb3 D3 G3 Bb3 G3'),('F2','C3 A3 C3 F3 A3 F3'),('E2','E3 G3 Bb3 G3 E3 G3'),('A2','E3 A3 C#4 A3 E3 C#4'))[i]; s=s.replace('C#4','A3') ; seq(t,b/2,s,.52*k,1.3,.15,(1,.7,.8,.75,.85,.7)); low(t-.3,t+2.5,(r,)+(('A2',) if i==0 else ()),.75*k); pluck(t,r,.55*k,2.4,-.1)
bow([(182.5,'A3'),(184.5,'Bb3'),(186.5,'C4'),(188.5,'D4'),(189.5,'C4'),(190.35,None)],.62,rel=.3)
dum(190.5,.85,54); pluck(190.5,'D2',.6,4.5); glide(191.05,3.0,1.2,False); bow([(191.2,'A3'),(192.4,'B3'),(193.2,'A3'),(194.2,'F#3'),(195.4,None)],.50)
# ---- the realm without an edge
drone(194.6,217.6,.46,('A2','D3','E3','D2')); low(195,206,('D2','A2','E3','F#3'),.80); low(199.5,207.5,('D3','A3','B3'),.50); low(204,212,('G2','D3','B3'),.55); low(209.6,218,('D2','A2','D3','F#3'),.62)
for i in range(16): t=196.4+i*.52; pluck(t,('D3','A3','E3','B3','F#3','A3','D3','A3')[i%8],.24+.12*np.sin(np.pi*i/16),2.6,.3*np.sin(i*1.7),0,.7)
for i in range(4): dum(196.4+i*2.08,.22,60)
# ---- one board, two brothers: his four even notes, and the long line that was missing from them
b=.60
for i,s in enumerate(('D3 A3 D3 A3','D3 B3 D3 B3','D3 A3 D3 A3','E3 A3 E3 A3')): seq(206.0+i*4*b,b,s,.40,3.0,.25)
bow([(206.3,'F#3'),(207.8,'G3'),(208.9,'F#3'),(210.0,'E3'),(211.0,None)],.54); glide(211.4,2.0,.9); bow([(211.5,'A3'),(212.7,'B3'),(213.6,'A3'),(214.2,None)],.50); bow([(215.6,'F#3'),(216.6,'E3'),(217.6,'D3'),(220.2,None)],.52,rel=1.4)
pluck(215.8,'D2',.42,5); pluck(215.9,'A2',.34,5); pluck(217.7,'D3',.36,5); pluck(218.3,'A3',.28,5,.2); pluck(218.9,'F#3',.26,5,-.2); pluck(219.9,'D2',.30,5); air(205,216,100,420,.30,.3,2)
# ---- the room, the balance, and a little less of everything while somebody speaks
h=int(3.4*SR); T=np.arange(h)/SR; ir=np.column_stack([lp(hp(rng.normal(0,1,h),110),2100)*np.exp(-T/.62)*(1-np.exp(-T/.012)) for _ in(0,1)]); ir/=np.sqrt((ir**2).sum(0)); R=np.column_stack([fftconvolve(wet[:,c],ir[:,c])[:len(dry)] for c in(0,1)]); x=(dry+R*.55)[:N]; x=hp(lp(x,5200,1),42); x=x*.55+1.6*bp(x,340,2600,1)
d=np.ones(N); T=np.arange(N)/SR
for l in F['l']: d*=1-.46*np.clip((T-l['t']+.25)/.30,0,1)*np.clip((l['t']+l['d']+.45-T)/.55,0,1)
x*=d[:,None]; e=np.sqrt(np.convolve((x**2).mean(1),np.ones(8820)/8820,'same')); x*=(1/np.maximum(1,(e/.115))**.45)[:,None]; x=x/np.percentile(np.abs(x),99.97)*.80; x=np.tanh(x*1.05)/1.05*.50; fade=np.clip((DUR-T)/3.0,0,1)[:,None]; x*=fade
with wave.open(OUT+'/music.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
sp=np.abs(np.fft.rfft(x[:,0]))**2; fr=np.fft.rfftfreq(N,1/SR); print('peak',round(float(np.abs(x).max()),3),'rms',round(float(np.sqrt((x**2).mean())),4),'share above 1 kHz',round(float(sp[fr>1000].sum()/sp.sum()),4),'above 2.5 kHz',round(float(sp[fr>2500].sum()/sp.sum()),5))
print('loudness each 10 s',[round(float(20*np.log10(np.sqrt((x[i*SR:(i+10)*SR]**2).mean())+1e-9)),1) for i in range(0,int(DUR),10)])
