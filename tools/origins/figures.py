# The people of the origins film: posed MakeHuman bodies (CC0, the repo's own) in robes that are real cloth, dropped once and frozen.
# python figures.py <name>   bakes $OR_WORK/fig/<name>.blend (a collection "person": skin, hair, robe, sash, turban ...), about half a minute each
# Everybody faces -y and stands (or sits) on z = 0. shots.py colours and places them. See FIGS at the end for who there is.
import bpy, sys, math, os, bmesh
import numpy as np
from mathutils import Vector as V, Matrix as M, Quaternion as Q, noise
WORK=os.environ.get('OR_WORK','.')+'/'
def empty(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name,v,f,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],f); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
def frozen(o,name):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=bpy.data.meshes.new_from_object(e,depsgraph=dg); m.transform(o.matrix_world); n=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(n)
    for p in m.polygons: p.use_smooth=True
    return n
def capsule(a,b,ra,rb,n=14,rings=5):   # verts, faces of a rounded cone from a to b
    a,b=V(a),V(b); d=(b-a); L=d.length; d=d.normalized() if L>1e-6 else V((0,0,1)); u=d.orthogonal().normalized(); w=d.cross(u); P=[];F=[]
    prof=[(-ra*math.cos(t),ra*math.sin(t)) for t in np.linspace(.12,math.pi/2,rings)]+[(L+rb*math.sin(t),rb*math.cos(t)) for t in np.linspace(0,math.pi/2-.12,rings)]
    for h,r in prof:
        for i in range(n): t=2*math.pi*i/n; P.append(a+d*h+u*(r*math.cos(t))+w*(r*math.sin(t)))
    for j in range(len(prof)-1):
        for i in range(n): q=j*n+i; k=j*n+(i+1)%n; F.append((q,k,k+n,q+n))
    F.append(tuple(range(n))[::-1]); F.append(tuple(range((len(prof)-1)*n,len(prof)*n))); return P,F
def bake(name,P):
    """P: hips (x,y,z), lean (deg forward), twist, nod, turn, feet/knees (l, r), hands/elbows (l, r), curl, garb, hem, flare, beard, hair, turban, frames"""
    empty(); sc=bpy.context.scene; bpy.ops.import_scene.gltf(filepath=WORK+'glb/'+P.get('base','normie_m')+'.glb')
    rig=[o for o in sc.objects if o.type=='ARMATURE'][0]; ob={o.name.split('.')[-1] if '.' in o.name else o.name:o for o in sc.objects if o.type=='MESH'}
    for k in list(ob):
        if not k.startswith(('Human','eyebrow','high-poly','eyelashes','short0')): bpy.data.objects.remove(ob.pop(k))
    for k in list(ob):
        if k.startswith('eyebrow'): ob['brow']=ob.pop(k)
        if k.startswith('short0'): ob['hair']=ob.pop(k)
    if rig.animation_data: rig.animation_data_clear()
    W=rig.matrix_world.copy(); B=rig.pose.bones
    for b in B: b.rotation_mode='QUATERNION'; b.rotation_quaternion=(1,0,0,0); b.location=(0,0,0)
    up=bpy.context.view_layer.update; up()
    H=lambda n:W@B[n].head
    def setm(b,rot,head=None):   # give a bone a rotation in the world, keep (or move) its head
        m=rot.to_matrix().to_4x4(); m.translation=head if head is not None else W@b.head; b.matrix=W.inverted()@m; up()
    def rotw(n,axis,deg):
        b=B[n]; q=Q(axis,math.radians(deg))@(W@b.matrix).to_quaternion(); setm(b,q)
    def aim(n,to):
        b=B[n]; m=W@b.matrix; d=(V(to)-m.translation).normalized(); cur=m.to_quaternion()@V((0,1,0)); setm(b,cur.rotation_difference(d)@m.to_quaternion())
    def limb(up_,lo,end,target,pole):
        a=H(up_); l1=(H(lo)-a).length; l2=(H(end)-H(lo)).length; t=V(target); d=t-a; D=min(d.length,(l1+l2)*.995); dn=d.normalized(); x=(l1*l1-l2*l2+D*D)/(2*D); h=math.sqrt(max(0,l1*l1-x*x)); p=V(pole)-a; p=(p-dn*p.dot(dn)).normalized(); k=a+dn*x+p*h; aim(up_,k); aim(lo,a+dn*D)
    rest={n:H(n) for n in ('pelvis','spine_01','spine_03','clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r','neck_01','head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r')}
    hem=P.get('hem',.12); garb=P.get('garb','robe'); fl=P.get('flare',.34); bare=garb=='bare'
    # the shape under the cloth, and the cloth before it falls
    cap=[('spine_01',rest['pelvis']+V((0,.01,.02)),rest['spine_03'],.145,.13),('spine_03',rest['spine_03'],rest['neck_01']+V((0,.03,-.10)),.135,.115),('neck_01',rest['neck_01'],rest['head'],.055,.05)]
    for s in 'lr':
        cap+=[('spine_03',rest['neck_01']+V((0,.02,-.09)),rest['upperarm_'+s]+V((0,.0,-.005)),.06,.062),('upperarm_'+s,rest['upperarm_'+s],rest['lowerarm_'+s],.058,.045),('lowerarm_'+s,rest['lowerarm_'+s],rest['hand_'+s],.045,.032),('thigh_'+s,rest['thigh_'+s],rest['calf_'+s],.088,.062),('calf_'+s,rest['calf_'+s],rest['foot_'+s],.060,.045)]
    for s in 'lr': bl=W@rig.data.bones['ball_'+s].head_local; fo=rest['foot_'+s]; cap.append(('foot_'+s,fo+V((0,.03,-.03)),V((bl.x,bl.y-.05,.035)),.042,.036))
    if garb=='hood': cap.append(('head',rest['head']+V((0,.02,.05)),rest['head']+V((0,.02,.13)),.10,.10))
    vs=[];fs=[];wg=[]
    for bn,a,b,ra,rb in cap:
        p,f=capsule(a,b,ra,rb); o0=len(vs); vs+=p; fs+=[tuple(i+o0 for i in q) for q in f]; wg+=[bn]*len(p)
    body=mesh('body',vs,fs)
    def weight(o,names):
        for n in set(names): g=o.vertex_groups.new(name=n); g.add([i for i,x in enumerate(names) if x==n],1,'REPLACE')
        m=o.modifiers.new('a','ARMATURE'); m.object=rig
    weight(body,wg)
    # the garment
    ease=P.get('ease',.030); gs=[];gf=[]
    def add(p,f): o0=len(gs); gs.extend(p); gf.extend([tuple(i+o0 for i in q) for q in f])
    for bn,a,b,ra,rb in cap:
        if bn.startswith(('thigh','calf','foot')) or bn=='neck_01': continue
        if bare and 'arm' in bn: continue
        k=P.get('sleeve',1.0) if bn.startswith('lowerarm') else 1; r2=rb+ease*(k*1.4 if bn.startswith('lowerarm') else 1); add(*capsule(a,b+(b-a).normalized()*(.03 if bn.startswith('lowerarm') else 0),ra+ease,r2,20,6))
    wz=rest['pelvis'].z+.12; n=40; top=[];
    prof=[(wz+.02,.10),(wz,.165)]+[(wz-(wz-hem)*t,.17+(fl-.17)*t**.85) for t in np.linspace(.05,1,16)]
    pv=[];pf=[]
    for z,r in prof:
        for i in range(n): t=2*math.pi*i/n; pv.append(V((r*math.cos(t)*1.05,.01+r*math.sin(t)*.92,z)))
    for j in range(len(prof)-1):
        for i in range(n): q=j*n+i; k=j*n+(i+1)%n; pf.append((q,q+n,k+n,k))
    pf.append(tuple(range(n))); pf.append(tuple(range((len(prof)-1)*n,len(prof)*n))[::-1]); add(pv,pf)
    g=mesh('robe',gs,gf); bpy.context.view_layer.objects.active=g; g.select_set(True)
    m=g.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=P.get('vox',.0178); m.use_smooth_shade=True; s=g.modifiers.new('s','SMOOTH'); s.iterations=6; s.factor=.5
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(g.evaluated_get(dg)); bpy.data.objects.remove(g); g=bpy.data.objects.new('robe',me); sc.collection.objects.link(g)
    hood=garb=='hood'; head=rest['head']; nk=rest['neck_01']
    bm=bmesh.new(); bm.from_mesh(me); kill=[]
    for v in bm.verts:
        c=v.co; cut=c.z<hem+.012
        for s_ in 'lr':
            h=rest['hand_'+s_]; d=(h-rest['lowerarm_'+s_]).normalized()
            if (c-h).dot(d)>.004 and (c-h).length<.16: cut=True
            if P.get('short'):
                e_=rest['lowerarm_'+s_]; u_=rest['upperarm_'+s_]
                if (c-u_).dot((e_-u_).normalized())>(e_-u_).length*P['short'] and abs(c.x)>.17 and c.z>wz-.05: cut=True
        if not hood and c.z>nk.z-.035-(.045 if c.y<nk.y-.02 else 0) and abs(c.x)<.098: cut=True
        if hood and c.y<head.y-.045 and c.z>head.z-.045 and abs(c.x)<.078 and c.z<head.z+.185: cut=True
        if bare and c.z>nk.z-.30: cut=True
        if cut: kill.append(v)
    bmesh.ops.delete(bm,geom=kill,context='VERTS')
    parts=[]; seen=set()      # only the garment itself: crumbs left by the cut would fall on the floor
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); isl=[]
        while st:
            x=st.pop(); isl.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y); st.append(y)
        parts.append(isl)
    big=max(len(p) for p in parts); bmesh.ops.delete(bm,geom=[v for p in parts if len(p)<big*.5 for v in p],context='VERTS')
    for _ in range(24):       # and a clean edge at the hem, the cuffs and the neck
        nw={}
        for v in bm.verts:
            if v.is_boundary:
                nb=[e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(nb)==2: nw[v]=v.co*.4+(nb[0]+nb[1])*.3
        for v,c in nw.items(): v.co=c
    bm.to_mesh(me); bm.free()
    # what the cloth remembers of its cut, for the hem, the belt and the print
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); at=me.attributes.new('cut','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.column_stack([np.arctan2(co[:,1],co[:,0]),co[:,0],(co[:,2]-hem)/(wz-hem)]).ravel().astype(np.float32))
    segs=[(bn,np.array(a),np.array(b)) for bn,a,b,_,_ in cap if not bn.startswith(('calf','thigh','foot'))]; D=[]
    for bn,a,b in segs: ab=b-a; t=np.clip(((co-a)@ab)/max(1e-9,ab@ab),0,1); D.append(np.linalg.norm(co-a-t[:,None]*ab,axis=1))
    near=np.argmin(np.array(D),0); names=[segs[i][0] if co[k,2]>wz-.02 else 'spine_01' for k,i in enumerate(near)]; weight(g,names)
    pin=np.zeros(len(co)); 
    if not bare: pin[(co[:,2]>nk.z-.115)&(np.abs(co[:,0])<.12)]=1
    if hood: pin[(co[:,2]>head.z+.10)]=.9
    belt=not hood and garb!='loose'
    if belt: pin[np.abs(co[:,2]-wz-.005)<.025]=.97
    if bare: pin[co[:,2]>wz-.02]=1
    pg=g.vertex_groups.new(name='pin')
    for i in np.where(pin>0)[0]: pg.add([int(i)],float(pin[i]),'REPLACE')
    # ---- the pose
    hip=V(P.get('hips',(0,0,1.0))); lean=P.get('lean',0)
    b=B['pelvis']; q0=(W@b.matrix).to_quaternion(); setm(b,Q((0,0,1),math.radians(P.get('yaw',0)))@Q((1,0,0),math.radians(lean*.4))@q0,hip)
    for n in('spine_01','spine_02','spine_03'): rotw(n,(1,0,0),lean*.28); rotw(n,(0,0,1),P.get('twist',0)/3); rotw(n,(0,1,0),P.get('side',0)/3)
    for i,s in enumerate('lr'):
        limb('thigh_'+s,'calf_'+s,'foot_'+s,P['feet'][i],P['knees'][i]); limb('upperarm_'+s,'lowerarm_'+s,'hand_'+s,P['hands'][i],P['elbows'][i])
        if P.get('point'): aim('hand_'+s,V(P['point'][i])); 
        if P.get('toe'): aim('foot_'+s,H('foot_'+s)+V(P['toe'][i]))
        r=P.get('roll',(0,0))[i]
        if r: b=B['hand_'+s]; ax=(W@b.matrix).to_quaternion()@V((0,1,0)); rotw('hand_'+s,ax,r)
        cu=P.get('curl',(25,25))[i]; bq=(W@B['hand_'+s].matrix).to_quaternion()
        for f in('index','middle','ring','pinky'):
            for j in '123': bb=B[f'{f}_0{j}_{s}']; e=cu*(P.get('indexk',(1,1))[i] if f=='index' else 1); bb.rotation_quaternion=Q((1,0,0),math.radians(e))
    up()
    rotw('neck_01',(1,0,0),P.get('nod',0)*.45); rotw('head',(1,0,0),P.get('nod',0)*.55); rotw('neck_01',(0,0,1),P.get('turn',0)*.4); rotw('head',(0,0,1),P.get('turn',0)*.6)
    aimb={b.name:(b.rotation_quaternion.copy(),b.location.copy()) for b in B}
    N=P.get('go',34); END=P.get('frames',78)
    for b in B:
        q,l=aimb[b.name]
        for f,qq,ll in((1,Q(),V()),(N,q,l)): b.rotation_quaternion=qq; b.location=ll; b.keyframe_insert('rotation_quaternion',frame=f); b.keyframe_insert('location',frame=f)
    body.modifiers.new('c','COLLISION'); body.collision.thickness_outer=.006; body.collision.cloth_friction=6
    bpy.ops.mesh.primitive_plane_add(size=8); gr=bpy.context.object; gr.modifiers.new('c','COLLISION'); gr.collision.cloth_friction=18; gr.collision.thickness_outer=.008
    if P.get('seat'):
        x,y,z,sx,sy=P['seat']; bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z/2)); st=bpy.context.object; st.scale=(sx,sy,z); st.modifiers.new('c','COLLISION'); st.collision.cloth_friction=15
    c=g.modifiers.new('cloth','CLOTH'); cs=c.settings; cs.quality=5; cs.mass=.2; cs.vertex_group_mass='pin'; cs.tension_stiffness=P.get('stiff',12); cs.compression_stiffness=8; cs.shear_stiffness=4; cs.bending_stiffness=P.get('bend',.06); cs.air_damping=1.2; c.collision_settings.collision_quality=2; c.collision_settings.distance_min=.005; c.point_cache.frame_end=END
    if P.get('wind'):
        w=bpy.data.objects.new('w',None); sc.collection.objects.link(w); bpy.ops.object.effector_add(type='WIND',location=(0,-3,1)); w=bpy.context.object; w.rotation_euler=V((0,1,.12)).to_track_quat('Z','Y').to_euler(); w.field.strength=P['wind']; w.field.noise=2
    for f in range(1,END+1): sc.frame_set(f)
    R=[]; R.append(frozen(g,'robe')); bpy.data.objects.remove(g)
    for k,nm in(('Human','skin'),('brow','brow'),('high-poly','eyes'),('eyelashes01','lash'),('hair','hair')):
        if k=='hair' and not P.get('hair'): continue
        o=ob[k]
        if k=='Human':   # only what shows: the head, the hands and, with short sleeves, the arms. The rest would poke through the cloth
            show=('head','neck_01','hand','index','middle','ring','pinky','thumb','lowerarm')+(('upperarm',) if P.get('short') else ()); ids={g_.index for g_ in o.vertex_groups if g_.name.startswith(show)}; bm=bmesh.new(); bm.from_mesh(o.data); L=bm.verts.layers.deform.active
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if sum(x for q_,x in v[L].items() if q_ in ids)<.35],context='VERTS'); bm.to_mesh(o.data); bm.free()
        R.append(frozen(o,nm))
    if P.get('skinbody') or P.get('feetshow'):
        o=body; ids={g_.index for g_ in o.vertex_groups if g_.name.startswith(('calf','foot'))}; bm=bmesh.new(); bm.from_mesh(o.data); L=bm.verts.layers.deform.active; bmesh.ops.delete(bm,geom=[v for v in bm.verts if not any(q_ in ids for q_ in v[L].keys())],context='VERTS'); bm.to_mesh(o.data); bm.free(); R.append(frozen(body,'legs'))
    r_=R[0].modifiers.new('s','SMOOTH'); r_.iterations=2; r_.factor=.4
    # the belt, wound twice, and one end that hangs
    hb=W@B['head'].matrix@(W@rig.data.bones['head'].matrix_local).inverted()   # from the rest head to the posed one
    sp=W@B['spine_01'].matrix@(W@rig.data.bones['spine_01'].matrix_local).inverted()
    if belt:
        v=[];f=[];n,mm=72,9
        for i in range(n):
            t=2*math.pi*i/n; 
            for j in range(mm): a=2*math.pi*j/mm; rr=.165+.008+.009*math.cos(a); z=.034*math.sin(a); v.append(sp@V((rr*1.06*math.cos(t),.018+rr*.96*math.sin(t),wz+.004+z+.006*math.sin(t*3+j)+.004*math.sin(9*t))))
        for i in range(n):
            for j in range(mm): f.append((i*mm+j,((i+1)%n)*mm+j,((i+1)%n)*mm+(j+1)%mm,i*mm+(j+1)%mm))
        R.append(mesh('sash',v,f))
    C=rest['head']+V((0,.012,.095))
    if P.get('hair') and P.get('knot',P.get('base')=='chud_m'):   # his hair is tied up
        kc=rest['head']+V((0,.088,.150)); v=[];f=[];n,mm=40,20
        for j in range(mm+1):
            el=-math.pi/2+math.pi*j/mm
            for i in range(n): t=2*math.pi*i/n; r=.036*(1+.07*math.sin(el*9+t*2)); v.append(hb@(kc+V((r*math.cos(el)*math.cos(t),r*1.05*math.sin(el)*.9+.012*math.cos(el)*math.cos(t),r*math.cos(el)*math.sin(t)))))
        for j in range(mm):
            for i in range(n): f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        R.append(mesh('hairknot',v,f))
        rng=np.random.default_rng(9); cu=bpy.data.curves.new('hs','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0009; cu.bevel_resolution=0; ce=rest['head']+V((0,.018,.082)); sf=lambda d,g=1.0: ce+V((d.x*.079*g,d.y*.103*g,d.z*.100*g)); kd=(kc-ce).normalized()
        for i in range(2600):   # combed back into the knot, strand by strand
            d=V((rng.normal(),rng.normal(),rng.normal())).normalized()
            if d.y<-.30 and d.z<.62 or d.z<-.30 or (abs(d.x)>.75 and d.y<.12 and d.z<.10): continue
            g=1.0+rng.uniform(.0,.05); s_=cu.splines.new('BEZIER'); s_.bezier_points.add(4)
            for q,bp in enumerate(s_.bezier_points):
                t=q/4; p=sf(d.slerp(kd,t) if d.dot(kd)>-.98 else kd,g+.03*math.sin(math.pi*t)) if t<1 else kc+V((rng.normal(0,.014),-.012,rng.normal(0,.014))); bp.co=hb@p; bp.handle_left_type=bp.handle_right_type='AUTO'
        for i in range(34):     # and a few that got away
            d=V((rng.choice((-1,1))*rng.uniform(.75,1),rng.uniform(-.35,.5),rng.uniform(-.2,.3))).normalized(); p0=sf(d,1.03); s_=cu.splines.new('BEZIER'); s_.bezier_points.add(3); L=rng.uniform(.04,.11)
            for q,bp in enumerate(s_.bezier_points): t=q/3; bp.co=hb@(p0+V((d.x*.012*t,.02*math.sin(t*2+i),-L*t))); bp.handle_left_type=bp.handle_right_type='AUTO'; bp.radius=1-.6*t
        o=bpy.data.objects.new('hs',cu); sc.collection.objects.link(o); R.append(frozen(o,'hairs')); bpy.data.objects.remove(o)
    if P.get('turban'):
        kind=P['turban']; v=[];f=[];n,mm=96,30; big=1.0 if kind==1 else kind
        for j in range(mm+1):
            p=j/mm; el=-.42+p*(math.pi/2+.42)
            for i in range(n):
                t=2*math.pi*i/n; wrap=abs(math.sin((el*5.2+.55*math.cos(t+.5))*1.0)); fold=.35*math.sin(el*30+3*math.cos(t+.5)); r=(.112+.020*big*math.cos(el)+.012*big*(wrap+fold*.35)*math.cos(el)**.5); v.append(hb@(C+V((r*math.cos(el)*math.cos(t)*.92,r*math.cos(el)*math.sin(t)*1.06,(r*.86*math.sin(el)+.012-.022*math.sin(t)+(.0 if el>0 else 0))))))
        for j in range(mm):
            for i in range(n): f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        R.append(mesh('turban',v,f))
    if P.get('beard'):
        L=P['beard']; bk=.016 if P.get('base')=='chud_m' else 0; rng=np.random.default_rng(4); cu=bpy.data.curves.new('beard','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0007; cu.bevel_resolution=0; hd=rest['head']
        for i in range(1700):
            a=rng.uniform(-1.35,1.35); hgt=rng.uniform(0,1); r=.068+.006*rng.normal(0,.4); y=hd.y-.012+bk-math.cos(a)*(.078+.004*hgt); x=math.sin(a)*(.066-.006*(1-hgt)); z=hd.z-.052+.030*hgt+.055*(abs(a)/1.35)**1.5; p0=V((x,y,z)); ln=L*(1-.55*(abs(a)/1.35))*rng.uniform(.6,1); s_=cu.splines.new('BEZIER'); s_.bezier_points.add(3)
            for k,bp in enumerate(s_.bezier_points): t=k/3; bp.co=hb@(p0+V((x*-.35*t*ln/.1*.5+rng.normal(0,.003)*t,-.020*math.sin(min(1,t*1.6)*math.pi*.6)-(.018*t),-ln*t))); bp.handle_left_type=bp.handle_right_type='AUTO'; bp.radius=1-.6*t
        o=bpy.data.objects.new('beard',cu); sc.collection.objects.link(o); R.append(frozen(o,'beard')); bpy.data.objects.remove(o)
    if P.get('mask'):
        pass
    J={n:tuple(W@B[n].head) for n in rest}; [J.__setitem__(b_.name,tuple(W@b_.head)) for b_ in B if b_.name[:3] in('ind','mid','rin','pin','thu')]; J['thumb_tip_r']=tuple(W@B['thumb_03_r'].tail); J['tip_l']=tuple(W@B['index_03_l'].tail); J['tip_r']=tuple(W@B['index_03_r'].tail)
    col=bpy.data.collections.new('person'); 
    for o in R: col.objects.link(o); o['joints']=str(J)
    bpy.data.libraries.write(WORK+f'fig/{name}.blend',{col},fake_user=True); print('BAKED',name,{k:tuple(round(x,2) for x in v) for k,v in J.items() if k in('head','hand_l','hand_r','tip_r')})
SIT=dict(hips=(0,.06,.13),feet=((-.20,-.24,.07),(.20,-.30,.07)),knees=((.55,-.32,.10),(-.55,-.32,.10)),hem=.10,flare=.42,toe=((-.10,-.03,0),(.10,-.03,0)))
def sit(**k): return {**SIT,**k}
STAND=dict(hips=(0,0,.985),feet=((.11,.03,.08),(-.11,-.03,.08)),knees=((.13,-1,.5),(-.13,-1,.5)),hands=((.30,-.05,.86),(-.30,-.05,.86)),elbows=((.45,.25,1.15),(-.45,.25,1.15)),curl=(20,20))
def stand(**k): return {**STAND,**k}
FIGS={
 # sitting at a board: the left hand rests on the knee, the right reaches out over the table
 'reach':sit(lean=16,nod=14,hands=((.30,-.30,.25),(-.10,-.56,.42)),elbows=((.55,.0,.2),(-.55,-.2,.2)),point=((.34,-.40,.20),(-.08,-.72,.38)),curl=(18,22),beard=.10,turban=1),
 'pick':sit(lean=16,nod=14,hands=((.30,-.30,.25),(-.10,-.56,.46)),elbows=((.55,.0,.2),(-.55,-.2,.2)),point=((.34,-.40,.20),(-.06,-.70,.385)),curl=(18,30),beard=.10,turban=1),
 'think':sit(lean=20,nod=18,hands=((.10,-.40,.36),(-.26,-.36,.24)),elbows=((.42,-.10,.2),(-.55,0,.2)),point=((.05,-.42,.46),(-.28,-.46,.20)),curl=(40,20),beard=.07,turban=1),
 # Vidhan works bent and exact, both hands on the board; Anant sits loose and holds a piece up to the light
 'vwork':sit(lean=24,nod=20,hands=((.13,-.52,.40),(-.12,-.56,.41)),elbows=((.50,-.1,.3),(-.50,-.1,.3)),point=((.06,-.68,.36),(-.06,-.72,.36)),curl=(24,30),beard=.09,turban=1),
 'awork':sit(base='chud_m',lean=8,nod=6,hands=((.10,-.44,.56),(-.09,-.43,.54)),elbows=((.42,-.12,.25),(-.42,-.12,.25)),point=((.03,-.52,.66),(-.03,-.50,.65)),curl=(38,38),short=.55,hair=1),
 'areach':sit(base='chud_m',lean=16,nod=12,hands=((.28,-.30,.25),(-.10,-.56,.42)),elbows=((.55,.0,.2),(-.55,-.2,.2)),point=((.32,-.40,.20),(-.08,-.72,.38)),curl=(18,22),short=.55,hair=1),
 # on their knees before the king: one bows, one does not quite
 'vkneel':dict(hips=(0,.10,.30),feet=((.10,.36,.05),(-.10,.36,.05)),knees=((.16,-.6,.05),(-.16,-.6,.05)),toe=((0,.1,-.02),(0,.1,-.02)),lean=24,nod=26,hands=((.13,-.30,.34),(-.13,-.30,.34)),elbows=((.5,.05,.4),(-.5,.05,.4)),point=((.10,-.42,.31),(-.10,-.42,.31)),hem=.10,flare=.40,beard=.09,turban=1),
 'akneel':dict(base='chud_m',hips=(0,.10,.30),feet=((.10,.36,.05),(-.10,.36,.05)),knees=((.16,-.6,.05),(-.16,-.6,.05)),toe=((0,.1,-.02),(0,.1,-.02)),lean=8,nod=0,hands=((.15,-.24,.36),(-.15,-.24,.36)),elbows=((.45,.1,.4),(-.45,.1,.4)),point=((.14,-.36,.32),(-.14,-.36,.32)),hem=.12,flare=.36,short=.55,hair=1),
 'king':dict(hips=(0,.05,.60),feet=((.17,-.42,.09),(-.13,-.46,.09)),knees=((.22,-1,.75),(-.18,-1,.75)),lean=4,nod=4,hands=((.36,-.24,.76),(-.34,-.22,.76)),elbows=((.55,.2,.75),(-.55,.2,.75)),point=((.37,-.4,.72),(-.35,-.4,.72)),curl=(35,30),hem=.10,flare=.46,beard=.13,turban=1.5,seat=(0,.12,.49,.8,.6)),
 'kingreach':dict(hips=(0,.05,.60),feet=((.17,-.42,.09),(-.13,-.46,.09)),knees=((.22,-1,.75),(-.18,-1,.75)),lean=26,nod=16,hands=((.36,-.24,.76),(-.10,-.66,.80)),elbows=((.55,.2,.75),(-.55,-.1,.75)),point=((.37,-.4,.72),(-.08,-.82,.74)),curl=(35,26),hem=.10,flare=.46,beard=.13,turban=1.5,seat=(0,.12,.49,.8,.6)),
 'cell':dict(base='chud_m',hips=(0,.12,.13),feet=((.11,-.36,.07),(-.11,-.33,.07)),knees=((.17,-.5,1.2),(-.17,-.5,1.2)),lean=18,nod=30,hands=((-.05,-.40,.40),(.05,-.42,.37)),elbows=((.45,-.2,.4),(-.45,-.2,.4)),curl=(20,20),hem=.12,flare=.36,short=.55,hair=1),
 'stand':stand(turban=1,beard=.08,hem=.14,flare=.33),
 'spear':stand(turban=1,beard=.08,hem=.38,flare=.30,hands=((.30,-.05,.86),(-.30,-.30,1.22)),elbows=((.45,.25,1.15),(-.5,.0,1.0)),curl=(20,60),skinbody=1),
 'pole':stand(turban=1,hem=.45,flare=.27,lean=12,hands=((.14,-.42,1.42),(.10,-.44,1.02)),elbows=((.45,-.1,1.1),(-.45,-.1,.9)),curl=(60,60),skinbody=1),
 'digger':dict(hips=(0,.16,.32),feet=((.10,.42,.05),(-.12,.38,.05)),knees=((.18,-.6,.05),(-.18,-.6,.05)),toe=((0,.1,-.02),(0,.1,-.02)),lean=38,nod=6,hands=((.24,-.42,.10),(-.06,-.62,.16)),elbows=((.5,-.1,.4),(-.5,-.1,.4)),point=((.26,-.52,.04),(-.04,-.76,.10)),hem=.16,flare=.30,hair=1,knot=1),
 'coat':stand(garb='loose',hem=.42,flare=.27,hair=1,skinbody=1,hands=((.26,-.02,.88),(-.20,-.38,1.10)),elbows=((.42,.25,1.15),(-.45,.1,1.0)),nod=20),
 'chair':dict(hips=(0,.05,.52),feet=((.17,-.30,.09),(-.15,-.34,.09)),knees=((.22,-1,.65),(-.2,-1,.65)),lean=14,nod=12,hands=((.24,-.42,.80),(-.10,-.56,.82)),elbows=((.55,.1,.75),(-.55,.0,.75)),point=((.20,-.56,.77),(-.06,-.72,.78)),curl=(20,26),hem=.12,flare=.36,hair=1,seat=(0,.12,.41,.5,.5)),
 'hoodsit':sit(garb='hood',lean=20,nod=16,hands=((.26,-.34,.26),(-.10,-.54,.42)),elbows=((.55,.0,.2),(-.55,-.2,.2)),point=((.28,-.44,.21),(-.08,-.70,.38)),curl=(18,22),hem=.06,flare=.50),
 'hoodthink':sit(garb='hood',lean=14,nod=22,hands=((.10,-.32,.24),(-.10,-.34,.24)),elbows=((.45,.0,.2),(-.45,0,.2)),hem=.06,flare=.50),
 'hoodstand':stand(garb='hood',hem=.03,flare=.40,nod=16,hands=((.06,-.26,1.10),(-.06,-.27,1.08)),elbows=((.5,.1,1.1),(-.5,.1,1.1))),
 'oldv':sit(lean=20,nod=16,hands=((.28,-.30,.25),(-.10,-.56,.42)),elbows=((.55,.0,.2),(-.55,-.2,.2)),point=((.32,-.40,.20),(-.08,-.72,.38)),curl=(18,22),beard=.20,turban=1),
 'olda':sit(base='chud_m',lean=12,nod=10,hands=((.12,-.34,.24),(-.14,-.36,.24)),elbows=((.5,.05,.2),(-.5,.05,.2)),point=((.12,-.44,.20),(-.12,-.46,.20)),curl=(16,18),hair=1,beard=.22),
}
def mix(a,b,k):
    if isinstance(a,(int,float)): return a+(b-a)*k
    return tuple(mix(x,y,k) for x,y in zip(a,b))
# two nobles who disagree: four moments each, from leaning in to throwing a hand up
A0,A1=FIGS['reach'],{**FIGS['reach'],**dict(lean=6,nod=-6,hands=((.30,-.30,.25),(-.34,-.46,.92)),elbows=((.55,.0,.2),(-.62,-.1,.45)),point=((.34,-.40,.20),(-.38,-.58,1.06)),curl=(18,8))}
B0,B1=FIGS['think'],{**FIGS['think'],**dict(lean=24,nod=2,hands=((.10,-.40,.36),(-.16,-.62,.62)),elbows=((.42,-.10,.2),(-.55,-.2,.3)),point=((.05,-.42,.46),(-.14,-.82,.66)),curl=(40,62),indexk=(1,.05))}
for i in range(4):
    for n,(a,b) in(('arga',(A0,A1)),('argb',(B0,B1))): FIGS[f'{n}{i}']={k:(mix(a[k],b[k],i/3) if isinstance(a[k],(int,float,tuple)) and k in b else a[k]) for k in a}|({'indexk':mix((1,1),b.get('indexk',(1,1)),i/3)})
# a run and a walk, as ten and eight moments of one step cycle
def gait(ph,run):
    P={}; feet=[];knees=[];hands=[];elb=[];toe=[]; hz=.96 if run else .975
    for i,sx in enumerate((1,-1)):
        t=(ph+(.5 if i else 0))%1; st=.60 if run else .36   # half a stride
        if t<(.36 if run else .6): k=t/(.36 if run else .6); y=-st*.75+st*1.55*k; z=.08+(.10*max(0,k-.7)/.3 if run else .07*max(0,k-.75)/.25); to=(0,-.13,-.03-.1*max(0,k-.6))
        else: k=(t-(.36 if run else .6))/(1-(.36 if run else .6)); y=st*.8-st*1.55*(k*k*(3-2*k)); z=.08+(.42 if run else .14)*math.sin(math.pi*min(1,k*1.05))**.9+(.10 if run else .07)*(1-k); to=(0,-.10,-.10*(1-k)+.03*k)
        feet.append((sx*.07,y,z)); knees.append((sx*.10,-2,.9)); toe.append(to)
        a=math.cos(2*math.pi*(t-.08)); fw=a*(.30 if run else .16)   # the arm goes with the other leg
        hands.append((sx*.24,(-.16+fw) if run else (-.03+fw),(1.13-.12*a) if run else .88)); elb.append((sx*.42,.8,1.0))
    P=dict(hips=(0,0,hz+(.035 if run else .012)*math.cos(4*math.pi*(ph-.18))),feet=tuple(feet),knees=tuple(knees),toe=tuple(toe),hands=tuple(hands),elbows=tuple(elb),lean=20 if run else 4,nod=-10 if run else 0,twist=(10 if run else 5)*math.cos(2*math.pi*ph),curl=(40,40),skinbody=1); return P
for i in range(10): FIGS[f'run{i}']={**gait(i/10,1),**dict(base='chud_m',hem=.52,flare=.30,short=.55,hair=1,wind=260,go=26,frames=46,bend=.03,vox=.021)}
for i in range(8): FIGS[f'walk{i}']={**gait(i/8,0),**dict(hem=.34,flare=.28,turban=1,go=26,frames=44,vox=.022)}
if __name__=='__main__':
    for n in sys.argv[1:]: bake(n,FIGS[n])
