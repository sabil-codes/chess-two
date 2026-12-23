# trims the pictures drawn by pics.cjs and saves them at the sizes the pages use (300 x 420, thumbnails 96 x 96)
import sys,glob,os
import numpy as np
from PIL import Image
src,dst=sys.argv[1:3]
def box(f):
    a=np.array(Image.open(f).convert('RGBA'))[...,3]>200; y=np.where(a.any(1))[0]; x=np.where(a.any(0))[0]; return x[0],y[0],x[-1],y[-1]
s=330/(lambda b:b[3]-b[1])(box(src+'/normie_m-front.png'))   # an ordinary player stands 330 px tall, soles at 402
for f in sorted(glob.glob(src+'/*.png')):
    n=os.path.basename(f)[:-4]; im=Image.open(f).convert('RGBA')
    if n.endswith(('-front','-back')):
        b=box(f); w=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(300,420),(0,0,0,0)); foot=box(src+'/normie_m-front.png')[3]*s
        o.paste(w,(round(150-w.width/2),round(402-foot)))
        if b[1]*s+402-foot<2: print('tall',n)
    else: o=im.resize((96,96),Image.LANCZOS)
    a=np.array(o); a[a[...,3]<6]=0; Image.fromarray(a).save(f'{dst}/{n}.webp',quality=80,alpha_quality=70,method=6)
