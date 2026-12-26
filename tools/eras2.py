"""Places of old times 62-68, built on the kit of realrooms.py and run with the same arguments.

    REAL_TEX=/path/to/textures python tools/eras2.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import sys, os, math, tempfile
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as K
import numpy as np
from mathutils import Vector, Matrix, noise
bpy,bmesh,D=K.bpy,K.bmesh,K.D
Surface,block,mesh,prism,lathe,lamp,emitter,lin,run,rod,haze=K.Surface,K.block,K.mesh,K.prism,K.lathe,K.lamp,K.emitter,K.lin,K.run,K.rod,K.haze
rnd=K.rnd
def pick(a): return a[K.R.randrange(len(a))]
def nz(x,y,z=0.0): return noise.noise(Vector((x,y,z)))

# ---------------- kit ----------------
def mat(name,tex,size,tint='#ffffff',keep=.8,bright=1,bump=.01,rough=(.6,1),shift=(0,0,0),**dirt):
    s=Surface(name).scanned(tex,size,tint,keep,bright,bump,rough,shift)
    if dirt: s.dirt(**dirt)
    return s.done()
def flat(name,col,rough=.6,metal=0,var=.3,scale=8,bump=0,coat=0,**dirt):
    """A colour broken up by noise, for small or far things."""
    s=Surface(name,rough,metal,col,coat=coat)
    s.col=s.mix(s.col,s.rgb('#000000'),s.span(s.noise(scale,8),.35,.7,0,var))
    if bump: s.height.append((s.noise(scale*4,4),bump))
    if dirt: s.dirt(**dirt)
    return s.done()
def inst(me,loc,rot=(0,0,0),s=1):
    o=K.link(D.objects.new('i',me)); o.location=loc; o.rotation_euler=rot
    o.scale=(s,s,s) if isinstance(s,(int,float)) else s; return o
def along(d,roll=0):
    """Euler that turns +x of a mesh to lie along d."""
    q=Vector(d).normalized().to_track_quat('X','Z'); return (q.to_matrix()@Matrix.Rotation(roll,3,'X')).to_euler()
def tube(pts,radii,m,res=2):
    cu=D.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=res; cu.use_fill_caps=True
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,q,r in zip(sp.points,pts,radii): p.co=(*q,1); p.radius=r
    cu.materials.append(m); return K.link(D.objects.new('t',cu))
def blade(V,F,base,d,up,L,w,droop=.25,fold=.18,n=6,shape=.7):
    """One leaf blade with a midrib crease, appended to V and F."""
    d=Vector(d).normalized(); side=d.cross(Vector(up))
    if side.length<1e-4: side=d.cross(Vector((0,1,0)))
    side.normalize(); nor=side.cross(d).normalized(); base=Vector(base); k=len(V)
    for i in range(n+1):
        t=i/n; wd=w*.5*(math.sin(math.pi*min(.98,t**shape*.96+.02)))
        c=base+d*(L*t)-Vector((0,0,1))*(droop*L*t*t)
        V+= [tuple(c+side*wd+nor*(fold*wd)),tuple(c),tuple(c-side*wd+nor*(fold*wd))]
    for i in range(n):
        a=k+i*3; b=a+3
        F+=[(a,a+1,b+1,b),(a+1,a+2,b+2,b+1)]
def data(V,F,m,name='d'):
    me=D.meshes.new(name); me.from_pydata(V,[],F); me.update(); me.materials.append(m); me.shade_smooth(); return me
def sprig(m,count,L,w,spread=.25,droop=.35,flatness=.5):
    """A twig's worth of leaves about the origin, to be copied."""
    V=[]; F=[]
    for _ in range(count):
        a=rnd(0,6.28); e=rnd(-.8,.5)*flatness
        blade(V,F,(rnd(-spread,spread),rnd(-spread,spread),rnd(-spread,spread)*.5),(math.cos(a),math.sin(a),e),(0,0,1),L*rnd(.7,1.15),w*rnd(.8,1.2),droop*rnd(.5,1.5),n=5)
    return data(V,F,m)
def leafmat(name,dark,light,trans=.3,rough=.45):
    s=Surface(name,rough)
    r=s.n('ObjectInfo',out='Random'); c=s.mix(s.rgb(dark),s.rgb(light),s.math('ADD',s.math('MULTIPLY',r,.7),s.span(s.noise(7,3),.3,.7,0,.3)))
    s.col=c; s.height.append((s.noise(60,3),.002)); m=s.done()
    nt=m.node_tree; out=nt.nodes['Material Output']
    tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=trans
    hs=nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value=1.7; hs.inputs['Hue'].default_value=.48
    nt.links.new(c,hs.inputs['Color']); nt.links.new(hs.outputs[0],tr.inputs['Color'])
    nt.links.new(s.p.outputs[0],mx.inputs[1]); nt.links.new(tr.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs['Surface']); return m
def fog(m,y0,y1,most,col):
    """Far things fade to the colour of the air (no volume, no noise)."""
    nt=m.node_tree; out=nt.nodes['Material Output']; src=out.inputs['Surface'].links[0].from_socket
    g=nt.nodes.new('ShaderNodeNewGeometry'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],s.inputs[0])
    r=nt.nodes.new('ShaderNodeMapRange')
    for i,v in ((1,y0),(2,y1),(3,0),(4,most)): r.inputs[i].default_value=v
    nt.links.new(s.outputs['Y'],r.inputs[0])
    e=nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value=lin(col)
    mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(r.outputs[0],mx.inputs[0]); nt.links.new(src,mx.inputs[1]); nt.links.new(e.outputs[0],mx.inputs[2])
    nt.links.new(mx.outputs[0],out.inputs['Surface']); return m
def sky(stops,clouds=None,strength=1.0):
    """A sky from (height, colour) stops, with drifts of cloud."""
    w=bpy.context.scene.world; nt=w.node_tree; bg=nt.nodes['Background']
    tc=nt.nodes.new('ShaderNodeTexCoord'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],s.inputs[0])
    r=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(s.outputs['Z'],r.inputs[0])
    els=r.color_ramp.elements
    while len(els)<len(stops): els.new(.5)
    for e,(p,c) in zip(els,stops): e.position=p; e.color=lin(c)
    col=r.outputs[0]
    if clouds:
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,5); nt.links.new(tc.outputs['Generated'],mp.inputs[0])
        no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.4; no.inputs['Detail'].default_value=9; no.inputs['Roughness'].default_value=.65; nt.links.new(mp.outputs[0],no.inputs['Vector'])
        sp=nt.nodes.new('ShaderNodeMapRange'); sp.inputs[1].default_value=.46; sp.inputs[2].default_value=.7; nt.links.new(no.outputs[0],sp.inputs[0])
        mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(sp.outputs[0],mx.inputs[0]); nt.links.new(col,mx.inputs[6]); mx.inputs[7].default_value=lin(clouds); col=mx.outputs[2]
    nt.links.new(col,bg.inputs[0]); bg.inputs[1].default_value=strength
def sun(power,col,direction,angle=2.0):
    """A sun shining along `direction`."""
    l=D.lights.new('s','SUN'); l.energy=power; l.color=lin(col)[:3]; l.angle=math.radians(angle)
    o=K.link(D.objects.new('s',l)); o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler(); return o
def ground(x0,x1,y0,y1,step,fz,m):
    xs=np.arange(x0,x1+step/2,step); ys=np.arange(y0,y1+step/2,step); n=len(xs)
    V=[(float(x),float(y),fz(float(x),float(y))) for y in ys for x in xs]
    F=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(len(ys)-1) for i in range(n-1)]
    me=data(V,F,m); return K.link(D.objects.new('gr',me))
def rock(m,r=1,rough=.3,sub=2,flat_=1):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r); off=rnd(0,90)
    for v in bm.verts:
        v.co*=1+rough*nz(v.co.x*1.7/r+off,v.co.y*1.7/r,v.co.z*1.7/r)*2+rnd(-.05,.05); v.co.z*=flat_
    me=D.meshes.new('r'); bm.to_mesh(me); bm.free(); me.materials.append(m); return me
def tufts(m,count=40,h=.14,r=.05,w=.008):
    V=[]; F=[]
    for _ in range(count):
        a=rnd(0,6.28); l=rnd(.2,.8)
        blade(V,F,(rnd(-r,r),rnd(-r,r),0),(math.cos(a)*l,math.sin(a)*l,1),(0,1,0),h*rnd(.5,1.2),w,rnd(.1,.6),.3,4,1.0)
    return data(V,F,m)
def straws(m,count,L,w,spread,lie=.08):
    V=[]; F=[]
    for _ in range(count):
        a=rnd(0,6.28)
        blade(V,F,(rnd(-spread,spread),rnd(-spread,spread),rnd(0,.012)),(math.cos(a),math.sin(a),rnd(-lie,lie)),(0,0,1),L*rnd(.5,1.3),w,rnd(-.05,.05),.5,3,1.0)
    return data(V,F,m)
def lumpy(o,strength,size,sub=3,seed=0):
    """Subdivide and push about, for worn and hand-made shapes."""
    s=o.modifiers.new('s','SUBSURF'); s.subdivision_type='SIMPLE'; s.levels=s.render_levels=sub
    t=D.textures.new('c%d'%seed,'CLOUDS'); t.noise_scale=size
    d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=strength; d.mid_level=.5; d.texture_coords='GLOBAL'
    return o

# ---------------- plants and roofs ----------------
def bamboo_clump(cx,cy,n,h,culmm,nodem,sprigs,spread=.45,lean=.22,r=.035,low=.35,leaves=34):
    for _ in range(n):
        x0=cx+rnd(-spread,spread); y0=cy+rnd(-spread,spread); H=h*rnd(.65,1.1); a=rnd(0,6.28)
        lx=math.cos(a)*lean*rnd(.3,1.4)+(x0-cx)*.35; ly=math.sin(a)*lean*rnd(.3,1.4)
        def at(t): return Vector((x0+lx*H*t*t, y0+ly*H*t*t, H*t*(1-.14*t**3)))
        pts=[]; rad=[]; rr=r*rnd(.6,1.15); z=0; seg=rnd(.3,.42)
        while z<H:
            for dz,k in ((0,1.3),(.025,1.0),(seg-.02,.97)):
                t=min(1,(z+dz)/H); pts.append(tuple(at(t))); rad.append(rr*k*(1-.6*t))
            z+=seg
        tube(pts,rad,culmm)
        for _ in range(int(leaves*rnd(.7,1.2))):
            t=rnd(low,1.0); p=at(t); a2=rnd(0,6.28); l=rnd(.08,.55)*(1.1-t*.5)
            q=p+Vector((math.cos(a2)*l,math.sin(a2)*l*.7,rnd(-.05,.25)))
            tube([tuple(p),tuple(q)],[.006,.002],culmm,0)
            inst(pick(sprigs),q,(rnd(-.35,.35),rnd(-.35,.35),rnd(0,6.28)),rnd(.75,1.25))
def thatch(eave0,eave1,ridge0,ridge1,under,mats,rows=13,per=34):
    """A slope of thatch: a backing sheet and hanks of straw lapped over one another."""
    e0,e1,r0,r1=(Vector(v) for v in (eave0,eave1,ridge0,ridge1))
    mesh([tuple(v) for v in (e0,e1,r1,r0)],[(0,1,2,3)],under)
    nor=(e1-e0).cross(r0-e0).normalized()
    if nor.y>0: nor=-nor
    hanks=[]
    for k in range(6):
        V=[]; F=[]
        for _ in range(46):
            blade(V,F,(rnd(-.04,.04),rnd(-.1,.1),rnd(-.012,.025)),(1,rnd(-.11,.11),rnd(-.05,.05)),(0,0,1),rnd(.22,.46),rnd(.009,.018),rnd(0,.08),.6,3,1.0)
        hanks.append(data(V,F,mats[k%len(mats)]))
    for j in range(rows):
        t=j/rows
        for i in range(per):
            u=(i+rnd(.1,.9))/per
            a=e0.lerp(e1,u); b=r0.lerp(r1,u); p=a.lerp(b,t+rnd(-.02,.02)+.03); down=(a-b).normalized()
            z=nor; x=down; yy=z.cross(x).normalized(); x=yy.cross(z)
            M=Matrix((x,yy,z)).transposed()
            o=inst(pick(hanks),p+nor*(.035+rnd(0,.02)-.05*(j==0)),M.to_euler(),rnd(.85,1.15))
    for i in range(int(per*2.2)):   # ragged fringe at the eave
        u=rnd(0,1); a=e0.lerp(e1,u); down=(a-r0.lerp(r1,u)).normalized(); d=(down+Vector((0,0,-.7))).normalized()
        inst(pick(hanks),a-down*.22,along(d,rnd(-1,1)),rnd(.6,.95))

# ---------------- place 64, Old Lagoon Village ----------------
def coco(base,top,bend,trunkm,leafm,ribm,nutm,crown=1.0,fronds=13):
    """A leaning palm: ringed trunk, long arching fronds, nuts."""
    a,b=Vector(base),Vector(top); c=a.lerp(b,.5)+Vector(bend)
    at=lambda t:a*(1-t)**2+c*2*t*(1-t)+b*t*t
    n=int((b-a).length/.11); pts=[]; rad=[]
    for i in range(n):
        for dt,k in ((0,1.12),(.18,1.0),(.9,.97)):
            t=(i+dt)/n; pts.append(tuple(at(t))); rad.append((.13-.055*t+.07*max(0,.12-t)/.12)*k)
    tube(pts,rad,trunkm,4)
    V=[]; F=[]; blade(V,F,(0,0,0),(1,0,0),(0,0,1),.75,.06,.3,.35,8,.55); leaflet=data(V,F,leafm)
    head=at(1); nut=rock(nutm,.1,.05,3,1.2)
    for k in range(7):
        q=rnd(0,6.28); inst(nut,head+Vector((math.cos(q)*.14,math.sin(q)*.14,rnd(-.2,-.05))),(rnd(-.3,.3),0,q),rnd(.75,1.0))
    for k in range(fronds):
        q=k*6.283/fronds+rnd(-.2,.2); up=rnd(.1,1.2) if k%3 else rnd(-.45,.15); L=rnd(2.0,2.6)*crown
        out=Vector((math.cos(q),math.sin(q),0))
        f=lambda t:head+out*(L*t*.95)+Vector((0,0,L*(up*t-(.5+up*.55)*t*t)))
        tube([tuple(f(t)) for t in np.linspace(0,1,10)],list(np.linspace(.03,.004,10)),ribm)
        side=out.cross(Vector((0,0,1)))
        for t in np.linspace(.12,.99,38):
            p=f(t); tg=(f(min(1,t+.03))-f(t-.03)).normalized()
            for s_ in (-1,1):
                d=side*s_*rnd(.55,.85)+tg*rnd(.55,.9)+Vector((0,0,rnd(-.6,-.1)))
                inst(leaflet,p,along(d,rnd(-.3,.3)),rnd(.75,1.1)*(1-.5*t*t)*crown)
def lashing(c,axis,r,m,turns=7):
    """Turns of cord about a joint; axis 0, 1 or 2."""
    for k in range(turns):
        o=(k-turns/2)*.022; pts=[]
        for q in np.linspace(0,6.29,20):
            p=[0,0,0]; p[axis]=o; p[(axis+1)%3]=r*math.cos(q); p[(axis+2)%3]=r*math.sin(q); pts.append(tuple(Vector(c)+Vector(p)))
        rod(pts,.011,m,1)

def lagoon():
    sky([(0,'#e8c49a'),(.07,'#dcc4ae'),(.2,'#8fb0c4'),(.7,'#3c6c9c')],'#f0d8c0',.8)
    AIR='#a8b4b8'
    def shore(x): return 11.7+.5*nz(x*.33,2.0)+.16*nz(x*1.4,5.0)
    # ---- coral sand, trodden
    steps=[]
    for x0,y0,x1,y1,n in ((3.6,5.2,.7,11.0,14),(-4.4,6.6,-2.6,10.4,9)):
        d=Vector((x1-x0,y1-y0,0)); L=d.length; d.normalize(); side=Vector((-d.y,d.x,0))
        for i in range(n):
            p=Vector((x0,y0,0))+d*(L*i/n)+side*(.11 if i%2 else -.11); steps.append((p.x+rnd(-.05,.05),p.y+rnd(-.05,.05),d.x,d.y))
    def sandz(x,y):
        z=.014*nz(x*1.1,y*1.1)+.006*nz(x*5,y*5)+.003*nz(x*17,y*17)
        for px,py,dx,dy in steps:
            u=(x-px)*dx+(y-py)*dy; v=-(x-px)*dy+(y-py)*dx
            if abs(u)<.34 and abs(v)<.22:
                for cu,ru,rv,dp in ((-.09,.085,.066,.06),(.085,.11,.085,.052)):
                    q=math.hypot((u-cu)/ru,v/rv); z+=-dp*max(0,1-q*q)+.007*math.exp(-((q-1.25)/.25)**2)
        d=y-(shore(x)-.7)
        if d>0: z-=.075*(d/.7)**1.5
        return z
    s=Surface('sand').scanned('coast_sand_01',1.8,'#fdf4e6',.25,1.85,.014,(.8,1))
    y_=s.n('SeparateXYZ',{'Vector':s.pos()},out='Y')
    s.col=s.mix(s.col,s.rgb('#b8a48a'),s.span(s.noise(.6,8),.42,.66,0,.35))
    wet=s.span(s.math('ADD',y_,s.span(s.noise(1.1,5),.3,.7,-.45,.45),False),10.55,11.15)
    s.col=s.mix(s.col,s.rgb('#4c3c2a'),s.math('MULTIPLY',wet,.8)); s.rough=s.math('SUBTRACT',s.rough,s.math('MULTIPLY',wet,.55))
    s.height.append((s.noise(55,3),.004))
    mark=s.n('Attribute',out='Fac',attribute_name='tread'); s.col=s.mix(s.col,s.rgb('#6e5440'),s.math('MULTIPLY',mark,.75))
    gr=ground(-9,9,3,12.9,.025,sandz,s.done())
    tr=np.zeros(len(gr.data.vertices),np.float32)
    for i,v in enumerate(gr.data.vertices):
        for px,py,dx,dy in steps:
            u=(v.co.x-px)*dx+(v.co.y-py)*dy; q=-(v.co.x-px)*dy+(v.co.y-py)*dx
            if abs(u)<.2 and abs(q)<.1: tr[i]=max(tr[i],1-min(1,math.hypot((u+.09)/.085,q/.066)),min(1,2*max(0,1-math.hypot((u-.085)/.11,q/.085))))
    gr.data.attributes.new('tread','FLOAT','POINT').data.foreach_set('value',tr)
    # ---- lagoon: clear over sand, deepening, the reef
    w=Surface('lagoon',.09,col='#12605c',spec=.14); yy=w.n('SeparateXYZ',{'Vector':w.pos()},out='Y')
    c=w.mix(w.rgb('#8ae8c8'),w.rgb('#20d0c8'),w.span(yy,11.5,16)); c=w.mix(c,w.rgb('#10789a'),w.span(yy,22,46))
    patch=w.math('MULTIPLY',w.span(w.noise(.16,6,(1,1.6,1)),.52,.62),w.span(yy,14,20)); w.col=w.mix(c,w.rgb('#0c3c40'),w.math('MULTIPLY',patch,.7))
    w.height.append((w.noise(1.6,4,(1,2,1)),.018)); w.height.append((w.noise(7,2),.003))
    mesh([(-400,11.2,-.048),(400,11.2,-.048),(400,600,-.048),(-400,600,-.048)],[(0,1,2,3)],w.done())
    mesh([(-400,48,-.03),(400,48,-.03),(400,600,-.03),(-400,600,-.03)],[(0,1,2,3)],flat('outer','#0a2c48',.2,var=.2,scale=.05))
    foam=flat('foam','#dcd8cc',.8,var=.25,scale=30)
    fl=[rock(foam,1,.5,2,.25) for _ in range(5)]
    for _ in range(2600):
        x=rnd(-60,60); y=46+1.8*nz(x*.09,4)+rnd(-.5,.5)*(1+1.5*max(0,nz(x*.3,9)))
        if nz(x*.16,1.0)<-.3: continue
        inst(pick(fl),(x,y,-.02),(0,0,rnd(-.3,.3)),(rnd(.25,.9),rnd(.15,.45),rnd(.06,.2)))
    edge=[rock(foam,1,.6,1,.2) for _ in range(5)]
    x=-8.0
    while x<8:
        x+=rnd(.01,.05)
        if nz(x*1.8,7)>-.15:
            y=shore(x)-.12+.07*nz(x*5,3)
            inst(pick(edge),(x+rnd(-.02,.02),y+rnd(-.05,.05),sandz(x,y)+.001),(0,0,rnd(-.5,.5)),(rnd(.015,.06),rnd(.01,.03),.012))
    # ---- the island, and a low islet on the reef
    isl=Surface('island',.95,col='#1e3822',spec=.1); isl.col=isl.mix(isl.col,isl.rgb('#48602c'),isl.span(isl.noise(.12,9),.42,.62))
    isl.col=isl.mix(isl.col,isl.rgb('#4a4038'),isl.span(isl.noise(.045,7,(1,1,.35)),.55,.66)); isl.height.append((isl.noise(.35,6),1.4)); island=fog(isl.done(),50,520,.72,AIR)
    def peak(x,y):
        q=max(0,1-math.hypot((x-24)/88,(y-330)/45))
        h=30*q**1.25+22*max(0,1-math.hypot((x-12)/26,(y-330)/45))**1.7+14*max(0,1-math.hypot((x-44)/20,(y-330)/45))**1.5
        ridge=abs(nz(x*.075,y*.03))*9+abs(nz(x*.2,y*.09))*3.5
        return -1+h*(1-.012*ridge*3)-ridge*min(1,h/12)*.5+1.5*nz(x*.35,y*.35)*min(1,h/6)
    ground(-75,125,285,375,1.1,peak,island)
    # ---- coconut palms
    ptr=mat('cocotrunk','palm_tree_bark',.7,'#9a8a74',.45,.8,.02,(.75,1),crease=.8)
    leafm=leafmat('cocoleaf','#2e441c','#6a7c34',.35,.4); rib=flat('cocorib','#6a6a30',.6,var=.4)
    nutm=flat('coconut','#5a5420',.5,var=.5,scale=14)
    coco((3.5,11.0,-.05),(1.55,10.9,3.75),(.55,0,-.15),ptr,leafm,rib,nutm,.92)
    coco((3.0,13.6,-.1),(4.6,13.4,4.3),(-.5,0,.1),ptr,leafm,rib,nutm,1.0)
    coco((-5.9,14.8,-.1),(-4.4,15.4,5.0),(-.3,0,0),ptr,leafm,rib,nutm,1.05)
    for _ in range(60):   # far palms on the islet
        x=rnd(-34,-14); y=rnd(70,76); h=rnd(2.5,5.0)
        tube([(x,y,0),(x+rnd(-.7,.7),y,h)],[.14,.08],ptr,1)
        V=[]; F=[]
        for k in range(9):
            q=k*.7+rnd(-.2,.2); blade(V,F,(x,y,h),(math.cos(q),math.sin(q)*.5,rnd(.1,.8)),(0,0,1),rnd(1.2,2.0),.55,.7,.3,6,.6)
        K.link(D.objects.new('fp',data(V,F,leafm)))
    inst(rock(fog(flat('isletm','#2c3a1c',.9,var=.6,scale=1),30,300,.5,AIR),1,.3,4),(-24,73,-.2),(0,0,0),(13,4,1.3))
    # ---- the meeting house
    wood=mat('carved','rough_wood',.7,'#6a4630',.7,.55,.012,(.5,.85),crease=.9,blotch=.6,low=.6)
    pale=mat('beamwood','rough_wood',1.1,'#8a6848',.6,.6,.01,(.55,.9),crease=.9,blotch=.6)
    cord=flat('sennit','#a08050',.85,var=.5,scale=60,bump=.004)
    stonem=mat('coralstone','rock_surface',.8,'#b0a490',.3,.6,.03,(.7,1),blotch=.8,crease=.9,low=.5)
    X0,X1,Y0,Y1=-6.6,-1.55,11.1,13.9; YM=(Y0+Y1)/2; EV,RG=1.9,4.55
    lumpy(block((X0+X1)/2,YM,.1,X1-X0+.3,Y1-Y0+.3,.22,flat('floorfill','#5a4a34',.95,var=.5),.03),.02,.3,3)
    cob=[rock(stonem,1,.3,2,.7) for _ in range(6)]
    x=X0-.15
    while x<X1+.2: inst(pick(cob),(x,Y0-.17,.07),(0,0,rnd(-.3,.3)),(rnd(.13,.2),.13,rnd(.12,.16))); x+=rnd(.27,.34)
    y=Y0
    while y<Y1: inst(pick(cob),(X1+.17,y,.07),(0,0,1.57),(rnd(.13,.2),.13,rnd(.12,.16))); y+=rnd(.27,.34)
    block((X0+X1)/2,YM,.222,X1-X0,Y1-Y0,.012,mat('floormat','hessian_380',.6,'#a88c60',.6,.9,.006,(.8,1),blotch=.7),0)
    def post(x,y,h):
        prof=[(0,0),(.1,0)]; z=.0; k=0
        while z<h-.001:
            z1=min(h,z+.3)
            if k%2: prof+=[(.105,z),(.085,z+.02),(.105,z+.05),(.082,z+.08),(.082,z1-.08),(.105,z1-.05),(.085,z1-.02)]
            else: prof+=[(.092,z),(.092,z1)]
            z=z1; k+=1
        lathe(prof+[(.09,h),(0,h)],wood,(x,y,.2),12)
        for j in range(1,int(h/.6)+1):   # bands of notched teeth
            z=.2+j*.6-.15
            for i in range(12):
                q=i*.5236; o=prism([(-.022,-.07),(.022,-.07),(0,.07 if i%2 else .03)],-.012,.012,pale,.004)
                o.location=(x+.092*math.sin(q),y-.092*math.cos(q),z); o.rotation_euler=(0,0,q)
    xs=[X1-.12,-3.2,-4.9,X0+.15]
    for x in xs:
        for y in (Y0+.12,Y1-.12):
            post(x,y,EV-.28); lashing((x,y,EV-.05),2,.105,cord)
    post(X1-.12,YM,RG-.55); post(-4.9,YM,RG-.55)
    for y in (Y0+.12,Y1-.12): rod([(X0,y,EV),(X1+.1,y,EV)],.065,pale)
    for x in xs: rod([(x,Y0,EV-.06),(x,Y1,EV-.06)],.05,pale); lashing((x,Y0+.12,EV),1,.08,cord,5)
    rod([(X0,YM,RG-.07),(X1+.12,YM,RG-.07)],.07,pale)
    for x in (X1-.12,-4.9):
        rod([(x,Y0+.1,EV+.02),(x,YM,RG-.1),(x,Y1-.1,EV+.02)],.05,wood); rod([(x,Y0+.8,EV+1.15),(x,Y1-.8,EV+1.15)],.04,wood); lashing((x,YM,RG-.14),0,.1,cord,5)
    under=mat('thatchunder','thatch_roof_angled',1.3,'#7a6040',.7,.45,.03,(.8,1),crease=.6)
    st=[leafmat('pan%d'%i,a,b,.1,.7) for i,(a,b) in enumerate((('#5a4628','#a48c58'),('#32281a','#665232'),('#6e5c3a','#b8a270')))]
    for front,r in ((Y0-.3,20),(Y1+.3,7)):
        thatch((X0-.4,front,EV-.12),(X1+.22,front,EV-.12),(X0+.1,YM,RG),(X1-.05,YM,RG),under,st,r,34)
    for k in range(3): tube([(X0,YM,RG+.02+k*.02),(X1,YM+rnd(-.05,.05),RG+.03+rnd(-.02,.04))],[.09,.09],st[k],3)
    for x in np.arange(X0+.3,X1,.5): rod([(x,YM-.25,RG-.12),(x,YM,RG+.17),(x,YM+.25,RG-.12)],.022,wood)
    lamp('AREA',(-2.0,10.0,1.3),20,'#ffc894',(1.4,.8),(-3.6,13,1.0))
    # ---- the canoe on the sand, its float toward us
    hull=mat('hull','rough_wood',1.3,'#9a6438',.8,.85,.015,(.4,.75),crease=.9,blotch=.8,low=.7)
    before=set(bpy.context.scene.objects)
    inside=flat('hullin','#24160c',.85,var=.5,scale=10)
    n,k=36,16; V=[]
    for i in range(n+1):
        t=i/n; s_=2*t-1; f=max(.04,1-abs(s_)**2.6); zz=.52+.42*abs(s_)**3.2
        for j in range(k+1):
            q=math.pi*j/k; V.append((.35+3.75*t,10.75-math.cos(q)*.27*f,zz-math.sin(q)*.5*(.35+.65*f)))
    o=mesh(V,[(i*(k+1)+j,i*(k+1)+j+1,(i+1)*(k+1)+j+1,(i+1)*(k+1)+j) for i in range(n) for j in range(k)],hull,True)
    so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.03; so.offset=0
    for j in (0,k): rod([V[i*(k+1)+j] for i in range(n+1)],.028,pale)
    mesh([V[i*(k+1)+3] for i in range(n+1)]+[V[i*(k+1)+k-3] for i in range(n+1)],[(i,i+1,n+2+i,n+1+i) for i in range(n)],inside)
    for x,s_ in ((.35,-1),(4.1,1)): tube([(x-s_*.12,10.75,.86),(x+s_*.06,10.75,1.06),(x+s_*.1,10.75,1.24)],[.045,.028,.008],wood,3)
    tube([(1.0+2.3*t,9.5,.07+.09*abs(2*t-1)**3) for t in np.linspace(0,1,14)],[.03]+[.085]*12+[.03],hull,4)
    for x in (1.55,2.75):
        rod([(x,11.0,.57),(x,10.45,.7),(x,9.75,.55),(x,9.5,.42)],.042,pale)
        rod([(x-.09,9.5,.1),(x+.03,9.5,.46)],.026,pale); rod([(x+.09,9.5,.1),(x-.03,9.5,.46)],.026,pale)
        lashing((x,9.5,.43),1,.058,cord,4); lashing((x,10.48,.69),1,.062,cord,5)
    rod([(1.9,10.6,.6),(3.3,10.48,.68)],.022,wood)   # a paddle laid across
    prism([(3.2,.66),(3.45,.73),(3.75,.71),(3.45,.63)],10.47,10.49,wood,.006)
    bpy.context.view_layer.update()
    turn=Matrix.Translation((2.2,10.25,0))@Matrix.Rotation(math.radians(-21),4,'Z')@Matrix.Translation((-2.2,-10.25,0))
    for o in set(bpy.context.scene.objects)-before: o.matrix_world=turn@o.matrix_world
    # ---- litter: shells, coral, palm leaf, husks
    shellm=[flat('shell%d'%i,c,.45,var=.45,scale=60) for i,c in enumerate(('#d8c8b0','#c89880','#8a6a50','#b8b0a4'))]
    def scallop(m):
        V=[(0,0,0)]; n=25
        for r,h in ((.55,.34),(1,.04)):
            for i in range(n):
                q=-1.2+2.4*i/(n-1); V.append((r*math.sin(q),r*math.cos(q),h*(1 if i%2 else .62)))
        return data(V,[(0,1+i,2+i) for i in range(n-1)]+[(1+i,1+n+i,2+n+i,2+i) for i in range(n-1)],m)
    sc=[scallop(shellm[i]) for i in range(4)]
    for _ in range(150):
        x=rnd(-5.5,5.5); y=rnd(5,11.2) if K.R.random()<.45 else shore(x)-rnd(.5,1.0)
        inst(pick(sc),(x,y,sandz(x,y)+.002),(rnd(-.2,.2),rnd(-.2,.2),rnd(0,6)),rnd(.018,.05)*(.6 if abs(x)<1.4 else 1))
    bits=[rock(shellm[i%4],1,.6,1,.55) for i in range(7)]
    for _ in range(2600):
        x=rnd(-6,6); y=shore(x)-abs(rnd(-.9,.9))-.35 if K.R.random()<.6 else rnd(4.8,11)
        inst(pick(bits),(x,y,sandz(x,y)),(0,0,rnd(0,6)),rnd(.004,.014))
    dry=leafmat('drypalm','#4a3418','#8a6a38',.15,.6)
    for x,y,q,L in ((-4.2,8.4,.3,1.3),(3.6,6.4,2.5,1.1),(2.9,9.3,.2,.9),(-2.9,5.9,-.5,1.0),(4.6,10.0,3.4,1.2)):
        out=Vector((math.cos(q),math.sin(q),0)); side=out.cross(Vector((0,0,1)))
        f=lambda t:Vector((x,y,0))+out*(L*t)+side*(.12*L*math.sin(t*3))
        z=lambda p,h:Vector((p.x,p.y,sandz(p.x,p.y)+h))
        tube([tuple(z(f(t),.022)) for t in np.linspace(0,1,8)],list(np.linspace(.018,.004,8)),dry)
        V=[]; F=[]
        for t in np.linspace(.15,.98,22):
            for s_ in (-1,1):
                blade(V,F,z(f(t),.02),side*s_*rnd(.5,.9)+out*rnd(.5,.9),(0,0,1),rnd(.18,.34)*(1-.4*t),.028,.05,.3,4,.6)
        K.link(D.objects.new('df',data(V,F,dry)))
    husk=rock(flat('husk','#5a4428',.9,var=.7,scale=30,bump=.015),.11,.12,3,.85)
    for x,y in ((1.0,8.7),(1.2,8.85),(-3.3,9.6),(4.0,8.8)): inst(husk,(x,y,sandz(x,y)+.06),(rnd(0,6),rnd(0,6),rnd(0,6)),rnd(.8,1.1))
    gm=leafmat('dune','#3a4a20','#7a7c3c',.3,.6); tf=[tufts(gm,60,.3,.09,.012) for _ in range(3)]
    for cx,cy in ((3.7,11.0),(4.6,10.6),(-6.2,10.3),(-5.4,9.9),(5.4,11.2)):
        for _ in range(14):
            x,y=cx+rnd(-.5,.5),cy+rnd(-.35,.35); inst(pick(tf),(x,y,sandz(x,y)-.01),(0,0,rnd(0,6)),rnd(.5,1.1))
    # ---- early sun, low from the right
    sun(3.8,'#ffc084',(-.62,.3,-.34),2.5)
    lamp('AREA',(.5,2.5,5.5),150,'#a8c0e0',(7,2.5),(0,11,.4))
    lamp('AREA',(2.6,8.2,1.6),22,'#ffd8b0',(1.6,.8),(2.2,10.5,.4))
    return dict(bloom=.35,vignette=.3,warm=.006,limit=188)

def beam(top,foot,y,col,strength,alpha):
    """A shaft of light in dusty air: a soft-edged veil, brightest where it enters."""
    nu,nv=24,40; V=[]; A=[]
    for j in range(nv+1):
        v=j/nv
        for i in range(nu+1):
            u=i/nu; a=Vector((*top[0],0)).lerp(Vector((*top[1],0)),u); b=Vector((*foot[0],0)).lerp(Vector((*foot[1],0)),u); p=a.lerp(b,v)
            V.append((p.x,y,p.y)); A.append(math.sin(math.pi*u)**2*(1-v*.75)*min(1,v*12+.2)*min(1,(1-v)*5))
    s=Surface('beam',.9,col='#000000',spec=0)
    s.put(s.p,'Emission Color',lin(col)); s.put(s.p,'Emission Strength',strength)
    s.put(s.p,'Alpha',s.math('MULTIPLY',s.n('Attribute',out='Fac',attribute_name='a'),s.span(s.noise(3,6,(1,1,.4)),.3,.7,.5*alpha,1.5*alpha),False))
    o=mesh(V,[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)],s.done(),True)
    o.data.attributes.new('a','FLOAT','POINT').data.foreach_set('value',np.array(A,np.float32)); o.visible_shadow=False; o.visible_diffuse=False
    return o

# ---------------- place 62, Medieval Castle ----------------
def wobbly(pts,a=.008): return [(x+rnd(-a,a),z+rnd(-a,a)) for x,z in pts]
def flame(x,y,z,h=.32,r=.075,power=55):
    for k,(col,st,hh,rr,a) in enumerate((('#ff5a10',3.0,h,r,.55),('#ffa030',7,h*.66,r*.62,.8),('#ffe0a0',12,h*.36,r*.34,.85))):
        m=Surface('fl%d'%k,.5,col='#000000',spec=0); m.put(m.p,'Emission Color',lin(col))
        m.put(m.p,'Emission Strength',m.math('MULTIPLY',m.span(m.noise(14,4,(1,1,.4)),.3,.7,.3,1.4),st,False)); m.put(m.p,'Alpha',a); m=m.done()
        off=rnd(0,9); V=[]; n=20; rings=18
        for j in range(rings+1):
            t=j/rings; w=rr*math.sin(math.pi*min(.97,t**.6+.03)); sx=.05*t*t*math.sin(t*7+off)+.03*t*nz(t*4,off)
            for i in range(n):
                a_=6.283*i/n; q=1+.45*nz(math.cos(a_)*2+off,math.sin(a_)*2,t*5)
                V.append((x+sx+w*q*math.cos(a_),y-k*.012+w*q*math.sin(a_)*.8,z+hh*t))
        o=mesh(V,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rings) for i in range(n)],m,True); o.visible_shadow=False
    lamp('POINT',(x,y-.12,z+h*.35),power,'#ff8a34',.09)

def castle():
    def stonem(i,tex,tint,br=.8):
        return mat('cs%d'%i,tex,1.1,tint,.45,br,.035,(.65,.95),(i*.71,i*.37,i*.53),blotch=.7,streak=.6,low=.8,crease=.9,dust=.5,reach=.12)
    stones=[stonem(0,'rock_surface','#b7ac9a'),stonem(1,'rock_surface','#9d978c',.75),stonem(2,'sandstone_cracks','#a89a82',.6),stonem(3,'rock_wall_10','#aaa296',.8),stonem(4,'rock_surface','#c0b29a',.72)]
    mortar=mat('mortar','dirty_concrete',.9,'#6d6354',.4,.55,.02,(.85,1),blotch=.8,crease=.8)
    DX,DZ,DR=-1.12,1.95,.64      # the door: centre, spring of the arch, half width
    SX,S0,S1=.05,2.05,3.45       # the arrow slit
    def clash(x0,x1,z0,z1):
        for a,b,c,d in ((DX-DR-.2,DX+DR+.2,-1,DZ),(SX-.33,SX+.33,S0-.14,S1+.14)):
            if x0<b and x1>a and z0<d and z1>c: return (a,b)
        cx=max(x0,min(DX,x1)); cz=max(z0,min(DZ,z1))
        if z1>DZ and math.hypot(cx-DX,cz-DZ)<DR+.2: h=math.sqrt(max(0,(DR+.2)**2-max(0,z0-DZ)**2)); return (DX-h,DX+h)
    def block_(x0,x1,z0,z1):
        d=rnd(-.055,.025)
        o=prism(wobbly([(x0+.008,z0+.008),((x0+x1)/2,z0+.01),(x1-.008,z0+.008),(x1-.01,z1-.008),((x0+x1)/2,z1-.01),(x0+.008,z1-.008)],.009),9.96+d,10.2,pick(stones),.022)
        lumpy(o,.035,.22,3)
    z=0
    while z<4.3:
        h=rnd(.3,.46); x=-6.5+rnd(-.3,0)
        while x<6.5:
            x1=x+rnd(.36,.9); c=clash(x,x1,z,z+h)
            if c:
                if c[0]-x>.14: block_(x,c[0],z,z+h)
                x=max(c[1],x+.02) if x<c[1] else x1; continue
            block_(x,x1,z,z+h); x=x1
        z+=h
    for a,b,c,d in ((-7,DX-DR-.05,0,4.6),(DX+DR+.05,SX-.3,0,4.6),(SX+.3,7,0,4.6),(SX-.3,SX+.3,0,S0-.1),(SX-.3,SX+.3,S1+.1,4.6),(DX-DR-.05,DX+DR+.05,DZ+DR+.1,4.6)):
        block((a+b)/2,10.16,(c+d)/2,b-a,.1,d-c,mortar,0)
    for i in range(13):
        a0=math.pi*i/13+.008; a1=math.pi*(i+1)/13-.008
        pts=[(DX+r*math.cos(a),DZ+r*math.sin(a)) for a,r in ((a0,DR),(a0,DR+.25),(a1,DR+.25),(a1,DR))]
        lumpy(prism(wobbly(pts,.006),9.9,10.35,stones[(i*2)%5],.022),.02,.2,3)
    for s_ in (-1,1):
        z=0; j=0
        while z<DZ-.01:
            h=min(.39,DZ-z); a,b=DX+s_*DR,DX+s_*(DR+(.34 if j%2 else .23))
            lumpy(prism(wobbly([(a,z+.008),(b,z+.008),(b,z+h-.008),(a,z+h-.008)],.006),9.9,10.35,pick(stones),.022),.02,.2,3); z+=h; j+=1
    # ---- oak door with iron
    oak=mat('oak','rough_wood',.9,'#8a5c3a',.8,.6,.012,(.45,.85),crease=.9,blotch=.6,low=.8)
    iron=flat('iron','#17171a',.42,.85,.5,14,.004,crease=.8)
    x=DX-DR
    while x<DX+DR-.02:
        wd=min(.213,DX+DR-x); pts=[(x+.004,.02)]+[(u,DZ+math.sqrt(max(0,(DR+.01)**2-(u-DX)**2))) for u in np.linspace(x+.004,x+wd-.004,7)]+[(x+wd-.004,.02)]
        prism(pts[::-1],10.16+rnd(-.006,.006),10.24,oak,.006); x+=wd
    rv=lathe([(0,.022),(.016,.017),(.026,0)],iron,(0,0,-9),10)
    for z in (.36,1.14,1.86):
        prism([(DX-DR,z-.038),(DX+.34,z-.03),(DX+.44,z),(DX+.34,z+.03),(DX-DR,z+.038)],10.135,10.165,iron,.006)
        for x in np.arange(DX-DR+.07,DX+.36,.14): K.copy(rv,(x,10.135,z),(math.pi/2,0,0))
    for z in (.14,.74,1.5,2.2):
        for x in np.arange(DX-DR+.1,DX+DR-.05,.21): K.copy(rv,(x,10.15,z),(math.pi/2,0,0),(.6,.6,.6))
    rod([(DX+.37+.085*math.cos(a),10.11-.01*math.sin(a),1.3+.085*math.sin(a)) for a in np.linspace(0,6.29,30)],.014,iron)
    block(DX+.37,10.14,1.4,.09,.04,.12,iron,.015)
    block(DX,10.02,.035,DR*2+.1,.34,.11,stones[1],.025)
    # ---- arrow slit: a deep splayed niche, the sky beyond
    pale=mat('reveal','rock_surface',.9,'#bfb29a',.4,.85,.03,(.7,1),blotch=.6,crease=.6)
    def quad(a,m=pale): return mesh(a,[(0,1,2,3)],m)
    o0,o1=.29,.065; Yf,Yb=9.97,10.6; C0,C1=S0+.22,S1-.1
    for s_ in (-1,1): quad([(SX+s_*o0,Yf,S0-.1),(SX+s_*o1,Yb,C0),(SX+s_*o1,Yb,C1),(SX+s_*o0,Yf,S1+.1)])
    quad([(SX-o0,Yf,S0-.1),(SX+o0,Yf,S0-.1),(SX+o1,Yb,C0),(SX-o1,Yb,C0)])
    quad([(SX-o0,Yf,S1+.1),(SX+o0,Yf,S1+.1),(SX+o1,Yb,C1),(SX-o1,Yb,C1)])
    skym=Surface('slitsky',.5,col='#000000',spec=0); zz=skym.n('SeparateXYZ',{'Vector':skym.pos()},out='Z')
    skym.put(skym.p,'Emission Color',skym.mix(skym.rgb('#c8cdd0'),skym.rgb('#5c84b4'),skym.span(zz,C0,C1))); skym.put(skym.p,'Emission Strength',2.0)
    quad([(SX-o1,Yb,C0),(SX+o1,Yb,C0),(SX+o1,Yb,C1),(SX-o1,Yb,C1)],skym.done())
    lumpy(block(SX,9.93,S0-.19,.82,.2,.15,stones[0],.02),.02,.2,3); lumpy(block(SX,9.95,S1+.2,.9,.16,.19,stones[4],.02),.02,.2,3)
    lamp('AREA',(SX,10.3,2.8),14,'#cfe0f4',(.12,1.0),(SX,8,1.0))
    lamp('SPOT',(SX,9.82,3.05),320,'#dfeaf8',.08,(SX+.72,9.6,0),spot_size=math.radians(19),spot_blend=1)
    beam(((SX-.07,3.25),(SX+.08,3.0)),((SX+.25,.02),(SX+1.15,.02)),9.62,'#b4c8e4',.3,.4)
    # ---- torch
    TX=.82
    wood=mat('haft','rough_wood',.6,'#5a3a20',.8,.6,.006,(.6,.9))
    block(TX,9.93,1.68,.11,.03,.32,iron,.01)
    for z in (1.62,1.86): rod([(TX,9.93,z-.06),(TX,9.78,z),(TX,9.76,z)],.014,iron); rod([(TX+.05*math.cos(a),9.76+.05*math.sin(a),z) for a in np.linspace(0,6.29,20)],.009,iron)
    tube([(TX,9.76,1.45),(TX,9.76,2.02)],[.028,.04],wood,4)
    wrap=flat('wrap','#2a1a0e',.9,var=.6,scale=30,bump=.01)
    for k in range(9): rod([(TX+.052*math.cos(a),9.76+.052*math.sin(a),1.99+k*.022+.008*math.sin(a*2+k)) for a in np.linspace(0,6.29,18)],.015,wrap,1)
    flame(TX,9.74,2.14,.4,.085,70)
    # ---- tapestry: woven bands and an invented lozenge
    def cloth(name,c): return mat(name,'hessian_230',.35,c,.1,1.5,.004,(.9,1),blotch=.6,streak=.4)
    red,gold,green,deep=cloth('tred','#6e2418'),cloth('tgold','#94732e'),cloth('tgreen','#2e4430'),cloth('tdeep','#24140f')
    TC,TW,T0,T1=1.55,.54,.78,2.95
    def tap(u,v): return (TC+u*TW,9.86+.035*math.sin(u*9+v*1.3)+.012*nz(u*5,v*3),T0+v*(T1-T0)+.02*math.sin(u*3)*(1-v))
    nu,nv=48,96; V=[tap(-1+2*i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]
    me=data(V,[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)],red); K.link(D.objects.new('tap',me))
    for m in (gold,green,deep): me.materials.append(m)
    for j in range(nv):
        for i in range(nu):
            u=-1+2*(i+.5)/nu; v=(j+.5)/nv; e=min(1-abs(u),min(v,1-v)*3.9); q=abs(u)/.62+abs(v-.54)/.27
            k=0
            if e<.05: k=3
            elif e<.14: k=1
            elif e<.24: k=2 if int((u+v*4)*9)%2 else 3
            elif q<1: k=2 if q<.42 else (1 if q<.5 or q>.9 else 3 if int(q*14)%2 else 2)
            me.polygons[j*nu+i].material_index=k
    for i in range(30):
        u=-1+2*(i+.5)/30
        for k in range(5): a=tap(u+rnd(-.02,.02),0); rod([a,(a[0]+rnd(-.012,.012),a[1],T0-rnd(.06,.11))],.0035,gold if k%2 else deep,1)
    rod([(TC-TW-.12,9.85,T1+.02),(TC+TW+.12,9.85,T1+.02)],.028,wood)
    for s_ in (-1,1): lathe([(0,0),(.045,.02),(.03,.06),(0,.08)],iron,(TC+s_*(TW+.12),9.85,T1+.02),14,(0,s_*math.pi/2,0))
    # ---- piers, the vault's springing, a second torch
    for s_ in (-1,1):
        z=0
        while z<3.5:
            h=rnd(.36,.46); lumpy(block(s_*3.45+rnd(-.02,.02),9.72,z+h/2,.62,.6,h-.014,pick(stones),.03),.03,.2,3); z+=h
        lumpy(block(s_*3.45,9.66,3.6,.82,.72,.22,stones[1],.04),.02,.2,3)
    for cx,r in ((0,3.45),(-6.2,2.75),(6.2,2.75)):
        n=21
        for i in range(n):
            a0=math.pi*i/n+.004; a1=math.pi*(i+1)/n-.004
            pts=[(cx+rr*math.cos(a),3.66+rr*math.sin(a)*(1.05/r)) for a,rr in ((a0,r-.3),(a0,r+.05),(a1,r+.05),(a1,r-.3))]
            lumpy(prism(pts,9.55,10.0,stones[i%5],.025),.025,.2,3)
    flame(-3.45,9.3,2.1,.3,.06,28); tube([(-3.45,9.42,1.6),(-3.45,9.3,2.08)],[.025,.04],wood,3); rod([(-3.45,9.42,1.82),(-3.45,9.34,1.86)],.015,iron)
    def barrel(x,y):
        lathe([(0,0),(.25,0)]+[(.25+.07*math.sin(math.pi*t),t*.8) for t in np.linspace(0,1,14)]+[(.22,.8),(.21,.76),(0,.76)],oak,(x,y,0),36)
        for z,r in ((.07,.268),(.25,.312),(.55,.312),(.73,.268)): lathe([(r,z-.022),(r+.012,z),(r,z+.022)],iron,(x,y,0),36)
        for a in np.linspace(0,6.28,19)[:-1]: rod([(x+(.252+.07*math.sin(math.pi*t))*math.cos(a),y+(.252+.07*math.sin(math.pi*t))*math.sin(a),t*.8) for t in np.linspace(0,1,10)],.004,iron,0)
    barrel(3.0,9.3); barrel(-2.45,9.55)
    # ---- flagstones and straw
    flags=[mat('flag%d'%i,'rock_surface',1.7,c,.35,b,.02,(.55,.9),(i,i*2,0),blotch=.8,crease=.9,reach=.06) for i,(c,b) in enumerate((('#8d877c',.6),('#7c756a',.55),('#958a76',.58)))]
    block(0,6,-.14,18,10,.1,flat('joint','#17130e',.95),0)
    y=3.6
    while y<9.9:
        d=min(rnd(.55,.9),9.98-y); x=-6.5-rnd(0,.5)
        while x<6.5:
            wd=rnd(.55,1.25)
            lumpy(block(x+wd/2,y+d/2,-.07+rnd(-.006,.004),wd-.022,d-.022,.14,pick(flags),.022,(rnd(-.006,.006),rnd(-.006,.006),rnd(-.012,.012))),.018,.3,3); x+=wd
        y+=d
    st=[leafmat('strw%d'%i,a,b,.1,.6) for i,(a,b) in enumerate((('#5c4a22','#9a8040'),('#443618','#74602c')))]
    hk=[straws(st[i%2],16,.2,.008,.09,.12) for i in range(6)]
    for _ in range(1500):
        y=rnd(4.6,9.85); x=rnd(-6,6)
        edge=(y>9.35) or abs(x)>2.3
        if not edge and K.R.random()<.86: continue
        inst(pick(hk),(x,y,.006),(0,0,rnd(0,6.3)),rnd(.6,1.25) if edge else rnd(.35,.6))
    lamp('AREA',(-.3,4.5,4.2),120,'#9aaac8',(5,1.5),(0,10,1.4))
    lamp('AREA',(-3.2,7.2,3.3),70,'#ffb070',(.8,.8),(-.8,10,1))
    lamp('AREA',(3.2,7.6,3.0),45,'#ffc088',(.8,.8),(1.4,10,1.2))
    return dict(bloom=.6,vignette=.3,limit=188,gamma=.68)

# ---------------- shared by yards and streets ----------------
def tile_roof(x0,x1,y0,z0,y1,z1,m,pitch=.2,boards=None):
    """Rows of half-round roof tiles running up a slope from the eave (y0,z0)."""
    d=Vector((0,y1-y0,z1-z0)); L=d.length; d.normalize(); up=Vector((0,-d.z,d.y)); seg=.27
    def half(r,concave):
        n=10; V=[]; F=[]
        for k,(t,s_) in enumerate(((0,1.06),(seg*1.08,.92))):
            for i in range(n+1):
                a=math.pi*i/n; rr=r*s_
                V.append((rr*math.cos(a),t,(-rr*.45*math.sin(a) if concave else rr*math.sin(a))+(.016 if k==0 else 0)))
        F=[(i,i+1,n+2+i,n+1+i) for i in range(n)]
        me=data(V,F,m); return me
    cov=half(pitch*.3,False); pan=half(pitch*.42,True); ang=math.atan2(d.z,d.y)
    cap=lathe([(0,0),(pitch*.33,0),(pitch*.33,.03),(pitch*.24,.045),(pitch*.1,.035),(0,.045)],m,(0,0,-9),16)
    mesh([(x0,y0,z0-.03),(x1,y0,z0-.03),(x1,y1,z1-.03),(x0,y1,z1-.03)],[(0,1,2,3)],boards or m)
    x=x0
    while x<x1:
        t=0
        while t<L:
            for me,dx,h in ((cov,0,.045),(pan,pitch/2,.04)):
                o=inst(me,Vector((x+dx+rnd(-.006,.006),y0,z0))+d*t+up*(h+rnd(0,.006)),(ang,0,rnd(-.02,.02))); 
            t+=seg
        K.copy(cap,(x,y0-.02,z0+.045),(math.pi/2,0,0))
        x+=pitch
def glow(name,c0,c1,z0,z1,strength,scale=24,var=.25,base='#6a5a3c'):
    """Paper or cloth lit from behind, warmer and weaker low down."""
    s=Surface(name,.85,col=base,spec=.1); zz=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
    s.put(s.p,'Emission Color',s.mix(s.rgb(c0),s.rgb(c1),s.span(zz,z0,z1)))
    st=s.math('MULTIPLY',s.span(zz,z0,z1,strength*.45,strength),s.span(s.noise(scale,8),.3,.7,1-var,1+var),False)
    s.put(s.p,'Emission Strength',st); s.height.append((s.noise(80,3),.001)); return s.done()

# ---------------- place 63, Edo Townhouse ----------------
def townhouse():
    sky([(0,'#c0907a'),(.12,'#6a6a86'),(.4,'#2c3a5c'),(1,'#141c34')],'#7a6478',.7)
    boards=[mat('cedar%d'%i,'weathered_brown_planks',1.6,c,.4,b,.015,(.55,.85),(i*.9,0,i*.4),blotch=.7,streak=.8,low=.9,crease=.9) for i,(c,b) in enumerate((('#6a4a3a',.55),('#584030',.5),('#7a5844',.5),('#4c3a30',.55)))]
    beam=mat('beam','rough_wood',1.0,'#4a3224',.6,.55,.012,(.55,.85),crease=.9,blotch=.7)
    block(0,10.3,1.6,14,.1,3.4,flat('behind','#0b0807',.9),0)
    def screen_hole(x): return -1.72<x<-.18 or 2.05<x<3.0
    x=-6.5
    while x<6.5:
        w=rnd(.17,.27)
        if screen_hole(x) or screen_hole(x+w):
            block(x+w/2,10.0+rnd(-.008,.008),.22,w-.008,.04,.44,pick(boards),.006); block(x+w/2,10.0+rnd(-.008,.008),2.75,w-.008,.04,.6,pick(boards),.006)
        else:
            block(x+w/2,10.0+rnd(-.008,.008),1.52,w-.008,.04,3.0,pick(boards),.006); block(x+w,9.975,1.52,.035,.025,3.0,beam,.005)
        x+=w
    paper=glow('shoji','#c87a34','#f0b866',.45,2.45,.72,5,.3)
    def screens(x0,x1,n):
        block((x0+x1)/2,10.12,1.42,x1-x0+.1,.02,2.02,paper,0)
        w=(x1-x0)/n
        for k in range(n):
            a=x0+k*w; y=10.05 if k%2 else 10.0
            for u in (a+.03,a+w-.03): block(u,y,1.42,.055,.045,1.96,beam,.006)
            for z in (.48,.95,2.36): block(a+w/2,y,z,w-.06,.043,.06 if z!=.95 else .035,beam,.005)
            block(a+w/2,y,.7,w-.08,.025,.4,boards[1],.004)
            for i in range(1,4): block(a+i*w/4,y+.005,1.65,.014,.02,1.42,beam,.003)
            for j in range(1,7): block(a+w/2,y+.006,.95+j*.205,w-.08,.018,.013,beam,.002)
        for u in (x0-.06,x1+.06): block(u,9.94,1.5,.14,.14,3.1,beam,.012)
        block((x0+x1)/2,9.94,2.47,x1-x0+.3,.12,.12,beam,.012)
    screens(-1.72,-.18,2); screens(2.05,3.0,1)
    lamp('AREA',(-.95,9.85,1.6),26,'#ffab5c',(1.4,1.6),(-.95,8,.4)); lamp('AREA',(2.5,9.85,1.6),12,'#ffab5c',(.8,1.6),(2.5,8,.4))
    for x in (.55,1.95,-2.8,-4.3,4.4): block(x,9.93,1.52,.14,.12,3.05,beam,.015)
    block(0,9.93,2.82,14,.14,.16,beam,.015)
    # veranda edge
    floorw=mat('engawa','wooden_planks',1.2,'#6a4a32',.5,.55,.008,(.35,.7),blotch=.8,crease=.8)
    for k in range(3): block(0,9.58+k*.17,.36,13,.162,.05,floorw,.006)
    block(0,9.52,.3,13,.05,.11,beam,.008)
    for x in np.arange(-6,6.5,1.35):
        block(x,9.56,.14,.1,.1,.22,beam,.01); inst(rock(flat('pad',"#55504a",.9,var=.4,scale=30),.11,.25,2,.6),(x,9.56,.02))
    # eaves
    kaw=flat('kawara','#4a5058',.42,.15,.45,9,.003,blotch=.7,crease=.8)
    under=mat('soffit','weathered_brown_planks',1.3,'#3a2a20',.5,.5,.01,(.7,.9))
    tile_roof(-6.6,6.6,8.95,3.02,10.6,3.72,kaw,.21,under)
    block(0,9.0,2.95,13.4,.07,.08,beam,.01)
    for x in np.arange(-6.3,6.5,.42): block(x,9.5,3.06,.07,1.1,.08,beam,.008,(.4,0,0))
    # ---- garden floor
    soil=mat('gravelbed','gravel_floor_02',1.6,'#8d857a',.35,.55,.03,(.75,1),blotch=.6)
    ground(-7,7,3,10.3,.1,lambda x,y:.008*nz(x*3,y*3),soil)
    gr=[rock(flat('grav%d'%i,c,.85,var=.4,scale=40),1,.35,1,.6) for i,c in enumerate(('#77716a','#57524c','#948a7c','#3c3a38'))]
    for _ in range(9000):
        y=4.8+rnd(0,1)*4.9; x=rnd(-.62,.62)*y
        inst(pick(gr),(x,y,.008),(rnd(-.4,.4),rnd(-.4,.4),rnd(0,6)),rnd(.009,.022))
    slab=mat('stepstone','rock_surface',1.3,'#77746e',.3,.62,.02,(.45,.85),blotch=.8,crease=.9,dust=.3)
    for x,y,rx,ry in ((-.1,5.4,.62,.4),(.55,6.45,.5,.36),(-.05,7.45,.55,.38),(.4,8.4,.5,.34),(-.45,9.05,.6,.3)):
        pts=[]; off=rnd(0,9)
        for i in range(22):
            a=6.283*i/22; q=1+.28*nz(math.cos(a)*1.5+off,math.sin(a)*1.5); pts.append((x+rx*q*math.cos(a),y+ry*q*math.sin(a)))
        V=[(u,v,z) for z in (-.04,.055) for u,v in pts]; n=22
        o=mesh(V,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,2*n)),tuple(range(n))[::-1]],slab,False,.018)
    # moss and low plants
    moss=flat('moss','#2a3c12',.95,var=.6,scale=60,bump=.015)
    fz=leafmat('mossfz','#24360e','#4c6420',.2,.8); tf=[tufts(fz,60,.035,.06,.006) for _ in range(4)]
    def mossmound(x,y,r,h):
        inst(rock(moss,1,.22,3,1),(x,y,-.01),(0,0,rnd(0,6)),(r,r*.7,h))
        for _ in range(int(220*r)):
            a=rnd(0,6.28); q=rnd(0,1)**.5; inst(pick(tf),(x+r*q*math.cos(a),y+r*.7*q*math.sin(a),h*math.sqrt(max(0,1-q*q))*.85-.01),(0,0,rnd(0,6)),rnd(.6,1.2))
    for x,y,r,h in ((1.9,9.25,.45,.12),(1.0,9.45,.3,.09),(2.5,8.9,.5,.1),(-2.7,9.2,.6,.14),(-3.6,8.6,.4,.1),(3.8,9.1,.7,.16),(-1.9,9.4,.25,.07)):
        mossmound(x,y,r,h)
    leaf=leafmat('aspidistra','#1c3016','#3c5826',.25,.3)
    V=[]; F=[]
    for k in range(16):
        a=rnd(0,6.28); blade(V,F,(0,0,0),(math.cos(a)*.6,math.sin(a)*.6,rnd(.6,1.3)),(0,0,1),rnd(.35,.6),.11,rnd(.35,.7),.25,8,.8)
    asp=data(V,F,leaf)
    for x,y,s_ in ((-3.3,9.2,1.2),(-2.2,9.35,.8),(3.2,9.3,1.0),(4.4,9.0,1.3),(2.3,9.4,.7)): inst(asp,(x,y,0),(0,0,rnd(0,6)),s_)
    # ---- stone basin and bamboo spout
    stn=mat('basin','mossy_rock',.8,'#8a867c',.6,.6,.03,(.6,.95),blotch=.6,crease=.9,low=.6)
    B=(1.38,9.05,0)
    o=lathe([(0,0),(.2,0),(.27,.07),(.3,.2),(.28,.33),(.25,.37),(.17,.375),(.15,.34),(.13,.28),(0,.26)],stn,B,40); lumpy(o,.035,.16,3)
    wat=Surface('bwater',.03,col='#05080a'); wat.height.append((wat.noise(9,2),.002)); wat=wat.done()
    mesh([(B[0]+.165*math.cos(a),B[1]+.165*math.sin(a),.335) for a in np.linspace(0,6.19,30)],[tuple(range(30))],wat)
    bam=flat('spout','#8a7a3a',.4,var=.5,scale=14,crease=.8); bamd=flat('spoutd','#5a5428',.45,var=.6,scale=10,crease=.8)
    def cane(a,b,r,m):
        a,b=Vector(a),Vector(b); n=max(1,int((b-a).length/.28))
        tube([tuple(a),tuple(b)],[r,r*.95],m,4)
        for k in range(1,n+1):
            p=a.lerp(b,(k-.4)/n); q=(b-a).normalized()*.012; tube([tuple(p-q),tuple(p+q)],[r*1.14,r*1.14],m,4)
    cane((1.86,9.35,0),(1.86,9.35,.78),.045,bamd); cane((1.9,9.36,.68),(1.43,9.1,.6),.028,bam)
    water=Surface('pour',.02,col='#c8d4d8'); water.put(water.p,'Transmission Weight',.9); water=water.done()
    tube([(1.43,9.1,.595),(1.405,9.085,.53),(1.39,9.07,.34)],[.009,.007,.008],water,2)
    cane((1.2,8.98,.39),(1.62,9.12,.385),.01,bam)
    cup=lathe([(0,0),(.045,0),(.05,.075),(.044,.075),(.04,.012),(0,.012)],bam,(1.19,8.975,.375),18)
    # ---- stone lantern, unlit; a bamboo fence on the right
    L=(-2.55,9.3,0)
    for pr,z in (([(0,0),(.24,0),(.24,.1),(.13,.14),(0,.14)],0),([(.11,0),(.09,.45),(.12,.5),(0,.5)],.14),([(0,0),(.12,0),(.24,.09),(.24,.13),(0,.13)],.62),([(0,0),(.11,0),(.11,.04),(0,.04)],.75),([(0,0),(.12,0),(.34,.02),(.33,.06),(.12,.16),(.05,.19),(.07,.25),(0,.3)],1.02)):
        lumpy(lathe(pr,stn,(L[0],L[1],z),6),.018,.1,3)
    for a in range(6):
        t=a*1.047+.5; block(L[0]+.09*math.cos(t),L[1]+.09*math.sin(t),.905,.045,.045,.23,stn,.008,(0,0,t))
    for x in np.arange(3.45,6.2,.085): cane((x,9.35+rnd(-.008,.008),0),(x+rnd(-.008,.008),9.35,1.75+rnd(-.015,.015)),.038,bamd if K.R.random()<.6 else bam)
    for z in (.4,1.45): cane((3.4,9.29,z),(6.2,9.29,z),.03,bamd)
    # a maple bough over the fence
    mp=[sprig(leafmat('maple%d'%i,a,b,.45),26,.085,.05,.14,.4) for i,(a,b) in enumerate((('#5a1608','#b84414'),('#6a2a08','#c86a18')))]
    bark=mat('mbark','japanese_zelkova_bark',.4,'#4a3a2e',.5,.5,.01,(.7,.9))
    for pts in (((4.9,9.6,1.6),(4.3,9.4,2.3),(3.6,9.0,2.65),(3.0,8.8,2.6)),((4.3,9.4,2.3),(4.0,9.2,3.0),(3.4,9.0,3.2))):
        tube(pts,[.06,.04,.025,.008][:len(pts)],bark)
        for i in range(70):
            k=K.R.randrange(1,len(pts)-0); a,b=Vector(pts[k-1]),Vector(pts[k]); p=a.lerp(b,rnd(.3,1.1))+Vector((rnd(-.3,.3),rnd(-.2,.2),rnd(-.18,.22)))
            inst(pick(mp),p,(rnd(-.4,.4),rnd(-.4,.4),rnd(0,6)),rnd(.7,1.2))
    lamp('AREA',(-1.5,3.5,4.5),140,'#8fa0d0',(5,2),(0,10,1.2))
    lamp('AREA',(3.6,7.0,2.6),30,'#ffc890',(.8,.8),(1.2,9.5,.4))
    sun(1.0,'#8fa4e0',(.4,.5,-.55),6)
    lamp('AREA',(-4.2,7.4,2.4),22,'#b0b8e0',(1,1),(-2,10,1))
    return dict(bloom=.6,vignette=.22,limit=188,gamma=.72)

# ---------------- place 65, Old Chinese Courtyard ----------------
def tree(base,d,L,r,depth,m,tips):
    pts=[Vector(base)]; d=Vector(d).normalized()
    for k in range(4):
        d=(d+Vector((rnd(-.45,.45),rnd(-.25,.25),rnd(-.25,.45)))*.6).normalized(); pts.append(pts[-1]+d*L/4)
    tube([tuple(p) for p in pts],[r*(1-.1*k) for k in range(5)],m,3 if r>.03 else 1)
    if depth:
        for k,t in ((2,1),(4,1),(4,-1),(3,-1)):
            side=d.cross(Vector((0,1,0))).normalized()*t
            tree(pts[k],d*.4+side*rnd(.5,1.0)+Vector((0,rnd(-.3,.3),rnd(.1,.7))),L*rnd(.55,.75),r*.6*(1-.08*k),depth-1,m,tips)
    else: tips.append(pts[-1])
def courtyard():
    sky([(0,'#d8b490'),(.2,'#b09ca0'),(.45,'#64749a'),(1,'#2c3c60')],'#e0b8a0',.85)
    br=[mat('gbrick%d'%i,'concrete_floor_worn_001',.9,c,.15,b,.01,(.7,1),(i*.6,i*.3,i*.8),blotch=.7,streak=.7,low=.9,crease=.8) for i,(c,b) in enumerate((('#a8aeb4',.95),('#969ca2',.92),('#b8b8b4',.88),('#8a929a',.95)))]
    mortar=mat('lime','dirty_concrete',.9,'#b0aa9c',.2,.62,.012,(.85,1),blotch=.7,streak=.8,low=.8)
    GZ,GR=1.2,1.14
    def cut(x0,x1,z0,z1):
        h=GR+.14; cz=max(z0,min(GZ,z1))
        if x0<h and x1>-h and abs(cz-GZ)<h:
            w=math.sqrt(h*h-(cz-GZ)**2)
            if x0<w and x1>-w: return (-w,w)
    z=0; row=0
    while z<3.2:
        h=.105; x=-6.6-(row%2)*.15
        while x<6.6:
            x1=x+.3; c=cut(x,x1,z,z+h)
            spans=[(x,x1)] if not c else [(a,b) for a,b in ((x,min(x1,c[0])),(max(x,c[1]),x1)) if b-a>.05]
            for a,b in spans: block((a+b)/2,10.03+rnd(-.006,.006),z+h/2,b-a-.012,.08,h-.012,pick(br),.006)
            x=x1
        z+=h; row+=1
    # lime backing with the round opening
    N=64
    def ringpt(i): a=2*math.pi*i/N-math.pi/2; return a
    V=[]; 
    for i in range(N+1):
        a=ringpt(i); c,s_=math.cos(a),math.sin(a); R0=GR+.12
        V.append((R0*c,10.06,max(0,GZ+R0*s_)))
        t=min(7/max(abs(c),1e-4),(3.25-GZ)/s_ if s_>1e-4 else (GZ)/(-s_) if s_<-1e-4 else 99)
        V.append((t*c,10.06,GZ+t*s_))
    mesh(V,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(N)],mortar)
    for x in (-5,5): block(x,10.07,1.62,3.6,.02,3.25,mortar,0)
    # the gate: dressed stone voussoirs, deep
    jam=mat('gatestone','rock_surface',1.0,'#a8a8a2',.2,.72,.012,(.6,.9),blotch=.7,streak=.6,crease=.9,low=.8)
    n=30; a0=math.asin(max(-1,(0.06-GZ)/GR)); a1=math.pi-a0
    for i in range(n):
        u=a0+(a1-a0)*i/n+.004; v=a0+(a1-a0)*(i+1)/n-.004
        prism([(r*math.cos(a),GZ+r*math.sin(a)) for a,r in ((u,GR),(u,GR+.17),((u+v)/2,GR+.172),(v,GR+.17),(v,GR),((u+v)/2,GR-.002))],9.9,10.3,jam,.014)
    block(0,10.05,.03,2*GR*math.cos(a0)+.1,.5,.1,jam,.02)
    # tiled cap on the wall
    kaw=flat('ktile','#4c5258',.45,.15,.5,9,.003,blotch=.7,crease=.8)
    for z,h,y in ((3.23,.07,9.93),(3.3,.06,9.9)): block(0,y,z,13.4,.25,h,br[1],.008)
    tile_roof(-6.6,6.6,9.6,3.38,10.25,3.72,kaw,.2)
    rod([(-6.6,10.28,3.76),(6.6,10.28,3.76)],.07,kaw)
    # ---- the garden beyond
    bark=mat('plum','japanese_zelkova_bark',.35,'#5a4638',.5,.45,.02,(.7,.95),crease=.8)
    tips=[]
    tube([(.55,11.6,0),(.42,11.55,.45),(.6,11.5,.8),(.32,11.5,1.15)],[.15,.12,.1,.08],bark,5)
    for st,d,L in (((.32,11.5,1.15),(-.7,0,.7),.8),((.32,11.5,1.15),(.3,0,1),.75),((.6,11.5,.8),(.8,0,.45),.55)):
        tree(st,d,L,.055,3,bark,tips)
    bud=rock(flat('blossom','#d8a0a4',.6,var=.3),.014,.3,1)
    for p in tips:
        if K.R.random()<.25: inst(bud,p+Vector((rnd(-.02,.02),0,rnd(-.02,.02))),(0,0,0),rnd(.6,1.2))
    plaster=mat('farwall','worn_plaster_wall',2.0,'#b8b0a0',.2,.8,.01,(.85,1),blotch=.8,streak=.9,low=.8)
    block(0,14,.9,12,.2,1.8,plaster,0); tile_roof(-5,5,13.7,1.85,14.3,2.15,kaw,.2)
    ground(-6,6,10.2,14,.2,lambda x,y:.01*nz(x,y),flat('gardensoil','#2c2a1c',.95,var=.6,scale=5,bump=.02))
    bl=[leafmat('cbam%d'%i,a,b,.4) for i,(a,b) in enumerate((('#2c4018','#5c7428'),('#3c4c1c','#7c8830')))]
    spr=[sprig(bl[i%2],12,.19,.03,.09,.35) for i in range(5)]
    culm=flat('cculm','#56622a',.4,var=.5,scale=6)
    bamboo_clump(-1.25,12.6,9,2.6,culm,None,spr,.3,.1,.022,.25,26)
    grs=[tufts(bl[0],40,.16) for _ in range(3)]
    for _ in range(90): inst(pick(grs),(rnd(-1.8,1.8),rnd(10.6,13),0),(0,0,rnd(0,6)),rnd(.6,1.3))
    for x,y,s_ in ((-.55,11.4,.22),(-.3,11.6,.13),(1.1,12.2,.3)):
        lumpy(inst(rock(jam,1,.4,3,1.1),(x,y,s_*.6),(0,0,rnd(0,6)),(s_,s_*.8,s_*1.3)),.0,.1,0)
    # ---- red lacquer columns, the beam and the lantern
    lac=Surface('lacquer',.2,col='#5c0d08',coat=.35); lac.col=lac.mix(lac.col,lac.rgb('#2a0503'),lac.span(lac.noise(4,8,(1,1,.25)),.45,.7))
    lac.rough=lac.span(lac.noise(7,6),.35,.7,.14,.45); lac.height.append((lac.noise(30,3,(1,1,.1)),.0012)); lac.dirt('#1a0c08',low=1,blotch=.3,crease=.8); lac=lac.done()
    brass=flat('cbrass','#8a6a2c',.35,1,.5,12)
    for x in (-1.72,1.72,-4.6,4.6):
        lathe([(0,0),(.27,0),(.27,.07),(.22,.1),(.25,.17),(.19,.26),(.17,.28),(0,.28)],jam,(x,9.35,0),36)
        lathe([(.15,.27),(.145,1.6),(.135,3.05)],lac,(x,9.35,0),36)
        lathe([(.156,.3),(.158,.36),(.15,.37)],brass,(x,9.35,0),36)
        block(x,9.35,3.09,.42,.34,.09,lac,.02)
        for s_ in (-1,1): prism([(x+s_*.13,3.05),(x+s_*.62,3.05),(x+s_*.55,2.96),(x+s_*.36,2.93),(x+s_*.3,2.82),(x+s_*.14,2.78)],9.31,9.39,lac,.012)
    block(0,9.35,3.19,13,.2,.14,lac,.015); block(0,9.35,3.29,13,.26,.05,brass,.006)
    silk=glow('silk','#b8481c','#e88a38',2.0,2.75,2.2,60,.2,'#7a2a14')
    C=Vector((-1.16,9.2,2.42))
    lathe([(.09,-.27),(.18,-.22),(.245,-.1),(.26,0),(.245,.1),(.18,.22),(.09,.27)],silk,C,32)
    wd=flat('lwood','#2c140a',.4,var=.4)
    for a in np.linspace(0,6.283,13)[:-1]: rod([(C.x+rr*1.015*math.cos(a),C.y+rr*1.015*math.sin(a),C.z+z) for rr,z in ((.09,-.27),(.18,-.22),(.245,-.1),(.26,0),(.245,.1),(.18,.22),(.09,.27))],.005,wd,1)
    for z in (-.3,.29): lathe([(0,0),(.1,0),(.11,.02),(.1,.045),(0,.045)],wd,(C.x,C.y,C.z+z-.01),24)
    rod([(C.x,C.y,C.z+.32),(C.x,C.y+.05,3.12)],.006,wd)
    for k in range(26):
        a=rnd(0,6.28); r=rnd(0,.03); rod([(C.x+r*math.cos(a),C.y+r*math.sin(a),C.z-.31),(C.x+r*1.6*math.cos(a),C.y+r*1.6*math.sin(a),C.z-.52-rnd(0,.04))],.0035,lac,0)
    lamp('POINT',(C.x,C.y-.3,C.z),14,'#ffa050',.2)
    # pots of small plants by the wall
    pot=mat('pot','clay_roof_tiles_02',.5,'#6a5a50',.2,.5,.005,(.5,.8),blotch=.7,low=.6)
    for x,s_ in ((-2.5,1.15),(2.35,1.0),(2.85,.7)):
        lathe([(0,0),(.13*s_,0),(.2*s_,.22*s_),(.19*s_,.33*s_),(.22*s_,.37*s_),(.18*s_,.37*s_),(.16*s_,.3*s_),(0,.3*s_)],pot,(x,9.6,0),32)
        for _ in range(34): inst(pick(spr),(x+rnd(-.14,.14)*s_,9.6+rnd(-.1,.1),.3*s_+rnd(.05,.5)*s_),(rnd(-.5,.5),rnd(-.5,.5),rnd(0,6)),rnd(.4,.7)*s_)
    # ---- paving
    pv=[mat('pave%d'%i,'concrete_floor_worn_001',1.7,c,.15,b,.012,(.45,.85),(i,i*1.7,0),blotch=.8,crease=.9,reach=.05) for i,(c,b) in enumerate((('#9ea3a8',.82),('#8c9296',.82),('#a8a6a0',.8)))]
    block(0,6,-.13,16,10,.1,flat('pjoint','#141410',.95),0)
    y=3.5; j=0
    while y<9.85:
        d=min(.56,9.98-y); x=-6.6-(j%3)*.27
        while x<6.6:
            lumpy(block(x+.4,y+d/2,-.07+rnd(-.004,.003),.786,d-.014,.14,pick(pv),.014,(rnd(-.005,.005),rnd(-.005,.005),rnd(-.004,.004))),.008,.3,3); x+=.8
        y+=.56; j+=1
    dryl=[straws(leafmat('cf%d'%i,a,b,.1,.6),3,.08,.035,.06,.2) for i,(a,b) in enumerate((('#6a4a1c','#a87c30'),('#4a2812','#7a4a22')))]
    mg=leafmat('jm','#26380e','#4a5c1c',.2,.8); jt=[tufts(mg,26,.03,.03,.005) for _ in range(3)]
    for _ in range(240):
        y=3.5+.56*K.R.randrange(1,12); x=rnd(-6,6)
        if abs(x)>1.4 or y>9: inst(pick(jt),(x,min(y,9.9),-.006),(0,0,rnd(0,6)),rnd(.6,1.3))
    for _ in range(90):
        x=rnd(-5.5,5.5); y=rnd(8.3,9.9) if K.R.random()<.7 else rnd(5,8.3); inst(pick(dryl),(x,y,.008),(0,0,rnd(0,6)),rnd(.6,1.1)*(.6 if abs(x)<1.3 else 1))
    sun(2.0,'#ffc090',(-.55,.3,-.55),4)
    lamp('AREA',(.8,3.0,4.6),200,'#b4c0dc',(6,2.5),(0,10,1.2))
    lamp('AREA',(.2,13.4,3.0),75,'#ffd0a8',(2,1),(.3,11,1))
    return dict(bloom=.45,vignette=.25,limit=188,gamma=.84)

# ---------------- place 68, Gaslit Street ----------------
def street():
    sky([(0,'#3a3a44'),(.3,'#1c2234'),(1,'#0a0e1c')],'#34303c',1.0)
    def brickm(name,tex,size,tint,b):
        s=Surface(name).scanned(tex,size,tint,.6,b,.02,(.25,.75)); s.dirt('#100c0a',blotch=.7,streak=.9,low=.7,crease=.7,reach=.2); return s.done()
    wall=brickm('wall','brick_wall_02',1.7,'#b89484',1.05)
    stone_=mat('dressed','rock_surface',1.1,'#98948a',.2,.85,.012,(.35,.75),blotch=.8,streak=.9,crease=.8,low=.6)
    iron=flat('iron','#14161a',.28,.8,.4,12,.003,crease=.8)
    green=flat('shopgreen','#1c3a2c',.28,var=.45,scale=5,bump=.002,coat=.2,blotch=.5,low=.6,crease=.9)
    dark=flat('void','#06060a',.3)
    holes=[(.42,2.05,0,2.75),(-4.3,-3.2,0,2.45),(-3.0,-2.0,3.0,4.5),(-.75,.25,3.25,4.5),(2.6,3.6,3.0,4.5)]
    xs=sorted(set([-7,7]+[v for h in holes for v in h[:2]])); zs=sorted(set([0,5.2]+[v for h in holes for v in h[2:]]))
    for a,b in zip(xs,xs[1:]):
        for c,d in zip(zs,zs[1:]):
            if not any(h[0]<=a and b<=h[1] and h[2]<=c and d<=h[3] for h in holes): mesh([(a,10,c),(b,10,c),(b,10,d),(a,10,d)],[(0,1,2,3)],wall)
    for x0,x1,z0,z1 in holes[2:]:   # sash windows
        pane=Surface('pane%d'%int(x0*9),.06,col='#0c1018')
        block((x0+x1)/2,10.14,(z0+z1)/2,x1-x0,.02,z1-z0,pane.done(),0)
        for x in (x0+.04,(x0+x1)/2,x1-.04): block(x,10.1,(z0+z1)/2,.055,.05,z1-z0,green,.006)
        for z in (z0+.04,(z0+z1)/2,z1-.04): block((x0+x1)/2,10.09,z,x1-x0,.05,.06,green,.006)
        block((x0+x1)/2,9.97,z0-.05,x1-x0+.2,.16,.1,stone_,.02)
        for i in range(7): block(x0-.06+(i+.5)*(x1-x0+.12)/7,9.99,z1+.12,(x1-x0+.12)/7-.01,.06,.24,stone_,.012)
    # ---- the door
    for x0,x1,z0,z1 in holes[1:2]: block((x0+x1)/2,10.3,(z0+z1)/2,x1-x0+.3,.1,z1-z0+.3,dark,0)
    block(-3.75,10.16,1.22,1.1,.05,2.45,green,.008)
    for z,h in ((.55,.7),(1.55,.95)):
        for x in (-3.98,-3.52): block(x,10.125,z,.36,.03,h,green,.025)
    block(-3.75,9.98,2.55,1.4,.14,.2,stone_,.02); block(-3.75,9.8,.07,1.35,.5,.14,stone_,.025)
    lathe([(0,0),(.035,.01),(.025,.045),(0,.05)],flat('knob','#a8803a',.25,1,.3,9),(-3.4,10.1,1.1),16,(math.pi/2,0,0))
    # ---- shop window with its blind drawn
    glass_=Surface('blindlit',.55,col='#8a7a58'); zz=glass_.n('SeparateXYZ',{'Vector':glass_.pos()},out='Z')
    glass_.put(glass_.p,'Emission Color',glass_.mix(glass_.rgb('#5a3818'),glass_.rgb('#c89048'),glass_.span(zz,.9,2.4)))
    glass_.put(glass_.p,'Emission Strength',glass_.math('MULTIPLY',glass_.span(zz,.8,2.4,.16,.45),glass_.span(glass_.noise(2.5,4,(1,1,.3)),.3,.7,.7,1.3),False)); glass_.height.append((glass_.noise(5,2,(3,1,.3)),.012)); blind=glass_.done()
    block(1.235,10.1,1.62,1.5,.02,1.6,dark,0)
    mesh([(x,10.07,z) for x,z in [(.52,2.4),(.52,1.08)]+[(x,1.08-.05*abs(math.sin((x-.52)*10.9))) for x in np.linspace(.52,1.95,41)]+[(1.95,1.08),(1.95,2.4)]],[tuple(range(45))],blind)
    rod([(1.235,10.04,1.05),(1.235,10.04,.9)],.004,iron); lathe([(.035,0),(.04,.012),(.035,.024)],iron,(1.235,10.04,.87),14,(math.pi/2,0,0))
    for x in (.47,1.235,2.0): block(x,9.98,1.62,.09 if x!=1.235 else .045,.1,1.62,green,.012)
    for z,h in ((.82,.1),(2.43,.1),(2.04,.04)): block(1.235,9.97,z,1.63,.12,h,green,.012)
    block(1.235,9.99,.4,1.65,.09,.76,green,.015)
    for x in (.85,1.62): block(x,9.93,.4,.62,.03,.52,green,.03)
    block(1.235,9.9,.8,1.82,.22,.07,green,.015); block(1.235,9.93,2.66,1.9,.17,.3,green,.02)
    run([(10,2.82),(9.78,2.9),(9.76,2.95),(10,2.96)],.24,2.23,green,.008)
    for x in (.36,2.11): block(x,9.93,1.4,.15,.16,2.8,green,.02); lumpy(block(x,9.9,2.66,.19,.22,.4,green,.04),.01,.1,2)
    lamp('AREA',(1.235,9.75,1.7),14,'#ffb466',(1.3,1.2),(1.235,8,.4))
    rod([(-1.95,9.93,0),(-1.95,9.93,3.0),(-1.83,9.93,3.2),(-1.83,9.93,5.0)],.055,iron)
    for z in (.5,1.5,2.5): block(-1.95,9.95,z,.17,.09,.05,iron,.012)
    # ---- the gas lamp
    X,Y=-.9,9.25
    lathe([(0,0),(.17,0),(.18,.05),(.13,.09),(.14,.3),(.1,.36),(.075,.5),(.085,.55),(.062,.62),(.042,2.3),(.06,2.34),(.048,2.4),(.03,2.55),(0,2.55)],iron,(X,Y,0),24)
    for a in np.linspace(0,6.283,9)[:-1]: rod([(X+.075*math.cos(a),Y+.075*math.sin(a),.62),(X+.046*math.cos(a),Y+.046*math.sin(a),2.28)],.007,iron,1)
    rod([(X-.27,Y,2.33),(X+.27,Y,2.33)],.015,iron)
    for s_ in (-1,1): rod([(X+s_*(.04+.11*math.sin(t))*1,Y,2.2+.13*(1-math.cos(t))) for t in np.linspace(0,1.57,10)],.009,iron)
    pane=Surface('lantern',.1,col='#201408'); pane.put(pane.p,'Transmission Weight',.9); pane.put(pane.p,'Emission Color',lin('#ffb860')); pane.put(pane.p,'Emission Strength',.7); pane=pane.done()
    lo,hi,z0,z1=.11,.19,2.55,2.95
    for i in range(4):
        a,b=i*1.5708+.785,(i+1)*1.5708+.785
        P=lambda q,r,z:(X+r*1.414*math.cos(q),Y+r*1.414*math.sin(q),z)
        o=mesh([P(a,lo,z0),P(b,lo,z0),P(b,hi,z1),P(a,hi,z1)],[(0,1,2,3)],pane); o.visible_shadow=False
        rod([P(a,lo,z0),P(a,hi,z1)],.011,iron); rod([P(a,lo,z0),P(b,lo,z0)],.012,iron); rod([P(a,hi,z1),P(b,hi,z1)],.016,iron)
    lathe([(.3,2.96),(.27,2.99),(.12,3.1),(.09,3.11),(.09,3.16),(.05,3.2),(.02,3.22),(.03,3.26),(0,3.29)],iron,(X,Y,0),4)
    flame(X,Y+.02,2.62,.2,.045,0)
    lamp('POINT',(X,Y-.02,2.73),95,'#ffaa52',.07)
    # ---- the hand cart
    wood=mat('cartwood','rough_wood',.9,'#8a6446',.7,.8,.012,(.35,.75),crease=.9,blotch=.7,low=.5)
    def wheel(x,y,r=.43):
        for rr,t,m in ((r,.022,iron),(r-.035,.03,wood)): rod([(x+rr*math.cos(a),y,r+rr*math.sin(a)) for a in np.linspace(0,6.29,48)],t,m,2)
        for a in np.linspace(.2,6.48,13)[:-1]: rod([(x,y,r),(x+(r-.05)*math.cos(a),y,r+(r-.05)*math.sin(a))],.019,wood,1)
        lathe([(0,0),(.075,0),(.085,.07),(.045,.13),(0,.14)],wood,(x,y+.06,r),18,(math.pi/2,0,0))
    wheel(-2.35,9.05); wheel(-2.35,9.75)
    for k in range(5): block(-2.45,9.13+k*.135,.62,1.5,.128,.04,wood,.006)
    for y in (9.08,9.73):
        for z in (.73,.86): block(-2.45,y,z,1.5,.03,.09,wood,.006)
        for x in (-3.17,-2.45,-1.73): block(x,y,.76,.05,.045,.34,wood,.006)
        rod([(-1.75,y,.63),(-1.3,y,.72),(-1.1,y,.73)],.028,wood)
        rod([(-3.05,y,.6),(-3.12,y,0)],.03,wood)
    sack=mat('sack','hessian_230',.5,'#b09870',.6,.8,.006,(.8,1),blotch=.8,crease=.8)
    for x,y,z,s_ in ((-2.75,9.4,.82,.24),(-2.3,9.45,.8,.2),(-2.55,9.4,1.05,.18)):
        lumpy(inst(rock(sack,1,.2,3,.7),(x,y,z),(0,0,rnd(0,3)),(s_*1.2,s_,s_)),0,.1,0)
    def barrel(x,y):
        lathe([(0,0),(.24,0)]+[(.24+.07*math.sin(math.pi*t),t*.8) for t in np.linspace(0,1,14)]+[(.2,.78),(0,.76)],wood,(x,y,0),32)
        for z,r in ((.07,.262),(.25,.303),(.55,.303),(.73,.262)): lathe([(r,z-.022),(r+.012,z),(r,z+.022)],iron,(x,y,0),32)
    barrel(2.75,9.6); barrel(3.35,9.7)
    # ---- wet cobbles, a kerb and flags by the wall
    cm=[]
    for i,c in enumerate(('#8a8884','#76726c','#948a80')):
        s=Surface('cob%d'%i).scanned('rock_surface',.7,c,.25,.8,.008,(.06,.42),(i,i*2,0)); s.dirt('#0c0a08',crease=.8,blotch=.5,reach=.04); cm.append(s.done())
    block(0,6,-.09,16,10,.1,Surface('mire',.08,col='#14110e').done(),0)
    sets=[]
    for i in range(9):
        o=block(0,0,-9,.16,.115,.1,cm[i%3],.032); lumpy(o,.018,.09,2,i); sets.append(o)
    dg=bpy.context.evaluated_depsgraph_get()
    meshes=[D.meshes.new_from_object(o.evaluated_get(dg)) for o in sets]
    for o in sets: D.objects.remove(o)
    y=3.8; j=0
    while y<9.15:
        x=-6.4-(j%2)*.08
        while x<6.4:
            w=rnd(.85,1.2); inst(pick(meshes),(x+.08*w,y,-.055+rnd(-.006,.008)),(rnd(-.05,.05),rnd(-.05,.05),rnd(-.06,.06)),(w,rnd(.95,1.05),1)); x+=.16*w+.012
        y+=.126; j+=1
    x=-6.5
    while x<6.5: lumpy(block(x+.45,9.24,-.02,.89,.13,.14,stone_,.022),.008,.2,3); x+=.9
    x=-6.5
    while x<6.5:
        w=rnd(.6,1.0); lumpy(block(x+w/2,9.66,-.055,w-.012,.69,.14,stone_,.012),.006,.3,3); x+=w
    lamp('AREA',(.3,3.0,4.0),300,'#96a6d0',(6,2.5),(0,10,1.0))
    lamp('AREA',(3.4,8.0,3.6),40,'#a0b0d8',(1,1),(1,9.8,.5)).visible_glossy=False
    lamp('AREA',(-3.2,6.5,2.6),50,'#90a0c8',(1.5,1.5),(-1,10,.8))
    haze(-7,7,8.6,9.98,0,4.2,.022,'#a8b0c4',.35)
    return dict(bloom=.9,vignette=.22,limit=188,gamma=.74)

# ---------------- place 66, Jungle Stone City ----------------
def jungle():
    sky([(0,'#5c7858'),(.3,'#7c9478'),(1,'#a0b8b0')],None,.7)
    def stonem(i,tint,b):
        s=Surface('j%d'%i).scanned('sandstone_cracks' if i%2 else 'rock_surface',1.2,tint,.45,b,.035,(.7,1),(i*.6,i,i*.3))
        s.dirt('#1c2410',blotch=.7,streak=.8,crease=.9,low=.5,reach=.12)
        up=s.n('SeparateXYZ',{'Vector':s.n('NewGeometry',out='Normal')},out='Z')
        mo=s.math('MAXIMUM',s.math('MULTIPLY',s.span(up,.35,.85),s.span(s.noise(4,9),.35,.6)),s.span(s.noise(1.3,11),.55,.63))
        s.col=s.mix(s.col,s.mix(s.rgb('#2c4010'),s.rgb('#5a6a1c'),s.span(s.noise(17,4),.35,.65)),mo); s.height.append((s.math('MULTIPLY',mo,s.noise(60,4)),.012)); return s.done()
    st=[stonem(i,c,b) for i,(c,b) in enumerate((('#c0b498',.95),('#aca28c',.9),('#b4a484',.85),('#a8a490',.95)))]
    def stonebox(x,y,z,w,d,h): return lumpy(block(x,y,z,w-.015,d,h-.014,pick(st),.03,(rnd(-.008,.008),rnd(-.01,.01),rnd(-.012,.012))),.045,.28,4)
    def course(z,h,y,carve=False,gap=None):
        x=-6.8+rnd(-.3,0)
        while x<6.8:
            w=h if carve else rnd(.5,1.15)
            if not (gap and x+w>gap[0] and x<gap[1]): stonebox(x+w/2,y+rnd(-.04,.03),z+h/2,w,.5,h)
            if carve: emblem(x+w/2,y-.285,z+h/2,h*.36,int(x*7)%3)
            x+=w
    def emblem(x,y,z,r,kind):
        m=st[(kind+1)%4]
        def ring(pts,t=.022): rod([(x+u*r,y,z+v*r) for u,v in pts],t,m,2)
        ring([(-1,-1),(1,-1),(1,1),(-1,1),(-1,-1)],.028)
        if kind==0:
            ring([(math.cos(t)*(.75-t*.035),math.sin(t)*(.75-t*.035)) for t in np.linspace(0,17,90)])
        elif kind==1:
            for q in (.7,.4): ring([(0,-q),(q,0),(0,q),(-q,0),(0,-q)])
            lathe([(0,0),(r*.16,0),(r*.1,.04),(0,.05)],m,(x,y+.02,z),14,(math.pi/2,0,0))
        else:
            for v in (-.55,0,.55): ring([(-.75+i*.25,v+(.18 if i%2 else -.18)) for i in range(7)])
    z=0
    for h in (.34,.42,.4): course(z,h,10.25,False,(-.62,.62)); z+=h
    course(z,.44,10.2,True); z+=.44
    course(z,.16,10.1); z+=.16
    for h in (.42,.4): course(z,h,10.95); z+=h
    course(z,.14,10.85); z+=.14
    for h in (.38,.36): course(z,h,11.7); z+=h
    course(z,.13,11.6)
    stonebox(0,10.42,.6,3.2,.3,1.3); emblem(0,10.25,.68,.4,0)
    for x in (-.74,.74):
        for k in range(3): stonebox(x,10.12,.19+k*.385,.3,.55,.385)
    stonebox(0,10.1,1.34,2.0,.55,.34)
    for k in range(3): stonebox(0,9.98-k*.17,.14-k*.05,1.5+k*.2,.34,.1)
    # ---- roots
    bark=mat('root','bark_brown_02',.45,'#9a8a6c',.6,.85,.02,(.7,1),crease=.8,blotch=.6)
    def root(pts,r,n=1):
        P=[Vector(p) for p in pts]
        out=[]; rad=[]
        for i in range(len(P)-1):
            for k in range(8):
                t=k/8; p=P[i].lerp(P[i+1],t); q=(i+t)/(len(P)-1)
                out.append(tuple(p+Vector((nz(p.z*3,p.x*2)*.09,nz(p.x*3,p.z*3)*.04,nz(p.x*2,p.z*2+5)*.06)))); rad.append(r*(1-.72*q)*(1+.18*nz(q*23,r*40)))
        tube(out,rad,bark,4)
    for base,r in (((-2.35,11.5,3.9),.17),((2.7,10.6,2.9),.15),((-4.3,10.7,2.7),.12),((4.4,11.5,3.9),.14)):
        x,y,z=base
        for k in range(4):
            sx=rnd(-.5,.5)+(k-1.5)*.28
            pts=[(x,y+.3,z+.3),(x+sx*.4,y-.25,z),(x+sx*.8,9.98 if z<3 else 10.55,z*.66),(x+sx*1.1,9.93,z*.36),(x+sx*1.5,9.86,.12),(x+sx*2,9.55+rnd(-.2,.2),.0)]
            root(pts,r*rnd(.45,1.0))
        root([(x-.1,y+.5,z+2.2),(x,y+.35,z+1.0),(x,y+.3,z+.2)],r*1.6)
    # ---- leaves: vines, ferns, canopy
    lv=[leafmat('jl%d'%i,a,b,.45,.4) for i,(a,b) in enumerate((('#2a4814','#6c9428'),('#3c5a18','#90ac34'),('#1c3814','#42702a')))]
    spr=[sprig(lv[i%3],16,.17,.09,.16,.4) for i in range(6)]
    big=[sprig(lv[i%3],30,.45,.2,.45,.4) for i in range(5)]
    vine=flat('vine','#4a4420',.8,var=.5)
    for x,y,z0,z1 in [(rnd(-6,6),pick((9.95,10.7,11.45)),0,0) for _ in range(30)]:
        if abs(x)<1.0 and y<10.5: continue
        top={9.95:2.0,10.7:3.0,11.45:3.9}[y]; L=rnd(.5,1.7); pts=[]
        for i in range(12):
            t=i/11; pts.append((x+.1*math.sin(t*5+x),y-.07*t,top-L*t))
        tube(pts,[.012]*12,vine,0)
        for p in pts:
            if K.R.random()<.8: inst(pick(spr),p,(rnd(-.4,.4),rnd(-.4,.4),rnd(0,6)),rnd(.45,.8))
    for _ in range(520):
        x=rnd(-8,8); y=rnd(12.2,16); z=rnd(2.4,7.0)
        if abs(x-.8)<1.3 and z>3.6: continue
        inst(pick(big),(x,y,z),(rnd(-.7,.7),rnd(-.7,.7),rnd(0,6)),rnd(.8,1.5))
    for _ in range(420):
        x=rnd(-12,12); inst(pick(big),(x,rnd(16,19),rnd(0,8)),(rnd(-1,1),rnd(-1,1),rnd(0,6)),rnd(1.4,2.4))
    for x,y in ((-3.6,9.75),(-2.6,9.9),(-1.5,9.95),(1.7,9.9),(2.3,9.7),(3.7,9.85),(5.2,9.5),(-5.2,9.4)):
        V=[]; F=[]
        for k in range(13):
            q=rnd(0,6.28); L=rnd(.5,.9); out=Vector((math.cos(q),math.sin(q),0)); f=lambda t:Vector((0,0,.02))+out*(L*t*.85)+Vector((0,0,L*(1.3*t-1.1*t*t)))
            for t in np.linspace(.12,.97,15):
                for s_ in (-1,1): blade(V,F,f(t),out.cross(Vector((0,0,1)))*s_+out*.6,(0,0,1),.14*(1-t*.7),.035,.2,.2,4,.6)
        K.link(D.objects.new('fern',data(V,F,lv[K.R.randrange(2)]))).location=(x,y,0)
    fog(lv[2],11,22,.45,'#8aa084')
    # ---- mossy slabs
    block(0,6,-.14,18,10,.1,flat('soil','#1c2010',.95,var=.6),0)
    y=3.6
    while y<9.7:
        d=rnd(.6,.95); x=-6.5-rnd(0,.5)
        while x<6.5:
            w=rnd(.6,1.3); lumpy(block(x+w/2,y+d/2,-.07+rnd(-.008,.006),w-.03,d-.03,.14,pick(st),.03,(rnd(-.01,.01),rnd(-.01,.01),rnd(-.03,.03))),.025,.25,4); x+=w
        y+=d
    gm=leafmat('jg','#2a4212','#5c7a20',.3,.6); tf=[tufts(gm,24,.07,.03,.008) for _ in range(3)]
    for _ in range(420):
        x=rnd(-6,6); y=rnd(4.8,9.9)
        if abs(x)>1.5 or y>9.3: inst(pick(tf),(x,y,-.02),(0,0,rnd(0,6)),rnd(.5,1.3))
    fall=[straws(leafmat('jf%d'%i,a,b,.1,.5),3,.14,.06,.08,.2) for i,(a,b) in enumerate((('#5a4418','#9a7c30'),('#3c4a14','#6c7c24')))]
    for _ in range(170):
        x=rnd(-6,6); inst(pick(fall),(x,rnd(5,9.8),.012),(0,0,rnd(0,6)),rnd(.6,1)*(.55 if abs(x)<1.4 else 1))
    sun(4.0,'#ffe8b0',(-.45,.25,-.7),1.5)
    lamp('AREA',(0,4.0,5.0),230,'#b4d0c0',(7,2.5),(0,10.5,.8))
    lamp('AREA',(0,13.0,6.0),260,'#d8f0b0',(5,2),(0,12,1))
    for x,w,a in ((-2.9,.5,.11),(1.45,.35,.13),(2.6,.6,.08),(-.6,.25,.07)):
        beam(((x+.9,4.6),(x+1.25,4.6)),((x-w,0),(x+w,0)),9.4,'#e8f4c0',.5,a)
    return dict(bloom=.6,vignette=.32,limit=188)

# ---------------- place 67, Baroque Palace ----------------
def palace():
    sage=mat('sage','painted_plaster_wall',2.2,'#7e9a80',.15,.95,.004,(.5,.8),blotch=.45,streak=.3,crease=.8)
    sage2=mat('sage2','painted_plaster_wall',2.0,'#64826a',.15,.9,.004,(.45,.75),blotch=.5,crease=.9)
    gs=Surface('gilt',.3,1,'#b89040'); gs.col=gs.mix(gs.col,gs.rgb('#5c4018'),gs.span(gs.noise(11,7),.45,.7)); gs.rough=gs.span(gs.noise(19,5),.35,.7,.2,.5); gs.height.append((gs.noise(90,3),.0015)); gs.dirt('#241604',crease=.9,blotch=.3,reach=.03); gilt=gs.done()
    ivory=flat('ivory','#c8bca0',.4,var=.2,scale=5,crease=.9,blotch=.3)
    block(0,10.1,2.6,14,.2,5.4,sage,0)
    def bead(pts,r=.022): rod(pts,r,gilt,3); rod([(x,y+.012,z) for x,y,z in pts],r*.55,gilt,1)
    def scroll(x,z,sx,sz,r=.13):
        pts=[(x+sx*(r*(1-t/15)*math.cos(t)-r),9.945,z+sz*r*(1-t/15)*math.sin(t)) for t in np.linspace(0,11,60)]
        tube(pts,list(np.linspace(.018,.004,60)),gilt,2)
        for k in range(5):
            a=k*.4; tube([(x-sx*r,9.95,z),(x-sx*r+sx*math.cos(a)*r*1.5,9.945,z+sz*math.sin(a)*r*1.5)],[.016,.002],gilt,2)
    def panel(x0,x1,z0,z1,m=sage2,flour=True):
        block((x0+x1)/2,9.99,(z0+z1)/2,x1-x0,.04,z1-z0,m,.012)
        for d,r in ((0,.024),(.075,.01)):
            bead([(x0+d,9.955,z0+d),(x1-d,9.955,z0+d),(x1-d,9.955,z1-d),(x0+d,9.955,z1-d),(x0+d,9.955,z0+d)],r)
        if flour:
            for x,sx in ((x0+.12,-1),(x1-.12,1)):
                for z,sz in ((z0+.12,1),(z1-.12,-1)): scroll(x+sx*.01,z,sx,sz,.09)
    for x0,x1 in ((-5.9,-4.4),(-4.1,-2.45),(-2.15,-1.02),(1.02,1.75),(3.3,4.7),(5.0,6.4)):
        panel(x0,x1,1.3,3.55); panel(x0,x1,.24,.86,sage2,False)
    for z,h in ((1.05,.12),(3.85,.1)):
        block(0,9.95,z,14,.12,h,ivory,.02)
        for dz in (-h/2,h/2): rod([(-7,9.89,z+dz),(7,9.89,z+dz)],.012,gilt)
    block(0,9.95,.09,14,.14,.18,ivory,.025)
    for k in range(110): x=-6.9+k*.127; lumpy(block(x,9.9,3.98,.07,.08,.09,gilt,.02),.01,.05,2)
    block(0,9.9,4.12,14,.2,.14,ivory,.04)
    # ---- the fireplace
    mar=mat('marble','marble_01',1.3,'#d0c4b8',.55,.8,.002,(.12,.3),crease=.8,low=.3)
    mar2=mat('marble2','marble_01',.8,'#7a4438',.5,.6,.002,(.12,.3),crease=.8)
    block(0,9.9,.58,1.12,.14,1.16,flat('sootbrick','#140e0a',.9,var=.6,scale=14,bump=.01),0)
    for s_ in (-1,1):
        block(s_*.71,9.72,.56,.28,.34,1.12,mar,.03); block(s_*.71,9.53,.56,.16,.05,.86,mar2,.02)
        lathe([(0,0),(.075,.02),(.1,.07),(.075,.12),(0,.13)],gilt,(s_*.71,9.55,1.04),20,(math.pi/2,0,0))
        block(s_*.71,9.7,.07,.32,.4,.14,mar,.02)
    block(0,9.72,1.01,1.14,.3,.24,mar,.03); block(0,9.55,1.01,.66,.04,.12,mar2,.015)
    for z,w,d,h in ((1.16,1.86,.48,.07),(1.215,1.96,.54,.05)): block(0,9.68,z,w,d,h,mar,.022)
    tube([(x,9.56,.89-.06*math.sin(math.pi*(x+.55)/1.1)) for x in np.linspace(-.55,.55,20)],[.02]*20,gilt)
    block(0,9.45,.02,1.9,.66,.05,mar2,.015)
    iron=flat('firedog','#121214',.35,.8,.4,12)
    log=mat('log','bark_brown_02',.3,'#5a4030',.6,.7,.01,(.7,1))
    for y,a in ((9.66,.06),(9.76,-.08)): tube([(-.33,y,.14+a),(.33,y,.14-a)],[.055,.05],log,5)
    for x in (-.4,.4):
        rod([(x,9.5,0),(x,9.55,.14),(x,9.8,.14)],.016,iron); rod([(x,9.55,.14),(x,9.53,.32)],.018,iron); lathe([(0,0),(.035,.03),(0,.07)],gilt,(x,9.53,.31),14)
    for x in (-.16,.02,.2): flame(x,9.73,.13,rnd(.1,.17),.035,0)
    lamp('POINT',(0,9.6,.3),7,'#ff7a2a',.15)
    # ---- the tall mirror above, its frame and crest
    mir=Surface('mirror',.04,1,'#8a9294'); mir.col=mir.mix(mir.col,mir.rgb('#4a4638'),mir.span(mir.noise(5,9),.55,.72)); mir.height.append((mir.noise(1.1,2),.004))
    W,z0,zs=.72,1.3,2.95
    top=[(W*math.cos(a),zs+.55*math.sin(a)) for a in np.linspace(0,math.pi,30)]
    outline=[(W,z0)]+top+[(-W,z0)]
    mesh([(x,9.93,z) for x,z in outline],[tuple(range(len(outline)))],mir.done())
    for d,r,y in ((0,.055,9.9),(.085,.018,9.9),(-.06,.014,9.91)):
        k=1+d/W; bead([(x*k,y,z0-d+(z-z0)*(1+d/2.0)) for x,z in outline+[outline[0]]],r)
    for x in np.linspace(-.42,.42,7): scroll(x,3.55+.1*math.cos(x*3.5),1 if x>0 else -1,1,.09)
    for k in range(9):
        a=.25+k*.33; tube([(0,9.88,3.55),(.3*math.cos(a),9.88,3.55+.3*math.sin(a))],[.035,.004],gilt)
    for x,sx in ((-W,1),(W,-1)): scroll(x,z0+.05,-sx,1,.14); scroll(x,zs,-sx,-1,.12)
    # ---- candles
    wax=Surface('wax',.5,col='#e0d4b8'); wax.put(wax.p,'Subsurface Weight',.6); wax.put(wax.p,'Subsurface Scale',.03); wax=wax.done()
    def candle(x,y,z,h):
        lathe([(0,0),(.022,0),(.02,h),(.008,h+.006),(0,h)],wax,(x,y,z),14)
        rod([(x,y,z+h),(x,y,z+h+.018)],.0025,iron,0); flame(x,y,z+h+.012,.085,.018,4.5)
    def sconce(x):
        lathe([(0,0),(.12,0),(.11,.02),(.06,.04),(0,.045)],gilt,(x,9.95,1.95),24,(math.pi/2,0,0))
        scroll(x+.1,1.8,1,-1,.1); scroll(x-.1,1.8,-1,-1,.1)
        for dx,h in ((-.2,.2),(0,.24),(.2,.2)):
            zc=2.02+(.08 if dx==0 else 0)
            tube([(x,9.9,1.92),(x+dx*.5,9.76,1.84),(x+dx,9.72,1.9),(x+dx,9.72,zc)],[.017,.014,.012,.012],gilt)
            lathe([(0,0),(.035,.012),(.048,.03),(.03,.028),(0,.02)],gilt,(x+dx,9.72,zc-.01),16); candle(x+dx,9.72,zc+.012,h)
    sconce(-1.52); sconce(1.4); sconce(-4.25)
    for x in (-.62,.62):
        lathe([(0,0),(.1,0),(.1,.02),(.045,.05),(.02,.1),(.032,.2),(.018,.34),(.045,.37),(.03,.39),(0,.39)],gilt,(x,9.6,1.24),24); candle(x,9.6,1.62,.24)
    lathe([(0,0),(.09,0),(.07,.04),(.15,.13),(.16,.2),(.09,.3),(.05,.34),(.085,.4),(.06,.4),(0,.36)],flat('vase','#1c3060',.12,var=.4,scale=7,coat=.5),(.26,9.66,1.24),30)
    lathe([(.09,.29),(.1,.3),(.092,.31)],gilt,(.26,9.66,1.24),30)
    # ---- the curtain, drawn back
    vel=mat('velvet','velour_velvet',.5,'#8a2028',.2,1.0,.004,(.75,1),blotch=.3,crease=.8)
    def curtain(cx,half,y):
        nu,nv=120,60; V=[]
        for j in range(nv+1):
            v=j/nv; z=.02+v*3.9; pinch=math.exp(-((z-1.15)/.55)**2)
            for i in range(nu+1):
                u=i/nu*2-1; wd=half*(1-.45*pinch)
                V.append((cx+u*wd+pinch*.2+.012*nz(u*9,z),y+(.11*math.sin(u*19+.7*math.sin(z*1.4+u*3))+.035*math.sin(u*47+z))*(1-.4*pinch),z+.02*nz(u*6,v*4)))
        o=mesh(V,[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)],vel,True)
        tube([(cx+x*half*.62+.2,y-.14,1.15+.07*x*x) for x in np.linspace(-1,1,20)],[.028]*20,gilt,3)
        for k in range(30): rod([(cx-half*.62+.2+rnd(-.04,.04),y-.15+rnd(-.03,.03),1.2),(cx-half*.62+.2+rnd(-.07,.07),y-.15+rnd(-.05,.05),.92)],.006,gilt,0)
    curtain(2.45,.58,9.62); curtain(-5.4,.55,9.62)
    rod([(1.7,9.55,3.95),(3.3,9.55,3.95)],.04,gilt)
    for k in range(9):
        x=1.78+k*.17; tube([(x+t*.085,9.47,3.88-.22*math.sin(math.pi*(t+1)/2)) for t in np.linspace(-1,1,12)],[.05]*12,vel,3)
    # ---- herringbone parquet
    wd=[mat('parq%d'%i,'wood_floor_worn',1.4,c,.6,b,.0015,(.16,.4),(i*.53,i*.21,0),blotch=.5,crease=.6,reach=.01) for i,(c,b) in enumerate((('#b8804c',.85),('#a06c40',.8),('#c89058',.85),('#8c5c38',.8),('#ac784a',.9)))]
    block(0,6,-.07,18,10,.1,flat('gapw','#1c1008',.9),0)
    w,n=.11,5; L=w*n
    bm=[]
    for m in wd:
        o=block(0,0,-9,L-.003,w-.003,.04,m,.0025); bm.append(o.data); D.objects.remove(o)
    rot=Matrix.Rotation(math.radians(45),4,'Z'); g=w
    for i in range(-90,91):
        for j in range(-12,13):
            ox=i*g+j*(L); oy=i*g-j*(L)
            for cx,cy,a in ((ox+L/2,oy+w/2,0),(ox+L+w/2,oy+w-L/2,math.pi/2)):
                p=rot@Vector((cx,cy,0))+Vector((0,7,0))
                if -6.6<p.x<6.6 and 3.4<p.y<9.9:
                    o=inst(pick(bm),(p.x,p.y,-.02+rnd(-.0006,.0006)),(0,0,a+math.radians(45)))
    lamp('AREA',(0,3.2,4.6),230,'#e8dcc8',(6,2.5),(0,10,1.2)).visible_glossy=False
    # the far side of the room, for the mirror to give back
    block(0,-1.5,3,16,.1,7,sage2,0)
    for x in np.arange(-4.5,5,1.5):
        for d in ((-.6,.6),):
            for u in d: rod([(x+u,-1.42,1.2),(x+u,-1.42,3.6)],.03,gilt)
        rod([(x-.6,-1.42,3.6),(x+.6,-1.42,3.6)],.03,gilt); rod([(x-.6,-1.42,1.2),(x+.6,-1.42,1.2)],.03,gilt)
    for x in (-2.2,-.4,.9,2.4): flame(x,-1.3,2.2+.3*math.sin(x*2),.16,.03,4)
    lamp('AREA',(0,1.0,3.5),35,'#ffd8a0',(3,1),(0,-1.5,2))
    lamp('AREA',(-3.8,7.0,3.6),45,'#ffd8a8',(1.2,1),(-1,10,1))
    lamp('AREA',(3.6,6.8,3.4),35,'#c8d4f0',(1.2,1),(1,9,.6))
    return dict(bloom=.7,vignette=.22,limit=188,gamma=.76)

_grade=K.grade
def graded(png,out,gamma=1.0,**fx):
    """The kit's grade, after opening the shadows where the figure has to read."""
    if gamma!=1.0:
        lut=[round(255*(i/255)**gamma) for i in range(256)]
        png2=os.path.join(tempfile.mkdtemp(prefix='era-'),'g.png'); Image.open(png).convert('RGB').point(lut*3).save(png2); png=png2
    _grade(png,out,**fx)
K.grade=graded

PLACES={64:(lagoon,0.3),62:(castle,0.75),63:(townhouse,1.25),65:(courtyard,1.1),68:(street,1.25),66:(jungle,0.5),67:(palace,0.75)}
K.PLACES.update(PLACES)

if __name__=='__main__':
    import argparse, time
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=PLACES); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=2); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 160),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
