import json,sys,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
D=sys.argv[1]+'/'  # where the Kokoro model files are
import os; os.makedirs('voice',exist_ok=True)
D=D; k=Kokoro(D+'kokoro-v1.0.onnx',D+'voices-v1.0.bin')
mix=lambda d: sum(w*k.get_voice_style(v) for v,w in d.items())
HIM=mix({'am_puck':.5,'am_michael':.5}); HER=mix({'af_heart':.72,'af_nicole':.16,'af_sky':.12})
L=[('g1',HIM,"Why'd you want me to take you to homecoming?",.86),('h1',HER,"Well...",.72),('h2',HER,"You're just always kind of spaced out.",.84),
('h3',HER,"And it seems like there's a lot going on inside your head.",.86),('h4',HER,"I don't really get you.",.84),('h5',HER,"I'm not sure if anyone really does.",.84),
('h6',HER,"But, I don't know.",.82),('h7',HER,"You just seem really interesting.",.84),('h8',HER,"I thought we'd have a fun time.",.84),('h9',HER,"Why'd you want to go with me?",.84),
('g2',HIM,"Huh?",.9),('g3',HIM,"What?",.88),('g4',HIM,"I like playing games with you.",.82),('h10',HER,"Yeah.",.82),('h11',HER,"You still have to teach me the smothered mate.",.86),('g5',HIM,"Yeah.",.82),('g6',HIM,"I definitely can.",.82)]
for key,v,t,s in L:
    print(key,k.tokenizer.phonemize(t,'en-us')); a,sr=k.create(t,voice=v,speed=s,lang='en-us'); a=np.asarray(a,np.float32)
    e=np.sqrt(np.convolve(a**2,np.ones(480)/480,'same')); on=np.where(e>.012*e.max()*3)[0]; a=a[max(0,on[0]-900):on[-1]+3500]
    # pitch by autocorrelation, voiced frames only
    f0=[]
    for i in range(0,len(a)-1200,480):
        w=a[i:i+1200]*np.hanning(1200); 
        if np.sqrt((w**2).mean())<.02: continue
        r=np.correlate(w,w,'full')[1199:]; lo,hi=int(sr/330),int(sr/75); j=lo+r[lo:hi].argmax()
        if r[j]>.45*r[0]: f0.append(sr/j)
    print('   ',round(len(a)/sr,2),'s  rms',round(float(np.sqrt((a**2).mean())),3),'f0',np.round(np.percentile(f0,[10,50,90])) if f0 else None); sf.write(f'voice/{key}.wav',a,sr)
