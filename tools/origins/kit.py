# Things the origins film is built of: materials, arches, lamps, chessmen, boards, people. Everything is made here in code; nothing is downloaded.
import bpy, math, os, json, random
import numpy as np
from mathutils import Vector as V, Matrix as M, noise
WORK=os.environ.get('OR_WORK','.')+'/'
sc=None; ROOT=None
def begin():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; _m.clear(); _p.clear(); return sc
_m={}; _p={}
def hexc(h): h=h.lstrip('#'); return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in(0,2,4))
class Nt:   # a short way to write shader nodes
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.n=s.t.nodes; s.b=s.n['Principled BSDF']; s.out=s.n['Material Output']
    def add(s,kind,**k):
        x=s.n.new(kind)
        for a,v in k.items():
            if a.startswith('i_'): x.inputs[a[2:].replace('_',' ')].default_value=v
            else: setattr(x,a,v)
        return x
    def link(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n.new('ShaderNodeMath'); x.operation=op; x.use_clamp=clamp
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: s.link(v,x.inputs[i])
        return x.outputs[0]
    def mix(s,f,a,b):
        x=s.n.new('ShaderNodeMix'); x.data_type='RGBA'; I=x.inputs
        for sock,v in((I[0],f),(I[6],a),(I[7],b)):
            if isinstance(v,(int,float)): sock.default_value=v
            elif isinstance(v,tuple): sock.default_value=(*v[:3],1)
            else: s.link(v,sock)
        return x.outputs[2]
    def bump(s,h,strength=.3,dist=.01):
        x=s.add('ShaderNodeBump'); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist; s.link(h,x.inputs['Height']); s.link(x.outputs[0],s.b.inputs['Normal'])
    def coord(s,scale=(1,1,1),gen='Object'):
        c=s.add('ShaderNodeTexCoord'); mp=s.add('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; s.link(c.outputs[gen],mp.inputs[0]); return mp.outputs[0]
    def noise(s,scale,detail=5,rough=.55,co=None,dist=0):
        x=s.add('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        if co is not None: s.link(co,x.inputs['Vector'])
        return x.outputs[0]
def once(f):
    def g(*a,**k):
        key=(f.__name__,a,tuple(sorted(k.items())))
        if key not in _m: _m[key]=f(*a,**k)
        return _m[key]
    return g
@once
def plain(c,rough=.6,metal=0,sheen=0,spec=.5):
    n=Nt('plain'); n.b.inputs['Base Color'].default_value=(*hexc(c),1); n.b.inputs['Roughness'].default_value=rough; n.b.inputs['Metallic'].default_value=metal; n.b.inputs['Sheen Weight'].default_value=sheen; n.b.inputs['Specular IOR Level'].default_value=spec; return n.m
@once
def glow(c,e): n=Nt('glow'); x=n.add('ShaderNodeEmission'); x.inputs[0].default_value=(*hexc(c),1); x.inputs[1].default_value=e; n.link(x.outputs[0],n.out.inputs[0]); return n.m
@once
def stone(c,c2=None,rough=.8,scale=1.0,bump=.35,polish=0):
    n=Nt('stone'); co=n.coord(); a=n.noise(2.2*scale,8,.6,co,.4); b=n.noise(38*scale,5,.65,co); base=n.mix(n.math('MULTIPLY',n.math('SUBTRACT',a,.3,clamp=True),2.2,clamp=True),hexc(c2) if c2 else tuple(v*.55 for v in hexc(c)),hexc(c)); n.link(n.mix(n.math('MULTIPLY',b,.35),base,tuple(v*.6 for v in hexc(c))),n.b.inputs['Base Color'])
    n.b.inputs['Roughness'].default_value=rough; n.b.inputs['Coat Weight'].default_value=polish; n.b.inputs['Coat Roughness'].default_value=.12; n.bump(n.math('ADD',b,n.math('MULTIPLY',a,2)),bump,.012/scale); return n.m
@once
def wood(c='#7a4522',c2='#3a1c0c',rough=.45,axis='x',scale=1.0,coat=.0):
    n=Nt('wood'); s={'x':(1,9,9),'y':(9,1,9),'z':(9,9,1)}[axis]; co=n.coord(tuple(v*scale for v in s)); a=n.noise(3.2,8,.62,co,1.6); f=n.noise(26,4,.6,co)
    n.link(n.mix(n.math('MULTIPLY',f,.4),n.mix(n.math('MULTIPLY',n.math('SUBTRACT',a,.28,clamp=True),2.4,clamp=True),hexc(c2),hexc(c)),hexc(c2)),n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=rough; n.b.inputs['Coat Weight'].default_value=coat; n.b.inputs['Coat Roughness'].default_value=.1; n.bump(f,.10,.002); return n.m
@once
def cloth(c,trim='#c79a3e',motif=.0,rough=.85,sheen=.35,hem=.07):   # a robe: a gold hem, small printed flowers, a fine weave. 'cut' is what the cloth remembers of how it was sewn
    n=Nt('cloth'); at=n.add('ShaderNodeAttribute',attribute_name='cut'); sx=n.add('ShaderNodeSeparateXYZ'); n.link(at.outputs['Vector'],sx.inputs[0]); an,x,z=sx.outputs; base=hexc(c); col=base
    co=n.coord(); wv=n.noise(420,2,.5,co); big=n.noise(5,4,.5,co); col=n.mix(n.math('MULTIPLY',big,.5),base,tuple(v*.55 for v in base))
    if motif:
        u=n.math('MULTIPLY',an,34/6.2832*1.0); w=n.math('MULTIPLY',z,16); row=n.math('FLOOR',w); u=n.math('ADD',u,n.math('MULTIPLY',row,.5)); fu=n.math('SUBTRACT',n.math('FRACT',u),.5); fw=n.math('SUBTRACT',n.math('FRACT',w),.5); d=n.math('SQRT',n.math('ADD',n.math('MULTIPLY',fu,fu),n.math('MULTIPLY',fw,fw))); an2=n.math('ARCTAN2',fw,fu); pet=n.math('ADD',.15,n.math('MULTIPLY',.05,n.math('COSINE',n.math('MULTIPLY',an2,5)))); col=n.mix(n.math('MULTIPLY',n.math('LESS_THAN',d,pet),motif),col,hexc(trim))
    if hem: col=n.mix(n.math('LESS_THAN',n.math('ABSOLUTE',n.math('SUBTRACT',z,hem*.75)),hem*.55),col,hexc(trim))
    n.link(col,n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=rough; n.b.inputs['Sheen Weight'].default_value=sheen; n.b.inputs['Sheen Roughness'].default_value=.4; n.bump(n.math('ADD',wv,n.math('MULTIPLY',big,1.5)),.22,.003); return n.m
@once
def skin(c='#7a4a2e'):
    n=Nt('skin'); co=n.coord(); a=n.noise(14,4,.6,co); f=n.noise(260,3,.6,co); b=hexc(c); n.link(n.mix(a,tuple(v*.78 for v in b),b),n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=.48; n.b.inputs['Subsurface Weight'].default_value=.18; n.b.inputs['Subsurface Radius'].default_value=(.012,.004,.002); n.bump(f,.16,.0012); return n.m
@once
def sand(c='#b98a56',c2='#8a5f36',ripple=0,scale=1.0):
    n=Nt('sand'); co=n.coord(); a=n.noise(1.6*scale,7,.6,co); g=n.noise(170*scale,3,.8,co); n.link(n.mix(n.math('MULTIPLY',g,.5),n.mix(a,hexc(c2),hexc(c)),tuple(v*.45 for v in hexc(c2))),n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=.95; n.b.inputs['Specular IOR Level'].default_value=.2
    h=n.math('ADD',n.math('MULTIPLY',g,.35),n.math('MULTIPLY',a,1.4))
    if ripple: wv=n.add('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=ripple; wv.inputs['Distortion'].default_value=5; wv.inputs['Detail Scale'].default_value=.6; n.link(n.coord((.35,1,1)),wv.inputs[0]); h=n.math('ADD',h,n.math('MULTIPLY',wv.outputs[1],1.2))
    n.bump(h,.5,.02/scale); return n.m
@once
def water(c='#0b1a24',s=9,strength=.18,rough=.06):
    n=Nt('water'); co=n.coord((1,3.2,1)); n.b.inputs['Base Color'].default_value=(*hexc(c),1); n.b.inputs['Roughness'].default_value=rough; n.b.inputs['Specular IOR Level'].default_value=.8; n.bump(n.noise(s,4,.5,co,.6),strength,.05); return n.m
@once
def rug(a='#6a1f1a',b='#1d2f4d',g='#c79a4a',w=1.6,h=1.1):   # a woven carpet: borders and a field of flowers. The mesh is w by h, centred
    n=Nt('rug'); c=n.add('ShaderNodeTexCoord'); sx=n.add('ShaderNodeSeparateXYZ'); n.link(c.outputs['Object'],sx.inputs[0]); x,y=sx.outputs[0],sx.outputs[1]; ex=n.math('SUBTRACT',w/2,n.math('ABSOLUTE',x)); ey=n.math('SUBTRACT',h/2,n.math('ABSOLUTE',y)); e=n.math('MINIMUM',ex,ey)
    def cell(p,k): return n.math('SUBTRACT',n.math('FRACT',n.math('MULTIPLY',p,k)),.5)
    fx,fy=cell(x,9),cell(y,9); d=n.math('SQRT',n.math('ADD',n.math('MULTIPLY',fx,fx),n.math('MULTIPLY',fy,fy))); pet=n.math('ADD',.27,n.math('MULTIPLY',.09,n.math('COSINE',n.math('MULTIPLY',n.math('ARCTAN2',fy,fx),8)))); field=n.mix(n.math('LESS_THAN',d,pet),hexc(a),hexc(b)); field=n.mix(n.math('LESS_THAN',d,.10),field,hexc(g))
    gx,gy=cell(x,16),cell(y,16); dm=n.math('ADD',n.math('ABSOLUTE',gx),n.math('ABSOLUTE',gy)); bord=n.mix(n.math('LESS_THAN',dm,.33),hexc(b),hexc(g)); col=n.mix(n.math('LESS_THAN',e,.15),field,bord)
    for q in(.15,.02): col=n.mix(n.math('LESS_THAN',n.math('ABSOLUTE',n.math('SUBTRACT',e,q)),.006),col,hexc(g))
    wv=n.noise(300,2,.6,n.coord()); n.link(n.mix(n.math('MULTIPLY',wv,.55),col,(.01,.008,.006)),n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=.95; n.b.inputs['Sheen Weight'].default_value=.3; n.bump(wv,.4,.004); return n.m
@once
def squares(light='#dcc79c',dark='#4a2413',line='#b98d45',n_=8,size=.4,inlay=1,fade=0):   # the board Vidhan made; fade: the squares dissolve towards +x
    n=Nt('squares'); c=n.add('ShaderNodeTexCoord'); sx=n.add('ShaderNodeSeparateXYZ'); n.link(c.outputs['Object'],sx.inputs[0]); k=n_/size; x=n.math('MULTIPLY',n.math('ADD',sx.outputs[0],size/2),k); y=n.math('MULTIPLY',n.math('ADD',sx.outputs[1],size/2),k)
    ck=n.math('MODULO',n.math('ADD',n.math('FLOOR',x),n.math('FLOOR',y)),2); ck=n.math('ABSOLUTE',ck); g=n.noise(5,8,.62,n.coord((3,24,1)),1.2); lc=n.mix(g,tuple(v*.62 for v in hexc(light)),hexc(light)); dc=n.mix(g,tuple(v*.45 for v in hexc(dark)),hexc(dark)); col=n.mix(ck,dc,lc)
    ln=n.math('MINIMUM',n.math('SUBTRACT',.5,n.math('ABSOLUTE',n.math('SUBTRACT',n.math('FRACT',x),.5))),n.math('SUBTRACT',.5,n.math('ABSOLUTE',n.math('SUBTRACT',n.math('FRACT',y),.5)))); lm=n.math('LESS_THAN',ln,.022)
    if inlay: col=n.mix(lm,col,hexc(line))
    if fade: pl=n.noise(6,8,.62,n.coord((2,16,1)),1.6); bare=n.mix(pl,hexc('#3c1a0c'),hexc('#8a4a24')); col=n.mix(n.math('MULTIPLY',n.math('ADD',n.math('SUBTRACT',x,3.2),n.math('MULTIPLY',n.noise(9,3,.5,n.coord()),1.2)),.42,clamp=True),col,bare)
    n.link(col,n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=.34; n.b.inputs['Coat Weight'].default_value=.35; n.b.inputs['Coat Roughness'].default_value=.15; n.bump(g,.05,.002); return n.m
# ---------------- shapes
def obj(name,me,mat=None,loc=(0,0,0),rot=(0,0,0),scale=1,smooth=False):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=(scale,)*3 if isinstance(scale,(int,float)) else scale
    if mat: 
        if not o.data.materials: o.data.materials.append(mat)
    if smooth and hasattr(me,'polygons'):
        for p in me.polygons: p.use_smooth=True
    return o
def mesh(name,v,f,mat=None,smooth=True,**k): me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],f); return obj(name,me,mat,smooth=smooth,**k)
def box(size,loc,mat,rot=(0,0,0),bevel=.0,name='box'):
    x,y,z=(s/2 for s in size); o=mesh(name,[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat,False,loc=loc,rot=rot)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3
    return o
def lathe(prof,mat,seg=32,loc=(0,0,0),rot=(0,0,0),scale=1,flute=0,name='lathe',smooth=True,phase=0):
    v=[];f=[]
    for r,z in prof:
        for i in range(seg): t=2*math.pi*i/seg+phase; k=1+(flute*math.cos(t*12) if flute else 0); v.append((r*k*math.cos(t),r*k*math.sin(t),z))
    m=len(prof)
    for j in range(m-1):
        for i in range(seg): f.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    f.append(tuple(range(seg))[::-1]); f.append(tuple(range((m-1)*seg,m*seg))); return mesh(name,v,f,mat,smooth,loc=loc,rot=rot,scale=scale)
def flat(outer,holes,depth,mat,loc=(0,0,0),rot=(0,0,0),bevel=0,name='flat'):   # a panel in the x-z plane with holes cut in it, facing -y
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=depth/2; cu.bevel_depth=bevel; cu.bevel_resolution=1
    for pts in [outer]+list(holes): s=cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True; [setattr(p,'co',(x,z,0,1)) for p,(x,z) in zip(s.points,pts)]
    e=bpy.data.objects.new('p',None); o=obj(name,cu,mat); o.matrix_world=M.LocRotScale(V(loc),__import__('mathutils').Euler(rot),None)@M.Rotation(math.pi/2,4,'X'); bpy.data.objects.remove(e); return o
def rect(x0,z0,x1,z1): return [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]
def cusp(w,h,spring,lobes=9,dep=.085,peak=.10,cx=0,z0=0,n=140):   # a Mughal arch: a many-lobed opening that rises to a point
    P=[(cx+w/2,z0)]; R=w/2; H=h-spring
    for i in range(n+1):
        t=math.pi*i/n; s=abs(math.sin(lobes*t/1.0*.5*1.0)) if lobes else 1; r=1-dep*(1-s)**1.6 if lobes else 1; og=peak*math.exp(-abs((t-math.pi/2)/.20)**1.3); P.append((cx+R*r*math.cos(t)*(1-.0),z0+spring+H*(r*math.sin(t)**.92*(1-peak)+og)))
    return P+[(cx-w/2,z0)]
def screen(w,h,mat,loc,rot=(0,0,0),cell=.16,depth=.05,frame=.10,kind='star',arch=None,name='jali'):   # a pierced stone screen
    holes=[]; nx=int((w-2*frame)/cell); nz=int((h-2*frame)/(cell*.866)); ox=-(nx-1)*cell/2; oz=(h-(nz-1)*cell*.866)/2
    for j in range(nz):
        for i in range(nx - (j%2)):
            cx=ox+i*cell+(cell/2 if j%2 else 0); cz=oz+j*cell*.866; k=12 if kind=='star' else 6
            if arch and not arch(cx,cz): continue
            holes.append([(cx+cell*(.42 if kind!='star' else (.44 if q%2 else .30))*math.sin(2*math.pi*q/k),cz+cell*(.42 if kind!='star' else (.44 if q%2 else .30))*math.cos(2*math.pi*q/k)) for q in range(k)])
    return flat(rect(-w/2,0,w/2,h),holes,depth,mat,loc,rot,name=name)
COL=[(.20,0),(.20,.10),(.17,.13),(.18,.18),(.13,.24),(.155,.34),(.15,.42),(.105,.52),(.10,1.0),(.092,1.9),(.088,2.05),(.12,2.10),(.10,2.16),(.15,2.30),(.19,2.36),(.19,2.44)]
def column(x,y,mat,h=2.44,s=1.0): return lathe(COL,mat,24,(x,y,0),scale=(s,s,h/2.44),flute=.05,name='column')
def arcade(n,w,mat,loc,rot=(0,0,0),h=4.4,spring=2.5,depth=.34,open_=.84,lobes=9,top=.9,trim=None):
    W=n*w; o=flat(rect(-W/2,2.40,W/2,h+top),[],depth,mat,loc,rot) if False else None
    out=[(-W/2,0)]; pts=[(-W/2,h+top),(W/2,h+top)]
    for i in range(n):
        cx=W/2-(i+.5)*w; a=cusp(w*open_,h,spring,lobes,cx=cx); a[0]=(a[0][0],2.42); a[-1]=(a[-1][0],2.42); pts+=[(cx+w/2,2.42)]+a+[(cx-w/2,2.42)]
    q=[]; [q.append(p) for p in pts if not q or (abs(q[-1][0]-p[0])+abs(q[-1][1]-p[1]))>1e-5]; f=flat(q,[],depth,mat,loc,rot,bevel=.012,name='arcade'); R=M.Rotation(rot[2],4,'Z')
    for i in range(n+1): p=R@V((-W/2+i*w,0,0))+V(loc); column(p.x,p.y,trim or mat)
    return f
def dome(r,mat,loc,scale=1): return lathe([(r*.98,0),(r,.1*r),(r*1.06,.35*r),(r*1.04,.62*r),(r*.90,.95*r),(r*.62,1.28*r),(r*.30,1.50*r),(r*.10,1.66*r),(r*.05,1.80*r),(r*.09,1.88*r),(r*.03,1.96*r),(r*.012,2.3*r)],mat,40,loc,scale=scale,name='dome')
def chhatri(s,mat,loc):   # a small roof kiosk
    x,y,z=loc
    for i in range(6): t=i*math.pi/3; lathe([(.07*s,0),(.06*s,.1*s),(.05*s,.9*s),(.08*s,1.0*s)],mat,10,(x+.55*s*math.cos(t),y+.55*s*math.sin(t),z))
    lathe([(.86*s,1.0*s),(.82*s,1.06*s),(.60*s,1.12*s)],mat,24,loc); dome(.56*s,mat,(x,y,z+1.1*s))
def wall_top(L,mat,loc,rot=(0,0,0),h=.5,w=.34,d=.25):   # merlons along a wall
    n=int(L/w/1.35); 
    for i in range(n): x=-L/2+(i+.5)*L/n; p=M.Rotation(rot[2],4,'Z')@V((x,0,0))+V(loc); flat([(-w/2,0),(w/2,0),(w/2,h*.55),(w*.28,h*.8),(0,h),(-w*.28,h*.8),(-w/2,h*.55)],[],d,mat,p,rot,name='merlon')
# ---------------- chessmen: the plain carved shapes of Mughal sets, one family on square feet, one turned round
def man(t,kind,mat,loc=(0,0,0),yaw=0,s=1.0,trim=None):
    sq=kind=='sq'; seg=4 if sq else 40; ph=math.pi/4 if sq else 0; k=1.30 if sq else 1; G=[]
    def body(pr):
        o=lathe([(r*k,z) for r,z in pr],mat,seg,(0,0,0),smooth=not sq,phase=ph,name='man'); 
        if sq: b=o.modifiers.new('b','BEVEL'); b.width=.0011; b.segments=2
        G.append(o); return o
    foot=[(.0175,0),(.0185,.0025),(.0185,.006),(.0155,.0085)]
    dom=lambda r,z0,z1,n=9:[(r*math.cos(a)**.8 if a<1.5 else .0006,z0+(z1-z0)*math.sin(a)) for a in np.linspace(0,math.pi/2,n)]
    if t=='p': body(foot[:1]+[(.0148,.002),(.0148,.005),(.0095,.009),(.0080,.016)]+[(.0112,.0185)]+dom(.0108,.020,.034))
    if t=='k': body(foot+[(.0125,.013),(.0120,.036),(.0165,.041),(.0172,.045)]+dom(.0155,.047,.068)[:-1]+[(.004,.069),(.0055,.074),(.004,.079),(.0006,.082)])
    if t=='q': body(foot+[(.0120,.013),(.0112,.030),(.0158,.035),(.0162,.038)]+dom(.0148,.040,.058)[:-1]+[(.003,.0585),(.0035,.062),(.0006,.064)])
    if t=='b':
        body(foot+[(.0125,.012),(.0115,.026),(.0148,.031)]+dom(.0142,.033,.050))
        for sd in(-1,1): G.append(lathe(dom(.0052,0,.014)[0:1]+dom(.0050,.002,.013),mat,16,(sd*.0072,-.010,.040),(1.05,0,sd*.30),smooth=True))
    if t=='n':
        body(foot+[(.0125,.012),(.0115,.024),(.0140,.029)]+dom(.0136,.031,.046)); v=lathe([(.0088,0),(.0080,.010),(.0052,.020),(.0030,.025),(.0006,.026)],mat,seg,(0,-.004,.036),(1.02,0,0),phase=ph,smooth=not sq); G.append(v)
    if t=='r':
        body(foot+[(.0150,.011),(.0142,.014)]); o=flat([(-.0165,0),(.0165,0),(.0185,.026),(.0170,.030),(.0085,.027),(0,.0165),(-.0085,.027),(-.0170,.030),(-.0185,.026)],[],.0125,mat,(0,0,.012),bevel=.0018); G.append(o)
    if trim and t in 'kq': z=.044 if t=='k' else .0365; G.append(lathe([(.0176*k*.97,z-.0012),(.0182*k*.97,z),(.0176*k*.97,z+.0012)],trim,seg,(0,0,0),phase=ph,smooth=False))
    e=bpy.data.objects.new('man_'+t,None); sc.collection.objects.link(e)
    for o in G: o.parent=e
    e.location=loc; e.rotation_euler=(0,0,yaw); e.scale=(s,)*3; return e
SQ=.05; TOP=.30   # a square, and how high the top of the board is
MATS=dict(ivory=lambda: plain('#e2d2ae',.35,0,0,.6),red=lambda: plain('#6d1a14',.32,0,0,.6),teak=lambda: plain('#2a130b',.30),cream=lambda: plain('#d9b98a',.38),brass=lambda: plain('#b8883a',.28,1),dbrass=lambda: plain('#8a6228',.35,1),dark=lambda: plain('#140c08',.7),black=lambda: plain('#050404',1),iron=lambda: plain('#2a2826',.45,.9))
def at(f,r): return ((f-4.5)*SQ,(r-4.5)*SQ,TOP)
def board(kind,loc=(0,0),top=TOP,legs=True,fade=0,wide=.40):
    x,y=loc; W=wide+.06; rim=wood('#4a2412','#1c0c06',.35,'x',1.4,.3) if kind!='sm' else None
    if kind=='sm':   # Anant's: one plank, soft corners, nothing drawn on it
        r=.05; pts=[]
        for cx,cy,a0 in((W/2-r,W/2-r,0),(-W/2+r,W/2-r,90),(-W/2+r,-W/2+r,180),(W/2-r,-W/2+r,270)): pts+=[(cx+r*math.cos(math.radians(a0+q*10)),cy+r*math.sin(math.radians(a0+q*10))) for q in range(10)]
        o=flat(pts,[],.032,wood('#8e4a22','#3c1a0c',.24,'x',.9,.6),bevel=.006,name='board'); o.matrix_world=M.Translation((x,y,top-.022)); 
    else:
        box((W,W,.030),(x,y,top-.017),rim,bevel=.004); m=squares(fade=fade); p=mesh('board',[(-wide/2,-wide/2,0),(wide/2,-wide/2,0),(wide/2,wide/2,0),(-wide/2,wide/2,0)],[(0,1,2,3)],m,False,loc=(x,y,top+.0003))
        if fade: box((W*.5,W,.030),(x+W*.25,y,top-.0168),wood('#8e4a22','#3c1a0c',.24,'x',.9,.6),bevel=.004)
    if legs:
        w2=wood('#3a1c0e','#160a05',.5,'x',1.3); box((W+.05,W+.05,.03),(x,y,top-.05),w2,bevel=.006)
        for a in(-1,1):
            for b in(-1,1): lathe([(.018,0),(.026,.02),(.016,.05),(.024,.10),(.020,top-.09),(.030,top-.06)],w2,16,(x+a*W*.44,y+b*W*.44,0))
def lay(s,kind,a='ivory',b='red',skip=(),jig=0,seed=3):   # s: 'Kg1 pf2 ...' capitals are the light side
    rg=random.Random(seed); out={}
    for w in s.split():
        t=w[0]; f='abcdefgh'.index(w[1])+1; r=float(w[2:]); 
        if w in skip: continue
        x,y,z=at(f+rg.uniform(-jig,jig),r+rg.uniform(-jig,jig)); out[w]=man(t.lower(),kind,MATS[a if t.isupper() else b](),(x,y,z),(0 if t.isupper() else math.pi)+rg.uniform(-.2,.2)*(jig>0),1.0,MATS['brass']())
    return out
# ---------------- lamps
def diya(loc,s=1,flame=True,power=12,size=.02,color='#ff9a3c'):   # a clay lamp
    x,y,z=loc; lathe([(.030*s,0),(.036*s,.004*s),(.058*s,.020*s),(.060*s,.026*s),(.054*s,.025*s),(.03*s,.012*s)],stone('#8a4a2a',rough=.8,scale=6),28,loc)
    if flame: fire((x,y-.035*s,z+.030*s),s,power,size,color)
def fire(loc,s=1,power=12,size=.02,color='#ff9a3c',name='lamp'):
    o=lathe([(.0008*s,0),(.006*s,.006*s),(.0085*s,.014*s),(.006*s,.028*s),(.002*s,.044*s),(.0003*s,.052*s)],glow('#ffb45a',26),14,loc,name='flame'); o.visible_shadow=False; o.visible_diffuse=False; lamp((loc[0],loc[1],loc[2]+.03*s),power,size,color,name)
def lamp(loc,power,size=.03,color='#ff9a3c',name='lamp'):
    l=bpy.data.lights.new(name,'POINT'); l.energy=power; l.shadow_soft_size=size; l.color=hexc(color); o=bpy.data.objects.new(name,l); o.location=loc; sc.collection.objects.link(o); return o
def area(loc,to,power,size,color,name='area',sy=None,spread=180):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.size=size; l.color=hexc(color); l.spread=math.radians(spread)
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_camera=False; return o
def spot(loc,to,power,ang,color,size=.05,blend=.3,name='spot'):
    l=bpy.data.lights.new(name,'SPOT'); l.energy=power; l.spot_size=math.radians(ang); l.spot_blend=blend; l.shadow_soft_size=size; l.color=hexc(color); o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); return o
def sun(frm,power,color,ang=.6,name='sun'):
    l=bpy.data.lights.new(name,'SUN'); l.energy=power; l.angle=math.radians(ang); l.color=hexc(color); o=bpy.data.objects.new(name,l); o.rotation_euler=(-V(frm)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); return o
def world(c,e,sky=None):   # sky: (horizon, zenith) seen by the camera and the light
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; b=nt.nodes['Background']; b.inputs[0].default_value=(*hexc(c),1); b.inputs[1].default_value=e
def hang(loc,power=20,color='#ffa24a',s=1.0,drop=1.2):   # a pierced brass lantern on a chain
    x,y,z=loc; br=MATS['brass'](); lathe([(.02*s,-.13*s),(.05*s,-.11*s),(.085*s,-.07*s),(.09*s,-.06*s)],br,16,loc); lathe([(.09*s,.07*s),(.10*s,.08*s),(.06*s,.12*s),(.02*s,.16*s),(.01*s,.2*s)],br,16,loc)
    for i in range(8): t=i*math.pi/4; box((.008*s,.008*s,.14*s),(x+.085*s*math.cos(t),y+.085*s*math.sin(t),z),br)
    lathe([(.004,0),(.004,drop)],br,6,(x,y,z+.18*s)); g=lathe([(.01*s,-.05*s),(.03*s,-.03*s),(.035*s,0),(.012*s,.05*s)],glow('#ffb05a',14),14,loc); g.visible_shadow=False; lamp(loc,power,.03,color)
# ---------------- people
WARD=dict(skin='#80502f',hair='#0b0807',beard='#0d0a08',brow='#0b0807',lash='#050404',eyes='#c9bfae',hairknot='#0b0807',hairs=None,legs='#6b4227')
def person(name,loc=(0,0,0),rot=0,robe='#1f3266',trim='#c79a3e',sash=None,turban='#d8cbb0',motif=0,s=1.0,sub=True,**k):
    if name not in _p:
        with bpy.data.libraries.load(WORK+f'fig/{name}.blend') as (a,b): b.collections=['person']
        _p[name]=b.collections[0]
    e=bpy.data.objects.new('person_'+name,None); sc.collection.objects.link(e); e.location=loc; e.rotation_euler=(0,0,math.radians(rot)); e.scale=(s,)*3; out={}
    for o0 in _p[name].objects:
        n=o0.name.split('.')[0]; o=o0.copy(); o.data=o0.data.copy(); sc.collection.objects.link(o); o.parent=e; o.matrix_parent_inverse=M.Identity(4); c={**WARD,**k}; c['hairs']=c['hairs'] or c['hairknot']
        m=cloth(robe,trim,motif) if n=='robe' else cloth(sash or trim,trim,0,.6,.5,0) if n=='sash' else cloth(turban,trim,0,.8,.3,0) if n=='turban' else skin(c['skin']) if n=='skin' else skin(c['legs']) if n=='legs' else plain(c.get(n,'#808080'),.55 if n!='eyes' else .15)
        o.data.materials.clear(); o.data.materials.append(m)
        for p in o.data.polygons: p.material_index=0; p.use_smooth=True
        if sub and n in('robe','skin','turban','sash'): q=o.modifiers.new('sub','SUBSURF'); q.levels=0; q.render_levels=1
        if sub and n=='robe': q=o.modifiers.new('t','SOLIDIFY'); q.thickness=.004; q.offset=1
        out[n]=o; out['j']=eval(o0['joints'])
    out['root']=e; e['j']=1; return out
def joint(p,n): bpy.context.view_layer.update(); return p['root'].matrix_world@V(p['j'][n])
def plume(p,c='#e9e2d0'):   # the king's turban ornament
    pass
def tree(loc,mat,leaf,h=4,r=.35,seed=1,spread=3.0,leaves=4200,roots=0,ls=.09):   # a big old tree: branching limbs, leaves as small planes
    rg=random.Random(seed); V_=[];F_=[];tips=[]
    def limb(a,d,ln,ra,dep):
        p=V(a); d=V(d).normalized(); N=5; pts=[(p.copy(),ra)]
        for i in range(N): d=(d+V((rg.uniform(-.22,.22),rg.uniform(-.22,.22),rg.uniform(-.06,.16)))).normalized(); p=p+d*ln/N; pts.append((p.copy(),ra*(1-.45*(i+1)/N)))
        o0=len(V_); n=10
        for i,(q,rr) in enumerate(pts):
            dd=(pts[min(N,i+1)][0]-pts[max(0,i-1)][0]).normalized(); u=dd.orthogonal().normalized(); w=dd.cross(u)
            for j in range(n): t=2*math.pi*j/n; k=rr*(1+.18*math.sin(3*t+i)+.1*math.sin(7*t)); V_.append(q+u*(k*math.cos(t))+w*(k*math.sin(t)))
        for i in range(N):
            for j in range(n): F_.append((o0+i*n+j,o0+i*n+(j+1)%n,o0+(i+1)*n+(j+1)%n,o0+(i+1)*n+j))
        if dep==0: tips.extend([x[0] for x in pts[1:]]); return
        for i in range(rg.choice((2,3,3))): t=rg.uniform(0,6.28); limb(pts[rg.choice((3,4,5))][0],d+V((math.cos(t),math.sin(t),rg.uniform(-.05,.5)))*.95,ln*rg.uniform(.62,.85),ra*.52,dep-1)
    limb((0,0,-.1),(0,0,1),h*.42,r,4)
    for i in range(roots): x,y=rg.gauss(0,spread*.45),rg.gauss(0,spread*.45); V0=len(V_); n=6; 
    o=mesh('trunk',V_,F_,mat,loc=loc); v=[];f=[]
    for i in range(leaves):
        c=rg.choice(tips)+V((rg.gauss(0,.22),rg.gauss(0,.22),rg.gauss(0,.16))); d=V((rg.gauss(0,1),rg.gauss(0,1),rg.gauss(-.5,.6))).normalized(); u=d.orthogonal().normalized(); s=ls*rg.uniform(.6,1.2); q=len(v); v+=[c,c+d*s*.5+u*s*.28,c+d*s,c+d*s*.5-u*s*.28]; f.append((q,q+1,q+2,q+3))
    mesh('leaves',v,f,leaf,False,loc=loc); return o
def bush(loc,r,mat,seed=0,squash=.8):   # a tree far away: a rough round crown
    n,m=26,14; v=[]
    for j in range(m+1):
        e=-math.pi/2+math.pi*j/m
        for i in range(n): t=2*math.pi*i/n; d=V((math.cos(e)*math.cos(t),math.cos(e)*math.sin(t),math.sin(e))); q=r*(1+.42*fbm(d.x*1.3+seed,d.y*1.3+d.z,1.4,4,seed)); v.append((d.x*q,d.y*q,d.z*q*squash+r*.8))
    mesh('bush',v,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m) for i in range(n)],mat,loc=loc)
def ground(mat,size=30,z=0): return mesh('ground',[(-size,-size,z),(size,-size,z),(size,size,z),(-size,size,z)],[(0,1,2,3)],mat,False)
def hilly(mat,x0,x1,y0,y1,nx,ny,fn): xs=np.linspace(x0,x1,nx); ys=np.linspace(y0,y1,ny); v=[(x,y,fn(x,y)) for x in xs for y in ys]; return mesh('hill',v,[(i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1) for i in range(nx-1) for j in range(ny-1)],mat)
def fbm(x,y,s=1,o=5,seed=0): return sum(noise.noise(V((x*s*2**k,y*s*2**k,seed+k*7.3)))/2**k for k in range(o))
# ---------------- the camera and the picture
CAM={}
def camera(p,t,fov,roll=0,focus=None,f=2.8,sx=0,sy=0):
    cd=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cd); sc.collection.objects.link(o); sc.camera=o; o.location=p; q=(V(t)-V(p)).to_track_quat('-Z','Y'); o.rotation_mode='QUATERNION'; o.rotation_quaternion=q@__import__('mathutils').Quaternion((0,0,1),math.radians(roll)); cd.angle=math.radians(fov); cd.clip_start=.02; cd.clip_end=4000; cd.shift_x=sx; cd.shift_y=sy
    if focus: cd.dof.use_dof=True; cd.dof.focus_distance=focus if isinstance(focus,(int,float)) else (V(focus)-V(p)).length; cd.dof.aperture_fstop=f
    return o
def see(p):
    from bpy_extras.object_utils import world_to_camera_view as w; bpy.context.view_layer.update(); q=w(sc,sc.camera,V(p)); return [round(q.x,5),round(1-q.y,5),round(q.z,4)]
# ---------------- Dec 23: air and age. haze fills the room with a little dust, so light from a screen or a door falls in shafts you can see.
# dirt darkens every corner where two things meet (where hands and brooms do not reach), so stone and wood stop looking new
def haze(density,color='#ffffff',aniso=.5):
    w=sc.world or bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; pv=nt.nodes.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value=density; pv.inputs['Anisotropy'].default_value=aniso; pv.inputs['Color'].default_value=(*hexc(color),1)
    out=[x for x in nt.nodes if x.type=='OUTPUT_WORLD'][0]; nt.links.new(pv.outputs[0],out.inputs['Volume']); return pv
def unhaze():   # for the cut-out mask: no air
    w=sc.world
    if not w or not w.use_nodes: return []
    out=[x for x in w.node_tree.nodes if x.type=='OUTPUT_WORLD'][0]; ls=[l for l in w.node_tree.links if l.to_socket==out.inputs['Volume']]; kept=[(l.from_socket,l.to_socket) for l in ls]
    for l in ls: w.node_tree.links.remove(l)
    return kept
def rehaze(kept):
    for a,b in kept: sc.world.node_tree.links.new(a,b)
def dirt(dist=.3,amount=.62):
    for m in bpy.data.materials:
        if not m.use_nodes or not m.name.startswith(('stone','wood','cloth','sand','rug','plain')): continue
        t=m.node_tree; b=t.nodes.get('Principled BSDF')
        if not b: continue
        inp=b.inputs['Base Color']; src=inp.links[0].from_socket if inp.links else None
        ao=t.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples=8; ao.inputs['Distance'].default_value=dist
        if src: t.links.new(src,ao.inputs['Color'])
        else: ao.inputs['Color'].default_value=inp.default_value[:]
        mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=amount
        if src: t.links.new(src,mx.inputs[6])
        else: mx.inputs[6].default_value=inp.default_value[:]
        sh=t.nodes.new('ShaderNodeMath'); sh.operation='POWER'; t.links.new(ao.outputs['AO'],sh.inputs[0]); sh.inputs[1].default_value=1.6   # deeper in the corners than out of them
        cr=t.nodes.new('ShaderNodeCombineColor'); [t.links.new(sh.outputs[0],cr.inputs[i]) for i in range(3)]; t.links.new(cr.outputs[0],mx.inputs[7]); t.links.new(mx.outputs[2],inp)
