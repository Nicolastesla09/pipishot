"""Render the guard dog and the cockroaches with Blender (the `bpy` package) / Cycles.

    python tools/critters.py OUT dog|roach [FRAME ...]      then      python tools/pack_critters.py OUT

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
for i,make in enumerate(DOG if WHAT=='dog' else ROACH):
    if ONLY and i not in ONLY: continue
    reset(SPP); studio(); make()
    if WHAT=='dog': shoot(f'{OUT}/dog-{i:02d}.png',-.86,.86,-.08,1.10,260)
    else: shoot(f'{OUT}/roach-{i:02d}.png',-1.3,1.6,.2,2.8,62)
