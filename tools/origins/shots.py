# Every shot of the origins film. python shots.py <shot> [scale] [samples] [layer ...]   ->  $OR_WORK/out/<shot>[.<layer>].png and <shot>.json (where things are on the picture)
# A shot is a function that builds the place and returns its layers: name -> dict(only=, hide=, lights=). A layer without 'only' is a whole picture.
import sys, os, json, math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, kit; from kit import *
SHOTS={}
def shot(f): SHOTS[f.__name__]=f; return f
INDIGO='#22397a'; SAFF='#c4691c'
def vidhan(n,loc,rot,**k): return person(n,loc,rot,robe='#1d3070',trim='#c9a24a',sash='#b9a06a',turban='#d9cfb8',**{'motif':.5,**k})
def anant(n,loc,rot,**k): return person(n,loc,rot,robe='#c2621a',trim='#8a2f14',sash='#7a2414',**{'motif':.5,**k})
def table(fov=43,roll=0): return camera((0,-1.62,1.46),(0,.02,.315),fov,roll,focus=(0,-.05,.31),f=3.4)   # the one place the camera comes back to, all through the film
def corners(w=.2): return {'board':[see((-w,w,TOP)),see((w,w,TOP)),see((w,-w,TOP)),see((-w,-w,TOP))]}
def two(l,r,x=.80): return l((-x,0,0),90),r((x,0,0),-90)
GAME='Kg1 Qd2 Re1 Bc4 Nf3 Pf2 Pg2 Ph2 Pd4 Pb2 kg8 qe7 rd8 bg4 nc6 pf7 pg7 ph7 pe5 pa7'
# the men of Anant's game never stand in rows for long: the same position, but where they came to rest
def loose(skip=(),a='cream',b='teak',jig=.34,seed=8): return lay(GAME,'rd',a,b,skip,jig,seed)
# ================= 1. the army at dawn, and the town on its hill
@shot
def dawn():
    st=stone('#8a6a50','#5a4032',.9,.06); world('#8a7a78',.5); camera((0,-190,6),(0,0,37),40)
    f=lambda x,y: 25*math.exp(-((x-8)/46)**2-((y-14)/40)**2)+7*math.exp(-((x+52)/26)**2-((y-30)/30)**2)+1.6*fbm(x,y,.05)
    hilly(sand('#6a5238','#3f3022',scale=.02),-190,190,-60,120,170,90,f)
    def wall(x0,y0,x1,y1,h):
        L=math.hypot(x1-x0,y1-y0); a=math.atan2(y1-y0,x1-x0); n=max(1,int(L/7)); 
        for i in range(n): t=(i+.5)/n; x,y=x0+(x1-x0)*t,y0+(y1-y0)*t; z=f(x,y); box((L/n+.4,2.2,h+9),(x,y,z+h/2-4.5),st,(0,0,a)); wall_top(L/n,st,(x,y-1.0,z+h),(0,0,a),1.5,1.25,.7)
    ring=[(-36,2),(-22,-7),(-4,-10),(16,-9),(34,-3),(46,8)]
    for a,b in zip(ring,ring[1:]): wall(*a,*b,9)
    for x,y in ring: z=f(x,y); lathe([(3.9,-8),(3.5,10),(3.9,10.6),(3.9,12.2),(3.4,12.2)],st,28,(x,y,z)); chhatri(3.4,st,(x,y,z+12.2))
    for x,y,w,h,d in((4,10,20,17,7),(-14,8,13,11,4.2),(22,10,14,12,4.6),(36,14,9,9,3)):
        z=f(x,y); box((w,12,h+8),(x,y,z+h/2-4),st); wall_top(w,st,(x,y-6,z+h),(0,0,0),1.2,1,.6); dome(d,st,(x,y,z+h)); 
        for s in(-1,1): chhatri(2.1,st,(x+s*w*.42,y-4.5,z+h))
        for i in range(max(1,int(w/4.2))): cx=x-w/2+(i+.5)*w/max(1,int(w/4.2)); flat(cusp(2.7,6.4,3.6,7),[],.3,MATS['black'](),(cx,y-6.1,z+1.6))
    for x,y,h in((-8,2,27),(17,3,30)): z=f(x,y); lathe([(1.9,-3),(1.5,h*.5),(1.9,h*.52),(1.4,h*.54),(1.1,h),(1.7,h+.6),(1.7,h+1.1)],st,20,(x,y,z)); chhatri(1.6,st,(x,y,z+h+1.1))
    rg=random.Random(4); hs=stone('#7a5c44','#4a3528',.95,.2)
    for i in range(190):
        x=rg.gauss(4,34); y=rg.uniform(-40,-12); w,h,d=rg.uniform(2.4,6),rg.uniform(2,5.5),rg.uniform(2.5,5); z=f(x,y); box((w,d,h+3),(x,y,z+h/2-1.5),hs,(0,0,rg.uniform(-.2,.2)))
        if rg.random()<.25: o=box((.5,.05,1),(x+rg.uniform(-w/4,w/4),y-d/2-.02,z+h*.45),glow('#ffb060',2.2))
    lf=plain('#1c2416',.9); tk=plain('#2a1d12',.9)
    for i in range(46):
        x=rg.uniform(-150,150); y=rg.uniform(-58,-30); s=rg.uniform(2,4.6); z=f(x,y); [bush((x+rg.uniform(-s,s)*.6,y+rg.uniform(-1,1),z-.4),s*.7,lf,i+q*.3) for q in range(2)]
    sun((95,60,26),4.2,'#ffb878',1.5); sun((-40,-60,50),.5,'#8aa0d0',20); return {'':{'clear':True},'ev':.9}
# ================= 2. the throne hall
def hall(day=1.3):
    ma=stone('#b8ab98','#94826c',.5,1.2,.12,.2); red=stone('#8f4a34','#6a3424',.75,1.6,.3); fl=stone('#6e5a4c','#4a3a32',.16,.8,.05,.7); ground(fl,30)
    for y in(0,3.2,6.4): arcade(3,3.3,ma if y else red,(0,y,0),h=4.7,spring=2.7,trim=ma)
    for s in(-1,1):
        for i in range(3): arcade(1,3.2,ma,(s*4.95,1.6+3.2*i,0),(0,0,math.pi/2),h=4.3,spring=2.6,trim=ma)
        box((.4,14,8),(s*8.4,4,4),red)
    box((22,14,.3),(0,4,5.75),stone('#5a3a2c',rough=.9)); 
    screen(9.6,5.4,ma,(0,9.6,.35),cell=.42,depth=.10,frame=.35,kind='star'); box((22,.3,1),(0,9.7,-.15),ma); g=mesh('day',[(-14,14,-2),(14,14,-2),(14,14,9),(-14,14,9)],[(0,1,2,3)],glow('#ffdcae',day),False); g.visible_diffuse=False; g.visible_glossy=True
    # the throne: three steps, a low seat, a kiosk of gold over it
    au=plain('#a87a30',.3,1); 
    for i in range(3): box((2.9-.5*i,2.2-.4*i,.16),(0,7.3,.08+.16*i),ma,bevel=.01)
    box((1.25,.8,.46),(0,7.42,.70),au,bevel=.02); box((1.25,.1,1.0),(0,7.80,1.25),au,bevel=.04); box((1.2,.76,.08),(0,7.40,.96),cloth('#6a1520',hem=0),bevel=.03)
    for x in(-.85,.85):
        for y in(6.75,7.95): lathe([(.07,0),(.05,.2),(.04,2.1),(.08,2.2)],au,14,(x,y,.48))
    lathe([(1.5,2.72),(1.42,2.80),(1.0,2.95),(.5,3.15),(.1,3.35),(.05,3.5),(.08,3.58),(.01,3.8)],au,8,(0,7.35,0),phase=math.pi/8,smooth=False); mesh('runner',[(-.75,-6,.006),(.75,-6,.006),(.75,6.3,.006),(-.75,6.3,.006)],[(0,1,2,3)],rug('#5a1418','#20304a',w=1.5,h=12.3))
    return ma
def king(n='king',rot=0,loc=(0,7.38,.42),**k): return person(n,loc,rot,robe='#a8842e',trim='#f0d890',sash='#6a1520',turban='#e8dcc0',motif=.55,beard='#0d0a08',**k)
@shot
def throne():
    hall(); king(); 
    for s in(-1,1): person('spear',(s*1.75,6.6,0),0,robe='#5a2418',trim='#b88a3a'); lathe([(.014,0),(.014,2.5),(.035,2.55),(.0,2.8)],MATS['iron'](),8,(s*1.75-.32,6.25,0)); person('stand',(s*2.6,4.6,0),-s*90+0,robe='#2f3a2c' if s<0 else '#4a2a44',motif=.0); person('stand',(s*2.75,2.9,0),-s*90,robe='#5a4a34' if s<0 else '#28405a')
    world('#40506a',.12); area((0,12.5,4.2),(0,4,1),1500,7,'#ffd2a0',sy=4); spot((-15,11.5,9.5),(1.6,3.6,0),16000,20,'#ffcf96',.12); lamp((0,1,3.6),30,.6,'#ffb878'); lamp((-3.6,6,2.6),40,.2,'#ffa050'); lamp((3.6,6,2.6),40,.2,'#ffa050')
    camera((0,-5.6,1.25),(0,6,1.98),50); return {'':{},'ev':.6}
# ================= 3. three boards that do not agree, all under one lamp
def nobles(l='reach',r='think'):
    return person(l,(-.80,0,0),90,robe='#7a1f2a',trim='#d8b050',turban='#d8c8a0',motif=.45),person(r,(.80,0,0),-90,robe='#1f5a48',trim='#d8b050',turban='#c8907a',motif=.45,skin='#6a4026')
def lamproom(rugc=('#5a1a1c','#1c2c48','#b98a44'),p=16,fl='#4a3426'):
    ground(wood(fl,'#20120a',.6,'x',.5)); mesh('rug',[(-1.3,-.95,.004),(1.3,-.95,.004),(1.3,.95,.004),(-1.3,.95,.004)],[(0,1,2,3)],rug(*rugc,w=2.6,h=1.9)); diya((-.02,.36,TOP-.05),1.2,power=p,size=.022); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); world('#2a3a66',.10)
def odd(kind):
    lamproom(); nobles(*(('reach','think') if kind!='cross' else ('think','reach'))); w2=wood('#3a1c0e','#160a05',.5,'x',1.3); iv,rd=MATS['ivory'](),MATS['red'](); rg=random.Random(5)
    if kind=='round':
        lathe([(.02,TOP-.03),(.25,TOP-.03),(.255,TOP-.02),(.25,TOP-.004),(.0,TOP-.004)],w2,64); li=plain('#c8a050',.4,1)
        for r in(.055,.10,.145,.19,.235): lathe([(r-.0012,TOP-.004),(r-.0012,TOP-.0022),(r+.0012,TOP-.0022),(r+.0012,TOP-.004)],li,72)
        for i in range(16): t=i*math.pi/8; box((.18,.0022,.0018),(.145*math.cos(t),.145*math.sin(t),TOP-.0031),li,(0,0,t))
        for i,t in enumerate('rnbqkbnrppprpb'): a=(i+.5)*math.pi/8+(.2 if i>7 else 0); r=.167 if i%3 else .122; man(t,'rd',iv if i%2 else rd,(r*math.cos(a),r*math.sin(a),TOP-.002),a)
        lathe([(.03,0),(.05,.05),(.03,.15),(.06,TOP-.03)],w2,20)
    if kind=='long':
        o=mesh('b',[(-.36,-.10,TOP),(.36,-.10,TOP),(.36,.10,TOP),(-.36,.10,TOP)],[(0,1,2,3)],None,False); m=squares('#c8a878','#7a2a1c','#d8b868',4,.2); o.data.materials.append(m); box((.78,.25,.04),(0,0,TOP-.0215),w2,bevel=.006); [lathe([(.02,0),(.03,TOP-.05)],w2,12,(x,y,0)) for x in(-.33,.33) for y in(-.08,.08)]
        for i in range(17): man(rg.choice('pprnbkq'),'sq',iv if i<9 else rd,(-.335+.05*rg.randrange(14),-.075+.05*(i%4),TOP),rg.uniform(0,6))
    if kind=='cross':   # a cloth, ruled by hand, with crossed cells
        n=26; v=[(-.27+.54*i/n,-.25+.5*j/n,TOP-.012+.004*fbm(i*.5,j*.5,.5,3)) for i in range(n+1) for j in range(n+1)]; mesh('cl',v,[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)],cloth('#c9b083',hem=0)); box((.6,.6,.04),(0,0,TOP-.036),w2,bevel=.006); [lathe([(.02,0),(.03,TOP-.05)],w2,12,(x,y,0)) for x in(-.25,.25) for y in(-.25,.25)]; ln=plain('#7a1c18',.9)
        for i in range(10): p=-.225+.05*i; box((.45,.003,.0015),(0,p,TOP-.006),ln); box((.003,.45,.0015),(p,0,TOP-.006),ln)
        for a in(-1,1):
            for b in(-.125,-.075,.075,.125): [box((.062,.003,.0015),(a*.175 if q else b,b if q else a*.175,TOP-.006),ln,(0,0,z)) for q in(0,1) for z in(.785,-.785)]
        for i,t in enumerate('kqrbnpppkrbnpp'): man(t,'rd',iv if i<7 else rd,(-.20+.05*((i*5)%9),(-.15 if i<7 else .15)+.05*((i*3)%3-1),TOP-.004),i)
    table(); return {'':{},'ev':.7}
@shot
def oddround(): return odd('round')
@shot
def oddlong(): return odd('long')
@shot
def oddcross(): return odd('cross')
# ================= 4. two nobles quarrel, seen from the side against a screen of moonlight. a: 0-3 how far the left one is up, b: the right one
def quarrel(a,b):
    ma=stone('#8a6a54','#5a4234',.8,1.4,.3); fl=ground(stone('#4a3a34','#2e2422',.3,.8,.05,.4)); mesh('rug',[(-1.7,-.9,.004),(1.7,-.9,.004),(1.7,.9,.004),(-1.7,.9,.004)],[(0,1,2,3)],rug('#5a1a1c','#1c2c48','#b98a44',w=3.4,h=1.8))
    person(f'arga{a}',(-.80,0,0),90,robe='#7a1f2a',trim='#d8b050',turban='#d8c8a0',motif=.45); person(f'argb{b}',(.80,0,0),-90,robe='#1f5a48',trim='#d8b050',turban='#c8907a',skin='#6a4026',motif=.45)
    for s in(-1,1): lathe([(.0,.0),(.11,.01),(.125,.09),(.11,.17),(0,.18)],cloth('#7a5a2c',hem=0),24,(s*1.35,.38,.12),(math.pi/2,0,0),scale=(1,1,3.4)).location.y=.65
    board('sq'); lay('Kg1 Qd1 Ra1 Bc4 Nf3 Pe4 Pf2 Pg2 kg8 qd8 rf8 bc5 nc6 pe5 pf7 pg7 ph7','sq'); fire((0,.42,.62),1.3,15,.03); lathe([(.09,0),(.05,.03),(.02,.08),(.018,.55),(.05,.60)],MATS['brass'](),20,(0,.42,0))
    arcade(3,2.5,ma,(0,2.6,0),h=3.2,spring=1.8,trim=ma); screen(8,3.8,ma,(0,3.5,0),cell=.27,depth=.07,frame=.2); area((1.5,9,4),(0,2,1),500,5,'#7f9cff'); world('#2a3a66',.07); camera((0,-3.55,.84),(0,0,.74),40,focus=(0,-.1,.6),f=3.5); return {'':dict(crop=[0,0,.5,1] if a else [.5,0,1,1] if b else None),'ev':1.2}
for a_,b_ in((0,0),(1,0),(2,0),(3,0),(0,1),(0,2),(0,3)): SHOTS[f'quarrel{a_}{b_}']=(lambda a=a_,b=b_: quarrel(a,b))
# ================= 5. the workshop: two brothers, back to back
@shot
def workshop():
    pl=stone('#8a6e52','#5a4430',.95,1.1,.5); ground(stone('#5a4434','#3a2a20',.8,1.2,.3)); wd=wood('#5a3318','#241208',.6,'z',.7)
    box((12,.3,5),(0,2.4,2.5),pl); box((.34,2.9,5),(0,1.1,2.5),pl); lathe([(.24,0),(.24,.2),(.17,.28),(.15,2.3),(.22,2.4),(.28,2.6),(.28,3)],wd,8,(0,-.42,0),phase=.39,smooth=False)
    for s in(-1,1):
        for z in(1.55,2.05): box((1.7,.3,.04),(s*1.75,2.12,z),wd)
        rg=random.Random(3+s)
        for i in range(9): z=1.57+.5*(i%2); man('kqrbnp'[i%6],'sq' if s<0 else 'rd',MATS['ivory']() if i%3 else MATS['red' if s<0 else 'teak'](),(s*(1.05+.17*i),2.10,z),rg.uniform(-.4,.4),2.4)
    def bench(x,k):
        box((.95,.62,.06),(x,0,.23),wood('#6a3c1c','#2a150a',.6,'x',.9),bevel=.008); [box((.07,.07,.2),(x+a*.4,b*.24,.1),wd) for a in(-1,1) for b in(-1,1)]
    bench(-1.62,0); bench(1.62,1); vidhan('vwork',(-.80,0,0),-90); anant('awork',(.80,0,0),90)
    # his: straight things. The other's: round ones
    b=mesh('b',[(-.2,-.2,0),(.2,-.2,0),(.2,.2,0),(-.2,.2,0)],[(0,1,2,3)],squares(),False,loc=(-1.58,0,.292)); box((.44,.44,.03),(-1.58,0,.276),wd); box((.44,.03,.008),(-1.52,-.03,.300),MATS['brass'](),(0,0,.0)); box((.30,.012,.012),(-1.80,-.24,.27),MATS['iron'](),(0,0,.2)); [box((.05,.05,.05),(-1.95+.07*i,.24,.286),MATS['ivory'](),(0,0,.1*i)) for i in range(4)]
    for i in range(4): box((.05,.4,.9),(-2.75+.12*i,1.95,.45),wood('#7a4522','#3a1c0c',.5,'z'),(-.18,0,0))
    rg=random.Random(9); [lathe([(0,0),(.03,.004),(.045,.03),(.03,.056),(0,.06)],wood('#8e4a22','#3c1a0c',.4,'z',3),20,(1.35+.12*i,.20-.05*(i%2),.262)) for i in range(4)]; lathe([(.05,0),(.11,.03),(.14,.09),(.13,.09),(.10,.035),(0,.02)],stone('#8a4a2a',scale=6),30,(1.95,-.15,.262)); man('k','rd',MATS['cream'](),(1.42,-.12,.262),0,1.5); [lathe([(0,0),(.13-.02*i,.02),(.17-.02*i,.16),(.12,.3),(.09,.36),(.12,.4)],stone('#7a4026',scale=4),30,(2.5+.36*i,1.6-.3*i,0)) for i in range(2)]
    man('q','rd',MATS['cream'](),(1.265,.0,.60),0,1.5)
    # cold window on one side, a lamp on the other
    flat(rect(-1.0,0,1.0,1.7),[cusp(.9,1.45,.8,7,cx=0,z0=.12)],.32,pl,(-3.4,1.0,1.0),(0,0,math.pi/2)); box((.3,8,5),(-3.6,-3.8,2.5),pl); box((.3,8,5),(3.9,-1,2.5),pl); box((12,8,.2),(0,0,3.7),wd); area((-4.6,1.2,2.6),(-1.4,0,.4),190,1.2,'#8fb2ff'); lathe([(.10,0),(.05,.03),(.022,.08),(.02,.62),(.05,.66)],MATS['brass'](),20,(2.25,.42,0)); fire((2.25,.42,.68),1.4,30,.03); world('#22304f',.10)
    camera((0,-3.9,1.0),(0,.2,.80),50,focus=(0,-.1,.6),f=4); return {'':{},'ev':1.5}

# ---------------- men that move in the film: each is left out of the plate and drawn alone, with its shadow, where it starts and where it stops
MOVES={}
def kids(e): return [o for o in e.children]
def movers(L,men,catch,pad=(.055,.10,.075,.085)):   # men: [(object, (f,r) from, (f,r) to)]
    hide=[]; mv=[]
    for i,(e,a,b) in enumerate(men):
        k=kids(e); hide+=k; rec={}
        for q,p in(('a',a),('b',b)):
            loc=V(p if len(p)==3 else at(*p)); x,y,dz=see(loc); cr=[max(0,x-pad[0]),max(0,y-pad[1]),min(1,x+pad[2]),min(1,y+pad[3])]
            def go(e=e,loc=loc,k=k): e.location=loc; [setattr(o,'hide_render',False) for o in k]
            L[f'm{i}{q}']=dict(only=k,catch=catch,crop=cr,do=go,hide=[]); rec[q]={'at':[x,y,dz],'box':[round(v,5) for v in cr]}
        mv.append(rec)
    for n,l in L.items():
        if isinstance(l,dict) and n not in('at',) : l.setdefault('hide',[]); l['hide']=list(l['hide'])+[o for o in hide if not(l.get('only') and o in l['only'])]
    MOVES['move']=mv; return L
def boardmesh(): return [o for o in bpy.context.scene.objects if o.name.startswith(('board','man_x')) and o.type in('MESH','CURVE')]
# ================= 6. their hands
@shot
def vhands():
    ground(stone('#3a2c22','#241a14')); box((1.4,.9,.05),(0,0,.235),wood('#6a3c1c','#2a150a',.6,'x',.9),bevel=.008); p=vidhan('vwork',(0,.70,0),0); board('sq',legs=False,top=.292)
    box((.46,.030,.006),(-.01,-.035,.300),MATS['brass'](),(0,0,0),.001); b=lathe([(.0004,0),(.004,.02),(.004,.10),(.009,.105),(.010,.17),(.004,.18)],MATS['iron'](),16,(-.075,-.05,.298),(.35,-.35,0)); [box((.024,.024,.024),(.34+.035*i,.12-.02*i,.274),MATS['ivory'](),(0,0,.3*i)) for i in range(3)]
    area((-1.6,.5,1.5),(0,0,.3),75,.6,'#a8c0ff'); lamp((1.0,.5,.8),5,.05,'#ff9a4a'); world('#33446a',.10); camera((-.62,-.66,.66),(.0,.02,.36),40,focus=(-.02,-.02,.33),f=2.0); return {'':{},'ev':1.0}
@shot
def ahands():
    ground(stone('#3a2c22','#241a14')); pl=stone('#8a6e52','#5a4430',.95,1.1,.5); box((8,.3,5),(0,1.9,2.5),pl); p=anant('awork',(0,.5,0),70); j=(joint(p,'tip_l')+joint(p,'tip_r'))/2
    man('k','rd',MATS['cream'](),(j.x,j.y,j.z-.055),0,2.0); box((1.1,.8,.05),(.9,.2,.24),wood('#6a3c1c','#2a150a',.6,'x',.9),bevel=.008); [man(t,'rd',MATS['cream' if i%2 else 'teak'](),(.62+.11*i,.08+.09*(i%3),.265),i,1.3) for i,t in enumerate('nbrpq')]
    fire((1.15,.55,.52),1.5,26,.03); lathe([(.08,0),(.04,.03),(.02,.08),(.018,.2),(.05,.24)],MATS['brass'](),20,(1.15,.55,.262)); area((-2,-.5,2),(0,.3,.7),14,1,'#7f9cff'); world('#33446a',.05); camera((.08,-1.15,.78),(.24,.4,.70),42,focus=tuple(j),f=2.4); return {'':{},'ev':.8}
# ================= 7. before the king
def audience(both):
    hall(); king(); 
    if both: vidhan('vkneel',(-.62,-2.6,0),180)
    anant('akneel',(.62 if both else 0,-2.6,0),180)
    for s in(-1,1): person('spear',(s*1.75,6.6,0),0,robe='#5a2418',trim='#b88a3a'); lathe([(.014,0),(.014,2.5),(.035,2.55),(.0,2.8)],MATS['iron'](),8,(s*1.75-.32,6.25,0))
    if both: [board(k,(x,-3.55),.12,False) for k,x in(('sq',-.62),('sm',.62))]
    else: board('sm',(0,-3.55),.12,False); person('spear',(-1.15,-1.9,0),160,robe='#2a2018',trim='#5a4a2a'); person('spear',(1.25,-1.8,0),195,robe='#2a2018',trim='#5a4a2a')
    world('#40506a',.05); area((0,12.5,4.2),(0,4,1),2600,7,'#ffcf96',sy=4); area((-1.5,-6.5,3.2),(0,-2.8,.6),210,2,'#a8b8f0'); camera((0,-5.7,.98),(0,6,1.62),46,focus=(0,-2.6,.7),f=9); return {'':{},'ev':.3}
@shot
def before(): return audience(True)
@shot
def verdict(): return audience(False)
@shot
def kingclose():
    hall(); p=king('king',0,(0,7.38,.42)); h=joint(p,'head'); lathe([(.0,0),(.012,.01),(.014,.03),(.004,.05)],MATS['brass'](),12,(h.x,h.y-.17,h.z+.17)); lathe([(.002,0),(.010,.05),(.016,.13),(.008,.19),(.001,.21)],plain('#e8e0cc',.8),10,(h.x,h.y-.165,h.z+.21),(.25,0,0))
    world('#40506a',.05); area((0,12.5,4.2),(0,4,1),1800,7,'#ffcf96',sy=4); area((-2.6,6.6,2.4),tuple(h),16,.5,'#ffb060'); camera((1.75,5.55,1.42),(-.10,7.35,1.52),33,focus=tuple(h),f=2.2); return {'':{},'ev':.2}
# ================= 8. sixty-four squares
def bench_room(blue=1):
    box((7,5.6,.05),(0,0,TOP-.075),wood('#5a3318','#241208',.55,'x',.6),bevel=.01); world('#33446a',.12); area((-1.5,1.3,1.5),(0,0,.3),42,.7,'#b0c6ff'); diya((.46,.22,TOP-.05),1.2,power=6,size=.02)
    rg=random.Random(6); [box((.05,.05,.008),(-.45+.06*(i%3)+rg.uniform(-.01,.01),-.10+.065*(i//3),TOP-.045),MATS['ivory']() if i%2 else MATS['teak'](),(0,0,rg.uniform(-.3,.3))) for i in range(8)]; box((.4,.03,.006),(.02,-.34,TOP-.046),MATS['brass'](),(0,0,.08)); box((.30,.012,.012),(-.42,-.30,TOP-.043),MATS['iron'](),(0,0,.5))
@shot
def squaring():
    bench_room(); board('sq',legs=False); b=boardmesh()[0]; m=lay('Ra1 Nb1 Bc1 Qd1 Ke1 Bf1 Ng1 Rh1 Pa2 Pb2 Pc2 Pd2 Pe2 Pf2 Pg2 Ph2 ra8 nb8 bc8 qd8 ke8 bf8 ng8 rh8 pa7 pb7 pc7 pd7 pe7 pf7 pg7 ph7','sq'); al=[o for e in m.values() for o in kids(e)]; table(); full=b.data.materials[0]; bare=wood('#a87a48','#6a4424',.5,'y',1.2)
    def on(m_): return lambda: b.data.materials.__setitem__(0,m_)
    return {'':dict(hide=al,do=on(bare)),'sq':dict(hide=al,do=on(full)),'men':dict(do=on(full)),'ev':.9}
# ================= 9. nothing drawn on it at all
def river(fc,y0=0): return mesh('water',[(-60,y0,-.02),(60,y0,-.02),(60,160,-.02),(-60,160,-.02)],[(0,1,2,3)],water(fc,5,.10,.05),False)
@shot
def ghat():
    st=stone('#9a7a60','#6a5040',.8,1.0,.35); river('#0c1c28',1.7)
    for i in range(2): box((40,.62,.2),(0,1.75-.3*i,-.02+.15*i-.1),st,bevel=.012)
    box((40,9,.3),(0,-3.3,.15),st,bevel=.012)
    for i in range(3): box((2.0,2.0,.5),(-7-3.2*i,2.2+i,0),st); chhatri(1.25,st,(-7-3.2*i,2.2+i,.25))
    p=anant('awork',(.15,.62,.30),90); box((.62,.5,.06),(.98,.62,.36),wood('#6a3c1c','#2a150a',.6,'x',.9),bevel=.01); board('sm',(.98,.62),.44,False); man('k','rd',MATS['cream'](),(.62,.62,.62),0,1.5) if False else None; j=(joint(p,'tip_l')+joint(p,'tip_r'))/2; man('k','rd',MATS['cream'](),(j.x,j.y,j.z-.03),0,1.7)
    f=lambda x,y: -1+6*max(0,fbm(x,3,.018,4,2)+.35)*min(1,max(0,(y-118)/16)); hilly(plain('#2a3440',.95),-140,140,116,150,120,14,f); rg=random.Random(2); lf=plain('#1a221c',.95)
    for i in range(34): x=rg.uniform(-90,90); s=rg.uniform(1.2,3.4); bush((x,118,-.4),s,lf,i)
    bt=wood('#2a180e','#0e0704',.7); boat((9.5,26,0),bt); world('#8296b8',.55); sun((30,90,10),3.4,'#ffb27a',2); area((-3,-3,3.5),(.4,.6,.6),45,2,'#8fb0ff'); camera((.62,-3.5,1.18),(.55,1.6,1.02),46,focus=(.4,.6,.7),f=5); return {'':{'clear':True},'ev':.4,'at':{'hz':see((0,20000,0))[1]}}
def boat(loc,m,s=1.0,L=3.2):
    n,k=22,12; v=[];f=[]
    for i in range(n+1):
        u=-1+2*i/n; w=.62*(1-abs(u)**2.6)+.02; h=.18+.55*abs(u)**3
        for j in range(k+1): t=math.pi*j/k; v.append((u*L,-w*math.cos(t),h+.32-(.42)*math.sin(t)**.7*(1-.25*abs(u)**2)))
    for i in range(n):
        for j in range(k): a=i*(k+1)+j; f.append((a,a+k+1,a+k+2,a+1))
    o=mesh('boat',v,f,m,loc=loc,scale=s); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.045; return o
@shot
def slide():   # low over the bare wood: a man comes out of the distance and stops where it likes
    river('#0c1c28',.9); box((3,1.2,.05),(0,0,TOP-.075),stone('#9a7a60','#6a5040',.8,1.0,.35)); board('sm',legs=False); w='Pb1.6 Ph3.1 pg6.8 pb7.2 ph5.4 bf7.7'; lay(w,'rd','cream','teak'); r=man('r','rd',MATS['cream'](),at(4.6,7.6),0); k=man('k','rd',MATS['teak'](),at(2.9,6.3),3)
    f=lambda x,y: -1+5*max(0,fbm(x,3,.018,4,2)+.35)*min(1,max(0,(y-118)/16)); hilly(plain('#2a3440',.95),-140,140,116,150,120,14,f)
    world('#8296b8',.6); sun((30,90,14),3.4,'#ffb27a',2); area((-1,-1.4,1.3),(0,0,.3),7,.8,'#a8c0ff'); camera((.035,-.40,.415),(.0,.10,.318),40,focus=(.01,-.09,.32),f=5.6)
    return movers({'':{'clear':True},'ev':.3},[(r,(4.6,7.6),(4.6,2.55))],boardmesh(),(.16,.42,.16,.14))
# ================= 10. the two games on the king's carpet
def courttable():
    ground(stone('#6e5a4c','#4a3a32',.16,.8,.05,.7)); mesh('rug',[(-1.5,-1.0,.004),(1.5,-1.0,.004),(1.5,1.0,.004),(-1.5,1.0,.004)],[(0,1,2,3)],rug('#5a1418','#20304a','#c79a4a',w=3.0,h=2.0)); world('#5a5a70',.22); area((-2.3,1.3,2.3),(0,0,.3),70,1.0,'#ffd6a0'); area((1.2,2.8,2.4),(.6,0,.6),22,1,'#ffc890'); area((-1,-2.2,2),(0,0,.3),9,1,'#8fa8ff')
@shot
def court1():
    courttable(); board('sq'); m=lay(GAME,'sq'); person('kingreach',(.98,.0,-.42),-90,robe='#a8842e',trim='#f0d890',sash='#6a1520',turban='#e8dcc0'); table()
    return movers({'':{},'ev':.1},[(m['Re1'],(5,1),(5,4)),(m['nc6'],(3,6),(2,4)),(m['Bc4'],(3,4),(6,7))],boardmesh())
@shot
def court2():
    courttable(); board('sm'); m=loose(); person('kingreach',(.98,.0,-.42),-90,robe='#a8842e',trim='#f0d890',sash='#6a1520',turban='#e8dcc0'); m['bg4'].location=(0,0,-9); table()   # one man less, so the king's side of the board has air
    return {'':{},'empty':dict(hide=[o for e in m.values() for o in kids(e)]),'ev':.1}   # empty: the board without its men, for the game you play as the king
# the men of that game, one at a time in the middle of the same board, with their shadows: the film draws them wherever the game puts them
@shot
def courtmen():
    courttable(); board('sm'); table(); loc=at(4.5,4.5); x,y,dz=see(loc); cr=[max(0,x-.05),max(0,y-.115),min(1,x+.05),min(1,y+.03)]; L={}; every=[]
    for side,mat in (('w','cream'),('b','teak')):
        for t in 'kqrbnp':
            e=man(t,'rd',MATS[mat](),loc,0 if side=='w' else math.pi,1.0,MATS['brass']()); k=kids(e); every+=k; L[t+side]=dict(only=k,catch=boardmesh(),crop=cr)
    for n_,l in L.items(): l['hide']=[o for o in every if o not in l['only']]
    return L|{'ev':.1,'at':{'men':{'at':[x,y,dz],'box':[round(v,5) for v in cr]}}}
# ================= 11. the cell: the window lays its squares over him
@shot
def cell():
    st=stone('#6a5a50','#41362f',.9,1.0,.55); ground(st,12); box((12,.5,6),(0,2.2,3),st); box((.5,8,6),(-3.0,0,3),st); box((.5,8,6),(3.6,0,3),st).visible_shadow=False; p=anant('cell',(-.25,.55,0),42)
    lathe([(0,0),(.09,.01),(.13,.10),(.10,.2),(.06,.24),(.08,.28)],stone('#7a4026',scale=4),30,(-1.35,1.3,0)); rg=random.Random(3); v=[];f=[]
    for i in range(900): x,y=rg.gauss(-.7,.7),rg.gauss(1.1,.4); a=rg.uniform(0,3.14); L=rg.uniform(.05,.16); q=len(v); d=V((math.cos(a),math.sin(a),0))*L; n=V((-math.sin(a),math.cos(a),0))*.002; z=rg.uniform(.003,.02); b=V((x,y,z)); v+=[b-d+n,b-d-n,b+d-n+V((0,0,.01)),b+d+n+V((0,0,.01))]; f.append((q,q+1,q+2,q+3))
    mesh('straw',v,f,plain('#7a6234',.9),False)
    n=6; c=.165; bars=[box((.05,.05,n*c),(-n*c/2+i*c,0,0),MATS['iron']()) for i in range(n+1)]+[box((n*c,.05,.05),(0,0,-n*c/2+i*c),MATS['iron']()) for i in range(n+1)]; W=V((3.1,-3.4,4.6)); T=V((-.15,.35,0)); R=(T-W).to_track_quat('-Y','Z').to_matrix().to_4x4()
    fr=[box((6,.05,4),(0,0,n*c/2+2),MATS['black']()),box((6,.05,4),(0,0,-n*c/2-2),MATS['black']()),box((4,.05,n*c),(-n*c/2-2,0,0),MATS['black']()),box((4,.05,n*c),(n*c/2+2,0,0),MATS['black']())]
    for o in bars+fr: o.matrix_world=M.Translation(W)@R@M.Translation(o.location); o.visible_camera=False
    s=spot(tuple(W-(T-W).normalized()*5),tuple(T),26000,24,'#a9c4ff',.012,.0,'moon'); world('#2a3a66',.55); camera((.3,-4.0,1.7),(-.05,.55,.58),36); return {'':{},'ev':.6}
# ================= 12. somebody left the door open
@shot
def door():
    st=stone('#5a4c44','#382e29',.9,1.0,.55); ground(stone('#6a5a50','#41362f',.6,1.2,.35),8); wd=wood('#4a2a16','#1c0e06',.7,'z',.6)
    flat([(-4,0),(-4,4),(4,4),(4,0)][::1]+[],[cusp(1.24,2.5,1.7,0,cx=0,z0=.0)[0:]] if False else [],.5,st,(0,60,0)); 
    for x,w in((-2.32,3.4),(2.32,3.4)): box((w,.5,4),(x,1.6,2),st)
    box((8,.5,1.7),(0,1.6,3.25),st); d=[]; a=math.radians(56)
    for i in range(5): d.append(box((.232,.07,2.36),(.12+.24*i,0,1.2),wd,bevel=.008))
    for z in(.45,1.95): d.append(box((1.2,.09,.09),(.6,-.03,z),MATS['iron']())); d+= [lathe([(.022,0),(.016,.012),(0,.018)],MATS['iron'](),12,(.12+.24*i,-.075,z),(math.pi/2,0,0)) for i in range(5)]
    bolt=[box((.34,.035,.035),(1.08,-.07,1.2),MATS['iron']())]
    for o in d+bolt: o.matrix_world=M.Translation((-.61,1.5,0))@M.Rotation(a*.62,4,'Z')@o.matrix_world
    man('p','sq',MATS['ivory'](),(.10,.52,0),.35,2.0)
    area((1.4,5.0,2.4),(.1,.4,0),300,.35,'#a9c4ff',name='out'); lamp((1.4,-.6,1.1),1.2,.2,'#ff9a4a','torch'); world('#2a3a66',.16); bk=stone('#2a3450','#1c2338',.95,.3); [box((3,.6,h),(x,7.5,h/2),bk) for x,h in((-3.2,1.5),(-.4,1.15),(2.6,1.7))]; dome(.62,bk,(-.75,7.4,1.15)); wall_top(3,bk,(1.6,7,1.6)); g=mesh('night',[(-14,12,-1),(14,12,-1),(14,12,11),(-14,12,11)],[(0,1,2,3)],glow('#33508c',.42),False); g.visible_shadow=False; g.visible_diffuse=False
    vidhan('walk2',(.52,6.0,0),172); box((1.5,.5,1.2),(-.75,7.5,.6),bk); area((-.45,.05,.45),(.10,.52,.03),1.1,.12,'#ffc890'); area((-1.5,3.5,3),(.5,6,1),60,1,'#a9c4ff'); camera((-.16,-.20,.135),(.115,1.2,.145),46,focus=(.10,.52,.04),f=5.0,sy=.045); return {'':{},'ev':.9}
# ================= 13. over the roofs
@shot
def roofs():
    st=stone('#5a5560','#38343e',.9,.4,.4); f=lambda x,y:0; rg=random.Random(11); world('#26365c',.35); bk=stone('#4a4a5c','#32323f',.95,.2)
    for i in range(150):
        y=rg.uniform(26,110); x=rg.uniform(-.6,.6)*(y+14); w,d=rg.uniform(3,8),rg.uniform(3,7); h=rg.uniform(.5,4)+(y-26)*.012; box((w,d,h+8),(x,y,h/2-6),bk); 
        if rg.random()<.35: wall_top(w,bk,(x,y-d/2,h-2),(0,0,0),.5,.5,.3)
        if rg.random()<.16: dome(rg.uniform(1.2,2.6),bk,(x,y,h-2))
        if rg.random()<.22: box((.5,.05,.9),(x,y-d/2-.04,h-4.2+rg.uniform(0,1)),glow('#ffb060',3))
        if rg.random()<.12: chhatri(1.3,bk,(x,y,h-2))
    for x,y,h in((-19,48,10),(27,70,13)): lathe([(1.5,-6),(1.1,h*.6),(1.5,h*.62),(.9,h),(1.4,h+.5),(1.4,h+1)],bk,20,(x,y,0)); chhatri(1.4,bk,(x,y,h+1))
    dome(5.5,bk,(17,100,5)); box((17,14,14),(17,100,-2),bk); [chhatri(2.4,bk,(17+s*7,93,5)) for s in(-1,1)]
    box((60,2.4,3),(0,2.2,-1.5),st,name='roof'); wall_top(60,st,(0,3.2,0),(0,0,0),.42,.40,.25); box((5,4,4),(-8.6,4.2,0),st); wall_top(5,st,(-8.6,2.2,2),(0,0,0),.42,.40,.25); chhatri(1.5,st,(6.2,4.6,-.1))
    sun((26,60,34),2.6,'#a9c4ff',1.2); sun((-30,-40,40),.35,'#6f8cd8',20); camera((0,-9.5,1.5),(0,3,1.62),42); a_,b_=see((0,2.6,0)),see((0,2.6,1.7)); return {'':{'clear':True},'ev':.9,'at':{'line':a_[1],'man':round(a_[1]-b_[1],5)}}
# ================= 14. fifty years at one table
def pawnby(): return man('p','sq',MATS['ivory'](),(.052,.325,TOP-.05),.5,1.15)
def years(i):
    pos=[('Re1',(5.0,1.15),(5.0,4.35)),('rd8',(4.2,7.9),(4.2,5.45)),('Bc4',(3.0,4.1),(1.55,5.55)),('Qd2',(4.0,2.05),(5.75,3.8))]; m=loose(); 
    for j,(k,a,b) in enumerate(pos): m[k].location=at(*(b if j<i else a))
    board('sm'); k,a,b=pos[i]; area((-.4,-1.5,1.5),(0,0,.3),3.2,.5,'#ffc890' if i!=1 else '#a8c0ff'); table(); return movers({'':{},'ev':.7},[(m[k],a,b)],boardmesh())
GREY=['#0b0807','#3a332c','#7d746a','#cfc8ba']
def me(i,**k): return anant('areach' if i<3 else 'olda',(-.80,0,0),90,hair=GREY[i],beard=GREY[i],hairknot=GREY[i],brow=GREY[i],**{**dict(robe='x') ,**k} if False else {}) if i<3 else person('olda',(-.72,0,0),90,robe='#8a5228',trim='#6a2f14',sash='#5a2a18',hair=GREY[3],beard=GREY[3],hairknot=GREY[3],brow=GREY[3])
@shot
def years0():   # a cellar, grain sacks and jars, one lamp
    st=stone('#6a5444','#43342a',.9,1.1,.5); ground(st); box((12,.4,4),(0,1.75,2),st); me(0); person('think',(.80,0,0),-90,robe='#4a3a2a',trim='#6a5638',turban='#7a5a3a',skin='#5a3520'); person('reach',(.62,1.12,0),-30,robe='#33403a',trim='#4a5a4a',turban='#9a8a6a')
    for i in range(6): lathe([(0,0),(.20,.02),(.27,.22),(.20,.42),(.12,.50),(.15,.55)],stone('#7a4428',scale=3),30,(-1.5+.5*i*(1 if i<3 else 1.05)-.1,1.42-.05*(i%2),0),scale=.9+.1*(i%3))
    diya((-.02,.36,TOP-.05),1.2,power=17); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); pawnby(); world('#2a3a66',.06); return years(0)
@shot
def years1():   # a boat at night
    hu=wood('#5a3a22','#26150b',.7,'x',.6); box((3.4,1.9,.05),(0,0,-.03),hu); [box((3.4,.004,.055),(0,-.8+.2*i,-.028),MATS['black']()) for i in range(9)]; 
    for y in(-.98,.98): box((4.2,.07,.22),(0,y,.08),hu,bevel=.02)
    mesh('sea',[(-30,-6,-.16),(30,-6,-.16),(30,60,-.16),(-30,60,-.16)],[(0,1,2,3)],water('#0a1626',7,.22,.05),False); me(1); person('reach',(.80,0,0),-90,robe='#5a6a6a',trim='#8a9a8a',turban='#b0a890',skin='#4a2c1a'); hang((-.02,.55,.86),9,s=.7,drop=2); diya((-.02,.36,TOP-.05),1.2,power=9); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); pawnby()
    world('#33508a',.30); sun((-10,30,24),1.5,'#a9c4ff',1); return years(1)
@shot
def years2():   # under a banyan in the rain season
    ground(sand('#4a3a26','#2c2216')); bk=stone('#5a4a3a','#33291f',.95,2,.9); rg=random.Random(5)
    for i in range(26): x=rg.uniform(-2.6,2.6); y=rg.uniform(1.0,2.6); r=rg.uniform(.03,.11); lathe([(r*1.7,0),(r*1.1,.15),(r,.6),(r*.9,2),(r,4)],bk,12,(x,y,-.02),(rg.uniform(-.06,.06),rg.uniform(-.08,.08),0),flute=.12)
    lf=plain('#2c4420',.6); v=[];f=[]
    for i in range(1500): x,y=rg.uniform(-2.2,2.2),rg.uniform(-1.2,2); 
    for i in range(1300):
        x,y=rg.uniform(-2.2,2.2),rg.uniform(-1.3,1.9)
        if abs(x)<.45 and abs(y)<.4: continue
        a=rg.uniform(0,6.28); s=rg.uniform(.03,.07); q=len(v); z=rg.uniform(.004,.02); d=V((math.cos(a),math.sin(a),rg.uniform(-.1,.3)))*s; n=V((-math.sin(a),math.cos(a),0))*s*.35; c=V((x,y,z)); v+=[c,c+d*.5+n,c+d,c+d*.5-n]; f.append((q,q+1,q+2,q+3))
    mesh('fallen',v,f,plain('#5a4a22',.7),False); me(2); person('hoodthink',(.80,0,0),-90,robe='#4a4034',trim='#4a4034',skin='#6a4228'); diya((-.02,.36,TOP-.05),1.2,power=12); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); pawnby(); world('#4a6a70',.55); area((-2,3,4),(0,0,.3),60,2,'#a8d0d8'); return years(2)
@shot
def years3():   # high, dry country, near morning
    ground(sand('#a07a50','#6a4a30',5)); mesh('mat',[(-1.25,-.7,.006),(1.25,-.7,.006),(1.25,.7,.006),(-1.25,.7,.006)],[(0,1,2,3)],rug('#3a3a30','#5a2a1a','#a88a5a',w=2.5,h=1.4)); me(3); person('think',(.80,0,0),-90,robe='#2f4a55',trim='#7a8a7a',turban='#c8b898',beard='#0d0a08',skin='#7a4a2c'); rg=random.Random(8); [lathe([(0,0),(.12,.02),(.15,.08),(.06,.15),(0,.16)],stone('#7a6450',scale=2),9,(rg.uniform(-2.4,2.4),rg.uniform(1.1,3),0),scale=rg.uniform(.5,1.6)) for _ in range(22)]
    diya((-.02,.36,TOP-.05),1.2,power=11); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); pawnby(); world('#5a5a90',.45); sun((30,24,9),1.6,'#ff9a78',3); return years(3)
# ================= 15. the palace, and nobody across from him. Three times of one long day
@shot
def palace():
    ma=stone('#cfc4b2','#a89a86',.35,1.2,.10,.35); fl=stone('#a89a88','#7a6c60',.12,.8,.04,.8); ground(fl,20); arcade(5,2.5,ma,(0,4.2,0),h=3.5,spring=2.0,trim=ma); box((16,.2,1.2),(0,4.2,5),ma); arcade(5,2.5,ma,(0,7.6,0),h=3.5,spring=2.0,trim=ma); mesh('rug',[(-1.7,-.9,.004),(1.7,-.9,.004),(1.7,.9,.004),(-1.7,.9,.004)],[(0,1,2,3)],rug('#1c2c58','#5a1a1c','#c79a4a',w=3.4,h=1.8))
    person('oldv',(-.80,0,0),90,robe='#1d3070',trim='#d8b050',sash='#b9a06a',turban='#e8e0cc',beard='#d8d2c4',brow='#cfc8ba',hair='#cfc8ba'); board('sq'); lay('Ra1 Nb1 Bc1 Qd1 Ke1 Bf1 Ng1 Rh1 Pa2 Pb2 Pc2 Pd2 Pe4 Pf2 Pg2 Ph2 ra8 nb8 bc8 qd8 ke8 bf8 ng8 rh8 pa7 pb7 pc7 pd7 pe7 pf7 pg7 ph7','sq')
    cu=cloth('#6a1a24',hem=0); 
    o=lathe([(0,0),(.26,.01),(.31,.05),(.28,.09),(0,.115)],cu,40,(.92,0,.004))
    world('#8aa0d0',.16); area((0,10.5,3),(0,3,1),420,6,'#dfe8ff',name='sky',sy=3); sun((-34,38,20),4.5,'#ffd0a0',.6,'morning'); sun((4,40,30),4.8,'#fff0dc',.6,'noon'); sun((34,38,14),3.6,'#ff9a68',.6,'evening'); sun((20,40,26),1.2,'#9db8ff',.6,'night'); camera((.12,-4.4,1.2),(.10,.6,.80),43,focus=(0,0,.5),f=6); return {'':dict(lights=('sky','morning')),'noon':dict(lights=('sky','noon')),'eve':dict(lights=('sky','evening')),'night':dict(lights=('night',)),'ev':.2}
# ================= 16. the lamp goes out; the sand; 17. the brush
@shot
def last():
    ground(sand('#a07a50','#6a4a30',5)); person('olda',(-.72,0,0),90,robe='#8a5228',trim='#6a2f14',sash='#5a2a18',hair=GREY[3],beard=GREY[3],hairknot=GREY[3],brow=GREY[3]); board('sm'); m=loose(jig=.5,seed=4); pawnby(); diya((-.02,.36,TOP-.05),1.2,power=11); box((.16,.16,TOP-.05),(-.02,.36,(TOP-.05)/2),wood('#3a1c0e','#160a05',.5,'z')); world('#33446a',.10); area((2,2.4,2.6),(0,0,.3),9,1.2,'#9db8ff',name='moon'); table(); fl=[o for o in bpy.context.scene.objects if o.name.startswith('flame')]
    return {'':{},'dark':dict(lights=('moon',),hide=fl),'ev':.9}
def bury(k):   # k 0: only sand. 1: the board swept clean, sand still in the corners
    W=.95; f=lambda x,y: TOP+.012+.020*fbm(x,y,2.2,5,3)+.004*math.sin(26*(y+.18*fbm(x,y,2,3)))
    def g(x,y):
        z=f(x,y); d=max(abs(x),abs(y))-.235+.035*fbm(x,y,7,3,9); e=1/(1+math.exp(-d/.012)); return z*e+(TOP-.030+.012*fbm(x,y,9,3))*(1-e) if k else z
    hilly(sand('#a68e6c','#75604a',scale=2.2),-2.2,2.2,-1.4,2.6,300 if k else 200,270 if k else 180,g)
    if k:
        board('sm',legs=False); lay('Kg1.3 Re4.4 Pf2.2 Pd4.1 Bb5.6 kg7.8 rd5.4 pf6.9 pe5.2','rd','cream','teak',(),.2); man('p','sq',MATS['ivory'](),(.196,-.188,TOP),.5,1.25)
        rg=random.Random(4); v=[];ff=[]
        for i in range(2600):
            x,y=rg.uniform(-.23,.23),rg.uniform(-.23,.23); 
            if rg.random()>.12+1.2*max(abs(x),abs(y))**2*12: continue
            r=rg.uniform(.0005,.0017); q=len(v); c=V((x,y,TOP+r*.4)); v+=[c+V((r,0,0)),c+V((0,r,0)),c+V((-r,0,0)),c+V((0,-r,0)),c+V((0,0,r))]; ff+=[(q,q+1,q+4),(q+1,q+2,q+4),(q+2,q+3,q+4),(q+3,q,q+4)]
        mesh('grit',v,ff,sand('#a68e6c','#75604a',scale=4))
    world('#8a90a0',.30); area((.9,1.6,2.8),(0,0,.3),85,.9,'#ffe2b8'); table(); return {'':{},'ev':.2}
@shot
def sandtop(): return bury(0)
@shot
def brushy():   # the digger's brush, alone
    world('#8a90a0',.30); area((.9,1.6,2.8),(0,0,.3),85,.9,'#ffe2b8'); a=lathe([(.004,0),(.013,.004),(.016,.03),(.010,.07),(.013,.12),(.010,.22),(.004,.26),(0,.262)],wood('#8a5a30','#4a2a14',.4,'z',3),20); b=lathe([(.0135,-.012),(.0145,-.01),(.0145,.012),(.0135,.014)],MATS['brass'](),20); rg=random.Random(2); v=[];f=[]
    for i in range(700):
        t=rg.uniform(0,6.28); r=.012*math.sqrt(rg.random()); x,y=r*math.cos(t),r*math.sin(t); q=len(v); x2,y2=x*2.0+rg.gauss(0,.001),y*2.0+rg.gauss(0,.001)+.010; w=.0006; v+=[(x-w,y,-.005),(x+w,y,-.005),(x2+w,y2,-.052+rg.uniform(-.004,.004)),(x2-w,y2,-.052)]; f.append((q,q+1,q+2,q+3))
    c=mesh('br',v,f,plain('#2a1c12',.8),False); R=M.Translation((0,0,TOP+.055))@M.Rotation(-.75,4,'Y')@M.Rotation(.5,4,'X')
    for o in(a,b,c): o.matrix_world=R
    table(); x,y,dz=see((0,0,TOP)); cr=[max(0,x-.24),max(0,y-.22),x+.05,y+.07]; MOVES['move']=[{'a':{'at':[x,y,dz],'box':cr}}]; return {'':dict(clear=True,crop=cr),'ev':.2}
@shot
def dug(): return bury(1)
@shot
def dig():   # the shaft, and daylight coming down it
    st=stone('#8a6a4a','#5a4430',.95,.8,.7); sd=sand('#a07a50','#6a4a30'); f=lambda x,y: .10*fbm(x,y,.7)+.5*max(0,abs(x)-2.4)**1.2+.35*max(0,y-3.2)
    hilly(sd,-7,7,-6,7,120,110,f); w=lambda x,y:0
    for s in(-1,1): o=hilly(st,0,8,0,7,70,60,lambda x,y: .5*fbm(x,y,.6,6,s)); o.matrix_world=M.Translation((s*3.6,-3.2,-.2))@M.Rotation(math.pi/2,4,'Z')@M.Rotation(math.pi/2,4,'X')
    o=hilly(st,0,9,0,7,80,60,lambda x,y:.6*fbm(x,y,.6,6,4)); o.matrix_world=M.Translation((-4.4,4.6,-.2))@M.Rotation(math.pi/2,4,'X')
    for x in(-1.15,-.75): lathe([(.03,0),(.03,6.4)],wood('#8a6238','#4a3018',.7,'z'),10,(x,2.9,0),(-.16,0,0))
    for i in range(15): z=.3+.40*i; box((.42,.035,.035),(-.95,2.9+z*.16,z),wood('#8a6238','#4a3018',.7,'x'))
    ma=stone('#9a8468','#6a5844',.8,1.4,.4); arcade(1,2.6,ma,(1.45,4.0,-.35),(0,0,0),h=2.9,spring=1.6,trim=ma); box((2.2,.1,3),(1.45,4.5,1),MATS['black']())
    person('digger',(-.62,.35,.06),90,robe='#b09a72',trim='#b09a72',sash='#5a4630',hair='#1a120c'); p=person('coat',(1.25,.75,-.03),-60,robe='#6a5a42',trim='#6a5a42',hair='#1a120c',legs='#3a3026'); h=joint(p,'head'); hat(h,'#8a7450'); board('sm',(.28,.30),.075,False); lay_at((.28,.30),top=.075); l=joint(p,'hand_r'); hang((l.x,l.y,l.z-.22),10,s=.8,drop=.1); lathe([(.10,0),(.12,.2),(.12,.22)],MATS['iron'](),24,(-1.5,.2,.05)); box((.7,.45,.4),(2.0,-.2,.22),wood('#8a6238','#4a3018',.7),(0,0,.3),.01)
    spot((.9,1.8,11),(.1,.5,0),9000,24,'#fff0d0',.15,.6); world('#4a5a78',.42); area((.9,2.4,7),(.4,1.5,0),420,1.6,'#fff0d0'); camera((.1,-5.2,1.85),(.12,1.4,1.02),46); return {'':{},'ev':1.0}
def hat(h,c,top=.105,brim=.165,tall=.11,s=1): return lathe([(brim,-.004),(brim,.0),(.093,.012),(.094,.02),(top*.9,tall),(top*.6,tall+.012),(0,tall+.012)],cloth(c,hem=0),36,(h.x,h.y+.0,h.z+.125),(.06,0,0),scale=s)
@shot
def ringhand():   # the man with the lantern picks up a piece; he wears a ring
    ground(sand('#a07a50','#6a4a30')); p=person('pick',(.0,.72,.0),0,robe='#6a5a42',trim='#6a5a42',beard='#1a120c',turban='#6a5a42',skin='#9a6a48'); m=(joint(p,'tip_r')+joint(p,'thumb_tip_r'))/2; man('k','rd',MATS['cream'](),(m.x,m.y+.004,m.z-.062),0,1.1); board('sm',(0,.0),m.z-.064,False)
    a,b=joint(p,'ring_01_r'),joint(p,'ring_02_r'); d=(b-a).normalized(); c=a.lerp(b,.62); r=lathe([(.0098,-.0028),(.0112,-.002),(.0112,.002),(.0098,.0028)],plain('#e0b040',.18,1),28,tuple(c)); r.rotation_mode='QUATERNION'; r.rotation_quaternion=d.to_track_quat('Z','Y'); up=(V((0,0,1))-d*d.z).normalized(); g=lathe([(0,0),(.0075,.0005),(.0070,.0035),(0,.005)],plain('#7a1420',.08),20,tuple(c+up*.0100)); g.rotation_mode='QUATERNION'; g.rotation_quaternion=up.to_track_quat('Z','Y')
    lamp((.55,-.35,.75),9,.04,'#ffa24a'); area((-.6,.9,2.2),(0,0,.3),26,.8,'#cfe0ff'); world('#4a5a78',.10); camera((-.36,-.50,.60),(m.x+.0,m.y+.02,m.z-.01),30,focus=tuple(m),f=3.2); return {'':{},'ev':.5,'at':{'ring':see(c)[:2]}}
# ================= 18. out of sight
def circle(n,r,name,c,skip=(),**k): return [person(name if isinstance(name,str) else name[i%len(name)],(r*math.sin(2*math.pi*i/n),-r*math.cos(2*math.pi*i/n),0),180+360*i/n,**{**dict(robe=c,trim=c),**k}) for i in range(n) if i not in skip]
@shot
def under():   # the street above, the game below
    st=stone('#5a5058','#3a343c',.9,.9,.55); lo=stone('#7a5a44','#4a3628',.9,1.0,.5); box((16,5,.55),(0,2.5,2.5),st); 
    box((16,.4,3),(0,4.8,1.0),lo); box((16,5,.3),(0,2.5,-.17),lo); [flat(rect(-1.5,0,1.5,2.24),[cusp(2.3,2.12,1.2,0,z0=.01)],.4,lo,(x,1.9,0)) for x in(-6,-3,0,3,6)]; [box((.5,3.4,2.24),(x,3.2,1.12),lo) for x in(-7.5,-4.5,-1.5,1.5,4.5,7.5)]
    box((16,.3,5),(0,4.6,5),st); [flat(cusp(1.2,2.0,1.3,7),[],.1,MATS['black'](),(x,4.42,2.8)) for x in(-5,-2,1.2,4.2)]
    for i,x in enumerate((-2.6,-1.7)): person('spear',(x,1.6,2.78),90,robe='#4a1f1a',trim='#8a6a3a'); lathe([(.014,0),(.014,2.1),(.035,2.15),(.0,2.4)],MATS['iron'](),8,(x+.30,1.3,2.78))
    fire((-.35,4.15,4.42),2.2,46,.05,name='torch'); lathe([(.015,0),(.04,.34),(.05,.40)],MATS['iron'](),12,(-.35,4.15,4.0)); board('sm',(0,1.75),.30); [person(n,(x,1.75,0),r,robe=c,trim=c) for n,x,r,c in(('hoodsit',-.80,90,'#3a2a3a'),('hoodthink',.80,-90,'#2a3a34'))]; person('hoodstand',(.35,2.9,0),0,robe='#3a3226',trim='#3a3226'); lay_at((0,1.75)); fire((-.02,2.15,.36),1.4,24,.03); lathe([(.05,0),(.02,.03),(.02,.30),(.04,.34)],MATS['brass'](),16,(-.02,2.15,0)); lamp((-3,2.6,1.4),7,.1); lamp((3,2.6,1.4),7,.1); world('#33508a',.12); area((4,-3,9),(0,2,3),160,3,'#8fa8e8'); area((0,-3,2.0),(0,1.8,.4),14,1,'#ffb878'); box((16,5,3),(0,2.5,-1.82),stone('#2a2220','#161210',.9,1.4,.6)); camera((0,-9.8,2.3),(0,2,2.12),46); return {'':{},'ev':2.0}
def lay_at(c,s=GAME,top=TOP,kind='rd',a='cream',b='teak',jig=.34,seed=8):
    m=lay(s,kind,a,b,(),jig,seed)
    for e in m.values(): e.location=(e.location.x+c[0],e.location.y+c[1],top)
    return m
def desk(top=.76,w=1.1,d=.9,c='#3a1c0e',y=0): t=wood(c,'#160a05',.3,'x',.8,.4); box((w,d,.05),(0,y,top-.045),t,bevel=.01); [lathe([(.03,0),(.045,.05),(.025,.2),(.04,.5),(.045,top-.07)],t,16,(a*w*.42,y+b*d*.40,0)) for a in(-1,1) for b in(-1,1)]
def face(p,c='#e8e0d0'):   # a white carnival mask
    r=p['root']; h=V(p['j']['head']); o=lathe([(.004,-.012),(.040,-.006),(.062,.012),(.070,.040)],plain(c,.3),28,(0,0,0),name='mask'); o.parent=r; o.location=(h.x,h.y-.126,h.z+.045); o.rotation_euler=(math.pi/2+.25,0,0); o.scale=(1.0,1.45,1.0); o.rotation_euler=(-math.pi/2+.25,0,0)
    for s in(-1,1): e=lathe([(0,0),(.012,.001),(.012,.004)],MATS['black'](),14,(0,0,0)); e.parent=r; e.location=(h.x+s*.028,h.y-.139,h.z+.065); e.rotation_euler=(-math.pi/2+.25,0,0); e.scale=(1.3,.8,-1)
@shot
def venice():
    pl=stone('#5a4a4a','#3a3034',.8,1,.3); ground(squares_floor('#8a8078','#3a2c2c')); box((1.6,.3,4),(-2.4,2.2,2),pl); box((1.6,.3,4),(2.4,2.2,2),pl); flat(rect(-1.7,0,1.7,3.6),[cusp(.95,2.9,2.0,3,.12,.14,cx=x,z0=.75) for x in(-1.08,0,1.08)],.2,pl,(0,2.2,0)); mesh('canal',[(-30,2.6,-.5),(30,2.6,-.5),(30,60,-.5),(-30,60,-.5)],[(0,1,2,3)],water('#0a1828',6,.25,.05),False)
    rg=random.Random(3); wl=stone('#5a4a48','#3c3234',.9,.4); [(box((w,3,h+2),(x,17,h/2-1),wl),[box((.4,.05,.8),(x+q*.9,15.46,1.2+z*1.5),glow('#ffb868',4)) for q in(-1,0,1) for z in range(3) if rg.random()<.35]) for x,w,h in((-11,5,7),(-6,4.6,8.5),(-1,5,6.6),(4.4,5.4,9),(10,5.6,7.4))]
    desk(); board('sm',(0,0),.80,False); lay_at((0,0),top=.80); a=person('chair',(-.86,0,0),90,robe='#1a1216',trim='#8a6a3a',hair='#080506',skin='#8a6a58'); b=person('chair',(.86,0,0),-90,robe='#4a1220',trim='#b88a3a',hair='#080506',skin='#8a6a58'); 
    for p in(a,b): face(p); h=joint(p,'head'); o=lathe([(.20,.03),(.205,.035),(.09,.02),(.095,.09),(.05,.115),(0,.12)],cloth('#120c10',hem=0),36,(h.x,h.y,h.z+.115)); o.scale=(1,1,1)
    [(lathe([(.02,0),(.02,.16)],plain('#e8dcc0',.5),14,(x,.30,.76)),fire((x,.30,.93),1.0,9,.02)) for x in(-.12,.02,.15)]; world('#33508a',.12); area((0,6,5),(0,0,.8),130,2.4,'#8fb0ff'); area((-6,6,12),(0,17,3),900,4,'#6f8cd8'); camera((.1,-2.5,1.36),(0,.6,1.10),44,focus=(0,0,.9),f=4); return {'':{},'ev':.7}
def squares_floor(a,b): n=Nt('chk'); t=n.add('ShaderNodeTexChecker'); t.inputs['Scale'].default_value=1.6; n.link(n.coord(),t.inputs[0]); t.inputs[1].default_value=(*hexc(a),1); t.inputs[2].default_value=(*hexc(b),1); n.link(t.outputs[0],n.b.inputs['Base Color']); n.b.inputs['Roughness'].default_value=.18; return n.m
@shot
def crypt():
    st=stone('#6a6460','#45403c',.85,1,.5); ground(st); 
    for y in(1.6,4.4): [flat(rect(-1.8,0,1.8,4.2),[cusp(2.9,3.3,1.3,0,0,.18)],.5,st,(x,y,0)) for x in(-3.6,0,3.6)]
    box((14,.3,5),(0,7,2.5),st); box((.95,.95,.62),(0,0,.31),st,bevel=.02); box((1.15,1.15,.10),(0,0,.67),st,bevel=.02); board('sm',(0,0),.76,False); lay_at((0,0),top=.76); [person('hoodstand',(x,y,0),r,robe=c,trim=c) for x,y,r,c in((-.98,-.1,90,'#4a3a28'),(.98,.0,-90,'#2c3640'),(-.55,1.05,30,'#6e5a3e'),(.62,1.05,-30,'#5a1a18'))]
    sw=[box((.05,.008,.9),(0,0,.45),plain('#b8bcc4',.2,1)),box((.26,.03,.03),(0,0,.92),MATS['brass']()),box((.03,.03,.16),(0,0,1.0),MATS['dark']()),lathe([(0,0),(.025,.02),(0,.05)],MATS['brass'](),12,(0,0,1.08))]; [setattr(o,'matrix_world',M.Translation((-1.75,.8,0))@o.matrix_world) for o in sw]
    rg=random.Random(2); [(lathe([(.025,0),(.025,h)],plain('#e8dcc0',.5),12,(x,y,0)),fire((x,y,h+.01),1.2,8,.02)) for x,y,h in((-1.5,.2,.35),(1.55,.3,.5),(1.7,.1,.28),(-2.3,1.0,.6),(2.4,1.1,.4))]; spot((-.6,-1.4,6),(0,.1,.8),900,26,'#c0d0ff',.2,.6); [(lathe([(.025,0),(.025,h)],plain('#e8dcc0',.5),12,(x,y,.72)),fire((x,y,.73+h),1.1,5,.02)) for x,y,h in((-.44,.34,.12),(.45,.38,.17))]; world('#33446a',.06); camera((0,-3.5,1.35),(0,1,1.20),46,focus=(0,0,.9),f=5); return {'':{},'ev':1.1}
@shot
def lodge():   # everything here is ruled in squares, except the game
    wl=stone('#2c3a4a','#1c2632',.7,.8,.15); ground(squares_floor('#d8d0c0','#141210')); box((9,.3,5),(0,4,2.5),wl); 
    for s in(-1,1): column(s*1.7,3.2,stone('#c8bca4','#a09078',.4,1.2,.1),3.3,1.5); lathe([(0,0),(.2,.03),(.28,.2),(.2,.38),(0,.42)],MATS['brass'](),30,(s*1.7,3.2,3.3))
    a=.95; tr=[(-a,0),(a,0),(0,a*1.73)]; flat(tr,[[(-a*.86,.09),(a*.86,.09),(0,a*1.55)]],.08,MATS['brass'](),(0,3.75,1.9)); flat([(.34*math.cos(t)*1.25,.55+.17*math.sin(t)*abs(math.sin(t))**.2) for t in np.linspace(0,2*math.pi,40)[:-1]],[],.05,glow('#ffe2a8',3.2),(0,3.78,1.9)); flat([(.10*math.cos(t),.55+.10*math.sin(t)) for t in np.linspace(0,2*math.pi,24)[:-1]],[],.05,MATS['black'](),(0,3.73,1.9))
    desk(c='#2a140a'); board('sm',(0,0),.80,False); lay_at((0,0),top=.80); [person('chair',(s*.86,0,0),-90*s,robe='#0e0f14',trim='#c8bca4',sash='#e0d8c8',hair='#3a2a1c' if s<0 else '#8a8478',skin='#a87c60') for s in(-1,1)]; [person('stand',(s*1.45,1.8,0),-60*s,robe='#0e0f14',trim='#c8bca4',sash='#e0d8c8',turban='#0e0f14',skin='#a87c60') for s in ()]
    [(lathe([(.10,0),(.05,.03),(.02,.08),(.018,1.15),(.05,1.2)],MATS['brass'](),20,(x,y,0)),lathe([(.02,0),(.02,.2)],plain('#e8dcc0',.5),14,(x,y,1.2)),fire((x,y,1.41),1.2,20,.03)) for x,y in((-1.35,.9),(1.35,.9),(0,1.7))]; area((0,3.6,2.6),(0,0,.8),60,1.0,'#ffdca0'); world('#33446a',.10); camera((0,-3.3,1.45),(0,1.2,1.42),46,focus=(0,0,.95),f=5); area((0,-1.2,2.6),(0,0,.8),14,.6,'#ffdca0'); return {'':{},'ev':1.1}
@shot
def monks():   # from above: a ring of hoods round one light
    ground(stone('#5a5048','#38302a',.8,1.0,.5)); circle(8,1.0,('hoodsit','hoodthink'),'#4a3626',sub=False); circle(11,1.95,('hoodthink',),'#33281f',sub=False); board('sm'); loose(); 
    for i in range(3): t=i*2*math.pi/3+.5; diya((.38*math.cos(t),.38*math.sin(t),TOP-.12),1.2,power=11); lathe([(.05,0),(.04,TOP-.12)],wood(),12,(.38*math.cos(t),.38*math.sin(t),0))
    spot((.35,-.25,2.6),(0,0,TOP),130,17,'#ffdcb0',.05,.8); world('#33446a',.05); area((3,3,6),(0,0,0),40,2,'#8fa8e8'); camera((0,-.9,5.0),(0,.02,.2),42); return {'':{},'ev':.9}
@shot
def grove():   # tall trees, two fires, a stone owl
    ground(sand('#3a3020','#221c12')); bk=stone('#4a3024','#2a1a12',.95,1.4,1.0); rg=random.Random(7)
    for x,y,r in((-2.6,3.5,.5),(2.9,3.2,.55),(-4.6,6.5,.8),(4.6,7,.8),(-2.0,9,.7),(2.3,10,.75),(-6.5,4,.7),(6.6,4.4,.7),(-1.0,13,.8),(6,12,.9),(-6,12,.9)): lathe([(r*1.8,-.1),(r*1.25,.5),(r,1.6),(r*.9,6),(r*.8,14)],bk,40,(x,y,0),flute=.09)
    ow=stone('#7a7468','#4a463e',.9,1.2,.5); lathe([(.85,0),(1.0,.5),(1.08,1.3),(.95,2.1),(.80,2.5),(.92,2.9),(.90,3.3),(.6,3.65),(0,3.75)],ow,40,(0,5.2,.4)); box((3,2,.5),(0,5.2,.2),ow,bevel=.04)
    for s in(-1,1): lathe([(0,0),(.17,.1),(.10,.35),(0,.62)],ow,16,(s*.52,4.95,3.8),(0,s*.35,0)); lathe([(0,.0),(.33,.02),(.36,.10),(.30,.12),(.0,.05)],ow,30,(s*.36,4.38,3.35),(math.pi/2,0,0)); lathe([(0,0),(.15,.01),(.0,.08)],MATS['black'](),24,(s*.36,4.33,3.35),(math.pi/2,0,0)); lathe([(0,0),(.32,.35),(.38,1.1),(.20,1.75),(0,1.9)],ow,20,(s*.92,5.0,.75),(0,0,0),scale=(.55,1,1))
    lathe([(.0,-.30),(.08,-.12),(.10,.05),(0,.16)],ow,12,(0,4.25,3.18),(.25,0,0))
    for s in(-1,1): lathe([(.05,0),(.06,1.3),(.26,1.45),(.30,1.7)],MATS['iron'](),18,(s*1.55,3.6,0)); [fire((s*1.55+rg.uniform(-.12,.12),3.6+rg.uniform(-.1,.1),1.65),rg.uniform(4,8),35,.12) for _ in range(5)]
    box((.9,.8,.5),(0,1.9,.25),ow,bevel=.03); board('sm',(0,1.9),.54,False); lay_at((0,1.9),top=.54); [person('hoodstand',(x,y,0),r,robe=c,trim=c) for x,y,r,c in((-.86,1.9,90,'#5a1a1c'),(.86,1.9,-90,'#1a1a22'),(-1.75,2.4,60,'#2a2430'),(1.8,2.5,-60,'#2a2430'),(-2.4,1.2,80,'#241f28'),(2.4,1.3,-80,'#241f28'))]; world('#33508a',.12); spot((.5,.9,2.8),(0,1.9,.54),130,24,'#ffd4a4',.05,.8); spot((3,14,12),(0,3,0),2600,40,'#8fb0ff',.3,.6); camera((0,-3.6,1.25),(0,4,1.78),57); return {'':{},'ev':.8}
@shot
def library():
    ground(wood('#3a2214','#1a0e07',.35,'x',.5,.3)); sh=wood('#3a1c0e','#160a05',.4,'x',.8); rg=random.Random(4); box((7,.5,4.2),(0,2.9,2.1),MATS['dark']())
    for z in range(8): box((7,.42,.04),(0,2.5,.25+.46*z),sh)
    for x in range(-3,5): box((.06,.44,4.1),(x*1.0-.5,2.5,2.05),sh)
    bm=[cloth(c,hem=0) for c in('#5a1a1c','#1d3a2c','#22304a','#6a4a22','#3a2a20')]
    for z in range(8):
        x=-3.4
        while x<3.4: w=rg.uniform(.025,.06); h=rg.uniform(.26,.38); box((w*.94,.25,h),(x,2.44,.27+.46*z+h/2),rg.choice(bm)); x+=w+(.12 if rg.random()<.04 else .002)
    desk(w=1.3,c='#2a140a'); board('sm',(0,0),.80,False); lay_at((0,0),top=.80); [person('chair',(s*.92,0,0),-90*s,robe=c,trim=c,sash='#e0d8c8',hair='#1a120c',skin='#a87c60') for s,c in((-1,'#14141a'),(1,'#241a1c'))]
    lathe([(.09,0),(.03,.03),(.012,.05),(.012,.34)],MATS['brass'](),24,(0,.36,.76)); g=lathe([(.05,.34),(.17,.24),(.175,.235),(.055,.35)],glow('#2f9a58',1.6),32,(0,.36,.76)); lamp((0,.36,.99),15,.04,'#ffd89a'); sk=plain('#d8ccb0',.5); lathe([(0,0),(.05,.005),(.066,.05),(.06,.09),(.03,.115),(0,.12)],sk,28,(.46,.28,.785)); [lathe([(0,0),(.014,.002),(.012,.006)],MATS['black'](),14,(.46+s*.022,.222,.83),(math.pi/2,0,0)) for s in(-1,1)]; box((.05,.05,.035),(.46,.245,.785),sk,bevel=.008)
    [box((.10,.32,.035),(-.48,.22,.785+.036*i),bm[i],(0,0,.2*i)) for i in range(3)]; world('#33446a',.08); area((-3,-1,3),(0,0,1),24,1.5,'#8fa8e8'); area((0,-1.4,2.4),(0,0,.8),8,.6,'#ffdca0'); camera((0,-2.7,1.42),(0,.8,1.14),44,focus=(0,0,.95),f=4); return {'':{},'ev':1.4}
@shot
def edge():   # Vidhan's squares end. Anant's rook does not
    ground(MATS['black']()); box((6,5,.05),(0,1.2,TOP-.035),wood('#5a3318','#241208',.55,'x',.6)); board('sq',legs=False); b=boardmesh(); t=[o for o in bpy.context.scene.objects if o.name.startswith('box')]; k=man('r','rd',MATS['cream'](),at(4.5,4.5)); lay('ra8 nb8 kd8 pa7 pc7 pd7 pb6','sq'); world('#33446a',.12); area((.9,1.9,1.5),(.1,0,.3),40,.6,'#ffd6a0'); area((.75,-1.1,.95),(.2,0,.32),13,.45,'#ffe0bc'); area((-1.6,.2,1.2),(0,0,.3),8,.6,'#7f9cff'); camera((.26,-.92,.66),(.12,.01,.305),40,focus=(.12,0,.32),f=4); return movers({'':{},'ev':.6},[(k,(5.0,3.5),(12.1,3.5))],b+t,(.09,.26,.11,.10))
# ================= 19. the men made of light, one by one, for the board without an edge
def lightman(t,side):
    n=Nt('light'); c=hexc('#ffca70' if side else '#7fb4ff'); lw=n.add('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.42; e=n.add('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); n.link(n.math('ADD',.05,n.math('MULTIPLY',n.math('POWER',lw.outputs[1],2.2),3.4)),e.inputs[1]); g=n.b; g.inputs['Base Color'].default_value=(*[v*.10 for v in c],1); g.inputs['Roughness'].default_value=.18; a=n.add('ShaderNodeAddShader'); n.link(g.outputs[0],a.inputs[0]); n.link(e.outputs[0],a.inputs[1]); n.link(a.outputs[0],n.out.inputs[0])
    man(t,'rd',n.m,(0,0,0),(0 if side else math.pi)+.3); world('#33446a',.3); area((-.3,-.2,.5),(0,0,.03),1.4,.2,'#ffffff'); camera((0,-.66,.52),(0,0,.036),9.5); return {'':{'clear':True},'res':(420,420),'ev':.4}
for t_ in 'prnbqk':
    for s_ in(0,1): SHOTS[f'light_{t_}{s_}']=(lambda t=t_,s=s_: lightman(t,s))
# ================= 20. one board, two brothers
def grass(n):
    rg=random.Random(3); v=[];f=[]
    for i in range(n):
        x,y=rg.uniform(-7,7),rg.uniform(-2.5,9)
        if math.hypot(x,y-.6)<2.45: continue
        for _ in range(5): bx,by=x+rg.gauss(0,.05),y+rg.gauss(0,.05); h=rg.uniform(.06,.20); a=rg.uniform(0,6.28); w=.006; q=len(v); z=-.02-.09*max(0,y-4.5)**1.4-.05; v+=[(bx-w*math.cos(a),by-w*math.sin(a),z),(bx+w*math.cos(a),by+w*math.sin(a),z),(bx+rg.gauss(0,.05),by+rg.gauss(0,.05),z+h)]; f.append((q,q+1,q+2))
    mesh('grass',v,f,plain('#4a5a2a',.7),False)
@shot
def brothers(near=False):
    ground(sand('#5a4a34','#3a2e20')); st=stone('#8a7660','#5c4e3e',.9,1.2,.4); lathe([(2.5,-.1),(2.45,.0),(2.2,.02),(0,.02)],st,60,(0,.6,0)); tree((2.0,2.4,0),stone('#4a3a2c','#2a2018',.95,2,.9),plain('#33401c',.6),4.9,.42,5,3,9000,ls=.13)
    vidhan_old=person('oldv',(-.80,0,.02),90,robe='#1d3070',trim='#d8b050',sash='#b9a06a',turban='#e8e0cc',beard='#e0dacc',brow='#cfc8ba'); o=person('olda',(.80,0,.02),-90,robe='#b45f22',trim='#7a2f14',sash='#6a2818',hair='#ddd6c8',beard='#e0dacc',hairknot='#ddd6c8',brow='#cfc8ba'); board('sq',fade=1)
    lay('Pa2 Pb3 Kb1 Nb6','sq'); b=lay('kg7.6 pf6.3 ph5.2 bf4.1 rg3.2','rd','cream','teak',(),.3,5); k=man('r','sq',MATS['ivory'](),at(3,5))
    f=lambda x,y: -2+15*max(0,fbm(x,1,.010,4,6)+.30)*min(1,max(0,(y-120)/40)); hilly(plain('#3a4458',.95),-200,200,118,190,130,16,f); mesh('river',[(-90,8,-.3),(90,8,-.3),(90,140,-.3),(-90,140,-.3)],[(0,1,2,3)],water('#1a2a38',4,.08,.05),False); hilly(sand('#4a4630','#2c2a1c'),-40,40,-6,12,160,50,lambda x,y:-.02-.09*max(0,y-4.5)**1.4+.10*fbm(x,y,.5)*min(1,max(0,(math.hypot(x,y-.6)-2.4)/2))-.03); grass(5200 if not near else 1500)
    world('#8a90b8',.55); sun((-14,90,9),3.6,'#ffb27a',2.5); area((-1.5,-4,2.4),(0,0,.6),11,1.5,'#a8b8ff'); area((-5,7,3.2),(0,0,.6),170,2,'#ffb888'); camera((0,-3.75,1.02),(0,.6,.86),43,focus=(0,0,.6),f=6)
    if near: area((-.4,-1.5,1.5),(0,0,.3),2.2,.5,'#c8c4ff'); table(); return movers({'':{},'ev':.35},[(k,(3.0,5.0),(5.55,5.0))],boardmesh())
    return movers({'':{'clear':True},'ev':.35},[(k,(3.0,5.0),(5.55,5.0))],boardmesh(),(.03,.06,.03,.03))|{'at':{'hz':see((0,20000,0))[1],'sun':see((-14*200,90*200,0))[0]}}
@shot
def peace(): return brothers(True)   # the same evening, from the place the camera has come back to all through the film
# ---------------- depth for the film: the near things of a shot as a layer of their own, so a slow push brings them closer faster than the far wall
# DEEP: shot -> how far from the camera (metres, along its axis) the near layer ends. Things wholly nearer than that are the near layer
DEEP=dict(throne=6.1,workshop=3.9,kingclose=1.3,door=2.1)   # only near things whose foot is out of the picture or barely in it: a foot on the floor would slide
# HAZE: shot -> (density per metre, colour, how much the dust throws light forward). DIRT: (how far corners reach, how dark they get)
HAZE=dict(throne=(.015,'#fff2e0',.5),before=(.015,'#fff2e0',.5),verdict=(.015,'#fff2e0',.5),kingclose=(.015,'#fff2e0',.5),court1=(.02,'#ffe8d0',.4),court2=(.02,'#ffe8d0',.4),
  quarrel=(.03,'#ffe6d0',.4),workshop=(.03,'#ffffff',.4),cell=(.045,'#ffffff',.3),door=None,dig=(.015,'#fff0dc',.4),library=(.025,'#fff0dc',.4),crypt=(.03,'#ffe6d0',.4),
  oddround=(.02,'#ffe8d0',.4),oddlong=(.02,'#ffe8d0',.4),oddcross=(.02,'#ffe8d0',.4),years=(.02,'#ffe8d0',.4),years1=None,years2=None,years3=None,squaring=(.02,'#e8eeff',.4),last=(.02,'#ffe8d0',.4),
  under=None,monks=(.03,'#ffe6d0',.4),lodge=(.02,'#fff0dc',.4),grove=(.012,'#ffe6d0',.4),venice=(.02,'#ffe6d0',.4),palace=None,dawn=(.0012,'#ffe8d8',.5))
DIRT=dict(dawn=(3.0,.5),roofs=(1.2,.5),palace=(1.0,.55),ghat=(.8,.55))
def depths():   # (nearest, farthest) of every object along the camera's axis
    cam=bpy.context.scene.camera; iv=cam.matrix_world.inverted(); out=[]
    for o in bpy.context.scene.objects:
        if o.type not in('MESH','CURVE','CURVES','SURFACE','META','FONT') or o.hide_render: continue
        zs=[-(iv@(o.matrix_world@V(c))).z for c in o.bound_box]; out.append((min(zs),max(zs),o))
    return out
def white():
    m=bpy.data.materials.get('_white')
    if m: return m
    m=bpy.data.materials.new('_white'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,1,1,1); e.inputs[1].default_value=1; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs['Surface']); return m
def deep(layers,cut):
    bpy.context.view_layer.update(); near=[o for a,b,o in depths() if b<cut and a>.05]; base=layers.get('',{})
    if not near: raise SystemExit(f'nothing is nearer than {cut} m: choose another cut (shots.py <shot> .3 12 --depths)')
    return {**layers,'bg':{**base,'nocam':near},'near':dict(only=near,clear=True,mask=1)}
if __name__=='__main__':
    n=sys.argv[1]; k=float(sys.argv[2]) if len(sys.argv)>2 else .3; spp=int(sys.argv[3]) if len(sys.argv)>3 else 16; want=sys.argv[4:]
    if n=='list': print(' '.join(SHOTS)); sys.exit()
    s=begin(); layers=SHOTS[n](); os.makedirs(WORK+'out',exist_ok=True); r=s.render
    if '--depths' in want: bpy.context.view_layer.update(); [print(f'{d:7.2f} {e:7.2f} {o.name}') for d,e,o in sorted(depths(),key=lambda x:x[:2])]; sys.exit()
    if n in DEEP and isinstance(layers,dict): layers=deep(layers,DEEP[n])
    if os.environ.get('OR_PLAIN')!='1':   # Dec 23: dust in the air, and dirt in the corners (OR_PLAIN=1 renders the way it was before)
        dirt(*DIRT.get(n.rstrip('0123456789'),(.3,.62)))
        hz=HAZE.get(n,HAZE.get(n.rstrip('0123456789')))
        if os.environ.get('OR_HAZE'): hz=tuple(float(x) if i!=1 else x for i,x in enumerate(os.environ['OR_HAZE'].split(',')))
        if hz: haze(*hz)
    if layers:
        fl_=[o for o in s.objects if o.name.startswith('flame')]; fl_={'lamp':see(sum((fl_[0].matrix_world@V(c) for c in fl_[0].bound_box),V())/8)[:2]} if fl_ and (bpy.context.view_layer.update() or 1) else {}
        json.dump({'board':corners()['board'],**fl_,**MOVES,**layers.pop('at',{})},open(WORK+f'out/{n}.json','w'))
    r.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=4; c.diffuse_bounces=2; c.glossy_bounces=3; c.transparent_max_bounces=8; c.use_adaptive_sampling=True; c.adaptive_threshold=.045; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=layers.pop('ev',0); res=layers.pop('res',(2304,1296)); r.resolution_x,r.resolution_y=res; r.resolution_percentage=int(k*100)
    if os.environ.get('OR_RES'): r.resolution_x,r.resolution_y=map(int,os.environ['OR_RES'].split('x')); r.resolution_percentage=int(round(k*100))   # e.g. OR_RES=2560x1440 with scale 1
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='16'; r.threads_mode='AUTO'
    if os.environ.get('THREADS'): r.threads_mode='FIXED'; r.threads=int(os.environ['THREADS'])
    allo=[o for o in s.objects if o.type not in('CAMERA','EMPTY')]; base={o:(o.visible_camera,o.hide_render) for o in allo}
    for name,L in layers.items():
        if want and (name or 'main') not in want: continue
        for o in allo: o.visible_camera,o.hide_render=base[o]
        only=L.get('only'); hide=set(L.get('hide',())); r.film_transparent=bool(only) or L.get('clear',False)
        for o in allo:
            if only and o.type!='LIGHT' and o not in only: o.visible_camera=False
            if o in hide: o.hide_render=True
            if o in L.get('nocam',()): o.visible_camera=False   # 'bg': what stands behind the near things; they still cast their shadows and light
            if L.get('catch') and o.type!='LIGHT' and o not in only and o not in L['catch']: o.hide_render=True   # their shadows are on the plate already
            if 'lights' in L and o.type=='LIGHT' and o.name.split('.')[0] not in L['lights']: o.hide_render=True
        for o in allo:
            if o.is_shadow_catcher: o.is_shadow_catcher=False
        for o in L.get('catch',()): o.is_shadow_catcher=True; o.visible_camera=True
        cr=L.get('crop'); r.use_border=bool(cr); r.use_crop_to_border=bool(cr)
        if cr: r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=cr[0],cr[2],1-cr[3],1-cr[1]
        if L.get('do'): L['do']()
        vl=bpy.context.view_layer; keep=(c.samples,c.use_denoising,r.filter_size,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure)
        air=unhaze() if L.get('mask') or L.get('only') else []   # a cut-out picture (a man on his way, a mask) must not carry the air of the room as a grey box
        if L.get('mask'): vl.material_override=white(); c.samples=8; c.use_denoising=False; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=0
        r.filepath=WORK+f'out/{n}'+(f'.{name}' if name else '')+'.png'; bpy.ops.render.render(write_still=True)
        rehaze(air); vl.material_override=None; c.samples,c.use_denoising,r.filter_size,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure=keep
    print('RENDERED',n)
