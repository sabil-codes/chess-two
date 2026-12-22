# The stand-in voices of the origins film, until Imagination Studio records them on the Mac: Kokoro (Apache-2.0), blends of its stock voices, nobody's own voice.
# python voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <out folder> [line ...]
import json,sys,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
HERE=os.path.dirname(os.path.abspath(__file__)); D=sys.argv[1]+'/'; OUT=sys.argv[2]; os.makedirs(OUT,exist_ok=True); k=Kokoro(D+'kokoro-v1.0.onnx',D+'voices-v1.0.bin'); L=json.load(open(HERE+'/lines.json')); L.pop('about')
mix=lambda **d: sum(w*k.get_voice_style(v) for v,w in d.items())
WHO=dict(n=(mix(bm_george=.45,hm_omega=.30,am_michael=.25),.84),k=(mix(am_onyx=.55,bm_lewis=.45),.76),a=(mix(hm_psi=.45,am_michael=.55),.80),v=(mix(bm_george=.4,hm_psi=.4,am_michael=.2),.76),p=(mix(bm_daniel=.6,hm_psi=.4),.98),q=(mix(bm_fable=.5,hm_omega=.5),.90),d=(mix(bf_emma=.7,af_heart=.3),.92),e=(mix(am_puck=.4,bm_fable=.6),.88))
for i,l in L.items():
    if sys.argv[3:] and i not in sys.argv[3:]: continue
    v,s=WHO[i[0]]; t=l.get('ph') or k.tokenizer.phonemize(l['say'],'en-us'); a,sr=k.create(t,voice=v,speed=s*l.get('speed',1),is_phonemes=True); a=np.asarray(a,np.float32); e=np.sqrt(np.convolve(a**2,np.ones(480)/480,'same')); on=np.where(e>.03*e.max())[0]; a=a[max(0,on[0]-700):on[-1]+2600]
    sf.write(f'{OUT}/{i}.wav',a,sr); print(i,round(len(a)/sr,2),l['say'][:50])
