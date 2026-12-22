# The corner of his neck hair shows under the ear once his head is turned and looks like an earring: paint skin over it.
import numpy as np, cv2, sys
P={'heads_t29':[(122,120),(148,116),(148,174),(136,174)]}; Q=[(131,121),(172,118),(172,150),(162,186),(149,184)]
for n in('heads_t29','heads_t34','heads_t37','heads_tg1','heads_tg2'):
    f=f'{sys.argv[1]}/{n}.png'; a=cv2.imread(f,-1); h,w=a.shape[:2]; x,y=int(.179*w),int(.479*h); r=int(.024*w); s=2*r/300; p=[(x-r+u*s,y-r+v*s) for u,v in P.get(n,Q)]
    m=np.zeros((h,w),np.uint8); cv2.fillPoly(m,[np.round(np.array(p)).astype(np.int32)],255); b=a.copy(); m2=m.copy()
    for c in range(3): b[...,c]=cv2.inpaint(np.ascontiguousarray(a[...,c]),m2,4,cv2.INPAINT_TELEA)
    cv2.imwrite(f,b)
