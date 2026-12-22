# The ones that walk and run, as strips of small pictures seen from the side: the army with its elephants, and Anant on the roofs.
# python sprites.py walk|spear|flag|eleph|run   ->  $OR_WORK/out/sp_<name>_<i>.png, all framed alike (feet on the same line)
import sys, os, math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, kit; from kit import *
def elephant(ph,mat):
    e=[]
    def ball(p,s,rot=(0,0,0),n=28,m=18):
        v=[]
        for j in range(m+1):
            a=-math.pi/2+math.pi*j/m
            for i in range(n): t=2*math.pi*i/n; v.append((s[0]*math.cos(a)*math.cos(t),s[1]*math.cos(a)*math.sin(t),s[2]*math.sin(a)))
        e.append(mesh('e',v,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m) for i in range(n)],mat,loc=p,rot=rot))
    def limb(P):   # a chain of (point, radius)
        v=[];f=[];n=16
        for i,(p,r) in enumerate(P):
            a=V(P[max(0,i-1)][0]); b=V(P[min(len(P)-1,i+1)][0]); d=(b-a).normalized(); u=V((1,0,0)); w=d.cross(u).normalized()
            for j in range(n): t=2*math.pi*j/n; v.append(V(p)+u*(r*math.cos(t))+w*(r*math.sin(t)))
        for i in range(len(P)-1):
            for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
        f.append(tuple(range(n))); f.append(tuple(range((len(P)-1)*n,len(P)*n))); e.append(mesh('l',v,f,mat))
    bob=.03*math.cos(4*math.pi*ph); ball((0,.15,1.95+bob),(.78,1.28,.86)); ball((0,-.75,2.05+bob),(.62,.62,.78)); ball((0,-1.38,2.42+bob),(.42,.50,.52)); ball((0,-1.42,2.70+bob),(.30,.34,.30))
    for s,fr,o in((1,-.72,0),(-1,-.72,.5),(1,1.0,.25),(-1,1.0,.75)):   # the four legs, one after another
        t=(ph+o)%1; sw=.46*math.cos(2*math.pi*t); up=.20*max(0,math.sin(2*math.pi*t)); x=s*.42; limb([((x,fr,1.75),.34),((x,fr+sw*-.35,1.05),.24),((x,fr-sw*.75,.55+up*.7),.20),((x,fr-sw,.12+up),.21),((x,fr-sw,.0+up),.23)])
    k=.10*math.sin(2*math.pi*ph); limb([((0,-1.72,2.30+bob),.24),((0,-1.98,1.95),.20),((0,-2.08+k*.4,1.50),.155),((0,-2.04+k,1.05),.12),((0,-1.98+k*1.6,.72),.095),((0,-2.10+k*1.9,.52),.075)])
    for s in(-1,1): ball((s*.42,-1.10,2.28+bob),(.05,.46,.56),(0.1,0,s*(.35+.10*math.sin(2*math.pi*ph+1)))); limb([((s*.22,-1.72,2.10+bob),.06),((s*.26,-2.10,1.92+bob),.05),((s*.24,-2.42,2.02+bob),.02)]); e[-1]['tusk']=1; e[-1].data.materials.clear(); e[-1].data.materials.append(MATS['ivory']())
    limb([((0,1.40,2.1),.07),((0,1.55,1.6),.05),((.0,1.55+k,1.1),.045)])
    tusks=[o for o in e if o.get('tusk')]; body=[o for o in e if o not in tusks]; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.update()
    for o in body: o.select_set(True)
    bpy.context.view_layer.objects.active=body[0]; bpy.ops.object.join(); o=body[0]; r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.034; r.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.iterations=9; q.factor=.5; return o
def scene(n,ph):
    sc=begin(); k=n
    if n in('walk','spear','flag'):
        i=int(ph*8); person(f'walk{i}',(0,0,0),0,robe='#6a3426',trim='#b88a3a',turban='#a89878')
        if n!='walk': lathe([(.013,0),(.013,2.3 if n=='spear' else 3.0),(.034,2.36 if n=='spear' else 3.05),(0,2.62 if n=='spear' else 3.2)],MATS['iron'](),8,(-.26,-.22,.28+.02*math.cos(4*math.pi*ph)),(-.10,0,0))
        if n=='flag':
            v=[];f=[]; a,b=16,8
            for q in range(a+1):
                for r in range(b+1): t=q/a; v.append((-.26+.05*math.sin(6*t-2*math.pi*ph)*t,.18+.95*t,3.15-.62*(r/b)*(1-.55*t)-.18*t+.06*math.sin(7*t-2*math.pi*ph*1+r*.3)*t))
            mesh('flag',v,[(q*(b+1)+r,(q+1)*(b+1)+r,(q+1)*(b+1)+r+1,q*(b+1)+r+1) for q in range(a) for r in range(b)],cloth('#2f5a3a',hem=0))
        box_=(2.6,3.7)
    if n=='run': i=int(round(ph*10))%10; p=person(f'run{i}',(0,0,0),0,robe='#c2621a',trim='#8a2f14',sash='#7a2414'); c_=joint(p,'spine_01'); lathe([(0,-.12),(.13,-.10),(.15,0),(.13,.10),(0,.12)],cloth('#c2621a',hem=0),24,(c_.x,c_.y+.01,c_.z)); b=(joint(p,'spine_03')+joint(p,'neck_01'))/2; o=box((.40,.045,.40),(b.x,b.y+.20,b.z-.10),wood('#8e4a22','#3c1a0c',.4),(.38,0,.15),.02); box_=(2.4,2.1)
    if n=='eleph':
        m=stone('#5a4c44','#3a302a',.9,1.0,.4); elephant(ph,m); box((1.5,1.35,.10),(0,.18,2.80),cloth('#7a1f1c',hem=0),bevel=.04); [box((.04,1.36,.85),(s*.80,.18,2.42),cloth('#7a1f1c',hem=0)) for s in(-1,1)]; au=MATS['dbrass']()
        for x in(-.45,.45):
            for y in(-.35,.70): lathe([(.035,0),(.025,1.25)],au,8,(x,y,2.85))
        box((1.05,1.2,.32),(0,.18,3.0),au,bevel=.04); lathe([(.95,0),(.90,.05),(.62,.22),(.34,.40),(.10,.52),(.03,.62),(.05,.68),(0,.78)],cloth('#a87a30',hem=0),8,(0,.18,4.08),phase=math.pi/8,smooth=False); person('king',(0,.15,2.60),0,robe='#a8842e',trim='#f0d890',sash='#6a1520',s=.8); box_=(5.6,5.2)
    world('#8a7a88',.6); sun((3,2.5,2.2),4,'#ffb878',2); sun((-4,1,3),.8,'#8aa0ff',5)
    w,h=box_; cd=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cd); sc.collection.objects.link(o); sc.camera=o; cd.type='ORTHO'; cd.ortho_scale=max(w,h); o.location=(-30,0,h/2-.08); o.rotation_euler=(math.pi/2,0,-math.pi/2)
    r=sc.render; r.engine='CYCLES'; sc.cycles.samples=20; sc.cycles.use_denoising=True; r.film_transparent=True; H=dict(eleph=620,run=460).get(n,380); r.resolution_x,r.resolution_y=int(H*w/h),H; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='16'; sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=.4
    if os.environ.get('THREADS'): r.threads_mode='FIXED'; r.threads=int(os.environ['THREADS'])
if __name__=='__main__':
    n=sys.argv[1]; N=dict(run=10,eleph=12).get(n,8)
    for i in ([int(x) for x in sys.argv[2:]] or range(N)): scene(n,i/N); bpy.context.scene.render.filepath=WORK+f'out/sp_{n}_{i}.png'; bpy.ops.render.render(write_still=True)
