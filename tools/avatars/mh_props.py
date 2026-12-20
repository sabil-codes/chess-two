import bpy, math
from mathutils import Vector, Matrix
def mat(name,col,rough=.4,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=list(col)+[1]; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m
def eye_center(eyes):
    dg=bpy.context.evaluated_depsgraph_get(); e=eyes.evaluated_get(dg); m=e.to_mesh()
    ps=[e.matrix_world@v.co for v in m.vertices]; e.to_mesh_clear()
    return sum(ps,Vector())/len(ps), max(p.x for p in ps)-min(p.x for p in ps)
def parent_head(o, rig):
    mw=o.matrix_world.copy(); o.parent=rig; o.parent_type='BONE'; o.parent_bone='head'; o.matrix_world=mw
def headset(eyes, rig, s=1.0):
    c,ew=eye_center(eyes); hw=ew*1.08*s   # half head width from eye spread
    ctr=c+Vector((0,hw*0.95,hw*0.15))    # middle of skull, behind the eyes
    black=mat('hs',(0.03,0.03,0.035),.35); red=mat('hsr',(0.8,0.06,0.06),.4)
    out=[]
    bpy.ops.mesh.primitive_torus_add(major_radius=hw*1.12,minor_radius=hw*.09,location=ctr+Vector((0,0,hw*.05)),rotation=(math.radians(90),0,0))
    b=bpy.context.object; b.scale=(1,1.15,1); b.data.materials.append(black); out.append(b)
    for sx in (-1,1):
        bpy.ops.mesh.primitive_cylinder_add(radius=hw*.42,depth=hw*.32,location=ctr+Vector((sx*hw*1.08,0,-hw*.3)),rotation=(0,math.radians(90),0))
        bpy.context.object.data.materials.append(black); out.append(bpy.context.object)
        bpy.ops.mesh.primitive_cylinder_add(radius=hw*.3,depth=hw*.04,location=ctr+Vector((sx*hw*1.26,0,-hw*.3)),rotation=(0,math.radians(90),0))
        bpy.context.object.data.materials.append(red); out.append(bpy.context.object)
    # mic boom from the right cup to the mouth
    a=ctr+Vector((-hw*1.1,-hw*.2,-hw*.4)); z=c+Vector((-hw*.35,-hw*.35,-hw*1.0))
    mid=(a+z)/2; d=z-a
    bpy.ops.mesh.primitive_cylinder_add(radius=hw*.035,depth=d.length,location=mid)
    bm=bpy.context.object; bm.rotation_euler=d.to_track_quat('Z','Y').to_euler(); bm.data.materials.append(black); out.append(bm)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.1,location=z); bpy.context.object.data.materials.append(black); out.append(bpy.context.object)
    for o in out: parent_head(o,rig)
    return out
def crown(eyes, rig, tilt=12, hair=None):
    c,ew=eye_center(eyes); hw=ew*1.08
    top=c+Vector((0.012,hw*0.55,hw*1.38))
    if hair is not None:
        dg=bpy.context.evaluated_depsgraph_get(); e=hair.evaluated_get(dg); m=e.to_mesh()
        zs=[(e.matrix_world@v.co).z for v in m.vertices]; e.to_mesh_clear()
        top.z=max(zs)-hw*.12
    gold=mat('gold',(1.0,0.76,0.25),.25,1.0); ruby=mat('ruby',(0.75,0.03,0.08),.15)
    out=[]
    r=hw*0.5
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=hw*.18,location=top,end_fill_type='NOTHING')
    band=bpy.context.object; band.data.materials.append(gold); out.append(band)
    sol=band.modifiers.new('s','SOLIDIFY'); sol.thickness=hw*.03
    for i in range(6):
        a=i/6*2*math.pi
        p=top+Vector((math.cos(a)*r,math.sin(a)*r,hw*.15))
        bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=hw*.09,radius2=0,depth=hw*.22,location=p)
        bpy.context.object.data.materials.append(gold); out.append(bpy.context.object)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.035,location=p+Vector((0,0,hw*.12)))
        bpy.context.object.data.materials.append(gold); out.append(bpy.context.object)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.05,location=top+Vector((0,-r*1.02,0)))
    bpy.context.object.data.materials.append(ruby); out.append(bpy.context.object)
    # tilt the whole crown a little to one side, about its own centre
    R=Matrix.Translation(top)@Matrix.Rotation(math.radians(tilt),4,'Y')@Matrix.Translation(-top)
    for o in out: o.matrix_world=R@o.matrix_world
    bpy.context.view_layer.update()
    for o in out: parent_head(o,rig)
    return out
def glasses(eyes, rig):
    c,ew=eye_center(eyes); hw=ew*1.08
    frame=mat('frame',(0.02,0.02,0.02),.3); lens=mat('lens',(0.02,0.03,0.05),.05,0.6)
    led=bpy.data.materials.new('led'); led.use_nodes=True; b=led.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value=(1,0.05,0.03,1); b.inputs['Emission Strength'].default_value=6
    out=[]
    front=c+Vector((0,-hw*.42,hw*.02))
    for sx in (-1,1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=hw*.36,depth=hw*.06,location=front+Vector((sx*hw*.42,0,0)),rotation=(math.radians(90),0,0))
        l=bpy.context.object; l.scale=(1.15,0.85,1); l.data.materials.append(lens); out.append(l)
        bpy.ops.mesh.primitive_torus_add(major_radius=hw*.37,minor_radius=hw*.045,location=front+Vector((sx*hw*.42,-hw*.01,0)),rotation=(math.radians(90),0,0))
        t=bpy.context.object; t.scale=(1.15,0.85,1); t.data.materials.append(frame); out.append(t)
        # arm back to the ear
        bpy.ops.mesh.primitive_cube_add(size=1,location=c+Vector((sx*hw*.86,hw*.35,hw*.05)))
        a=bpy.context.object; a.scale=(hw*.05,hw*.95,hw*.08); a.data.materials.append(frame); out.append(a)
        # big blinking recording light and a little camera lens on each side
        bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.075,location=front+Vector((sx*hw*.8,-hw*.04,hw*.28)))
        bpy.context.object.data.materials.append(led); out.append(bpy.context.object)
    bpy.ops.mesh.primitive_cube_add(size=1,location=front+Vector((0,-hw*.01,hw*.05)))
    br=bpy.context.object; br.scale=(hw*.25,hw*.05,hw*.06); br.data.materials.append(frame); out.append(br)
    # antenna on the right arm
    bpy.ops.mesh.primitive_cylinder_add(radius=hw*.02,depth=hw*1.1,location=c+Vector((-hw*.9,hw*.55,hw*.6)),rotation=(math.radians(-15),math.radians(-10),0))
    bpy.context.object.data.materials.append(frame); out.append(bpy.context.object)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.06,location=c+Vector((-hw*.98,hw*.41,hw*1.12)))
    bpy.context.object.data.materials.append(led); out.append(bpy.context.object)
    for o in out: parent_head(o,rig)
    return out
def cut_below(o, z, jag=0.0, seed=1):
    import bmesh, random
    rnd=random.Random(seed)
    bm=bmesh.new(); bm.from_mesh(o.data); mw=o.matrix_world
    kill=[v for v in bm.verts if (mw@v.co).z < z + (rnd.uniform(-jag,jag) if jag else 0)]
    bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(o.data); bm.free()
def bone_z(rig, name): return (rig.matrix_world@rig.pose.bones[name].head).z
def tophat(eyes, rig, hair=None):
    c,ew=eye_center(eyes); hw=ew*1.08
    top=c+Vector((0,hw*0.5,hw*1.0))
    if hair is not None:
        dg=bpy.context.evaluated_depsgraph_get(); e=hair.evaluated_get(dg); m=e.to_mesh()
        zs=[(e.matrix_world@v.co).z for v in m.vertices]; e.to_mesh_clear(); top.z=max(zs)-hw*.25
    black=mat('hat',(0.02,0.02,0.025),.45); band=mat('hatband',(0.55,0.42,0.08),.3,0.8)
    out=[]
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=hw*1.25,depth=hw*.06,location=top); out.append(bpy.context.object); out[-1].data.materials.append(black)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=hw*.82,depth=hw*1.3,location=top+Vector((0,0,hw*.65))); out.append(bpy.context.object); out[-1].data.materials.append(black)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=hw*.835,depth=hw*.22,location=top+Vector((0,0,hw*.15))); out.append(bpy.context.object); out[-1].data.materials.append(band)
    for o in out: parent_head(o,rig)
    return out
def fake_stache(eyes, rig):
    # an obviously stuck-on handlebar moustache: glossy, too even, a little crooked
    c,ew=eye_center(eyes); hw=ew*1.08
    m=mat('stache',(0.03,0.02,0.015),.12)
    base=c+Vector((0,-hw*.62,-hw*.62)); out=[]
    for sx in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=hw*.17,location=base+Vector((sx*hw*.2,0,0)))
        o=bpy.context.object; o.scale=(1.6,.55,.6); o.rotation_euler=(0,sx*math.radians(-12),0); o.data.materials.append(m); out.append(o)
        bpy.ops.mesh.primitive_torus_add(major_radius=hw*.12,minor_radius=hw*.04,location=base+Vector((sx*hw*.5,0,hw*.08)),rotation=(math.radians(90),0,0))
        o=bpy.context.object; o.data.materials.append(m); out.append(o)
    R=Matrix.Translation(base)@Matrix.Rotation(math.radians(7),4,'Y')@Matrix.Translation(-base)
    for o in out: o.matrix_world=R@o.matrix_world
    bpy.context.view_layer.update()
    for o in out: parent_head(o,rig)
    return out
