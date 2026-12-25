"""Render the guard dog and the cockroaches with Blender (the `bpy` package) / Cycles.

    python tools/critters.py OUT dog|roach [FRAME ...]      then      python tools/pack_critters.py OUT

    python tools/critters.py OUT close [FRAME ...]     then      python tools/pack_critters.py OUT close

"close" is the roach seen on the glass, a finer model in six frames of a tripod walk, without its feelers
(src/pests.js draws those); it packs to art/scenes/roach-close.webp.

The dog faces right: eight frames of his gallop, then standing, and barking twice. The roaches are seen
from above, heading right: four frames of crawling, then four in flight.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_kit import *
OUT=sys.argv[1]; WHAT=sys.argv[2]; ONLY=[int(a) for a in sys.argv[3:]]
SPP=int(os.environ.get('SPP','48'))
def studio():
    light(0,-.9,2.75,2.4,1,46); light(-1.9,-1.8,1.7,1,1.2,20,(.9,.95,1),(.95,0,-.8)); light(1.9,-1.5,1.6,.9,1.2,26,(.95,.97,1),(1.0,0,.9)); light(0,1.5,2.1,2.4,.5,40,(1,.95,.85),(-.95,0,0))
# ---------------------------------------------------------------- dog (metres, shoulder about 0.62)
TAN=(.40,.19,.065); CREAM=(.56,.33,.15); BLACK=(.018,.012,.009); BROWN=(.10,.050,.022)
def bones(a,b,l1,l2,bend):
    """Middle joint of a two-bone leg from a to b; bend is +1 for a joint that points forward."""
    dx,dz=b[0]-a[0],b[1]-a[1]; d=min(math.hypot(dx,dz),(l1+l2)*.998); f=math.atan2(dz,dx); k=math.acos(max(-1,min(1,(l1*l1+d*d-l2*l2)/(2*l1*d))))
    return (a[0]+l1*math.cos(f+k*bend),a[1]+l1*math.sin(f+k*bend)),(a[0]+d*math.cos(f),a[1]+d*math.sin(f))
def dog(run=None,bark=0):
    lumps=[]; cols=[]
    pitch=.10*math.sin(2*math.pi*run+.6) if run is not None else 0; lift=.045*max(0,math.sin(2*math.pi*run-1.0))+.0 if run is not None else 0
    def T(x,z): # the trunk rocks about its middle
        c,s=math.cos(pitch),math.sin(pitch); x0,z0=x+.05,z-.54; return x0*c-z0*s-.05,x0*s+z0*c+.54+lift
    def lump(x,y,z,rx,ry,rz,col,rot=0): lumps.append(ball(x,y,z,rx,ry,rz,None,None,(0,-rot,0))); cols.append((Vector((x,y,z)),(rx+ry+rz)/3,col))
    def trunk(x,z,rx,ry,rz,col,y=0,rot=0): p=T(x,z); lump(p[0],y,p[1],rx,ry,rz,col,rot+pitch)
    def chain(pts,cs,y,wide=1):
        for (x0,z0,r0),(x1,z1,r1),c in zip(pts,pts[1:],cs):
            n=max(3,int(math.hypot(x1-x0,z1-z0)/.018))
            for i in range(n+1): t=i/n; r=r0+(r1-r0)*t; lump(x0+(x1-x0)*t,y,z0+(z1-z0)*t,r,r*wide,r,c)
    trunk(.17,.505,.155,.112,.165,TAN); trunk(.03,.525,.19,.112,.142,TAN); trunk(-.13,.555,.17,.092,.108,TAN); trunk(-.27,.55,.13,.098,.120,TAN)
    trunk(-.02,.600,.27,.100,.092,BLACK); trunk(.17,.620,.13,.080,.082,BLACK); trunk(-.22,.610,.18,.090,.072,BLACK); trunk(.27,.52,.075,.075,.11,CREAM)
    reach=.05 if bark else .03 if run is not None else 0; drop=-.03 if run is not None else .02*(bark==2)
    neck=[T(.24,.595),T(.33+reach*.5,.71+drop*.5),T(.43+reach,.815+drop)]
    chain([(*neck[0],.122),(*neck[1],.104),(*neck[2],.082)],[BLACK,BLACK],0,.82)
    lo=[(neck[0][0]+.06,neck[0][1]-.05,.09),(neck[1][0]+.045,neck[1][1]-.05,.075)]; chain(lo,[TAN],0,.8)
    hx,hz=neck[2][0]+.045,neck[2][1]+.045; tilt=.16 if bark==2 else .05 if bark else -.06 if run is not None else -.05
    c_,s_=math.cos(tilt),math.sin(tilt); H=lambda x,z:(hx+x*c_-z*s_,hz+x*s_+z*c_)
    def head(x,z,rx,ry,rz,col,y=0): p=H(x,z); lump(p[0],y,p[1],rx,ry,rz,col,tilt)
    head(0,0,.088,.074,.070,BROWN); head(.02,.03,.055,.052,.038,BLACK); [head(-.005,-.03,.062,.035,.045,TAN,.042*k) for k in(-1,1)]
    a,b=H(.065,-.012),H(.185,-.030); chain([(*a,.045),(*b,.030)],[BLACK],0,.86)
    jaw=(.0,.055,.085)[bark]; j0,j1=H(.045,-.050),H(.165-jaw*.35,-.060-jaw); chain([(*j0,.028),(*j1,.018)],[BROWN],0,.95)
    for k in(-1,1):
        far=k>0; y=.082*k
        if run is None: ft=[(.205+(.04 if far else 0),.03),(-.29+(-.05 if far else .02),.03)]
        else:
            f=[2*math.pi*(run+(.12 if far else 0)),2*math.pi*(run+.42+(.12 if far else 0))]
            ft=[(.19+.27*math.cos(f[0]),.03+.17*max(0,math.sin(f[0]))),(-.24+.27*math.cos(f[1]),.03+.15*max(0,math.sin(f[1])))]
        # fore leg: shoulder, elbow, wrist, paw
        S=T(.185,.46); paw=ft[0]; tuck=0 if run is None else max(0,paw[1]-.03)/.17; wr=(paw[0]-.02-.05*tuck,paw[1]+.115-.03*tuck); el,wr=bones(S,wr,.19,.185,-1)
        chain([(*S,.078),(*el,.045),(*wr,.028),(paw[0]-.016,paw[1]+.022,.029)],[TAN,TAN,CREAM],y,.8); lump(paw[0]+.018,y,paw[1]-.002,.050,.034,.029,CREAM)
        # hind leg: hip, knee, hock, paw
        P=T(-.255,.52); paw=ft[1]; tuck=0 if run is None else max(0,paw[1]-.03)/.15; hk=(paw[0]-.045-.075*tuck,paw[1]+.165-.04*tuck); kn,hk=bones(P,hk,.215,.215,1)
        chain([(*P,.106),(*kn,.060),(*hk,.030),(paw[0]-.014,paw[1]+.022,.029)],[TAN,TAN,CREAM],y,.74); lump(paw[0]+.018,y,paw[1]-.002,.050,.033,.028,CREAM)
    if run is None: tl=[T(-.37,.575),(-.47,.47),(-.535,.33),(-.56,.20)]
    else: w=.05*math.sin(2*math.pi*run+2); tl=[T(-.37,.58),(-.50,.58+lift+w*.4),(-.63,.55+lift+w),(-.74,.56+lift+w*1.6)]
    chain([(*tl[0],.042),(*tl[1],.052),(*tl[2],.050),(*tl[3],.016)],[BLACK,BLACK,BROWN],0,.8)
    fur=D.materials.new('fur'); fur.use_nodes=True; nt=fur.node_tree; p=nt.nodes['Principled BSDF']; at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='coat'
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=60; n.inputs['Detail'].default_value=5; g=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,1,1.6); nt.links.new(g.outputs['Position'],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector'])
    mx=nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.75; r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[0].color=(.35,.33,.32,1); r.color_ramp.elements[1].position=.68; r.color_ramp.elements[1].color=(1.25,1.2,1.15,1)
    nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(at.outputs['Color'],mx.inputs[1]); nt.links.new(r.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],p.inputs['Base Color'])
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.008; nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],p.inputs['Normal']); p.inputs['Roughness'].default_value=.62; p.inputs['Sheen Weight'].default_value=.25
    o=fuse(lumps,None,None,.0075,6); bpy.context.view_layer.update(); me=D.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data=me; me.materials.clear(); me.materials.append(fur)
    ca=me.color_attributes.new('coat','FLOAT_COLOR','POINT'); random.seed(3)
    for v in me.vertices:
        q=v.co; wsum=0; acc=Vector((0,0,0)); jit=noise.noise(q*22)*.018
        for ctr,rad,col in cols:
            d=(q-ctr).length-rad
            if d>.05: continue
            w=math.exp(-max(d+jit*(1 if col is BLACK else 0),-.03)/.007); wsum+=w; acc+=Vector(col)*w
        ca.data[v.index].color=(*((acc/wsum) if wsum else Vector(TAN)),1)
    # fur in three colours, each growing where the coat is nearest to it
    groups=[o.vertex_groups.new(name=n_) for n_ in('black','tan','cream')]; tones=[Vector(BLACK),Vector(TAN),Vector(CREAM)]
    for v in me.vertices:
        c=Vector(ca.data[v.index].color[:3]); k=min(range(3),key=lambda i:(c-tones[i]).length); groups[k].add([v.index],1,'REPLACE')
    for i_,(g_,col) in enumerate(zip(groups,((.030,.020,.014),(.43,.21,.075),(.58,.35,.17)))):
        me.materials.append(mat('fur%d'%i_,col,.55,sheen=.2)); o.modifiers.new('hair','PARTICLE_SYSTEM'); q=o.particle_systems[-1]; q.vertex_group_density=g_.name; q.seed=i_
        ps=q.settings; ps.type='HAIR'; ps.count=11000; ps.hair_length=(.015,.011,.007)[i_]; ps.hair_step=2; ps.child_type='SIMPLE'; ps.rendered_child_count=6; ps.child_radius=.010
        ps.root_radius=.4; ps.tip_radius=.05; ps.radius_scale=.0028; ps.normal_factor=.003; ps.object_align_factor=(-.010,0,-.006); ps.material=i_+2
    # ears, eyes, nose, mouth, collar
    dark=mat('ear',(.022,.014,.010),.75); inner=mat('inner',(.30,.13,.09),.7); nose=mat('nose',(.008,.008,.009),.2,coat=1); eye=mat('eye',(.16,.065,.012),.05,coat=1); pup=mat('pup',(.004,.004,.004),.05,coat=1); gum=mat('gum',(.20,.03,.035),.35,coat=.5); tongue=mat('tng',(.60,.13,.15),.3,sss=.2,coat=.4); tooth=mat('tooth',(.88,.84,.72),.2); red=mat('collar',(.42,.018,.02),.45); gold=mat('gold',(.85,.6,.2),.2,1); hi=mat('hi',(1,1,1),.1)
    back=.03 if run is not None else 0
    for k in(-1,1):
        P=lambda x,z:(H(x,z)[0],H(x,z)[1])
        def e3(x,z,y,rx,ry): p=P(x,z); return ell(p[0],y,p[1],rx,ry)
        loft([e3(-.030,.045,.044*k,.036,.022),e3(-.030-back,.085,.054*k,.034,.017),e3(-.026-back*2,.130,.058*k,.022,.011),e3(-.020-back*3,.168,.058*k,.004,.003)],dark)
        loft([e3(-.018,.055,.040*k-.012,.020,.014),e3(-.018-back,.090,.050*k-.010,.020,.010),e3(-.018-back*2,.128,.055*k-.006,.012,.006),e3(-.018-back*3,.150,.057*k-.003,.003,.002)],inner)
        x,z=H(.052,.026); ball(x,.052*k,z,.019,.013,.017,eye); ball(x+.005,.0615*k,z,.0095,.005,.0095,pup); ball(x+.009,.066*k,z+.006,.0032,.002,.0032,hi)
    x,z=H(.214,-.016); ball(x,0,z,.019,.021,.0165,nose)
    if bark:
        m=H(.10,-.062-jaw*.45); ball(m[0],0,m[1],.062,.024,.010+jaw*.36,gum,None,(0,-tilt+.25*bark,0)); q=H(.125-jaw*.2,-.062-jaw*.72); ball(q[0],0,q[1],.055,.020,.009,tongue,None,(0,-tilt+.4*bark,0))
        for k in(-1,1):
            for xx,l in((.176,.026),(.150,.012),(.130,.012),(.11,.012)): u=H(xx,-.050); v=H(xx-.002,-.050-l); tube([(u[0],.021*k,u[1]),(v[0],.021*k,v[1])],[.0055,.001],tooth)
            for xx,l in((.150,.020),(.128,.010),(.108,.010)): f=(xx-.045)/.12; u=H(xx-jaw*.35*f,-.046-jaw*f); v=H(xx-jaw*.35*f,-.046-jaw*f+l); tube([(u[0],.017*k,u[1]),(v[0],.017*k,v[1])],[.005,.001],tooth)
    cx,cz=(neck[0][0]*.4+neck[1][0]*.6+.012),(neck[0][1]*.4+neck[1][1]*.6-.01); bpy.ops.mesh.primitive_torus_add(major_radius=.120,minor_radius=.0125,location=(cx,0,cz),rotation=(0,.72-pitch,0)); t=bpy.context.object; t.scale=(1.05,.86,1); add(t,red); ball(cx+.10,-.012,cz-.115,.017,.006,.020,gold)
DOG=[lambda i=i:dog(run=i/8) for i in range(8)]+[lambda:dog(),lambda:dog(bark=1),lambda:dog(bark=2)]
# ---------------------------------------------------------------- roach (body about 1.3 long)
def wing(pts,z,m,parent):
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,z)) for x,y in pts]); me=D.meshes.new('w'); bm.to_mesh(me); o=D.objects.new('w',me); bpy.context.collection.objects.link(o); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.008; return add(o,m,True,parent)
def roach(step=None,flap=None):
    e=empty(0,0,1.5); e.rotation_euler=(math.pi/2,0,0)
    shell=mat('shell',(.15,.042,.013),.17,coat=1,noise_amt=.4,scale=9); amber=mat('amber',(.42,.17,.045),.25,coat=.8); leg=mat('leg',(.10,.034,.013),.35); dark=mat('dark',(.05,.016,.007),.2,coat=1); vein=mat('vein',(.07,.022,.008),.4)
    ball(-.10,0,.08,.60,.26,.10,dark,e)
    for i in range(6): ball(-.60+i*.13,0,.09,.075,.17+.028*min(i,3),.10,dark,e)
    ball(.42,0,.12,.22,.27,.11,amber,e); ball(.40,0,.165,.12,.17,.08,dark,e); ball(.63,0,.08,.10,.13,.08,shell,e)
    if flap is None:
        for k in(-1,1):
            ball(-.16,.115*k,.145,.58,.165,.075,shell,e,(0,0,.035*k))
            for j in range(4): tube([(.30,(.05+.02*j)*k,.215),(-.15,(.07+.05*j)*k,.222-.008*j),(-.62+.05*j,(.05+.05*j)*k,.165)],[.004]*3,vein,e)
    else:
        film=mat('film',(.62,.42,.22),.25); film.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.5
        for k in(-1,1):
            a=.95+.38*flap; root=empty(.22,.10*k,.16,1,-k*a+(math.pi if False else 0),e); ball(-.55,.0,.02,.55,.13,.03,shell,root)
            r2=empty(.10,.10*k,.14,1,-k*(a-.42),e); pts=[(0,0)]+[(-.98*math.cos(q),k*.98*math.sin(q)*.52) for q in [i*.16-.12 for i in range(10)]]; wing(pts if k>0 else pts[::-1],.0,film,r2)
            for q in(.1,.4,.7,1.0): tube([(0,0,.008),(-.92*math.cos(q),k*.92*math.sin(q)*.52,.008)],[.008,.003],vein,r2)
    for k in(-1,1):
        w=.12*(math.sin(step*2*math.pi+k) if step is not None else 0); tube([(.68,.06*k,.1),(1.05,(.24+w)*k,.28),(1.5,(.46+w*2)*k,.16)],[.013,.009,.004],leg,e); ball(.66,.09*k,.11,.035,.03,.035,dark,e)
        for n,(a,b,c) in enumerate(((.35,.60,.42),(.12,.72,-.05),(-.12,.76,-.68))):
            s_=(.13*math.sin(2*math.pi*step+(0 if (n%2==0)==(k>0) else math.pi)) if step is not None else -.10); tube([(a,.16*k,.06),(a+(.08 if n==0 else -.05*n)+s_*.4,.40*k,.18),(c+.04+s_,b*k,.03),(c-.10+s_,(b+.10)*k,0)],[.036,.030,.016,.007],leg,e)
            for j in(.45,.6,.75): x0=a+(c+.04+s_-a)*j; y0=(.16+(b-.16)*j)*k; tube([(x0,y0,.10),(x0-.06,y0+.05*k,.08)],[.007,.002],leg,e)
        tube([(-.62,.07*k,.1),(-.84,.15*k,.12)],[.016,.005],leg,e)
ROACH=[lambda i=i:roach(step=i/4) for i in range(4)]+[lambda f=f:roach(flap=f) for f in(-1,-.33,.33,1)]
# ---------------------------------------------------------------- the roach on the glass (body 1.4 long, heading +x)
def painted(name,rough,coat,bump=0,scale=60):
    """A material that takes its colour from the mesh, with a fine grain."""
    m=mat(name,(.1,.03,.01),rough,coat=coat,noise_amt=.01,scale=scale,bump=bump); nt=m.node_tree; p=nt.nodes['Principled BSDF']
    at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='c'
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=14; n.inputs['Detail'].default_value=7
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.33; e[0].color=(.62,.58,.55,1); e[1].position=.7; e[1].color=(1.25,1.2,1.1,1)
    mx=nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1
    co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],n.inputs['Vector']); nt.links.new(n.outputs[0],r.inputs[0])
    nt.links.new(at.outputs['Color'],mx.inputs[1]); nt.links.new(r.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],p.inputs['Base Color'])
    return m
def surface(rows,m,colour,parent):
    """A sheet through rows of points; colour(u,v) with u along and v across, both 0..1."""
    bm=bmesh.new(); R=[[bm.verts.new(q) for q in r] for r in rows]
    for a,b in zip(R,R[1:]):
        for i in range(len(a)-1): bm.faces.new((a[i],a[i+1],b[i+1],b[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=D.meshes.new('s'); bm.to_mesh(me)
    ca=me.color_attributes.new('c','FLOAT_COLOR','POINT'); n=len(rows[0])
    for j in range(len(me.vertices)): ca.data[j].color=(*colour((j//n)/(len(rows)-1),(j%n)/(n-1)),1)
    o=D.objects.new('s',me); bpy.context.collection.objects.link(o); return add(o,m,True,parent)
mix=lambda a,b,k: tuple(a[i]+(b[i]-a[i])*max(0,min(1,k)) for i in range(3))
def cone(a,b,r,m,parent): return tube([a,b],[r,.0006],m,parent,3)
def close(step):
    random.seed(5)
    e=empty(0,0,1.5); e.rotation_euler=(math.pi/2,0,0)
    CHEST=(.135,.030,.007); DEEP=(.040,.009,.004); PALE=(.55,.30,.075)
    wingm=painted('tegmen',.23,.8,.25,90); shield=painted('shield',.3,.7,.35,70)
    legm=mat('leg',(.085,.024,.007),.28,coat=.6,noise_amt=.35,scale=30); spine=mat('spine',(.035,.011,.004),.35)
    dark=mat('dark',(.028,.008,.004),.3,coat=.6,noise_amt=.3,scale=25); joint=mat('joint',(.16,.055,.012),.35,coat=.5)
    eye=mat('eye',(.006,.004,.003),.07,coat=1); vein=mat('vein',(.060,.013,.004),.25,coat=.8); seam=mat('seam',(.010,.003,.002),.5)
    # belly and the rings of the abdomen, showing at the sides and behind
    for i in range(8):
        u=i/7; ball(.10-u*.70,0,.075,.125,.245*math.sin(math.pi*(.78-.56*u)),.065,dark,e)
    for k in(-1,1):
        tube([(-.60,.075*k,.08),(-.72,.135*k,.09),(-.82,.165*k,.07)],[.026,.017,.003],dark,e)
        for j in range(8):
            t_=j/8; x=-.61-.20*t_; y=(.08+.085*t_)*k; cone((x,y,.085),(x-.035,y+.035*k*(1 if j%2 else -.4),.09),.004,spine,e)
    # wing cases: the left one laps over the right down the middle
    def tegmen(k,lift):
        def half(u): return .262*(math.sin(math.pi*min(1,.30+.70*u))**.62 if u<.999 else 0)+.004
        def pt(u,v,up=0):
            x=.27-.99*u; inner=-.045*math.sin(math.pi*min(1,u*1.25))+(.09*max(0,u-.72)**1.3); outer=half(u)*(1 if u<.9 else max(.04,(1-u)*10)**.6)
            y=inner+(outer-inner)*v
            return (x,y*k,.105+lift+.105*math.sin(math.pi*(.5*(1-v)+.04))*(1-.55*u*u)+.012*(1-v)+up)
        rows=[[pt(i/44,j/16) for j in range(17)] for i in range(45)]
        col=lambda u,v: mix(mix(CHEST,DEEP,.55*max(0,u-.45)+.5*max(0,.35-v)),PALE,max(0,v-.80)*3.4*(1-u)**1.5)
        o=surface(rows,wingm,col,e); so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.007; so.offset=0
        for q,(v0,v1) in enumerate(((.08,.12),(.20,.30),(.30,.50),(.42,.66),(.55,.80),(.68,.90),(.80,.96))):
            end=.93-.055*q
            tube([pt(.04+(end-.04)*i/10,v0+(v1-v0)*(i/10)**.8,.0055) for i in range(11)],[.0036 if i<8 else .0016 for i in range(11)],vein,e)
            for b_ in range(3):
                i=.30+.19*b_; v=v0+(v1-v0)*((i-.04)/(end-.04))**.8 if i<end else None
                if v: tube([pt(i,v,.005),pt(min(.93,i+.14),min(.98,v+.11),.005)],[.0022,.0008],vein,e)
        tube([pt(i/20,0,.004) for i in range(21)],[.0042]*21,seam,e)
    tegmen(-1,0); tegmen(1,.012)
    # the shield behind the head, pale round the rim with two dark blotches
    def sh(u,v):
        a=v*2*math.pi; r=u; c_,s_=math.cos(a),math.sin(a)
        x=.40+r*c_*(.215 if c_>0 else .19)*(1 if abs(s_)<.9 else .97); y=r*s_*.285*(1-.16*max(0,c_)**2)
        return (x,y,.19+.062*math.sqrt(max(0,1-r*r))+.012*max(0,r-.86)/.14)
    def shc(u,v):
        x,y,_=sh(u,v); blotch=min(math.hypot((x-.385)/.10,(abs(y)-.085)/.075),math.hypot((x-.32)/.13,y/.045))+.16*noise.noise(Vector((x*22,y*22,0)))
        inner=mix(DEEP,(.11,.028,.006),(blotch-.75)*2)
        rim=mix(inner,PALE,(u-.60)*6); return mix(rim,(.20,.075,.016),(u-.93)*15)
    o=surface([[sh(i/22,j/64) for j in range(65)] for i in range(23)],shield,shc,e); so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.012; so.offset=-1
    # head, eyes, palps and the roots of the feelers
    ball(.64,0,.13,.115,.135,.085,dark,e)
    for k in(-1,1):
        ball(.672,.108*k,.155,.050,.040,.040,eye,e)
        for j,(x,y,r) in enumerate(((.735,.070,.030),(.772,.086,.022),(.803,.098,.018),(.830,.108,.015))): ball(x,y*k,.165-.004*j,r,r*.85,r*.85,joint if j==1 else dark,e)
        tube([(.72,.045*k,.10),(.80,.070*k,.08),(.83,.125*k,.05)],[.018,.012,.007],legm,e)
        for j in(0,1,2): ball(.80+.012*j,(.075+.022*j)*k,.075-.01*j,.014,.012,.012,joint,e)
    # six legs in two tripods: a foot down slides back under him, a foot up swings forward
    LEGS=(((.36,.13),(.56,.37),(.80,.45),(.91,.56)),((.13,.15),(.17,.52),(-.08,.66),(-.20,.80)),((-.08,.14),(-.34,.44),(-.72,.55),(-.92,.68)))
    for k in(-1,1):
        for n,(root,knee,ankle,toe) in enumerate(LEGS):
            ph=(step+(0 if (n%2==0)==(k>0) else .5))%1
            if ph<.5: d=.22*(1-4*ph); lift=0
            else: q=(ph-.5)*2; d=.22*(-1+2*(q*q*(3-2*q))); lift=math.sin(math.pi*q)
            R=Vector((root[0],root[1]*k,.07)); K=Vector((knee[0]+d*.45,knee[1]*k*(1-.04*lift),.17+.07*lift))
            A=Vector((ankle[0]+d*.9,ankle[1]*k*(1-.06*lift),.045+.09*lift)); T=Vector((toe[0]+d,toe[1]*k*(1-.06*lift),.012+.07*lift))
            thick=(.92,1,1.1)[n]
            ball(R.x,R.y,R.z,.075,.055,.045,dark,e)
            mid=R.lerp(K,.45)+Vector((0,0,.012))
            tube([R,mid,K],[.030*thick,.043*thick,.020*thick],legm,e); ball(*K,.026*thick,.026*thick,.022,joint,e)
            tube([K,K.lerp(A,.5),A],[.021*thick,.017*thick,.013*thick],legm,e); ball(*A,.016,.016,.014,joint,e)
            def spines(a,b,count,length,size):
                dirv=(b-a).normalized(); side=Vector((-dirv.y,dirv.x,0)).normalized()
                for j in range(count):
                    s_=1 if j%2 else -1; f=.12+.82*j/max(1,count-1); at=a.lerp(b,f)
                    out=(side*s_+dirv*.85).normalized()*length*random.uniform(.6,1.25)
                    cone(at+side*s_*.010,at+out,size,spine,e)
            spines(K,A,13,.070,.0068); spines(mid,K,6,.032,.0036)
            prev=A
            for j in range(1,5):
                q=A.lerp(T,j/4); tube([prev,q],[.0105-.0012*j,.0092-.0012*j],legm,e); ball(*q,.0095,.0095,.009,joint,e); spines(prev,q,3,.022,.0025); prev=q
            dirv=(T-A).normalized(); side=Vector((-dirv.y,dirv.x,0)).normalized()
            for s_ in(-1,1): tube([T,T+dirv*.028+side*s_*.014,T+dirv*.038+side*s_*.030],[.0055,.0035,.0008],spine,e)
def glass():
    light(-1.1,-2.0,2.7,.9,.9,34,(1,.96,.9),(math.radians(50),0,math.radians(-28))); light(1.8,-1.7,1.2,.5,1.3,16,(.85,.9,1),(math.radians(100),0,math.radians(48))); light(.2,-1.2,.2,2,.4,7,(1,.85,.7),(math.radians(125),0,0)); light(.6,.5,2.6,1.4,.6,30,(1,.93,.82),(math.radians(-40),0,0))
if WHAT=='close':
    for i in range(6):
        if ONLY and i not in ONLY: continue
        reset(SPP,int(os.environ.get('THREADS','1'))); glass(); close(i/6); shoot(f'{OUT}/close-{i:02d}.png',-1.18,1.16,.66,2.34,192)
    sys.exit()
for i,make in enumerate(DOG if WHAT=='dog' else ROACH):
    if ONLY and i not in ONLY: continue
    reset(SPP); studio(); make()
    if WHAT=='dog': shoot(f'{OUT}/dog-{i:02d}.png',-.86,.86,-.08,1.10,260)
    else: shoot(f'{OUT}/roach-{i:02d}.png',-1.3,1.6,.2,2.8,62)
