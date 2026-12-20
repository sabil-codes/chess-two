import sys, bpy, json, math, os, glob, importlib
from mathutils import Vector, Euler
A=json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
M='bl_ext.user_default.mpfb'
HS=importlib.import_module(M+'.services.humanservice').HumanService
TS=importlib.import_module(M+'.services.targetservice').TargetService
TD='/home/claude/mh/mpfb2/src/mpfb/data/targets'
D='/root/.config/blender/5.2/extensions/.user/user_default/mpfb/data'
macro=TS.get_default_macro_info_dict(); macro.update(A.get('macro',{}))
h=HS.create_human(macro_detail_dict=macro)
idx={os.path.basename(p)[:-10]:p for p in glob.glob(TD+'/*/*.target.gz')}
for t,w in A.get('targets',{}).items():
    if t in idx: TS.load_target(h, idx[t], weight=w); continue
    if 'l-'+t in idx and 'r-'+t in idx:
        TS.load_target(h, idx['l-'+t], weight=w); TS.load_target(h, idx['r-'+t], weight=w); continue
    print('NOTARGET',t)
for u,w in A.get('expr',{}).items():
    for race in ('african','asian','caucasian'):
        p=f'{TD}/expression/units/{race}/{u}.target.gz'
        if os.path.exists(p): TS.load_target(h,p,weight=w*macro['race'][race]/0.99)
        else: print('NOEXPR',u)
rig=HS.add_builtin_rig(h,'game_engine') if A.get('rig',True) else None
skin=A.get('skin','young_caucasian_male')
HS.set_character_skin(f'{D}/skins/{skin}/{skin}.mhmat',h)
def add(kind,name,atype):
    p=f'{D}/{kind}/{name}/{name}.mhclo'
    if not os.path.exists(p): print('NOASSET',p); return None
    try: return HS.add_mhclo_asset(p,h,asset_type=atype,subdiv_levels=0,set_up_rigging=rig is not None)
    except Exception as e: print('ASSETERR',name,repr(e)); return None
objs={}
objs['eyes']=add('eyes','high-poly','Eyes')
if not objs['eyes']:
    objs['eyes']=HS.add_mhclo_asset('/home/claude/mh/mh1/makehuman/data/eyes/high-poly/high-poly.mhclo',h,asset_type='Eyes',subdiv_levels=0,set_up_rigging=rig is not None)
objs['brows']=add('eyebrows',A.get('brows','eyebrow001'),'Eyebrows')
objs['lashes']=add('eyelashes',A.get('lashes','eyelashes01'),'Eyelashes')
if A.get('hair'): objs['hair']=add('hair',A['hair'],'Hair')
for c in A.get('clothes',[]): objs[c]=add('clothes',c,'Clothes')
if A.get('subdiv',1):
    m=h.modifiers.new('sub','SUBSURF'); m.levels=0; m.render_levels=A.get('subdiv',1)
try:
    g=[n for n in bpy.data.materials['Human.body'].node_tree.nodes if n.type=='GROUP'][0].node_tree
    for n in g.nodes:
        if n.type=='BSDF_PRINCIPLED':
            if not n.inputs['Roughness'].is_linked: n.inputs['Roughness'].default_value=0.42
            n.inputs['Subsurface Scale'].default_value=0.008
        if n.type=='BUMP': n.inputs['Strength'].default_value=0.25
except Exception as e: print('SKINERR',e)
print('OBJS',[(o.name) for o in bpy.data.objects])
bpy.ops.wm.save_as_mainfile(filepath=A['out']+'.blend')
sys.path.insert(0,'/home/claude/mh'); import mh_render, mh_tex, mh_props
exec(A.get('post',''))
if A.get('export'):
    meshes=[o for o in bpy.data.objects if o.type=='MESH']
    for o in meshes:
        bpy.context.view_layer.objects.active=o
        for oo in bpy.data.objects: oo.select_set(oo==o)
        if o.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for m in list(o.modifiers):
            if m.type!='ARMATURE':
                try: bpy.ops.object.modifier_apply(modifier=m.name)
                except Exception as e: print('MODERR',o.name,m.name,e); o.modifiers.remove(m)
    tris0=sum(len(o.data.polygons) for o in meshes)
    for o in meshes:
        n=len(o.data.polygons); r=A.get('dec',{}).get(o.name.split('.',1)[-1], 0.33 if n>3000 else (0.5 if n>1200 else 1.0))
        if r<1:
            bpy.context.view_layer.objects.active=o
            d=o.modifiers.new('dec','DECIMATE'); d.ratio=r
            bpy.ops.object.modifier_move_to_index(modifier='dec',index=0)
            bpy.ops.object.modifier_apply(modifier='dec')
    bpy.context.view_layer.update()
    tris=0
    for o in meshes:
        o.data.calc_loop_triangles(); tris+=len(o.data.loop_triangles)
    for im in bpy.data.images:
        if im.size[0]>A.get('texmax',1024):
            s_=A.get('texmax',1024); im.scale(s_, max(1,int(im.size[1]*s_/im.size[0])))
    print('EXPORT faces before',tris0,'tris after',tris)
    for oo in bpy.data.objects: oo.select_set(oo.type in ('MESH','ARMATURE'))
    bpy.ops.export_scene.gltf(filepath=A['export'], export_format='GLB', use_selection=True, export_apply=False,
        export_image_format='WEBP', export_image_quality=82, export_skins=True, export_morph=False, export_animations=False,
        export_yup=True)
    print('EXPORTED',A['export'],os.path.getsize(A['export']))
    sys.exit(0)
if rig is not None:
    for k,v in A.get('pose',{}).items():
        b=rig.pose.bones[k]; b.rotation_mode='XYZ'; b.rotation_euler=Euler([math.radians(a) for a in v],'XYZ')
bpy.context.view_layer.update()
if A.get('expr_keys'):
    for u in A['expr_keys']:
        for race in ('african','asian','caucasian'):
            p=f'{TD}/expression/units/{race}/{u}.target.gz'
            if os.path.exists(p): TS.load_target(h,p,weight=0.0)
if rig is not None and A.get('ik'):
    c,_=mh_props.eye_center(objs['eyes'])
    for side,spec in A['ik'].items():
        t=bpy.data.objects.new('ikt_'+side,None); bpy.context.scene.collection.objects.link(t); t.location=c+Vector(spec['at'])
        p=bpy.data.objects.new('ikp_'+side,None); bpy.context.scene.collection.objects.link(p); p.location=c+Vector(spec.get('pole',[ (0.4 if side=='l' else -0.4),0.3,-0.4]))
        k=rig.pose.bones['lowerarm_'+side].constraints.new('IK'); k.target=t; k.pole_target=p; k.chain_count=2; k.pole_angle=math.radians(spec.get('pole_angle',-90))
    bpy.context.view_layer.update()
if A.get('saveblend'):
    bpy.ops.wm.save_as_mainfile(filepath=A['saveblend']); print('SAVED'); sys.exit(0)
mh_render.render(A['out'],A.get('shots',[{"kind":"face","res":[400,400]},{"kind":"full","res":[300,500]}]),objs.get('eyes'),h,A.get('samples',32))
print('done')
