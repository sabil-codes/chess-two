# The textures inside the player models, saved as files into $HC_WORK, for figures.py (the suit is recoloured from one)
import bpy, os
WORK=os.environ.get('HC_WORK','.')+'/'
bpy.ops.wm.read_factory_settings(use_empty=True)
for n in ['danny','normie_f','normie_m']:
    bpy.ops.import_scene.gltf(filepath=WORK+f'glb/{n}.glb')
for i in bpy.data.images:
    print('IMG',i.name,i.size[:]); 
    if i.size[0]:
        i.file_format='PNG'; i.save(filepath=os.path.abspath(WORK+f'tex_{i.name}.png'))
