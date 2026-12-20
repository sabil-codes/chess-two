# texture edits done inside Blender (all art drawn here)
import bpy, os, random, math
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
OUT='/home/claude/mh/tex'; os.makedirs(OUT,exist_ok=True)
def first_image(o):
    for m in o.data.materials:
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image and 'norm' not in n.image.filepath.lower(): return m,n
    return None,None
def swap(o, fn):
    m,n=first_image(o); bi=n.image
    import numpy as np
    w,h=bi.size; px=np.array(bi.pixels[:],dtype=np.float32).reshape(h,w,4)
    if bi.colorspace_settings.name=='sRGB' and bi.is_float: px[...,:3]=np.clip(px[...,:3],0,1)**(1/2.2)
    im=Image.fromarray((np.flipud(px)*255).clip(0,255).astype('uint8'),'RGBA'); im=fn(im)
    out=os.path.join(OUT,'%d_%s_%d.png'%(os.getpid(),o.name.replace('.','_'),random.randint(0,10**9))); im.save(out)
    n.image=bpy.data.images.load(out); return im.size
def tint(o, rgb, k=1.0):
    def f(im):
        from PIL import ImageOps
        g=ImageOps.autocontrast(im.convert('L'),cutoff=1).convert('RGBA'); c=Image.new('RGBA',im.size,tuple(int(255*x) for x in rgb)+(255,))
        t=ImageChops.multiply(ImageEnhance.Brightness(g).enhance(k),c); t.putalpha(im.getchannel('A')); return t
    swap(o,f)
def blob(d,cx,cy,r,fill,seed,jag=.4,n=36,sx=1.2):
    rnd=random.Random(seed); pts=[]
    for i in range(n):
        a=2*math.pi*i/n; rr=r*(1-jag/2+jag*rnd.random()); pts.append((cx+rr*math.cos(a)*sx,cy+rr*math.sin(a)))
    d.polygon(pts,fill=fill)
def tatter(o, seed, holes=10, dirt=.8, hole_rgb=(30,22,18)):
    def f(im):
        w,h=im.size; rnd=random.Random(seed); a=im.getchannel('A')
        rgb=ImageEnhance.Color(im.convert('RGB')).enhance(.6)
        st=Image.new('L',(w,h),0); d=ImageDraw.Draw(st)
        for i in range(160):
            x,y=rnd.random()*w,rnd.random()*h; r=rnd.uniform(.01,.06)*w; d.ellipse([x-r,y-r*.7,x+r,y+r*.7],fill=int(rnd.uniform(60,200)))
        st=st.filter(ImageFilter.GaussianBlur(w/110)).point(lambda v:int(v*dirt))
        rgb=Image.composite(Image.new('RGB',(w,h),(88,70,46)),rgb,st)
        lay=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(lay)
        # only put holes where the texture is opaque (on the garment)
        tries=0; made=0
        while made<holes and tries<400:
            tries+=1; x,y=rnd.random()*w,rnd.random()*h
            if a.getpixel((int(x),int(y)))<200: continue
            r=rnd.uniform(.02,.05)*w; base=rgb.getpixel((int(x),int(y))); edge=tuple(min(255,int(c*1.3+20)) for c in base)
            blob(d,x,y,r*1.2,edge+(255,),seed+tries,.35); blob(d,x,y,r,hole_rgb+(255,),seed+tries+1,.45); made+=1
        lay=lay.filter(ImageFilter.GaussianBlur(w/1500+.5))
        out=rgb.convert('RGBA'); out.alpha_composite(lay); out.putalpha(a); return out
    swap(o,f)
def uv_at(o, world_from, direction=Vector((0,1,0))):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh()
    inv=o.matrix_world.inverted()
    # simple brute raycast using BVH
    from mathutils.bvhtree import BVHTree
    import bmesh
    bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    t=BVHTree.FromBMesh(bm)
    loc,nor,fi,dist=t.ray_cast(inv@world_from,(inv.to_3x3()@direction).normalized())
    if loc is None: return None
    f=bm.faces[fi]; uvl=bm.loops.layers.uv.active
    # barycentric over triangle fan
    from mathutils.geometry import intersect_point_tri, barycentric_transform
    vs=[l.vert.co for l in f.loops]; uvs=[l[uvl].uv.to_3d() for l in f.loops]
    for i in range(1,len(vs)-1):
        r=barycentric_transform(loc,vs[0],vs[i],vs[i+1],uvs[0],uvs[i],uvs[i+1])
        if intersect_point_tri(loc,vs[0],vs[i],vs[i+1]): return (r.x,r.y)
    return (uvs[0].x,uvs[0].y)
def decal(o, world_from, png, frac, rot=0):
    uv=uv_at(o,world_from)
    if uv is None: print('DECAL MISS'); return
    def f(im):
        w,h=im.size; e=Image.open(png).convert('RGBA').rotate(rot,expand=True); s=int(w*frac); e=e.resize((s,s),Image.LANCZOS)
        im.alpha_composite(e,(int(uv[0]*w-s/2),int((1-uv[1])*h-s/2))); return im
    swap(o,f)
def rags(o, seed, holes=6, dirt=.45, base=None):
    """Worn-out cloth that still reads at game size: a dull, slightly dirty base, a few torn holes with a dark
    inside and frayed threads around the edge, darker grime toward the hem. (v4.5, replaces tatter's blotches.)"""
    def f(im):
        w,h=im.size; rnd=random.Random(seed); a=im.getchannel('A')
        rgb=ImageEnhance.Color(im.convert('RGB')).enhance(.55)
        if base: rgb=ImageChops.multiply(rgb,Image.new('RGB',(w,h),tuple(int(255*x) for x in base)))
        # soft, low-contrast stains: big and faint, not spots
        st=Image.new('L',(w,h),0); d=ImageDraw.Draw(st)
        for i in range(40):
            x,y=rnd.random()*w,rnd.random()*h; r=rnd.uniform(.04,.12)*w; d.ellipse([x-r,y-r*.6,x+r,y+r*.6],fill=int(rnd.uniform(40,110)))
        st=st.filter(ImageFilter.GaussianBlur(w/45)).point(lambda v:int(v*dirt))
        rgb=Image.composite(Image.new('RGB',(w,h),(96,82,62)),rgb,st)
        # fine grain so the cloth isn't flat
        import numpy as np
        n=(np.random.RandomState(seed).rand(h,w,1)*18-9).astype(np.int16)
        rgb=Image.fromarray(np.clip(np.array(rgb,dtype=np.int16)+n,0,255).astype('uint8'))
        lay=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(lay)
        tries=0; made=0
        while made<holes and tries<600:
            tries+=1; x,y=rnd.random()*w,rnd.random()*h
            if a.getpixel((int(x),int(y)))<220: continue
            r=rnd.uniform(.02,.04)*w
            ok=all(a.getpixel((int(min(w-1,max(0,x+dx*r*1.6))),int(min(h-1,max(0,y+dy*r*1.6)))))>200 for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)))
            if not ok: continue
            cloth=rgb.getpixel((int(x),int(y))); light=tuple(min(255,int(c*1.15+12)) for c in cloth)
            blob(d,x,y,r*1.25,tuple(int(c*.72) for c in cloth)+(200,),seed+tries,.5)   # the worn, darker rim
            blob(d,x,y,r,(48,34,28,255),seed+tries+1,.55)                                 # the hole: shadow and skin below
            for k in range(26):                                                             # frayed threads across the edge
                t=rnd.random()*2*math.pi; r0=r*rnd.uniform(.75,1.05); r1=r0+r*rnd.uniform(.15,.45)
                d.line([(x+r0*math.cos(t)*1.2,y+r0*math.sin(t)),(x+r1*math.cos(t)*1.2,y+r1*math.sin(t))],fill=light+(235,),width=max(1,int(w/700)))
            made+=1
        out=rgb.convert('RGBA'); out.alpha_composite(lay); out.putalpha(a); return out
    swap(o,f)
