import bpy, math
from mathutils import Vector
def bbox(objs):
    dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in objs:
        e=o.evaluated_get(dg); m=e.to_mesh(); pts+=[e.matrix_world@v.co for v in m.vertices]; e.to_mesh_clear()
    return pts
def render(out, shots, eyes_obj, body, samples=48, bg=None):
    sc=bpy.context.scene
    allp=bbox([o for o in bpy.data.objects if o.type=='MESH' and o.visible_get()]); zmax=max(p.z for p in allp); zmin=min(p.z for p in bbox([o for o in bpy.data.objects if o.type=='MESH' and o.visible_get()]))
    ep=bbox([eyes_obj]) if eyes_obj else None
    eye=sum(ep,Vector())/len(ep) if ep else Vector((0,0,zmax-0.12*(zmax-zmin)))
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True
    sc.render.film_transparent=True
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=-0.25
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=.3
    bpy.ops.mesh.primitive_plane_add(size=20,location=(0,0,zmin)); bpy.context.object.is_shadow_catcher=True
    f=Vector((0,-1,0)); side=Vector((1,0,0))
    def light(off,energy,size,color=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.energy=energy; l.size=size; l.color=color
        o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=eye+off
        o.rotation_euler=(Vector((eye.x,eye.y,eye.z*.75))-o.location).to_track_quat('-Z','Y').to_euler()
    light(f*3+side*2+Vector((0,0,1.4)),260,3); light(f*3-side*3+Vector((0,0,.3)),90,4,(.8,.88,1)); light(-f*2.5+side*1.5+Vector((0,0,1.4)),300,2,(1,.93,.8))
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    for s in shots:
        a=math.radians(s.get('orbit',0)); fv=Vector((f.x*math.cos(a)-f.y*math.sin(a), f.x*math.sin(a)+f.y*math.cos(a),0))
        if s['kind']=='face': cam.lens=85; tgt=eye+Vector((0,0,-.03+s.get('dz',0))); dist=s.get('dist',1.0)
        else: cam.lens=50; tgt=Vector((eye.x,eye.y,(zmin+zmax)/2)); dist=s.get('dist',3.0)
        co.location=tgt+fv*dist+Vector((0,0,s.get('up',0)))
        co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler()
        sc.render.resolution_x,sc.render.resolution_y=s['res']
        sc.render.filepath=out+'_'+s.get('tag',s['kind'])+'.png'
        bpy.ops.render.render(write_still=True)
