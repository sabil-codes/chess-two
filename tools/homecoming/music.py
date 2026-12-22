# The music and the voices of the homecoming scene. Written here for this scene: a slow piece for one soft piano, tied to
# the picture second by second. Piano: Salamander Grand Piano V3 by Alexander Holm (CC BY 3.0), its quietest recordings,
# played dark (nothing above about 2.5 kHz). Wind and the low strings are made in code.
# music.py <piano samples dir> <voice wav dir> <film.js> <out dir>
import numpy as np, sys, os, json, re, subprocess, glob
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly
PIANO,VOICE,FILM,OUT=sys.argv[1:5]; SR=44100; DUR=136.0; N=int(SR*DUR); rng=np.random.default_rng(8)
lp=lambda x,f,o=2: sosfilt(butter(o,f,'low',fs=SR,output='sos'),x,axis=0)
hp=lambda x,f,o=2: sosfilt(butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def dec(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ar',str(SR),'-ac','2','-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float)
NM={'C':0,'D#':3,'F#':6,'A':9}; samp={}
def sample(m,v):
    c=min(((12*(o+1)+s),n,o) for n,s in NM.items() for o in range(0,8) if abs(12*(o+1)+s-m)<=1); k=(c[0],v)
    if k not in samp: samp[k]=dec(f'{PIANO}/{v}/package/audio/{c[1]}{c[2]}v{v}.ogg')
    x=samp[k]; r=2**((m-c[0])/12); n=int(len(x)/r); i=np.arange(min(n,SR*12))*r; j=i.astype(int).clip(0,len(x)-2); f=(i-j)[:,None]; return x[j]*(1-f)+x[j+1]*f
P={n:i for i,n in enumerate(['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'])}
def M(s): return P[s[:-1]]+12*(int(s[-1])+1)
dry=np.zeros((N+SR*14,2))
def note(t,s,vel=.5,dur=6.0,late=.012):
    m=M(s); layer=1 if vel<.3 else 2 if vel<.45 else 3 if vel<.62 else 4 if vel<.8 else 5; x=sample(m,layer); x=x/ (np.abs(x[:SR]).max()+1e-9)*(vel**1.35)*.34
    a=int((t+rng.normal(0,late))*SR); a=max(0,a); n=min(len(x),int((dur+1.2)*SR)); x=x[:n].copy(); e=np.ones(n); r=int(1.2*SR); e[-r:]=np.cos(np.linspace(0,np.pi/2,r))**2; x*=e[:,None]
    f=1150+1900*vel+max(0,m-60)*20; x=lp(x,f); pan=np.clip((m-60)/60,-.35,.35); x*=[1-max(0,pan),1+min(0,pan)]; dry[a:a+n]+=x
def seq(t0,s,vel=.5):   # "0:F2 0:C3 .9:A3 ..." seconds from t0
    for w in s.split():
        q=w.split(':'); v=vel*(float(q[2]) if len(q)>2 else 1); note(t0+float(q[0]),q[1],v,float(q[3]) if len(q)>3 else 6.5)
# --- the sky, then the hill: a question with a lot of air around it
seq(3.0,"0:E4 1.5:C5:.85 3.3:B4:.9 5.0:G4:.75",.42)
seq(8.6,"0:F2:.9:9 .05:C3:.7:9 .75:A3:.7 1.5:E4:.8 3.0:G4:.65",.44)
seq(14.3,"0:E2:.85:8 .06:B2:.65:8 .8:G3:.7 1.6:D4:.8 2.9:B4:.75 4.3:G4:.7",.45)
seq(20.0,"0:A2:.9:8 .06:E3:.7:8 .8:C4:.75 1.6:G4:.75 3.2:E4:.65",.44)
seq(25.8,"0:D2:.85:9 .05:A2:.7:9 .8:F3:.7 1.6:C4:.75 2.4:E4:.8 4.0:A4:.75 5.6:G4:.6",.45)
seq(33.4,"0:G2:.8:9 .06:D3:.6:9 .9:A3:.6 1.8:C4:.6",.40)
# he asks; one chord holds while she thinks
seq(41.3,"0:F2:.7:7 .05:C3:.5:7 .8:G3:.5:6",.38)
# --- his eyes open. the left hand starts to turn slowly, the stars come in one at a time
A=[("F2","C3","A3","E4"),("E2","B2","G3","D4"),("D2","A2","F3","C4"),("A2","E3","G3","C4"),("F2","C3","G3","E4"),("G2","D3","A3","B3"),("A2","E3","B3","C4")]
t=47.6; st=5.2
top=[["1.9:C5:.75"],["2.1:B4:.75","3.6:G4:.6"],["1.7:E4:.7","2.8:A4:.8"],["2.0:G4:.8","3.5:E4:.6"],["1.6:C5:.8","2.9:B4:.75","4.0:G4:.6"],["1.7:D4:.7","2.8:A4:.8","4.1:B4:.6"],["1.6:C5:.85","2.7:E4:.6"]]
for i,(c,tp) in enumerate(zip(A,top)):
    v=.36+.022*i; note(t,c[0],v*1.0,7); note(t+.06,c[1],v*.72,7); note(t+.82,c[2],v*.75,6); note(t+1.3 if i%2 else t+1.36,c[3],v*.72,6)
    if i>=2: note(t+2.35,c[2],v*.5,5); note(t+3.2,c[1],v*.45,5)
    seq(t," ".join(tp),v); t+=st
# t is now 84.0. the three moves: the queen arrives 78.1, the rook takes 81.1, the knight lands 84.6
seq(78.1,"0:E4:.9 .03:C5:1.0:7 .06:A3:.6",.50); seq(81.1,"0:G3:.8 .04:D4:.8:6 .9:B4:.55",.46)
seq(84.6,"0:A1:.95:11 .05:E2:.75:11 .1:C4:.7:8 .13:E4:.75:8 .16:B4:.8:8",.52)
seq(87.0,"0:A4:.45:4",.36)
# --- nothing at all but the wind, until they talk
seq(96.4,"0:C4:.7 1.3:G4:.75",.36); seq(100.6,"0:F2:.7:8 .06:C3:.5:8 .9:A3:.55",.38); seq(106.2,"0:E4:.65 .9:C4:.55",.36)
# --- he definitely can: the question again, answered
seq(111.4,"0:F2:.95:9 .05:C3:.75:9 .7:A3:.8 1.3:E4:.85 2.0:C5:.95 3.6:B4:.85",.50)
seq(116.3,"0:E2:.9:9 .05:B2:.7:9 .7:G3:.75 1.3:D4:.8 2.0:B4:.9 3.4:G4:.8",.50)
seq(120.9,"0:D2:.95:9 .05:A2:.75:9 .7:F3:.75 1.3:C4:.8 2.0:A4:.9 2.9:G4:.75 3.8:E4:.75",.49)
seq(125.6,"0:G2:.85:8 .06:D3:.65:8 .8:A3:.65 1.6:F4:.7 2.9:E4:.65",.42)
seq(130.4,"0:C2:.8:9 .07:G2:.6:9 1.0:E3:.6:8 1.9:D4:.55:8 3.2:G4:.42:8",.36)
# --- low strings: soft, slow, only where the sky is changing
pad=np.zeros((N+SR*14,2)); tt=np.arange(len(pad))/SR
def swell(t0,t1,notes,lvl):
    a,b=int(t0*SR),int(t1*SR); n=b-a; T=np.arange(n)/SR; e=np.sin(np.pi*np.clip(np.arange(n)/n,0,1))**1.4
    for s in notes:
        f=440*2**((M(s)-69)/12)
        for ch in(0,1):
            x=0
            for d in(-.0021,.0004,.0026):
                ph=2*np.pi*f*(1+d*(1 if ch else -1))*T+.35*np.sin(2*np.pi*(4.1+d*90)*T+ch)*np.minimum(1,T/3)*.4+rng.uniform(0,6)
                x=x+np.sin(ph)+.33*np.sin(2*ph)+.14*np.sin(3*ph)+.05*np.sin(4*ph)
            pad[a:b,ch]+=x*e*lvl/3
for i,(t0,c) in enumerate([(56.5,['F2','C3','A3']),(62.5,['A2','E3','G3']),(67.5,['F2','C3','G3']),(72.8,['G2','D3','B3']),(77.6,['A2','E3','C4']),(82.0,['F2','C3','A3'])]): swell(t0,t0+8.4,c,.010+.0024*i)
for i,(t0,c) in enumerate([(111.2,['F2','C3','A3']),(115.8,['E2','B2','G3']),(120.4,['D2','A2','F3','C4']),(125.0,['G2','D3','B3'])]): swell(t0,t0+8.6,c,.021-.002*i)
pad=lp(pad,620)
# --- a big dark room
def ir(sec,cut,seed):
    r=np.random.default_rng(seed); n=int(sec*SR); x=r.normal(0,1,(n,2))*np.exp(-6.9*np.arange(n)/n)[:,None]; x[:int(.018*SR)]*=.0; x=lp(x,cut); x=hp(x,140); return x/np.sqrt((x**2).sum(0))
def rev(x,I): return np.stack([fftconvolve(x[:,c],I[:,c])[:len(x)] for c in(0,1)],1)
R=ir(5.2,1900,4); wet=rev(dry*.9+pad*.5,R); mus=dry*.80+wet*.42+pad; mus=hp(lp(mus,3000,2),34)[:N]
# the music thins out under his "Huh?" and leaves nothing behind when the sky goes plain again
g=np.ones(N); T=np.arange(N)/SR; g*=1-.55*np.clip((T-88.2)/1.2,0,1)*(T<95.9); g*=np.where((T>90.7)&(T<95.9),np.exp(-(T-90.7)*3.2),1); g*=np.clip((DUR-T)/2.2,0,1); mus*=g[:,None]
mus*=.62/np.abs(mus).max()
# ================ voices, as he hears them ================
L=json.loads(subprocess.run(['node','-e',f"const f=require('{FILM}');console.log(JSON.stringify(f.LINES))"],capture_output=True,text=True).stdout)
import soundfile as sf
vo=np.zeros((N,2)); V=ir(1.1,2600,9); D=ir(4.2,1100,12); mouth={}
def body(x,who): x=hp(x,75); s=butter(2,[2000,4500] if who=='him' else [2600,5200],'band',fs=SR,output='sos'); return lp(x,8200)-.22*sosfilt(s,x)
for l in L:
    w=[l['id']]+(['h6'] if False else []); x,sr=sf.read(f"{VOICE}/{l['id']}.wav"); x=resample_poly(x,SR,sr) if sr!=SR else x
    x=x/np.sqrt((x[np.abs(x)>.02]**2).mean())*.108; x=np.tanh(x*2.4)/2.4; x=body(x,l['who']); k=l.get('near',1) if l.get('near') is not None else 1; k=1 if 'near' not in l else l['near']
    if k<1: x=lp(x,520*(9000/520)**(k**1.25)); 
    x=x*(.42+.58*k); n=len(x); st2=np.stack([x*(1.04 if l['who']=='him' else .96),x*(.96 if l['who']=='him' else 1.04)],1); st2=np.concatenate([st2,np.zeros((int(4.4*SR),2))]); 
    out=st2*(.35+.65*k)+rev(st2,V)*.10+rev(st2,D)*(.95*(1-k)**1.1); a=int(l['t']*SR); m=min(len(out),N-a); vo[a:a+m]+=out[:m]
    e=np.sqrt(np.convolve(x**2,np.ones(1500)/1500,'same')); e/=np.percentile(e,96); q=[e[int((i+.5)*SR/12)] if int((i+.5)*SR/12)<n else 0 for i in range(int(np.ceil(n/SR*12)))]; mouth[l['id']]=''.join('2' if v>.62 else '1' if v>.2 else '0' for v in q)
# wind over the hill: low, slow, nothing whistling
w=rng.normal(0,1,(N+SR,2)); w=hp(lp(lp(w,300),420),45)[SR:]; gust=np.interp(T,np.arange(0,DUR+4,4),rng.uniform(.45,1,len(np.arange(0,DUR+4,4)))); w=w/w.std()*.0085*gust[:,None]*np.clip(T/3,0,1)[:,None]*np.clip((DUR-1-T)/6,0,1)[:,None]
deep=np.clip((T-54)/20,0,1)*(T<90.8)+0.; w*=(1-.55*deep)[:,None]
env=np.sqrt(np.convolve((vo**2).mean(1)[::441],np.ones(40)/40,'same')); env=np.convolve(np.clip(env/.03,0,1),np.ones(60)/60,'same'); mus*=(1-.30*np.interp(np.arange(N),np.arange(len(env))*441,env))[:,None]
def out(n,x,br):
    x=np.clip(x,-1,1); f=f'{OUT}/{n}.wav'; sf.write(f,x,SR,subtype='PCM_16'); subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-codec:a','libmp3lame','-b:a',br,f'{OUT}/{n}.mp3'])
out('music',mus,'80k'); out('voices',vo+w,'64k'); out('mix',mus+vo+w,'192k')
json.dump(mouth,open(f'{OUT}/mouth.json','w'))
def spec(x): X=np.abs(np.fft.rfft(x.mean(1)))**2; f=np.fft.rfftfreq(len(x),1/SR); return [round(100*X[(f>=a)&(f<b)].sum()/X.sum(),2) for a,b in((0,150),(150,500),(500,1000),(1000,2000),(2000,4000),(4000,22050))]
print('music % by band <150,500,1k,2k,4k,up',spec(mus),'peak',round(np.abs(mus).max(),2)); print('voices',spec(vo),'peak',round(np.abs(vo).max(),2),'mix peak',round(np.abs(mus+vo+w).max(),2))
for a,b in((3,35),(47,60),(60,75),(75,88),(91.5,95.5),(96,111),(111,130)): r=lambda x: round(20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9),1); print(a,b,'music',r(mus),'voice',r(vo),'wind',r(w))
