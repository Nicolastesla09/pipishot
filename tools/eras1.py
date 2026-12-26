"""Places of old times, 55 to 61, on the kit of realrooms.py. Same command line:

    REAL_TEX=/path/to/textures python tools/eras1.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as K
from realrooms import D, bpy, bmesh, Vector, Surface, lin, mesh, block, prism, run, rod, lathe, copy, link, lamp, haze, emitter
from mathutils import noise as N, Matrix
import numpy as np

rnd=K.rnd
def pick(a): return K.R.choice(a)
def V3(*a): return Vector(a)
def fbm(p,s=1.0,o=4): return N.fractal(Vector(p)*s,1.0,2.0,o)

# ---------------- materials ----------------
def scanned(name,tex,size,tint='#ffffff',keep=1,bright=1,bump=.01,rough=None,shift=(0,0,0),**dirt):
    s=Surface(name).scanned(tex,size,tint,keep,bright,bump,rough,shift)
    if dirt: s.dirt(**dirt)
    return s.done()
def mottled(name,cols,scale,rough=.7,bump=.003,bscale=18,spec=None,**dirt):
    """Two or three colours in patches, with a grain: skin, leaves, bone."""
    s=Surface(name,rough,col=cols[0],spec=spec)
    for i,c in enumerate(cols[1:]): s.col=s.mix(s.col,s.rgb(c),s.span(s.noise(scale*(1+i*1.7),5,shift=(i*7,3,1)),.42,.62))
    s.height.append((s.noise(bscale,4),bump))
    if dirt: s.dirt(**dirt)
    return s.done()
def fog(mats,col,start,length,most=1.0,strength=1.0):
    """Air between: a material turns toward the colour of the air the farther back it is."""
    for m in mats:
        nt=m.node_tree; out=nt.nodes['Material Output']; src=out.inputs['Surface'].links[0].from_socket
        def math_(op,a,b=None,clamp=False):
            n=nt.nodes.new('ShaderNodeMath'); n.operation=op; n.use_clamp=clamp
            for i,v in enumerate((a,b)):
                if v is None: continue
                if hasattr(v,'is_output'): nt.links.new(v,n.inputs[i])
                else: n.inputs[i].default_value=v
            return n.outputs[0]
        g=nt.nodes.new('ShaderNodeNewGeometry'); x=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],x.inputs[0])
        d=math_('MAXIMUM',math_('SUBTRACT',x.outputs['Y'],start),0)
        f=math_('MULTIPLY',math_('SUBTRACT',1,math_('EXPONENT',math_('MULTIPLY',d,-1/length))),most,True)
        e=nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value=lin(col); e.inputs['Strength'].default_value=strength
        mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(f,mx.inputs[0]); nt.links.new(src,mx.inputs[1]); nt.links.new(e.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs['Surface'])
def sky(stops,strength=1.0,cloud=None,amount=.5,glow=None):
    """A sky by the height of the look: stops of (z of the direction, colour), clouds, a glow round a low sun."""
    w=bpy.context.scene.world; nt=w.node_tree; bg=nt.nodes['Background']
    def n(kind,**p):
        node=nt.nodes.new(kind)
        for k,v in p.items(): setattr(node,k,v)
        return node
    tc=n('ShaderNodeTexCoord'); x=n('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],x.inputs[0])
    r=n('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for el,(p,c) in zip(e,stops): el.position=p; el.color=lin(c)
    nt.links.new(x.outputs['Z'],r.inputs[0]); col=r.outputs[0]
    def mixc(a,b,f):
        m=n('ShaderNodeMix',data_type='RGBA'); nt.links.new(f,m.inputs[0]); nt.links.new(a,m.inputs[6]); m.inputs[7].default_value=lin(b); return m.outputs[2]
    def span(v,a,b,c=0,d=1):
        m=n('ShaderNodeMapRange')
        for i,q in enumerate((v,a,b,c,d)):
            if hasattr(q,'is_output'): nt.links.new(q,m.inputs[i])
            else: m.inputs[i].default_value=q
        return m.outputs[0]
    if cloud:
        mp=n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,4.5); nt.links.new(tc.outputs['Generated'],mp.inputs[0])
        t=n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=3.2; t.inputs['Detail'].default_value=8; t.inputs['Roughness'].default_value=.65; nt.links.new(mp.outputs[0],t.inputs['Vector'])
        col=mixc(col,cloud,span(t.outputs[0],.48,.72,0,amount))
    if glow:
        d,c,power,most=glow; dot=n('ShaderNodeVectorMath',operation='DOT_PRODUCT'); nt.links.new(tc.outputs['Generated'],dot.inputs[0]); dot.inputs[1].default_value=Vector(d).normalized()
        pw=n('ShaderNodeMath',operation='POWER',use_clamp=True); nt.links.new(dot.outputs['Value'],pw.inputs[0]); pw.inputs[1].default_value=power
        col=mixc(col,c,span(pw.outputs[0],0,1,0,most))
    nt.links.new(col,bg.inputs[0]); bg.inputs[1].default_value=strength
def sun(d,power,col,angle=2.0):
    """A sun that shines from the direction d."""
    o=lamp('SUN',(0,0,8),power,col,0); o.data.angle=math.radians(angle); o.rotation_euler=Vector(d).to_track_quat('Z','Y').to_euler(); return o

# ---------------- shapes ----------------
class Soup:
    def __init__(s): s.V=[]; s.F=[]; s.I=[]
    def add(s,v,f,i=0):
        n=len(s.V); s.V+=v; s.F+=[tuple(n+j for j in q) for q in f]; s.I+=[i]*len(f)
    def make(s,mats,smooth=True,name='soup'):
        me=D.meshes.new(name); me.from_pydata(s.V,[],s.F); me.update()
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index',s.I)
        if smooth: me.shade_smooth()
        return link(D.objects.new(name,me))
def template(o):
    """The mesh of an object, the object itself put away; copy_at() sets copies of it down."""
    me=o.data; D.objects.remove(o); return me
def place(me,loc,rot=(0,0,0),s=1):
    c=link(D.objects.new('i',me)); c.location=loc; c.rotation_euler=rot
    c.scale=(s,s,s) if not hasattr(s,'__len__') else s; return c
def blade(S,pts,widths,side,fold=.35,thick=.004,mi=0):
    """A leaf: a midrib, a width at each point, folded along the middle, two faces apart."""
    n=len(pts); side=Vector(side); v=[]
    for layer in(0,1):
        for i in range(n):
            p=Vector(pts[i]); t=(Vector(pts[min(i+1,n-1)])-Vector(pts[max(i-1,0)])).normalized()
            a=(side-t*side.dot(t)).normalized(); up=a.cross(t).normalized()
            if up.z<0: up=-up
            w=widths[i]/2; off=up*(-thick if layer else 0)*(1 if 0<i<n-1 else .2)
            v+=[p-a*w+up*w*fold+off,p+off,p+a*w+up*w*fold+off]
    f=[]
    for layer in(0,1):
        b=layer*3*n
        for i in range(n-1):
            for j in(0,1):
                q=(b+i*3+j,b+i*3+j+1,b+(i+1)*3+j+1,b+(i+1)*3+j)
                f.append(q[::-1] if layer else q)
    for i in range(n-1):
        for j in(0,2): f.append((i*3+j,(i+1)*3+j,3*n+(i+1)*3+j,3*n+i*3+j))
    S.add(v,f,mi)
def arch(p0,d,length,droop,n=8):
    """Points of a stalk leaving p0 along d and bending down under its own weight."""
    p=Vector(p0); d=Vector(d).normalized(); pts=[p.copy()]; step=length/n
    for i in range(n):
        d=(d+Vector((0,0,-droop*(i+1)/n*2/n*3))).normalized(); p=p+d*step; pts.append(p.copy())
    return pts
def tube(S,pts,radii,n=10,mi=0,rough=0,nscale=6,cap=True):
    pts=[Vector(p) for p in pts]; m=len(pts); v=[]; ref=Vector((1,0,0))
    for i,p in enumerate(pts):
        t=(pts[min(i+1,m-1)]-pts[max(i-1,0)]).normalized()
        a=ref-t*ref.dot(t)
        if a.length<.2: a=Vector((0,1,0))-t*t.y
        a.normalize(); ref=a; b=t.cross(a)
        r=radii[i] if hasattr(radii,'__len__') else radii
        for k in range(n):
            an=2*math.pi*k/n; q=p+(a*math.cos(an)+b*math.sin(an))*r
            if rough: q=p+(q-p)*(1+rough*fbm(q,nscale))
            v.append(q)
    f=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(m-1) for k in range(n)]
    if cap: f+=[tuple(range(n))[::-1],tuple((m-1)*n+k for k in range(n))]
    S.add(v,f,mi)
def frond(m,length=1.2,droop=.45,pairs=18,leaf=.3,wide=.05,lift=.7,stem=None,seed=0):
    """A fern or palm frond rising from the origin along +x: a stalk and leaflets on both sides."""
    S=Soup(); pts=arch((0,0,0),(1,0,lift),length,droop,pairs+2)
    tube(S,pts,[length*.009*(1-i/len(pts))+.0015 for i in range(len(pts))],5,1)
    for i in range(1,len(pts)-1):
        t=(pts[i+1]-pts[i-1]).normalized(); k=i/(len(pts)-1); ln=leaf*(math.sin(math.pi*min(.96,k*.85+.1)))*rnd(.85,1.15)
        for sd in(-1,1):
            d=(Vector((0,sd,rnd(-.1,.15)))+t*rnd(.45,.8)).normalized()
            q=arch(pts[i],d,ln,rnd(.2,.55),5)
            blade(S,q,[wide*w for w in(.25,.9,1,.8,.5,.04)],t,rnd(.15,.45),.002,0)
    return template(S.make([m,stem or m]))
def crown(meshes,at,n,s=1.0,rise=(-.25,.5)):
    """Fronds set round a head."""
    for i in range(n):
        a=2*math.pi*i/n+rnd(-.3,.3); place(pick(meshes),at,(rnd(-.15,.15),-rnd(*rise),a),s*rnd(.8,1.15))
def clump(m,n=40,length=.7,wide=.035,spread=.12,droop=.6,seed=0):
    """A tuft of long blades: reed, sedge, grass."""
    S=Soup()
    for i in range(n):
        a=rnd(0,6.3); r=spread*math.sqrt(rnd(0,1)); p=(r*math.cos(a),r*math.sin(a),0)
        d=(math.cos(a)*rnd(.05,.5),math.sin(a)*rnd(.05,.5),1); ln=length*rnd(.5,1.15)
        blade(S,arch(p,d,ln,droop*rnd(.2,1.2),7),[wide*w*rnd(.8,1.2) for w in(.7,1,1,.85,.7,.5,.3,.03)],(-math.sin(a),math.cos(a),0),.4,.0015)
    return template(S.make([m]))
def ground(x0,x1,y0,y1,nx,ny,fz,m,ygain=1.0):
    """A floor as a grid with its own relief; rows closer together near the lens."""
    xs=np.linspace(x0,x1,nx); ys=y0+(y1-y0)*np.linspace(0,1,ny)**ygain
    v=[(float(x),float(y),fz(float(x),float(y))) for y in ys for x in xs]
    f=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
    return mesh(v,f,m,True,name='ground')
def rock(loc,size,m,rough=.35,sub=4,scale=1.6,flat=0,seed=0,smooth=False):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    off=Vector((rnd(0,50),rnd(0,50),rnd(0,50)))
    for v in bm.verts:
        d=v.co.copy(); k=1+rough*N.fractal(d*scale+off,.8,2.1,5)
        v.co=Vector((d.x*size[0]*k,d.y*size[1]*k,max(d.z,-flat if flat else -9)*size[2]*k))
    me=D.meshes.new('r'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    if smooth: me.shade_smooth()
    o=link(D.objects.new('r',me)); o.location=loc; return o
def skin(S,m,voxel=.04,smooth=4,relief=0,rsize=.08,loc=(0,0,0),rot=(0,0,0),s=1):
    """Overlapping tubes and lumps grown together into one hide."""
    o=S.make([m])
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=voxel; r.use_smooth_shade=True
    if smooth: q=o.modifiers.new('s','SMOOTH'); q.iterations=smooth; q.factor=.6
    if relief:
        t=D.textures.new('t','CLOUDS'); t.noise_scale=rsize; t.noise_depth=3
        d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=relief; d.mid_level=.5
    o.location=loc; o.rotation_euler=rot; o.scale=(s,s,s); return o
def ball(S,c,r,n=14,mi=0):
    """An egg of radii r=(x,y,z) at c."""
    r=(r,r,r) if not hasattr(r,'__len__') else r
    v=[(c[0]+r[0]*math.sin(a)*math.cos(b),c[1]+r[1]*math.sin(a)*math.sin(b),c[2]-r[2]*math.cos(a)) for a in np.linspace(0,math.pi,n) for b in np.linspace(0,2*math.pi,n*2,endpoint=False)]
    k=n*2
    S.add(v,[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)],mi)
def jar(m,x,y,z,h,w,neck=.55,band=None,lean=0):
    """A clay jar, turned: foot, belly, neck and a rolled lip."""
    prof=[(0,0),(w*.45,0),(w*.62,h*.06),(w*.98,h*.3),(w,h*.45),(w*.86,h*.64),(w*neck,h*.78),(w*neck*.82,h*.86),(w*neck*.85,h*.94),(w*neck*1.1,h*.98),(w*neck*1.08,h),(w*neck*.8,h),(w*neck*.72,h*.9),(0,h*.86)]
    o=lathe(prof,m,(x,y,z),48,(lean,0,rnd(0,6)))
    if band:
        for zz,r in((.6,.91),(.66,.82)): lathe([(w*r,h*zz-.012),(w*r+.008,h*zz),(w*r,h*zz+.012)],band,(x,y,z),48,(lean,0,0))
    return o
def pebbles(me_list,n,x0,x1,y0,y1,fz,s0,s1,near=1.6):
    for _ in range(n):
        x=rnd(x0,x1); y=y0+(y1-y0)*rnd(0,1)**near; s=rnd(s0,s1)
        place(pick(me_list),(x,y,fz(x,y)+s*.1),(rnd(0,6),rnd(0,6),rnd(0,6)),(s*rnd(.7,1.4),s*rnd(.7,1.4),s*rnd(.4,.8)))
def smooth_step(a,b,v):
    t=min(1,max(0,(v-a)/(b-a))); return t*t*(3-2*t)

# ---------------- 58, Mud-Brick River House ----------------
def river_house():
    sky([(-.02,'#4c4a34'),(.015,'#b98a58'),(.07,'#9a8a76'),(.3,'#3c5070'),(1,'#1c2c4c')],1.0,'#c79a78',.5)
    wash=Surface('limewash').scanned('clay_plaster',2.2,'#c9a372',.45,1.15,.008,rough=(.8,1)).dirt('#3a2615',blotch=.55,streak=.7,low=.65,crease=.8,reach=.25).done()
    inner=scanned('reveal','clay_plaster',1.6,'#8d6a48',.5,.9,.012,(.8,1),blotch=.7,low=.8,crease=.8,reach=.25)
    bricks=[scanned('brick%d'%i,'brown_mud_dry',.9,c,.5,1.25,.012,(.85,1),(i*1.3,0,i),crease=.9,blotch=.4,reach=.03) for i,c in enumerate(('#b08a62','#9c764e','#c09a6c'))]
    mortar=scanned('mortar','brown_mud_dry',1.2,'#6a5038',.4,.8,.02,(.9,1),crease=.9)
    earth=Surface('earth').scanned('brown_mud_dry',2.4,'#94745a',.6,.75,.02,rough=(.75,1)).dirt('#2a1b10',blotch=.7,crease=.6).done()
    timber=scanned('timber','weathered_brown_planks',1.4,'#8a6442',.7,.75,.012,(.55,.95),blotch=.6,crease=.9)
    log=scanned('log','bark_brown_02',.8,'#8a7058',.6,.9,.015,(.7,1),crease=.8)
    reedm=mottled('reed',['#8a7a44','#a8904e','#5c5a2e'],6,.6,.001)
    straw=mottled('straw',['#9a7a40','#b89550','#6a4e28'],9,.75,.002,crease=.6)
    mat1=mottled('mat1',['#705a34','#86703f','#544224'],7,.8,.003,40,crease=.7,blotch=.5)
    mat2=mottled('mat2',['#46311c','#584026'],7,.8,.003,40,crease=.7)
    clay=scanned('clay','clay_floor_001',.7,'#c07a50',.55,1.05,.004,(.55,.85),blotch=.55,crease=.8,low=.4)
    clay2=scanned('clay2','clay_floor_001',.9,'#c9a076',.4,1.0,.004,(.6,.9),(2,1,0),blotch=.7,crease=.8)
    dark=mottled('band',['#3c2418','#4a2c1a'],9,.6,.001,blotch=.4)
    def paint(n,c): return Surface(n,.75,col=c).dirt('#8a6c48',blotch=.75,streak=.35).done()
    cream,teal,ochre,red,blue=(paint(n,c) for n,c in(('cream','#c2a877'),('teal','#3c6a58'),('ochre','#a87428'),('red','#8a3a22'),('blue','#2c4a62')))
    green=mottled('frond',['#4c6a26','#6a7e30','#34501e'],5,.55,.001); dry=mottled('dryfrond',['#8a6a34','#6a4a24'],5,.7,.001)
    trunk=scanned('palm','palm_tree_bark',.9,'#9a8468',.7,1,.03,(.7,1),crease=.8)
    bank=mottled('bank',['#465226','#5a5a2a','#3a3a20'],.8,.9,.03,7)
    water=Surface('river',.06,col='#232c22'); water.height.append((water.noise(3.5,3,(.45,2.2,1)),.012)); water=water.done()
    # ---- wall with a doorway, a window and a niche; plaster fallen away here and there
    Y=10.0; DW=.92; DH=2.85
    holes=[(-4.35,.95,.55,.75),(3.0,1.45,.62,.62)]   # x0, z0, width, height
    def open_(x,z):
        if abs(x)<DW and z<DH: return True
        return any(a<x<a+w and b<z<b+h for a,b,w,h in holes)
    worn=[(-2.35,2.35,.62,.36),(1.75,.62,.55,.33),(4.6,2.6,.8,.55),(-3.5,.35,.6,.3),(-1.25,3.9,.4,.22),(5.1,.5,.5,.3),(-5.0,3.1,.7,.5)]
    def fallen(x,z): return any(math.hypot((x-a)/w,(z-b)/h)<1+.55*fbm((x,z,a),3.1) for a,b,w,h in worn)
    step=.025; nx=int(13.6/step); nz=int(4.6/step)
    v=[]; idx={}; f=[]
    def pt(i,j):
        if (i,j) not in idx:
            x=-6.8+i*step; z=j*step; idx[i,j]=len(v); v.append((x,Y+.016*fbm((x,z,0),1.3)+.006*fbm((x,z,4),7),z))
        return idx[i,j]
    for j in range(nz):
        for i in range(nx):
            x=-6.8+(i+.5)*step; z=(j+.5)*step
            if open_(x,z) or fallen(x,z): continue
            f.append((pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)))
    edge={}
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]): k=(min(a,b),max(a,b)); edge[k]=edge.get(k,0)+1
    def depth(x,z): return min(math.hypot((x-a)/w,(z-b)/h)-1-.55*fbm((x,z,a),3.1) for a,b,w,h in worn)
    for i in {i for k,n in edge.items() if n==1 for i in k}:
        x,y,z=v[i]
        if abs(depth(x,z))>.3 or open_(x,z) or abs(abs(x)-DW)<.05: continue
        for _ in range(3):
            d=depth(x,z); gx=(depth(x+.005,z)-d)/.005; gz=(depth(x,z+.005)-d)/.005; g=gx*gx+gz*gz+1e-6
            mx,mz=-d*gx/g,-d*gz/g; l=math.hypot(mx,mz); c=min(1,.022/(l+1e-6)); x+=mx*c; z+=mz*c
        v[i]=(x+.014*fbm((x,z,9),24,3),y+.008,z+.014*fbm((x,z,13),24,3))
    o=mesh(v,f,wash,True); sol=o.modifiers.new('t','SOLIDIFY'); sol.thickness=.025; sol.offset=-1 if o.data.polygons[0].normal.y<0 else 1
    bh=.11
    for j in range(int(4.6/bh)):
        z=(j+.5)*bh; x=-6.9+(j%2)*.17
        while x<6.9:
            w=.34
            if any(math.hypot((x-a)/(c+.3),(z-b)/(d+.15))<1.35 for a,b,c,d in worn) and not open_(x,z) and not open_(x-.15,z) and not open_(x+.15,z):
                block(x,Y+.085+rnd(-.008,.008),z+rnd(-.004,.004),w-.018-rnd(0,.02),.09,bh-.018,pick(bricks),.012,(rnd(-.03,.03),rnd(-.012,.012),rnd(-.03,.03)))
            x+=w
    for a,b,c,d in((-6.8,-4.35,0,4.6),(-4.35,-3.8,0,.95),(-4.35,-3.8,1.7,4.6),(-3.8,-DW,0,4.6),(-DW,DW,DH,4.6),(DW,3.0,0,4.6),(3.0,3.62,0,1.45),(3.0,3.62,2.07,4.6),(3.62,6.8,0,4.6)):
        block((a+b)/2,Y+.3,(c+d)/2,b-a,.32,d-c,mortar,0)
    # the thickness of the wall in the openings
    def lining(x0,x1,z0,z1,d=.55):
        for x,s in((x0,1),(x1,-1)): block(x-s*.04,Y+d/2,(z0+z1)/2,.08,d,z1-z0+.02,inner,.02)
        block((x0+x1)/2,Y+d/2,z1+.04,x1-x0,d,.08,inner,.02)
        if z0>0: block((x0+x1)/2,Y+d/2,z0-.04,x1-x0+.1,d+.1,.08,inner,.02)
    lining(-DW,DW,0,DH); lining(-4.35,-3.8,.95,1.7,.4)
    block(3.31,Y+.42,1.76,.66,.06,.66,inner,0); lining(3.0,3.62,1.45,2.07,.4)
    # ---- door frame, lintel, sill, reed blind rolled up
    for x in(-DW-.03,DW+.03): block(x,Y-.03,DH/2,.13,.16,DH,timber,.02)
    block(0,Y-.06,DH+.07,2.35,.2,.17,timber,.025)
    block(0,Y+.05,.035,2*DW,.6,.09,timber,.02)
    for k in range(26):
        a=k*.45; rod([(x,Y-.1+.075*math.cos(a)+rnd(-.004,.004),DH-.13+.075*math.sin(a)+rnd(-.004,.004)) for x in(-DW+.04,-.3,.3,DW-.04)],.011,reedm,1)
    for x in(-.6,.6): rod([(x,Y-.02,DH),(x,Y-.19,DH-.12),(x,Y-.11,DH-.23),(x,Y-.03,DH-.14)],.008,dark,1)
    for x in np.arange(-4.3,-3.8,.085): rod([(x,Y+.1,.95),(x+rnd(-.01,.01),Y+.1,1.7)],.016,reedm,1)
    for z in(1.15,1.5): rod([(-4.35,Y+.07,z),(-3.8,Y+.07,z)],.012,straw,1)
    # ---- painted bands: an invented flower of pointed leaves, bud between
    def flat(pts,m,y=Y-.026): prism(pts,y,y+.012,m,0)
    def band(x0,x1,z0,z1,m,y=Y-.02):
        x=x0
        while x<x1:
            b=min(x1,x+rnd(.5,1.1)); flat([(x,z0+rnd(-.004,.004)),(b,z0+rnd(-.004,.004)),(b,z1+rnd(-.004,.004)),(x,z1+rnd(-.004,.004))],m,y); x=b
    def petal(cx,cz,a,l,w,m,y):
        c,s=math.cos(a),math.sin(a)
        flat([(cx+u*c-t*s,cz+u*s+t*c) for u,t in [(0,0),(l*.3,w/2),(l*.65,w*.42),(l,0),(l*.65,-w*.42),(l*.3,-w/2)]],m,y)
    FZ=3.17
    band(-6.8,6.8,FZ,FZ+.44,cream)
    for z0,z1,m in((FZ-.055,FZ-.012,red),(FZ-.012,FZ+.015,dark),(FZ+.425,FZ+.452,dark),(FZ+.452,FZ+.5,blue)): band(-6.8,6.8,z0,z1,m,Y-.028)
    k=0
    for x in np.arange(-6.6,6.7,.44):
        y=Y-.031-(k%2)*.001
        petal(x,FZ+.07,math.pi/2,.31,.085,teal,y-.002)
        for d,l,m in((.52,.29,blue),(1.0,.23,teal)):
            for sd in(-1,1): petal(x+sd*.015,FZ+.07,math.pi/2+sd*d,l,.07,m,y)
        petal(x,FZ+.045,math.pi/2,.15,.11,ochre,y-.004)
        band(x-.06,x+.06,FZ+.035,FZ+.065,red,y-.006)
        petal(x+.22,FZ+.06,math.pi/2,.2,.09,red,y); petal(x+.22,FZ+.05,math.pi/2,.09,.05,ochre,y-.003)
        k+=1
    for a,b in((-6.8,-4.37),(-3.78,-DW-.12),(DW+.12,6.8)):
        band(a,b,0,.82,red); band(a,b,.82,.87,dark,Y-.026); band(a,b,.9,.94,ochre,Y-.024)
    # ---- roof: poles with their ends out, reed matting between
    block(0,Y+.1,4.78,14,.2,.5,inner,0)
    for x in np.arange(-6.5,6.6,.82):
        S=Soup(); tube(S,[(x+rnd(-.02,.02),y,4.3+rnd(-.02,.02)) for y in np.linspace(Y+.05,5.2,8)],[rnd(.085,.1) for _ in range(8)],14,0,.12,5); S.make([log])
    rod([(-7,Y-.2,4.17),(7,Y-.2,4.17)],.075,log,2)
    block(0,7,4.5,14,6.4,.06,mortar,0)
    for y in np.arange(5.6,Y,.075): rod([(-7,y,4.43+rnd(-.008,.008)),(0,y+rnd(-.02,.02),4.42),(7,y,4.43)],.032,straw,1)
    # ---- outside: a step of bank, the river, the far bank with palms
    ground(-14,14,10.3,13.4,90,30,lambda x,y:-.02-.5*smooth_step(11.6,13.2,y)+.04*fbm((x,y,0),1.5),earth)
    mesh([(-60,11.5,-.3),(60,11.5,-.3),(60,70,-.3),(-60,70,-.3)],[(0,1,2,3)],water)
    ground(-60,60,44,80,160,30,lambda x,y:-.35+1.2*smooth_step(44,56,y)+.7*fbm((x,y,0),.09),bank)
    reeds=[clump(reedm,70,1.0,.03,.22,.35) for _ in range(3)]; low=[clump(green,45,.6,.035,.18,.6) for _ in range(2)]
    for x in np.linspace(-2.6,2.6,30):
        if abs(x)>.55: place(pick(reeds),(x+rnd(-.1,.1),rnd(11.3,12.4),-.25),(0,0,rnd(0,6)),rnd(.5,1.0))
    for _ in range(330):
        x=rnd(-25,25); place(pick(low+reeds),(x,rnd(44.5,49),-.1),(0,0,rnd(0,6)),rnd(1.0,2.3))
    fr=[frond(green,2.6,.9,26,.75,.09,rnd(.5,1.0),dry) for _ in range(3)]+[frond(dry,2.2,1.3,22,.6,.08,.1,dry)]
    def palm(x,y,h,lean):
        S=Soup(); n=int(h/.16)
        pts=[(x+lean*(i/n)**2,y,h*i/n-.2) for i in range(n+1)]
        tube(S,pts,[(.19-.07*i/n)*(1.12 if i%2 else .9) for i in range(n+1)],12,0,.12,4); S.make([trunk],False)
        top=(x+lean,y,h-.15); crown(fr[:3],top,15,1.0,(-.35,.9)); crown(fr[3:],top,4,.9,(-1.2,-.6))
    for x,y,h,l in((-2.0,27,3.9,.5),(2.6,35,5.0,-.7),(-.3,50,4.6,.3),(5.5,52,6.0,.6),(-7,48,5.5,-.5),(9,58,5,.4),(-11,55,6,.3),(1.6,62,5.2,-.3),(-4.5,60,4.4,.2)): palm(x,y,h,l)
    for x in np.linspace(-.9,.9,3): pass
    fog([green,dry,trunk,bank,reedm],'#9a8a74',18,90,.75)
    # ---- floor: packed earth, woven mats, straw and grit
    def fz(x,y): return .012*fbm((x,y,0),1.1)+.004*fbm((x,y,3),6)
    ground(-7,7,4.2,10.0,420,220,fz,earth)
    def matting(cx,cy,w,d,a):
        M=Matrix.Rotation(a,3,'Z'); s=.075
        for i in range(int(w/s)):
            for j in range(int(d/s)):
                over=(i//2+j//2)%2
                p=M@Vector(((i+.5)*s-w/2,(j+.5)*s-d/2,0)); x,y=cx+p.x,cy+p.y
                block(x,y,fz(x,y)+.012+over*.003,s*(.93 if over else 1.02),s*(1.02 if over else .93),.011,mat1 if (j//2)%7!=1 else mat2,.004,(rnd(-.04,.04),rnd(-.04,.04),a+rnd(-.02,.02)))
        for side in(-1,1):
            for k in range(int(d/.035)):
                p=M@Vector((side*w/2,k*.035-d/2,0)); q=M@Vector((side*(w/2+rnd(.05,.1)),k*.035-d/2+rnd(-.02,.02),0))
                rod([(cx+p.x,cy+p.y,.018),(cx+q.x,cy+q.y,.008)],.004,straw,1,False)
    matting(-2.75,8.3,1.9,1.7,.1); matting(2.85,8.5,1.8,1.5,-.14); matting(.1,6.3,2.6,1.9,.04)
    grit=[K.stone(bricks[i%3],1,.4) for i in range(6)]
    pebbles(grit,900,-6,6,4.3,9.9,fz,.008,.026,1.0); pebbles(grit,260,-6,6,9.6,9.98,fz,.012,.05,1)
    for _ in range(500):
        x,y=rnd(-6,6),rnd(5,9.95); a=rnd(0,3.2); l=rnd(.04,.13)
        rod([(x,y,fz(x,y)+.006),(x+l*math.cos(a),y+l*math.sin(a),fz(x,y)+.012)],.0028,straw,1,False)
    # ---- jars, a basket, hanging herbs, a lamp in the niche
    jar(clay,-1.45,9.55,0,1.05,.3,.5,dark); jar(clay2,-2.1,9.65,0,.72,.27,.62); jar(clay,-1.85,9.15,0,.4,.2,.7,cream)
    jar(clay2,1.42,9.5,0,.9,.33,.55,red); jar(clay,2.1,9.7,0,1.15,.24,.45,dark); jar(clay2,3.9,9.45,0,.55,.3,.75)
    jar(clay,-5.0,9.55,0,.9,.36,.6,cream); jar(clay2,4.6,9.6,0,.8,.28,.55,dark)
    for x,z,h,w,m in((3.14,1.45,.34,.09,clay),(3.45,1.45,.22,.11,clay2)): jar(m,x,Y+.2,z,h,w,.6,dark)
    block(-3.2,9.82,1.5,.95,.34,.06,timber,.012)
    for x in(-3.55,-2.85): block(x,9.9,1.38,.07,.2,.2,timber,.012)
    for x,h,w,m in((-3.48,.3,.11,clay),(-3.14,.2,.13,clay2),(-2.87,.38,.08,clay)): jar(m,x,9.8,1.53,h,w,.65,dark)
    herb=clump(dry,90,.45,.028,.035,.25); herb2=clump(mottled('sage',['#5a6238','#6e7040'],9,.8,.001),90,.4,.03,.04,.25)
    for x,m,z in((2.0,herb,2.75),(2.3,herb2,2.65),(-1.75,herb2,2.72)):
        rod([(x,9.93,z+.28),(x,9.9,z)],.005,straw,1); place(m,(x,9.86,z),(math.pi,0,rnd(0,6)),1)
    rod([(1.65,9.93,3.03),(2.6,9.93,3.03)],.02,timber,2)
    bask=Soup()
    for i in range(16): tube(bask,[((.27+.05*math.sin(i*.19))*math.cos(a)*(1+.02*math.sin(a*19+i*3.1)),(.27+.05*math.sin(i*.19))*math.sin(a)*(1+.02*math.sin(a*19+i*3.1)),.02+i*.026) for a in np.linspace(0,6.283,60)],.016,6)
    place(template(bask.make([straw])),(-3.55,9.2,0))
    lathe([(0,0),(.05,0),(.09,.03),(.085,.05),(.02,.05)],clay,(3.3,9.98,1.45),24)
    # ---- light: low evening sun from high on the left, the glow of the river, a little fill
    lamp('AREA',(-4.6,6.4,3.9),230,'#ffd4a0',(1.4,1.4),(.8,10,.6))
    sun((.55,.75,.35),2.2,'#ffc686',2)
    lamp('AREA',(0,9.85,3.9),6,'#ffcf9a',(3.5,.2),(0,10,2.6))
    lamp('AREA',(0,10.9,2.0),34,'#c4c8d4',(1.6,2.0),(0,8,.6))
    lamp('AREA',(3.5,4.5,3.4),70,'#a8b4cc',(2.5,2),(0,10,1.2))
    lamp('POINT',(3.3,9.9,1.56),2,'#ff9a48',.03); lathe([(0,0),(.012,.02),(.006,.05),(0,.075)],emitter('#ffb056',14),(3.3,9.9,1.51),12)
    return dict(bloom=.45,vignette=.34,limit=188)

def mist(y,z0,z1,col,most,x=40,strength=1.0,scale=.12):
    """A sheet of low mist: thick at its foot, ragged above, clear at the top."""
    m=Surface('mist',1,col='#000000',spec=0); z=m.n('SeparateXYZ',{'Vector':m.pos()},out='Z')
    f=m.math('MULTIPLY',m.span(z,z0,z1,1,0),m.span(m.noise(scale,5,(1,1,3),(y,0,0)),.38,.66)); f=m.math('MULTIPLY',f,most)
    m.put(m.p,'Alpha',f); m.put(m.p,'Emission Color',lin(col)); m.put(m.p,'Emission Strength',strength)
    o=mesh([(-x,y,z0),(x,y,z0),(x,y,z1),(-x,y,z1)],[(0,1,2,3)],m.done()); o.visible_shadow=False; return o

def longneck(m,loc,s=1.0,head=(3.6,0,6.4),flip=1,voxel=.1,spine=None):
    """A long-necked browser seen side on, its head toward +x (flip=-1: toward -x)."""
    S=Soup()
    ball(S,(0,0,2.55),(2.1,1.0,1.25),20); ball(S,(1.1,0,2.6),(1.25,.9,1.15),16); ball(S,(-1.1,0,2.6),(1.3,.9,1.15),16)
    hx,hz=head[0],head[2]
    def bez(a,b,c,d,n=14): return [tuple((1-t)**3*A+3*(1-t)**2*t*B+3*(1-t)*t*t*C+t**3*Dd for A,B,C,Dd in zip(a,b,c,d)) for t in np.linspace(0,1,n)]
    neck=bez((1.6,0,2.8),(2.9,0,3.4),(hx-1.5,0,hz-.4),(hx,0,hz))
    tube(S,neck,list(np.linspace(.72,.2,14)),14)
    ball(S,(hx+.22,0,hz-.03),(.45,.2,.2),10); ball(S,(hx+.5,0,hz-.1),(.3,.15,.13),10)
    tail=bez((-1.8,0,2.8),(-3.6,0,2.7),(-4.6,0,.9),(-6.8,0,.75),18)
    tube(S,tail,list(np.linspace(.72,.035,18)),12)
    for x,y,k in((1.35,-.62,.15),(1.0,.62,-.3),(-1.35,-.66,-.2),(-1.0,.66,.35)):
        tube(S,[(x,y*.8,2.6),(x+k*.3,y,1.55),(x+k*.55,y,.75),(x+k*.6,y,.1),(x+k*.72,y,-.1)],[.52,.34,.24,.22,.3],12)
    o=skin(S,m,voxel,3,.07,.22,loc,(0,0,0),s); o.scale=(s*flip,s,s); return o

def swamp():
    sky([(-.05,'#2c342a'),(.01,'#b9b19a'),(.06,'#a9b0a4'),(.16,'#6f8688'),(.45,'#34505e'),(1,'#1c2e40')],1.0,'#d8c4a0',.55,((-.45,1,.08),'#ffd9a0',14,.85))
    mud=Surface('mud').scanned('brown_mud_02',2.2,'#8a7660',.7,.62,.035,rough=(.35,.9)).dirt('#1a140c',blotch=.8,crease=.5)
    z=mud.n('SeparateXYZ',{'Vector':mud.pos()},out='Z'); wet=mud.span(z,-.012,.022,1,0)
    mud.col=mud.mix(mud.col,mud.rgb('#1c160e'),mud.math('MULTIPLY',wet,.75)); mud.rough=mud.math('MULTIPLY',mud.rough,mud.span(wet,0,1,1,.25)); mud=mud.done()
    water=Surface('pool',.04,col='#121a14'); water.height.append((water.noise(2.4,2,(.7,1.6,1)),.006)); water=water.done()
    bark=scanned('tbark','bark_brown_02',.7,'#6a5a44',.8,.8,.05,(.7,1),crease=.8,blotch=.5)
    cbark=scanned('cbark','palm_bark',.6,'#7a6248',.8,.85,.06,(.7,1),crease=.9)
    leaf=[mottled('leaf%d'%i,c,4,.5,.0008) for i,c in enumerate((['#3e6228','#557430','#2a461c'],['#2c4c2a','#3c5c30','#1e361c'],['#66742c','#4c5c24','#80803c']))]
    dead=mottled('dead',['#7a5a2c','#54401f'],6,.7,.001)
    moss=mottled('moss',['#34481a','#4c5c22','#222c12'],7,.9,.02,26,crease=.6)
    hide=mottled('hide',['#5c6450','#4a5042','#6e6a50'],1.6,.75,.06,5,crease=.6,blotch=.3,reach=.4)
    hide2=mottled('hide2',['#76684a','#54493a','#8a7a54'],4,.65,.012,30,crease=.7,blotch=.3,reach=.2)
    eye=mottled('eye',['#0c0a06','#161008'],9,.15,0)
    far=mottled('far',['#1e2c1e','#2a3a26'],.5,.9,.01)
    # ---- the floor: mud with puddles, a three-toed print, running down into the pool
    def toe(x,y,cx,cy,a,l,w):
        c,s=math.cos(a),math.sin(a); u=(x-cx)*c+(y-cy)*s; t=-(x-cx)*s+(y-cy)*c
        if u<-.05 or u>l: return 0
        k=w*(1-.75*max(0,u)/l); d=abs(t)/k
        return 0 if d>1.6 else (1-smooth_step(.6,1,d))*(1 if u>0 else 1+u*20)*(1-smooth_step(l*.85,l,u))-.28*math.exp(-((d-1.2)/.22)**2)
    def prints(x,y,cx,cy,a,s):
        return min(1.0,max((toe(x,y,cx,cy,a+d,l*s,.085*s) for d,l in((-.62,.42),(0,.55),(.62,.42))),key=abs))
    PR=((-1.3,6.35,1.8,1.15),(-.95,8.2,1.62,.9),(2.6,7.3,1.3,.8))
    def fz(x,y):
        calm=smooth_step(.5,1.8,abs(x))
        h=.028*fbm((x,y,0),1.3)+.008*fbm((x,y,2),6)
        pud=smooth_step(.08,.35,fbm((x*.8,y*1.25,7),.9,3))
        pud*=.25+.75*calm; h=h*(1-pud*.7)-pud*(.035+.02*calm)
        for cx,cy,a,sz in PR:
            mx,my=cx+math.cos(a)*.22*sz,cy+math.sin(a)*.22*sz; k=1-smooth_step(.35,.75,math.hypot(x-mx,y-my)/sz)
            if k:
                q=prints(x,y,cx,cy,a,sz); h=h*(1-k)+k*(.012+.006*fbm((x,y,2),9)-.075*q)
        return h-.55*smooth_step(12.5,15.5,y+1.6*fbm((x,0,3),.25))
    ground(-9,9,4.2,17,520,460,fz,mud,1.25)
    ground(-90,90,16,130,260,160,lambda x,y:-.75+1.15*smooth_step(.05,.4,fbm((x,y*1.3,1),.055,3))*smooth_step(17,26,y)+.3*smooth_step(70,100,y),moss,1.6)
    mesh([(-90,3,-.022),(90,3,-.022),(90,12,-.022),(-90,12,-.022)],[(0,1,2,3)],water)
    mesh([(-90,12,-.14),(90,12,-.14),(90,130,-.14),(-90,130,-.14)],[(0,1,2,3)],water)
    pebs=[K.stone(mud,1,.4) for i in range(6)]
    pebbles(pebs,500,-7,7,4.4,13,fz,.01,.04,1.0)
    litter=Soup()
    for _ in range(420):
        x,y=rnd(-6.5,6.5),rnd(4.6,12.5); a=rnd(0,6.3); l=rnd(.05,.17); z0=max(fz(x,y),-.02)+.006
        blade(litter,[(x+math.cos(a)*l*t,y+math.sin(a)*l*t,z0+.012*math.sin(3*t)) for t in np.linspace(0,1,5)],[w*l for w in(.05,.22,.26,.18,.02)],(-math.sin(a),math.cos(a),0),.15,.001,0 if K.R.random()<.7 else 1)
    litter.make([dead,leaf[2]])
    # ---- plants
    fern=[frond(leaf[i%3],.95,.6,20,.2,.04,rnd(.8,1.5),dead) for i in range(5)]
    tfern=[frond(leaf[i%2],2.0,.7,30,.42,.06,rnd(.5,1.0),dead) for i in range(4)]
    stiff=[frond(leaf[1 if i else 2],1.15,.22,30,.17,.022,rnd(.6,1.4),dead) for i in range(3)]
    dfr=[frond(dead,1.4,1.4,18,.3,.04,-.1,dead)]
    sedge=[clump(leaf[i],60,.5,.022,.14,.5) for i in(0,2)]
    def bush(x,y,s,n=9):
        crown(fern,(x,y,max(fz(x,y) if y<17 else -.1,-.05)+.02),n,s,(-.2,.45))
    def treefern(x,y,h,lean=0,r=.14):
        S=Soup(); n=18
        pts=[(x+lean*(i/n)**1.6,y+.04*math.sin(i*.7),-.15+(h+.15)*i/n) for i in range(n+1)]
        tube(S,pts,[r*(1.35-.45*min(1,i/5))*(1+.06*(i%2)) for i in range(n+1)],16,0,.22,9)
        for i in range(int(h*38)):
            k=rnd(0,.93); j=int(k*n); p=Vector(pts[j]).lerp(Vector(pts[j+1]),k*n-j); a=rnd(0,6.3); d=Vector((math.cos(a),math.sin(a),0))
            tube(S,[p+d*r*.8,p+d*(r+.05)+Vector((0,0,.04)),p+d*(r+.07)+Vector((0,0,.11))],[.028,.017,.005],6)
        S.make([bark],False)
        top=(x+lean,y,h); crown(tfern,top,13,h/3.4+.15,(-.3,.85)); crown(dfr,(x+lean,y,h-.15),5,.8,(-.2,.1))
    def cycad(x,y,h,s=1.0):
        z0=max(fz(x,y),-.1); S=Soup()
        tube(S,[(x,y,z0-.05),(x,y,z0+h*.55),(x,y,z0+h)],[.22*s,.2*s,.13*s],18,0,.1,8)
        for i in range(int(90*s)):
            k=rnd(.02,.95); a=rnd(0,6.3); r=(.22-.08*k)*s; d=Vector((math.cos(a),math.sin(a),0)); p=Vector((x,y,z0+h*k))+d*r*.85
            tube(S,[p,p+d*.05*s+Vector((0,0,.06*s))],[.04*s,.006],6)
        S.make([cbark],False)
        crown(stiff,(x,y,z0+h),20,s,(.05,1.0)); crown(stiff,(x,y,z0+h),7,s*.7,(.9,1.3))
    treefern(-2.3,11.4,3.35,.3); treefern(2.55,12.2,3.9,-.4,.16); treefern(-4.7,10.6,2.6,-.2); treefern(5.0,10.9,3.0,.3); treefern(-6.4,13,4.4,.5); treefern(3.9,17,4.6,.2); treefern(-6.0,21,5.2,-.3); treefern(7.8,24,5.5,.4); treefern(-11,32,6,.5); treefern(9,42,6.5,-.5); treefern(12,30,5,.2)
    cycad(-3.35,9.7,.85,1.0); cycad(3.5,10.0,.6,.9); cycad(6.0,9.4,.95); cycad(-6.0,9.2,.55,.85); cycad(4.1,14.5,.7,.8); cycad(-4.6,18,.9)
    for x,y,sz in((-2.3,11.1,1.0),(-4.0,10.3,1.1),(-5.3,11.8,1.2),(2.7,11.6,.9),(4.4,10.2,1.1),(5.8,12,1.3),(-2.9,8.8,.6),(3.2,8.6,.55),(-4.4,8.0,.7),(4.7,7.7,.65),(-5.0,6.2,.5),(4.9,5.9,.5),(1.9,12.9,.6),(-1.7,13.2,.55)): bush(x,y,sz)
    for _ in range(90):
        x=rnd(-30,30); y=rnd(18,55)
        if abs(x-.07*y)>.06*y: bush(x,y,rnd(.9,1.6),7)
    for _ in range(110):
        x=rnd(-7,7); y=rnd(9.3,14.5)
        if abs(x)>1.9: place(pick(sedge),(x,y,max(fz(x,y),-.1)),(0,0,rnd(0,6)),rnd(.5,1.0))
    # horsetails: jointed stems by the water
    stem=Soup()
    for k in range(12):
        ang=rnd(0,6); d=rnd(0,.22); h=rnd(.5,1.2); px,py=d*math.cos(ang),d*math.sin(ang); lx=rnd(-.08,.08)
        for j in range(int(h/.11)):
            z=j*.11; q=lambda t:(px+lx*(t/h)**2,py,t)
            tube(stem,[q(z),q(z+.1)],[.011*(1-.4*z/h),.01*(1-.4*z/h)],6,0)
            tube(stem,[q(z+.095),q(z+.115)],.0145*(1-.4*z/h),6,1)
            if j>1:
                for a in range(7):
                    an=a*.9+j; o0=Vector(q(z+.105))
                    blade(stem,[o0,o0+Vector((math.cos(an)*.06,math.sin(an)*.06,.035)),o0+Vector((math.cos(an)*.11,math.sin(an)*.11,.03))],[.006,.005,.001],(-math.sin(an),math.cos(an),0),.1,.0008,0)
    horse=template(stem.make([leaf[0],dead]))
    for cx,cy,n in((-1.75,12.6,7),(-3.2,13.4,6),(.9,19,3),(4.6,13,7),(6.5,14.5,6),(-7,15,6),(-2.6,19,5),(5,20,5)):
        for _ in range(n): x,y=cx+rnd(-.7,.7),cy+rnd(-.5,.5); place(horse,(x,y,-.15),(0,0,rnd(0,6)),rnd(.7,1.15))
    # a fallen trunk in the pool
    S=Soup(); tube(S,[(-7.5,15.5,.45),(-5,15.2,.12),(-3,14.9,-.03),(-1.9,14.8,-.22)],[.27,.25,.2,.12],16,0,.25,4); S.make([moss],False)
    # ---- the animals
    longneck(hide,(-6.3,47,-.45),1.12,(3.9,0,7.2))
    longneck(hide,(-17,85,-.3),1.0,(3.2,0,6.0),-1,.16)
    AX,AY=2.45,16.2
    S=Soup()   # a small one, head down at the water
    ball(S,(0,0,.82),(.56,.3,.37),16); ball(S,(-.28,0,.86),(.4,.28,.34),12)
    tube(S,[(.35,0,.92),(.72,0,.86),(.98,0,.55),(1.12,0,.24)],[.21,.13,.085,.07],12)
    tube(S,[(1.08,0,.27),(1.22,0,.14),(1.42,0,.06)],[.095,.08,.036],10)
    tube(S,[(-.5,0,.9),(-1.0,0,.9),(-1.5,0,.78),(-2.05,0,.82)],[.27,.15,.075,.012],10)
    for y,k in((-.22,.0),(.22,.3)):
        tube(S,[(-.25,y*.7,.8),(-.05+k*.5,y,.52),(-.38+k*.6,y,.28),(-.24+k*.7,y,.02),(-.02+k*.7,y,-.01)],[.2,.11,.055,.038,.03],10)
        tube(S,[(.42,y*.8,.75),(.52,y,.55),(.68,y,.46)],[.075,.045,.022],8)
    tube(S,[(-.6,0,1.17),(.0,0,1.19),(.45,0,1.06),(.9,0,.72)],[.02,.05,.035,.012],6)
    small=skin(S,hide2,.02,3,.022,.06,(AX,AY,-.12)); small.scale=(-1.1,1.1,1.1)
    for y in(-1,1): 
        b=Soup(); ball(b,(AX-1.22*1.1,AY+y*.085*1.1,-.12+.175*1.1),.022,8); b.make([eye])
    # ---- the far forest: tall crowns in the haze
    def araucaria(x,y,h):
        S=Soup(); tube(S,[(x,y,-.5),(x,y,h*.6),(x,y,h)],[.3,.18,.04],7)
        for i in range(8):
            k=.45+.55*i/8; w=h*.2*(1.15-k)+.35
            for a in range(9):
                an=a*.7+i*1.3+rnd(-.2,.2); p=Vector((x,y,h*k)); d=Vector((math.cos(an),math.sin(an),0))
                tube(S,[p,p+d*w*.6+Vector((0,0,-.12*w)),p+d*w+Vector((0,0,.12*w))],[.09,.07,.04],5)
                ball(S,tuple(p+d*w+Vector((0,0,.15*w))),(.28*w,.28*w,.17*w),6)
        S.make([far],False)
    for _ in range(46):
        x=rnd(-55,55); y=rnd(62,115)
        araucaria(x,y,rnd(5,13)*(.55 if abs(x-.02*y)<9 else 1))
    for _ in range(420):
        x=rnd(-60,60); y=rnd(58,120); place(pick(tfern),(x,y,rnd(.2,1.6)),(0,-rnd(0,.7),rnd(0,6)),rnd(1.3,3))
    air=[*leaf,bark,cbark,dead,moss,far,hide,hide2,water,mud,eye]
    fog(air,'#8c9a8e',11,48,.95)
    mist(16.5,-.14,.75,'#a8b0a0',.5); mist(30,-.14,2.0,'#aab0a2',.6); mist(54,-.2,3.6,'#b4b6a6',.75,70)
    sun((-.62,.5,.55),2.4,'#ffd9a8',4)
    lamp('AREA',(3.5,3.5,4.5),60,'#90a8c0',(3,3),(0,10,0))
    return dict(bloom=.4,vignette=.34,limit=188)

# ---------------- 56, Mammoth Hunters' Camp ----------------
def bez(a,b,c,d,n=14): return [tuple((1-t)**3*A+3*(1-t)**2*t*B+3*(1-t)*t*t*C+t**3*E for A,B,C,E in zip(a,b,c,d)) for t in np.linspace(0,1,n)]
def bone(S,a,b,r,bow=.04,mi=0):
    a,b=Vector(a),Vector(b); side=(b-a).orthogonal().normalized()*(b-a).length*bow
    pts=[a.lerp(b,t)+side*math.sin(math.pi*t) for t in np.linspace(0,1,11)]
    tube(S,pts,[r*k for k in(1.45,1.6,1.15,.85,.72,.7,.76,.9,1.25,1.75,1.4)],10,mi,.12,9)
    for p,k in((pts[0],1.3),(pts[-1],1.45)):
        for sd in(-.6,.6): ball(S,tuple(p+side.normalized()*sd*r*1.3),r*k*.75,7,mi)
def tusk(S,a,b,c,d,r,mi=0):
    pts=bez(a,b,c,d,18); tube(S,pts,[r*max(.06,1-t**2*.92) for t in np.linspace(0,1,18)],12,mi,.03,6)
def sheet(f,nu,nv,m,thick=.015):
    """A hide: a surface f(u,v) with a little thickness."""
    v=[f(i/(nu-1),j/(nv-1)) for j in range(nv) for i in range(nu)]
    o=mesh(v,[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1)],m,True)
    so=o.modifiers.new('t','SOLIDIFY'); so.thickness=thick; return o
def flames(x,y,z,h,w,power):
    def fm(n,col,col2,st):
        m=Surface(n,1,col='#000000',spec=0); zz=m.n('SeparateXYZ',{'Vector':m.pos()},out='Z')
        t=m.span(zz,z,z+h)
        m.put(m.p,'Emission Color',m.mix(m.rgb(col),m.rgb(col2),t)); m.put(m.p,'Emission Strength',st)
        a=m.math('MULTIPLY',m.span(t,.3,1,1,0),m.span(m.noise(9/h*.5,4,(1,1,.5)),.36,.6))
        lw=m.n('LayerWeight',{'Blend':.35},out='Facing'); m.put(m.p,'Alpha',m.math('MULTIPLY',a,m.span(lw,0,.8,1,0))); return m.done()
    out_=fm('flame','#ff7a18','#a01c04',5); core=fm('core','#ffd060','#ff6a10',8)
    for i in range(16):
        a=rnd(0,6.3); r=w*math.sqrt(rnd(0,1)); hh=h*rnd(.5,1.1)*(1-.4*r/w); lean=rnd(-.15,.15)*h
        S=Soup(); n=9
        tube(S,[(x+r*math.cos(a)*(1-.5*k/n)+lean*(k/n)**2+.03*math.sin(k*1.4+i),y+r*math.sin(a)*(1-.5*k/n),z+hh*k/n) for k in range(n+1)],[w*(.34 if i%3 else .22)*math.sin(math.pi*(k+1)/(n+2))*(1-.6*k/n) for k in range(n+1)],10,0,.25,8)
        o=S.make([core if i%3==0 else out_]); o.visible_shadow=False
    lamp('POINT',(x,y,z+h*.45),power,'#ff8a30',w*.7)
def mammoth(hair,ivory,loc,s=1.0,flip=1,turn=0):
    """A woolly mammoth seen side on, head toward +x."""
    S=Soup()
    ball(S,(-.25,0,1.95),(1.55,.95,1.05),18); ball(S,(.55,0,2.35),(1.0,.85,1.05),16); ball(S,(-1.25,0,1.65),(.85,.8,.9),14)
    ball(S,(1.45,0,2.55),(.68,.58,.8),16); ball(S,(1.55,0,3.05),(.45,.42,.4),12)
    tube(S,bez((1.75,0,2.4),(2.45,0,2.0),(2.25,0,.7),(2.55,0,.35),16),list(np.linspace(.36,.1,16)),12)
    tube(S,[(2.55,0,.35),(2.75,0,.25),(2.86,0,.4)],[.1,.085,.06],8)
    for x,y,k in((.85,-.55,.12),(.55,.55,-.25),(-1.25,-.58,-.18),(-.95,.58,.3)):
        tube(S,[(x,y*.8,1.8),(x+k*.4,y,.95),(x+k*.6,y,.35),(x+k*.6,y,-.05)],[.45,.3,.24,.3],12)
    tube(S,[(-1.95,0,1.9),(-2.3,0,1.45),(-2.35,0,.95)],[.14,.08,.04],8)
    for y in(-.5,.5): ball(S,(1.2,y,2.45),(.28,.1,.45),10)
    for i in range(520):   # the long coat
        u=rnd(-1.8,1.4); side=pick((-1,1)); z=rnd(.85,2.3); y=side*(.9-.18*abs(u)/1.8)*math.sqrt(max(.2,1-((z-1.9)/1.2)**2))
        tube(S,[(u,y*.93,z),(u-.03,y*1.02,z-rnd(.25,.6))],[.055,.008],4,0,0,1,False)
    o=skin(S,hair,.055,1,.11,.09,loc,(0,0,turn),s); o.scale=(s*flip,s,s)
    T=Soup()
    for y in(-.3,.3): tusk(T,(1.85,y,2.0),(2.5,y*1.8,.55),(3.55,y*2.4,.55),(3.35,y*.9,1.55),.1)
    t=T.make([ivory]); t.location=loc; t.rotation_euler=(0,0,turn); t.scale=(s*flip,s,s)

def camp():
    sky([(-.05,'#3c3430'),(.012,'#d0875a'),(.06,'#a46e68'),(.14,'#5e5a78'),(.32,'#2e3c64'),(1,'#141e3a')],1.0,'#d99a72',.6,((.35,1,.03),'#ffbe70',20,.9))
    soil=Surface('tundra').scanned('brown_mud_dry',2.6,'#8a7462',.55,.62,.03,rough=(.7,1))
    pz=soil.n('SeparateXYZ',{'Vector':soil.pos()},out='Z')
    f=soil.math('MULTIPLY',soil.span(soil.noise(.55,9,rough=.7),.4,.56),soil.span(pz,-.02,.035,1,.15))
    f=soil.math('ADD',f,soil.span(pz,.06,.3))
    snowc=soil.image('snow_02','diff',1.6,False); soil.col=soil.mix(soil.col,soil.mix(snowc,soil.rgb('#9aa8c0'),1,'MULTIPLY'),f); soil.rough=soil.math('ADD',soil.rough,0)
    soil.height.append((soil.noise(9,6),.012)); soil=soil.done()
    hillm=Surface('hill',.9,col='#3a3430'); nz=hillm.n('SeparateXYZ',{'Vector':hillm.n('NewGeometry',out='Normal')},out='Z')
    hillm.col=hillm.mix(hillm.col,hillm.rgb('#b9c2d4'),hillm.math('MULTIPLY',hillm.span(hillm.noise(.09,9,rough=.7),.42,.56),hillm.span(nz,.75,.97)))
    hillm.height.append((hillm.noise(.3,8),.8)); hillm=hillm.done()
    hair=mottled('wool',['#4a2c1c','#2e1a10','#6a4428'],1.8,.95,.05,14,.15,crease=.5,reach=.3)
    ivory=scanned('ivory','white_rough_plaster',.8,'#c8b488',.4,.9,.006,(.4,.7),blotch=.7,crease=.8)
    bonem=mottled('bone',['#b4a284','#8c7658','#c6b698'],3,.7,.008,22,blotch=.35,crease=.9,low=.35)
    hide=[scanned('hide%d'%i,'fabric_leather_02',1.1,c,.75,b,.03,(.7,1),(i,i,0),blotch=.6,streak=.5,crease=.8) for i,(c,b) in enumerate((('#a07a58',.85),('#7a5a40',.8),('#b09070',.7)))]
    wool=mottled('pelt',['#5a3c28','#3a2618','#7a5a3c'],5,.95,.04,30,.1,crease=.5)
    wood=scanned('pole','bark_brown_02',.6,'#9a7a5c',.7,.9,.02,(.7,1),crease=.8)
    charm=Surface('char',.8,col='#14100c'); charm.height.append((charm.noise(20,5),.02)); charm=charm.done()
    rockm=scanned('boulder','rock_boulder_cracked',1.4,'#8a8078',.4,.8,.03,(.7,1),dust=.3,crease=.7)
    sinew=mottled('sinew',['#4a3420','#6a5030'],12,.6,.001)
    meat=mottled('dried',['#4a2014','#2e140c','#6a3820'],9,.7,.008,30)
    grassm=mottled('tundragrass',['#8a6c34','#a8884a','#5c4a28'],3,.7,.001)
    # ---- ground
    def fz(x,y):
        h=.03*fbm((x,y,1),1.0)+.01*fbm((x,y,5),5)
        h-=.018*max(0,fbm((x*1.6,y*1.6,9),2.2,2))*smooth_step(.4,2,abs(x)+.4)*2
        return h+smooth_step(14,30,y)*.25*fbm((x,y,2),.14)
    ground(-9,9,4.2,17,460,420,fz,soil,1.3)
    ground(-70,70,17,100,280,240,lambda x,y:fz(x,y) if y<30 else .35*fbm((x,y,2),.09)*smooth_step(17,40,y),soil,1.7)
    def hills(y0,y1,h,off):
        def f(x,y):
            u=(y-y0)/(y1-y0); n=abs(N.fractal(Vector((x*.018+off,y*.018,off)),.9,2.0,6))
            return -1+h*math.sin(math.pi*min(1,u*1.1))*max(0,.35+.9*N.fractal(Vector((x*.011,off,0)),1,2,3))+h*.35*n*math.sin(math.pi*u)
        ground(-260,260,y0,y1,420,60,f,hillm)
    hills(105,175,9,3.1); hills(180,300,30,8.7)
    peb=[K.stone(rockm,1,.4) for i in range(8)]
    pebbles(peb,700,-7,7,4.4,16,fz,.012,.05,1.0)
    for x,y,r in((-5.2,7.2,.3),(5.4,8.4,.42),(4.3,13,.3),(-.9,17,.35),(6.5,16,.6),(-7,19,.8),(3,23,.45),(8,30,.9)):
        rock((x,y,fz(x,y)+r*.2),(r,r*.8,r*.55),rockm,.4,4)
    grass=[clump(grassm,90,.3,.012,.1,.9) for _ in range(4)]
    for _ in range(1500):
        x=rnd(-28,28); y=4.5+rnd(0,1)**.8*55
        if (abs(x)<2 and y<12) or N.noise(Vector((x*.25,y*.25,4)))<-.02: continue
        place(pick(grass),(x,y,fz(x,y) if y<30 else .35*fbm((x,y,2),.09)*smooth_step(17,40,y)-.02),(0,0,rnd(0,6)),rnd(.35,.95)*(1 if y>8 else .7))
    # ---- the hut: a dome of poles and tusks, hides over it, a ring of skulls and long bones
    C=Vector((-2.45,11.7,0)); RX,H=1.75,2.35
    def dome(a,t,k=1.0):
        r=RX*math.cos(t*1.38)**.75*k
        return Vector((C.x+r*math.cos(a),C.y+r*math.sin(a),H*math.sin(t*1.38)*k))
    DOOR=-.85   # the way the door faces
    def near_door(a): return abs((a-DOOR+math.pi)%(2*math.pi)-math.pi)
    def cover(a0,a1,t0,t1,m,k):
        off=rnd(0,30)
        def f(u,v):
            a=a0+(a1-a0)*u+.09*fbm((u*2,v*2,off),1); t=t0+(t1-t0)*v+.1*fbm((u*2.5,v,off+9),1)*(1 if v in(0,1) else .4)
            return tuple(dome(a,max(0,min(1,t)),k+.035*fbm((u*3,v*3,off),1.4)))
        sheet(f,22,18,m,.025)
        for i in range(0,9):
            p=Vector(f(i/8,rnd(.02,.08))); d=(p-Vector((C.x,C.y,p.z))).normalized()
            rod([tuple(p),tuple(p+d*.05+Vector((0,0,-.07)))],.006,sinew,1)
    n=9
    for i in range(n):
        a0=DOOR+.55+i*(2*math.pi-1.1)/n; cover(a0-.06,a0+(2*math.pi-1.1)/n+.06,0,.66+.06*(i%2),hide[i%3],1.0+.006*(i%3))
    for i in range(6): cover(DOOR+.3+i*1.02,DOOR+1.55+i*1.02,.55,.95,hide[(i+1)%3],1.03+.008*(i%2))
    cover(DOOR-.62,DOOR+.62,.5,.8,hide[1],1.015)
    P=Soup()
    for i in range(13):
        a=DOOR+.6+i*(2*math.pi-1.2)/12
        tube(P,[tuple(dome(a,t,1.05)) for t in np.linspace(0,1,10)]+[tuple(Vector((C.x-.34*math.cos(a),C.y-.34*math.sin(a),H+.42)))],.028,8,0,.15,8)
    P.make([wood])
    I=Soup()
    for sd in(-1,1):   # two great tusks arched over the door
        a=DOOR+sd*.55; tusk(I,tuple(dome(a,0,1.14)),tuple(dome(a+sd*.12,.45,1.3)),tuple(dome(a-sd*.1,.82,1.3)),tuple(dome(DOOR-sd*.14,.68,1.22)),.105)
    for a,k in((DOOR+1.5,1),(DOOR+3.9,1),(DOOR-1.35,1)):
        tusk(I,tuple(dome(a,.04,1.12)),tuple(dome(a+.35,.35,1.2)),tuple(dome(a+.7,.6,1.15)),tuple(dome(a+1.05,.66,1.09)),.075)
    I.make([ivory])
    B=Soup()
    for i in range(46):
        a=DOOR+.55+rnd(0,2*math.pi-1.1); t=rnd(.02,.1); p=dome(a,t,1.1); q=dome(a+rnd(-.3,.3),t+rnd(-.06,.14),1.09)
        p.z=max(.06,p.z+rnd(-.05,.05)); q.z=max(.06,q.z); bone(B,p,q,rnd(.04,.065))
    for i in range(10):
        a=DOOR+.7+i*.52; bone(B,dome(a,.6,1.09),dome(a+rnd(-.35,.35),.72+rnd(-.05,.08),1.08),.038)
    for sd in(-1,1):   # long skulls by the door, leaning on the hide
        p=dome(DOOR+sd*.74,0,1.17); q=Vector((p.x+sd*.08,p.y-.3,.07)); top=Vector((p.x,p.y,.45))
        ball(B,tuple(top),(.14,.12,.11),12); tube(B,[tuple(top),tuple(top.lerp(q,.45)),tuple(q)],[.11,.065,.04],9,0,.18,11)
        for e in(-1,1): tube(B,[(top.x+e*.09,top.y,.5),(top.x+e*.27,top.y-.03,.55),(top.x+e*.34,top.y-.08,.68)],[.035,.022,.006],7)
    B.make([bonem])
    mesh([tuple(dome(DOOR+a,t,.8)) for t in(0,.55) for a in np.linspace(-.62,.62,7)],[(i,i+1,8+i,7+i) for i in range(6)],charm,True)
    inside=dome(DOOR,.1,.62); lamp('POINT',tuple(inside),22,'#ff8a34',.15)
    def flap(u,v):
        a=DOOR+.55-.42*u*(1-.5*v); t=.52*(1-v)
        p=dome(a,t,1.04+.1*u*v); return (p.x+.012*fbm((u*4,v*4,2),1),p.y,p.z+.02*math.sin(u*9))
    sheet(flap,12,16,hide[2],.02)
    # ---- the drying rack
    R_=Soup()
    for x,y in((1.3,10.1),(3.1,10.65)):
        tube(R_,[(x,y,-.1),(x+.02,y,.85),(x-.01,y,1.62)],[.055,.048,.04],10,0,.15,9)
        for sd in(-1,1): tube(R_,[(x-.01,y,1.58),(x+sd*.09,y,1.74),(x+sd*.13,y,1.92)],[.032,.028,.022],8)
        tube(R_,[(x+.35,y+.25,-.05),(x,y,1.0)],[.03,.028],8,0,.2,9)
    bar=lambda t:Vector((1.17,10.06,1.7)).lerp(Vector((3.25,10.7,1.7)),t)-Vector((0,0,.035*math.sin(math.pi*t)))
    tube(R_,[tuple(bar(t)) for t in np.linspace(0,1,10)],.032,8,0,.15,9)
    R_.make([wood])
    for t0,t1,drop,m in((.09,.36,.95,hide[0]),(.42,.6,.62,wool)):
        def f(u,v,t0=t0,t1=t1,drop=drop):
            p=bar(t0+(t1-t0)*u); w=1+.16*math.sin(math.pi*v*1.3)
            p=bar((t0+t1)/2)+(p-bar((t0+t1)/2))*w
            return (p.x+.02*fbm((u*3,v*3,drop),1),p.y-.035-.06*math.sin(u*13)*v,p.z+.035-v*drop*(1-.18*abs(u-.5)*2+.12*fbm((u*4,v,3),1)))
        sheet(f,16,20,m,.018)
    M=Soup()
    for t in np.linspace(.66,.94,9):
        p=bar(t); l=rnd(.3,.62)
        blade(M,[(p.x+.025*math.sin(k*2+t*30),p.y-.03,p.z+.02-l*k) for k in np.linspace(0,1,7)],[w*rnd(.6,1.2) for w in(.03,.07,.06,.085,.06,.05,.015)],(1,.3,0),.3,.008)
    M.make([meat])
    B=Soup()
    for _ in range(26):
        x,y=rnd(1.6,4.6),rnd(9.5,11.5); a=rnd(0,3.1); l=rnd(.15,.5); z=fz(x,y)+.04
        bone(B,(x,y,z),(x+l*math.cos(a),y+l*math.sin(a),z+rnd(0,.05)),rnd(.018,.035))
    for x,y in((-4.9,9.2),(-1.55,12.9),(5.0,11.8)):
        for k in range(5): bone(B,(x+rnd(-.3,.3),y+rnd(-.3,.3),.05+k*.05),(x+rnd(-.5,.5),y+rnd(-.3,.3),.08+k*.06),rnd(.03,.06))
    tusk(B,(3.9,9.3,.08),(4.4,9.0,.1),(5.1,9.2,.12),(5.3,9.8,.42),.085)
    B.make([bonem])
    # ---- the fire
    FX,FY=.85,13.4
    for k in range(13):
        a=k*math.pi*2/13; rock((FX+.43*math.cos(a),FY+.43*math.sin(a),.05),(.12,.1,.09),rockm,.3,3)
    W_=Soup()
    for k in range(7):
        a=k*.9; tube(W_,[(FX+.38*math.cos(a),FY+.38*math.sin(a),.05),(FX-.05*math.cos(a),FY-.05*math.sin(a),.24)],[.05,.038],8,0,.2,9)
    W_.make([charm])
    for k in range(60):
        a=rnd(0,6.3); r=.28*math.sqrt(rnd(0,1)); rock((FX+r*math.cos(a),FY+r*math.sin(a),.05),(.025,.025,.015),emitter('#ff5a10',rnd(.5,5),'ember%d'%k),.4,1)
    flames(FX,FY,.12,.72,.24,55)
    for k in range(40): b=Soup(); ball(b,(FX+rnd(-.25,.35),FY+rnd(-.2,.2),rnd(.75,1.9)),rnd(.003,.007),5); b.make([emitter('#ff9030',rnd(2,8),'spark%d'%k)])
    # ---- far off
    mammoth(hair,ivory,(-2.9,58,.0),1.0,1,-.12)
    mammoth(hair,ivory,(4.2,72,.1),.85,-1,.2)
    mist(42,-.1,.8,'#8a7482',.5); mist(90,0,3.5,'#9a7678',.7,110)
    fog([soil,hillm,hair,ivory,rockm,grassm],'#8c6c72',20,170,.9)
    sun((.5,.7,.2),1.5,'#ffb070',3)
    sun((-.75,-.35,.55),.9,'#a8bce8',8)
    lamp('AREA',(-4,5,3.6),55,'#ffcf9c',(1.5,1.5),(-2,11,.8))
    return dict(bloom=.6,vignette=.34,limit=188)

PLACES={55:(swamp,0.2),56:(camp,0.2),57:None,58:(river_house,0.95),59:None,60:None,61:None}
PLACES={k:v for k,v in PLACES.items() if v}
K.PLACES.update(PLACES)

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=sorted(PLACES)); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=4); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 48),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
