"""Render the boss stages' men's room and the boss with Blender (the `bpy` package) / Cycles.

    python tools/restroom.py OUT wall|floor|ceil|pier LOOK
    python tools/restroom.py OUT urinal ID     python tools/restroom.py OUT divider
    python tools/restroom.py OUT body SUIT     python tools/restroom.py OUT head
    python tools/pack_restroom.py OUT          (packs the PNGs into art/wc-*.webp)

Lengths are metres. The door is at x = 0; the stickman, the boss and the cut faces of the urinals are
on the plane y = 0 and the back wall is DEPTH behind it. Urinal outlines are read from src/urinal.js,
so what is drawn is what the stream strikes.
"""
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_kit import *
OUT=sys.argv[1]; WHAT=sys.argv[2]; ARG=sys.argv[3] if len(sys.argv)>3 else '0'
DEPTH=1.0; H=2.8; SIDE=2.1 # SIDE: where the right-hand wall stands while its pictures are taken
LOOKS=[
  dict(t1=(.66,.60,.48),t2=(.56,.50,.39),g=(.20,.18,.15),paint=(.52,.48,.41),rail=(.30,.36,.37),s1=(.27,.35,.35),s2=(.32,.40,.39),sg=(.10,.12,.12),
       wood=((.10,.043,.018),(.36,.19,.085)),f1=(.17,.155,.14),f2=(.20,.185,.165),fg=(.05,.045,.04),lamp=(1,.93,.82),power=46,fill=60),
  dict(t1=(.085,.21,.26),t2=(.115,.26,.31),g=(.48,.52,.50),paint=(.46,.54,.54),rail=(.03,.07,.09),s1=(.58,.62,.63),s2=(.66,.69,.70),sg=(.20,.23,.25),
       wood=((.030,.055,.075),(.075,.12,.15)),f1=(.13,.15,.165),f2=(.155,.18,.195),fg=(.035,.045,.05),lamp=(.88,.96,1),power=50,fill=66),
  dict(t1=(.060,.066,.092),t2=(.080,.086,.115),g=(.012,.013,.018),paint=(.055,.050,.062),rail=(.42,.25,.09),s1=(.23,.15,.115),s2=(.28,.185,.14),sg=(.03,.02,.016),
       wood=((.045,.016,.009),(.16,.065,.032)),f1=(.062,.058,.066),f2=(.080,.074,.082),fg=(.012,.011,.014),lamp=(1,.74,.44),power=66,fill=44),
]
def grainy(m,dark,light):
    nt=m.node_tree; p=nt.nodes['Principled BSDF']; g=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(14,14,1.1)
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.4; n.inputs['Detail'].default_value=9; n.inputs['Distortion'].default_value=.6
    r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*dark,1); r.color_ramp.elements[1].color=(*light,1); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
    nt.links.new(g.outputs['Position'],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector']); nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],p.inputs['Base Color']); return m
def metals(): return mat('steel',(.62,.64,.66),.28,1,bump=.02,scale=90),mat('chrome',(.85,.86,.88),.07,1)
def lamps(L,k=1,inside=False):
    for i in range(-1,1) if inside else range(-4,4):
        x=1.05+2.1*i; light(x,.05,H-.04,1.0,.3,L['power']*k,L['lamp'])
    light(0,-4.2,2.3,7,1.6,L['fill']*k*1.7,(.88,.94,1),(math.radians(64),0,0))
def shell(L):
    W=9; YB=DEPTH; steel,chrome=metals()
    wall=tiles('wall',L['t1'],L['t2'],L['g'],.3,.15); plaster=mat('pl',L['paint'],.9,noise_amt=.07,scale=3,bump=.15); rail=mat('rail',L['rail'],.3,.6)
    floor=tiles('floor',L['f1'],L['f2'],L['fg'],.45,.45,axis='xy',offset=0,rough=.17,coat=.45)
    box(0,YB+.05,1.175,2*W,.1,2.35,wall,0); box(0,YB+.06,2.6,2*W,.1,.5,plaster,0); box(0,YB-.01,2.36,2*W,.05,.05,rail,.01); box(0,YB-.012,.05,2*W,.03,.1,rail,.006)
    box(0,-1.5,-.05,2*W,6,.1,floor,0)
    # ceiling: white panels in a metal grid, with the lamps let into it
    panel=tiles('panel',(.50,.51,.50),(.46,.47,.47),(.10,.10,.105),.6,.6,axis='xy',offset=0,rough=.9,coat=0,mortar=.012); box(0,-2.5,H+.05,2*W,7.2,.1,panel,0)
    glow=mat('glow',(1,1,1),.5); q=glow.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value=(*L['lamp'],1); q.inputs['Emission Strength'].default_value=2.6
    for i in range(-4,4):
        for y in(.05,-2.4): box(1.05+2.1*i,y,H-.005,1.1,.36,.03,steel,.004); box(1.05+2.1*i,y,H-.014,1.02,.29,.03,glow,0)
    wood=grainy(mat('wood',(.2,.1,.05),.35,coat=.4),*L['wood'])
    box(0,YB-.02,1.08,1.06,.08,2.18,steel,.01); box(0,YB-.045,1.06,.92,.06,2.12,wood,.006)
    for z,h in((1.6,.72),(.68,.78)): box(0,YB-.074,z,.68,.012,h,wood,.006); box(0,YB-.08,z,.58,.018,h-.1,wood,.012)
    box(0,YB-.08,.12,.88,.012,.2,steel,.003); box(.37,YB-.085,1.05,.05,.02,.2,chrome,.008); tube([(.37,YB-.1,1.08),(.37,YB-.15,1.08),(.24,YB-.15,1.08)],[.012]*3,chrome)
    blue=mat('sign',(.02,.09,.19),.4); wh=mat('sg',(.85,.86,.86),.4)
    box(0,YB-.095,1.72,.17,.012,.22,wh,.01); ball(0,YB-.104,1.785,.02,.006,.02,blue); box(0,YB-.104,1.72,.055,.008,.075,blue,.01); [box(.015*k,YB-.104,1.655,.02,.008,.07,blue,.005) for k in(-1,1)]
    for r,d,m in((.14,.05,mat('ring',(.02,.02,.022),.3)),(.122,.056,wh)):
        bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=(0,YB-.03,2.5),rotation=(math.pi/2,0,0),vertices=64); add(bpy.context.object,m,False)
    ink=mat('ink',(.01,.012,.015),.4); tube([(0,YB-.065,2.5),(-.045,YB-.065,2.555)],[.007]*2,ink); tube([(0,YB-.065,2.5),(.03,YB-.065,2.59)],[.0045]*2,ink)
    box(-.86,YB-.1,1.3,.26,.17,.28,steel,.04); box(-.86,YB-.12,1.155,.12,.07,.03,blue,.005)
    bpy.ops.mesh.primitive_cylinder_add(radius=.14,depth=.55,location=(-.86,YB-.2,.275),vertices=64); b=bpy.context.object; b.modifiers.new('b','BEVEL').width=.012; add(b,steel,True)
def pier(L):
    m1=tiles('side',L['s1'],L['s2'],L['sg'],.3,.3,axis='yz',offset=0); m2=tiles('face',L['s1'],L['s2'],L['sg'],.3,.3,axis='xz',offset=0)
    o=box(SIDE+3,DEPTH/2,H/2,6,DEPTH,H,m2,0); o.data.materials.append(m1)
    for f in o.data.polygons:
        if abs(f.normal.x)>.5: f.material_index=1
    box(SIDE-.006,DEPTH/2,.05,.02,DEPTH,.1,mat('r2',L['rail'],.3,.6),.004); box(SIDE+3,-.006,.05,6,.02,.1,D.materials['r2'],.004); return o
def hide():
    for o in bpy.context.scene.objects: o.visible_camera=False
def seen(objs):
    for o in objs: o.visible_camera=True

def lerp(pts,z):
    pts=sorted(pts,key=lambda q:q[1])
    if z<=pts[0][1]: return pts[0][0]
    for a,b in zip(pts,pts[1:]):
        if z<=b[1]: return a[0]+(b[0]-a[0])*((z-a[1])/((b[1]-a[1]) or 1))
    return pts[-1][0]
def flat(pts,y,m,cx):
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((cx+x,y,z)) for x,z in pts]); f.normal_update()
    if f.normal.y>0: f.normal_flip()
    bmesh.ops.triangulate(bm,faces=[f]); me=D.meshes.new('cut'); bm.to_mesh(me); o=D.objects.new('cut',me); bpy.context.collection.objects.link(o); return add(o,m,False)
# depth of the body, how far its bottom and top are rounded, and how square it is seen from above
SHAPE={'floor':(.2,.0,.14,2.6),'egg':(.2,.16,.2,2),'slim':(.16,.14,.12,2.2),'box':(.2,.03,.02,5),'ball':(.2,.17,.02,2),'river':(.21,.15,.2,2)}
def urinal(id):
    root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','urinal.js')
    u=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import{{urinalOf}}from'{os.path.abspath(root)}';console.log(JSON.stringify(urinalOf('{id}')))"]))
    steel,chrome=metals(); cx=SIDE-u['wall']; wall=u['wall']; drain=u['drainY']; lip=u['lip']
    if id=='latrine': return latrine(cx,wall)
    dep,rb,rt,p=SHAPE[id]; under=[tuple(q) for q in u['under']]; back=[tuple(q) for q in u['back']]; far=[tuple(q) for q in u['far']]; ff=tuple(u['farFrom']); inner=tuple(u['inner'])
    end=back.index(ff); hood=back[end:]; top=max(z for _,z in back); low=min(z for _,z in under)
    river=id=='river'
    body=mat('stone',(.30,.265,.21),.85,noise_amt=.35,scale=16,bump=.7) if river else mat('cer',(.86,.87,.86),.07,coat=1)
    basin=mat('onyx',(.012,.013,.016),.06,coat=1) if river else body
    cutm=mat('cutm',(.36,.32,.26),.7,noise_amt=.3,scale=30) if river else mat('cutm',(.74,.78,.80),.3)
    N=26; e=2/p
    def ring(z,xf,xb,d): return [(cx+(xf+xb)/2-(xb-xf)/2*math.copysign(abs(math.cos(math.pi*i/N))**e,math.cos(math.pi*i/N)),d*max(0,math.sin(math.pi*i/N))**e+.0005,z) for i in range(N+1)]
    outer=[q for q in under if q[0]<wall-.001 or q[1]==low]; rim=far[::-1]+[ff]
    crown=[q for q in hood if q[1]>=ff[1]]
    def front(z): return lerp(outer,z) if z<=lip else lerp(rim,z) if z<=ff[1] else lerp([ff]+[q for q in crown if q[0]<=max(crown,key=lambda q:q[1])[0]],z)
    def taper(z): return min(1,((z-low)/rb+.03)**.6 if rb else 1)*min(1,((top-z)/rt+.06)**.5 if rt else 1)
    zs=[low+.004+(top-low-.006)*i/40 for i in range(41)]
    loft([ring(z,min(front(z),wall-.02),wall,dep*taper(z)) for z in zs],body,sub=1,close=False)
    inback=[(.04,drain)]+back[:end+1]; infront=[(-.03,drain),inner]+far[::-1]
    zc=[drain+(ff[1]-drain)*i/34 for i in range(35)]
    loft([ring(z,min(lerp(infront,z),lerp(inback,z)-.004),lerp(inback,z),(dep-.035)*min(1,((z-drain)/.1+.1)**.5)*min(1,((ff[1]-z)/.12+.05)**.5 if id not in('box','ball') else 1)) for z in zc],basin,sub=1,close=False)
    flat(under+[inner,(-.03,drain),(.03,drain)]+back+([(wall,top)] if back[-1][0]<wall else []),0,cutm,cx)
    if id=='box':
        tube([(cx+wall-.07,.06,top-.02),(cx+wall-.07,.06,1.8)],[.018]*2,chrome); tube([(cx+wall-.07,.06,1.8),(cx+wall,.06,1.8)],[.018]*2,chrome)
        for z in(1.2,1.62): box(cx+wall-.07,.06,z,.065,.065,.035,chrome,.006)
        tube([(cx+wall-.07,.04,1.64),(cx+wall-.15,.0,1.64)],[.012]*2,chrome); ball(cx+wall-.16,0,1.64,.022,.022,.022,chrome)
    else:
        bpy.ops.mesh.primitive_cylinder_add(radius=.045,depth=.02,location=(SIDE-.01,.14,top+.16),rotation=(0,math.pi/2,0),vertices=48); add(bpy.context.object,steel,True); ball(SIDE-.022,.14,top+.16,.012,.028,.028,chrome)
    if id!='floor': z=drain-.12; tube([(cx+.05,.09,z),(cx+.05,.09,z-.14),(cx+.09,.09,z-.19),(cx+wall,.09,z-.19)],[.021]*4,chrome); tube([(cx+wall-.012,.09,z-.19),(cx+wall,.09,z-.19)],[.04]*2,chrome)
def latrine(cx,wall):
    st=[mat('st%d'%i,c,.9,noise_amt=.3,scale=14,bump=.8) for i,c in enumerate(((.20,.18,.145),(.155,.14,.115),(.25,.225,.18),(.13,.12,.10)))]; joint=mat('jt',(.03,.026,.02),1)
    wood=mat('board',(.3,.16,.07),.45,noise_amt=.35,scale=8,bump=.25); nt=wood.node_tree
    random.seed(5); f=-.36; w=wall-f
    box(cx+f+w/2,.47,.95,w,.06,1.9,joint,0)
    z=.0
    while z<1.84:
        h=random.uniform(.12,.17); h=min(h,1.86-z); x=f-random.uniform(0,.1)
        while x<wall-.02:
            l=random.uniform(.16,.27); a=max(x,f); b=min(x+l,wall)
            if b-a>.03: box(cx+(a+b)/2,.42,z+h/2,b-a-.012,.1,h-.012,random.choice(st),.016)
            x+=l
        z+=h
    box(cx+f+w/2-.01,.38,1.93,w+.05,.2,.12,st[2],.02)
    z=0
    for h in(.14,.13,.135):
        x=-.23-random.uniform(0,.08)
        while x<wall-.02:
            l=random.uniform(.13,.2); a=max(x,-.23); b=min(x+l,wall)
            if b-a>.03: box(cx+(a+b)/2,.17,z+h/2,b-a-.01,.34,h-.01,random.choice(st),.014)
            x+=l
        z+=h
    box(cx,.18,.2,.42,.3,.39,joint,0)
    for y in(.0,.17): box(cx+(wall-.26)/2,y+.085,.4275,wall+.26,.165,.045,wood,.006)

def parts(e,talk=False):
    skin=mat('skin',(.60,.32,.21),.42,sss=.25,noise_amt=.06,scale=40,bump=.05); white=mat('eye',(.86,.85,.82),.08,coat=1); iris=mat('iris',(.03,.015,.01),.1,coat=1); brow=mat('brow',(.05,.035,.028),.9); lip=mat('lip',(.40,.14,.11),.4); mouth=mat('mouth',(.06,.008,.01),.5); teeth=mat('teeth',(.8,.77,.68),.2)
    lumps=[ball(.012,0,1.205,.122,.112,.142,None),ball(.045,0,1.135-(.012 if talk else 0),.095,.092,.078,None),ball(.05,0,1.078,.066,.07,.036,None),ball(0,0,1.03,.069,.069,.10,None),
        ball(.145,0,1.178,.036,.026,.024,None)]+[ball(.128,.02*k,1.172,.018,.013,.013,None) for k in(-1,1)]+[ball(.098,.047*k,1.226,.026,.034,.03,None) for k in(-1,1)]
    fuse(lumps,skin,e)
    for k in(-1,1):
        ball(.106,.045*k,1.222,.023,.026,.023,white,e); ball(.125,.045*k,1.221,.007,.0125,.0125,iris,e)
        tube([(.117,.016*k,1.243),(.120,.045*k,1.256),(.098,.080*k,1.246)],[.008,.011,.005],brow,e); tube([(.112,.022*k,1.236),(.122,.045*k,1.243),(.1,.07*k,1.234)],[.006,.007,.005],skin,e)
        ball(.0,.115*k,1.19,.027,.012,.037,skin,e); ball(.004,.124*k,1.19,.014,.004,.022,lip,e)
    if talk: ball(.122,0,1.115,.022,.036,.024,mouth,e); ball(.134,0,1.130,.010,.026,.006,teeth,e); tube([(.122,-.036,1.118),(.146,0,1.139),(.122,.036,1.118),],[.004,.006,.004],lip,e); tube([(.12,-.034,1.112),(.143,0,1.091),(.12,.034,1.112)],[.004,.006,.004],lip,e)
    else: tube([(.119,-.035,1.122),(.138,0,1.128),(.119,.035,1.122)],[.004,.007,.004],lip,e)
SUITS=[((.022,.035,.075),(.38,.015,.03)),((.055,.062,.075),(.62,.30,.02)),((.085,.022,.038),(.02,.23,.19))] # navy, charcoal, burgundy
def torso(e,n,step=None):
    suit=mat('suit',SUITS[n][0],.78,sheen=.4,noise_amt=.15,scale=160,bump=.12); tie=mat('tie',SUITS[n][1],.35,sheen=.3)
    shirt=mat('shirt',(.82,.84,.88),.7); shoe=mat('shoe',(.012,.008,.007),.16,coat=1); dark=mat('dk',(.01,.008,.008),.4); gold=mat('gold',(.8,.55,.2),.25,1); blue=mat('strap',(.02,.10,.42),.5); card=mat('card',(.8,.84,.9),.3)
    for s_ in(-1,1):
        yy=.085*s_; k=(step or 0)*s_; fx=.19*k; lift=max(0,k)*.03 if step else 0
        if step is None or step==0: loft([ell(.012*s_,yy,.05,.062,.062),ell(.01*s_,yy,.2,.066,.066),ell(.008,yy,.34,.075,.074),ell(0,yy*.95,.5,.095,.09),ell(0,yy*.8,.58,.1,.09)],suit,e)
        else: tube([(0,yy*.85,.57),(fx*.5+.035+max(0,k)*.03,yy*.95,.32+lift),(fx-.005,yy,.06+lift)],[.096,.078,.062],suit,e,16)
        f=empty(fx,0,lift,parent=e); f.rotation_euler=(0,-k*.22,0)
        loft([ell(.045,yy,.0,.125,.05,p=2.5),ell(.045,yy,.022,.128,.053,p=2.5),ell(.03,yy,.055,.108,.05),ell(-.005,yy,.09,.06,.045)],shoe,f)
    loft([ell(.0,0,.50,.15,.175),ell(.012,0,.56,.172,.19),ell(.03,0,.66,.195,.2),ell(.03,0,.76,.19,.2),ell(.01,0,.87,.16,.2),ell(-.005,0,.95,.12,.185),ell(-.005,0,1.0,.075,.1)],suit,e)
    loft([ell(.196,0,.72,.022,.012),ell(.178,0,.82,.02,.045),ell(.13,0,.93,.025,.07),ell(.07,0,1.0,.03,.075),ell(.03,0,1.035,.055,.07)],shirt,e)
    loft([ell(.222,0,.71,.008,.008),ell(.212,0,.75,.012,.03),ell(.186,0,.86,.012,.022),ell(.145,0,.945,.014,.014),ell(.112,0,.985,.018,.02)],tie,e)
    for s_ in(-1,1): tube([(.09,.075*s_,.995),(.165,.075*s_,.9),(.222,.02*s_,.72)],[.012,.024,.007],suit,e)
    for z in(.665,.6): ball(.222 if z>.63 else .205,0,z,.007,.011,.011,gold,e)
    for s_ in(-1,1): tube([(.075,.082*s_,1.0),(.196,.078*s_,.88),(.226,.066,.79)],[.0045]*3,blue,e)
    c=box(.229,.066,.755,.006,.05,.068,card,.003,e); box(.2325,.066,.775,.003,.044,.014,blue,0,e)
    for s_ in(-1,1):
        tube([(-.005,.165*s_,.93),(-.05,.245*s_,.80),(-.085,.262*s_,.70),(-.02,.225*s_,.61),(.032,.184*s_,.55)],[.052,.058,.053,.047,.041],suit,e,14)
        tube([(.035,.178*s_,.545),(.047,.160*s_,.515)],[.037,.034],shirt,e); tube([(.045,.165*s_,.52),(.05,.125*s_,.44),(.05,.105*s_,.38)],[.035,.052,.03],suit,e); tube([(.0,.197*s_,.497),(.1,.165*s_,.522)],[.006,.006],dark,e)
ANGLES=9; STEPS=[-1,-.66,-.33,0,.33,.66,1]
CHEAT=.36 # never quite in profile, so his face reads
def turn(i): return -CHEAT-(math.pi-2*CHEAT)*(1-i/(ANGLES-1)) # 0 faces his urinal (left), the last one the stickman
def studio():
    light(0,-.6,H-.05,2.4,.8,48); light(-1.6,-1.8,1.8,1,1,20,(.9,.95,1),(.9,0,-.7)); light(1.8,-1.4,1.6,.8,1.2,22,(.9,.95,1),(1.0,0,.9)); light(0,1.4,2.2,2,.4,26,rot=(-.9,0,0))
def frames(name,build,poses,box_,ppm):
    for i,(rz,arg) in enumerate(poses):
        p=f'{OUT}/{name}-{i:02d}.png'
        if os.path.exists(p): continue
        reset(int(os.environ.get('SPP','48'))); studio(); build(empty(0,0,0,1,rz),arg); shoot(p,*box_,ppm)

if WHAT in('wall','floor','ceil','pier'):
    L=LOOKS[int(ARG)]; reset(int(os.environ.get('SPP','48')),int(os.environ.get('THREADS','1'))); lamps(L,inside=WHAT=='pier')
    if WHAT=='pier':
        shell(L); hide(); seen([pier(L)]); [seen([o]) for o in bpy.context.scene.objects if o.name.startswith('Cube') and o.location.x>=SIDE-.01 and abs(o.location.z-.05)<.001]
        shoot(f'{OUT}/pier-{ARG}.png',SIDE-.3,SIDE+2.1,0,H,200)
    else:
        shell(L); a={'wall':(-3,3,.17,2.66,300),'floor':(-7.5,7.5,-1.3,.2,150),'ceil':(-7.5,7.5,2.6,5.0,110)}[WHAT]; shoot(f'{OUT}/{WHAT}-{ARG}.png',*a)
elif WHAT=='urinal':
    reset(int(os.environ.get('SPP','64'))); lamps(LOOKS[0]); urinal(ARG)
    for o in(box(SIDE+.5,.5,1.4,1,1,2.8,mat('c',(.5,.5,.5),.9),0),box(0,0,-.05,9,2,.1,D.materials['c'],0)): o.is_shadow_catcher=True
    shoot(f'{OUT}/urinal-{ARG}.png',SIDE-.75,SIDE,-.03,2.0,300)
elif WHAT=='divider':
    reset(48); lamps(LOOKS[0]); steel,chrome=metals()
    g=mat('g',(.012,.014,.017),.08,coat=1)
    box(SIDE-.235,.44,.95,.43,.02,1.15,g,.008); [box(SIDE-.02,.44,z,.04,.05,.06,chrome,.006) for z in(.55,1.35)]
    o=box(SIDE+.5,.5,1.4,1,1,2.8,mat('c',(.5,.5,.5),.9),0); o.is_shadow_catcher=True
    shoot(f'{OUT}/divider-{ARG}.png',SIDE-.75,SIDE,0,1.6,200)
elif WHAT=='body': n=int(ARG); frames(f'body{n}',lambda e,a:torso(e,n,a),[(turn(i),None) for i in range(ANGLES)]+[(turn(0),s) for s in STEPS],(-.42,.42,-.02,1.08),300)
elif WHAT=='head': frames('head',lambda e,a:parts(e,a),[(turn(i),False) for i in range(ANGLES)]+[(turn(i),True) for i in range(5,ANGLES)],(-.2,.2,.9,1.37),300)
