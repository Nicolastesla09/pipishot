"""Places of old times, 55 to 61, on the kit of realrooms.py. Same command line:

    REAL_TEX=/path/to/textures python tools/eras1.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import math, os, sys, tempfile, time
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
    PR=((-.55,6.0,2.75,1.6),(-.95,8.2,1.62,.9),(2.6,7.3,1.3,.8))
    def fz(x,y):
        calm=smooth_step(.5,1.8,abs(x))
        h=.028*fbm((x,y,0),1.3)+.008*fbm((x,y,2),6)
        pud=smooth_step(.08,.35,fbm((x*.8,y*1.25,7),.9,3))
        pud*=.25+.75*calm; h=h*(1-pud*.7)-pud*(.035+.02*calm)
        for cx,cy,a,sz in PR:
            mx,my=cx+math.cos(a)*.22*sz,cy+math.sin(a)*.22*sz; k=1-smooth_step(.35,.75,math.hypot(x-mx,y-my)/sz)
            if k:
                q=prints(x,y,cx,cy,a,sz); h=h*(1-k)+k*(.036+.004*fbm((x,y,2),9)-.055*q)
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
    out_=fm('flame','#f8640c','#8c1602',2.6); core=fm('core','#ffb83c','#f05808',4)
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
    ground(-70,70,16.7,100,280,240,lambda x,y:fz(x,y)-.012 if y<30 else .35*fbm((x,y,2),.09)*smooth_step(17,40,y),soil,1.7)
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
    for _ in range(2400):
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
    inside=dome(DOOR,.1,.62); lamp('POINT',tuple(inside),45,'#ff8a34',.15)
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
    mammoth(hair,ivory,(-.6,58,.0),1.0,1,-.12)
    mammoth(hair,ivory,(5.6,72,.1),.85,-1,.2)
    mist(42,-.1,.8,'#8a7482',.5); mist(90,0,3.5,'#9a7678',.7,110)
    fog([soil,hillm,hair,ivory,rockm,grassm],'#8c6c72',20,170,.9)
    sun((.5,.7,.2),1.5,'#ffb070',3)
    sun((-.75,-.35,.55),.9,'#a8bce8',8)
    lamp('AREA',(-4,5,3.6),110,'#ffcf9c',(1.5,1.5),(-2,11,.8))
    return dict(bloom=.6,vignette=.34,limit=188)

# ---------------- 57, Painted Cave ----------------
def smooth_line(pts,n=8,closed=True):
    P=pts; m=len(P); out=[]
    for i in range(m if closed else m-1):
        a,b,c,d=(P[(i+k)%m] if closed else P[max(0,min(m-1,i+k))] for k in(-1,0,1,2))
        for j in range(n):
            t=j/n
            out.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in(0,1)))
    if not closed: out.append(P[-1])
    return out
def cave_art(path,x0,x1,z0,z1,ppm=260):
    """The paintings, drawn flat in metres of the wall: animals in earth colours, hands."""
    from PIL import Image, ImageDraw, ImageFilter
    W,H=int((x1-x0)*ppm),int((z1-z0)*ppm); im=Image.new('RGBA',(W,H),(0,0,0,0)); R=K.R
    px=lambda x,z:((x-x0)*ppm,(z1-z)*ppm)
    OCHRE=(150,70,28); RED=(98,22,14); BLACK=(30,20,14); TAN=(176,110,44)
    def layer(): l=Image.new('L',(W,H),0); return l,ImageDraw.Draw(l)
    def put(mask,col,a=1.0,blur=2):
        nonlocal im
        m=mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:int(v*a))
        c=Image.new('RGBA',(W,H),(*col,0)); c.putalpha(m); im=Image.alpha_composite(im,c)
    def stroke(d,pts,w0,w1):
        q=smooth_line(pts,10,False); n=len(q)
        for i,(x,z) in enumerate(q):
            r=(w0+(w1-w0)*i/n)*ppm/2*(1+.15*math.sin(i*.9)); u,v=px(x,z); d.ellipse((u-r,v-r,u+r,v+r),fill=255)
    def beast(cx,cz,s,flip,body,legs,extra,fill,line):
        T=lambda p:(cx+p[0]*s*flip,cz+p[1]*s)
        m,d=layer(); d.polygon([px(*T(p)) for p in smooth_line(body)],fill=255)
        put(m,fill,.78,3)
        m2,d2=layer(); q=smooth_line(body); d2.line([px(*T(p)) for p in q+q[:1]],fill=255,width=int(.028*s*ppm),joint='curve')
        for pts in legs: stroke(d2,[T(p) for p in pts],.085*s,.025*s)
        for pts,a,b in extra: stroke(d2,[T(p) for p in pts],a*s,b*s)
        put(m2,line,.95,1.5)
    bison=[(-.75,.05),(-.62,.3),(-.3,.42),(.05,.62),(.38,.6),(.6,.4),(.78,.36),(.92,.18),(.9,-.02),(.74,-.04),(.62,-.2),(.42,-.22),(.15,-.12),(-.25,-.12),(-.55,-.2),(-.72,-.12)]
    beast(.05,2.35,1.15,1,bison,[[(.5,-.15),(.62,-.4),(.56,-.66)],[(.34,-.18),(.3,-.42),(.4,-.64)],[(-.55,-.15),(-.66,-.38),(-.58,-.62)],[(-.68,-.05),(-.82,-.32),(-.86,-.6)]],
          [([(.74,.33),(.8,.55),(.96,.6)],.05,.01),([(.66,.36),(.62,.54),(.68,.68)],.045,.01),([(-.74,.06),(-.96,-.04),(-.98,-.3)],.035,.015),([(-.1,.42),(.05,.66),(.3,.66),(.5,.48)],.05,.03),([(.83,.14),(.85,.135)],.05,.045),([(.7,-.05),(.66,-.2)],.06,.02)],OCHRE,BLACK)
    horse=[(-.6,.12),(-.35,.26),(.05,.2),(.3,.3),(.52,.58),(.7,.62),(.9,.38),(.82,.3),(.66,.4),(.52,.15),(.45,-.1),(.15,-.2),(-.25,-.18),(-.5,-.2),(-.66,-.04)]
    hl=[[(.38,-.1),(.56,-.28),(.72,-.44)],[(.26,-.14),(.3,-.36),(.22,-.56)],[(-.44,-.14),(-.34,-.36),(-.46,-.55)],[(-.58,-.08),(-.76,-.3),(-.9,-.46)]]
    mane=[([(.24+.075*i,.31+.075*i),(.18+.075*i,.42+.07*i)],.035,.008) for i in range(5)]
    tail=[([(-.63,.1),(-.85,.08),(-.98,-.18)],.09,.01),([(.66,.62),(.68,.76)],.035,.008),([(.74,.6),(.8,.72)],.03,.008)]
    beast(-1.55,2.95,.72,1,horse,hl,mane+tail,TAN,BLACK)
    beast(-2.95,2.05,.52,1,horse,hl,mane+tail,RED,RED)
    beast(-3.5,2.85,.42,1,horse,hl,mane+tail,TAN,BLACK)
    deer=[(-.55,.08),(-.3,.18),(.15,.16),(.34,.42),(.5,.52),(.72,.4),(.66,.33),(.5,.36),(.42,.02),(.2,-.14),(-.2,-.12),(-.5,-.14)]
    dl=[[(.32,-.06),(.44,-.34),(.4,-.64)],[(.2,-.1),(.18,-.36),(.28,-.62)],[(-.38,-.1),(-.28,-.36),(-.38,-.64)],[(-.48,-.08),(-.62,-.34),(-.6,-.62)]]
    ant=[([(.5,.5),(.42,.76),(.2,.9),(-.02,.9)],.035,.012),([(.55,.52),(.6,.82),(.48,1.02)],.035,.012),([(.4,.77),(.46,.92)],.022,.008),([(.24,.88),(.24,1.04)],.022,.008),([(.59,.76),(.74,.92)],.022,.008),([(-.53,.08),(-.66,.14)],.05,.02)]
    beast(1.65,2.0,.78,-1,deer,dl,ant,RED,RED)
    beast(2.9,2.85,.45,-1,deer,dl,ant,OCHRE,BLACK)
    beast(1.2,3.45,.34,1,bison,[[(.5,-.15),(.56,-.6)],[(.3,-.15),(.36,-.58)],[(-.5,-.15),(-.6,-.58)],[(-.68,-.05),(-.82,-.55)]],[([(.74,.33),(.94,.6)],.06,.01)],BLACK,BLACK)
    def hand(cx,cz,a,s,m,d):
        def P(u,v): c,q=math.cos(a),math.sin(a); return (cx+(u*c-v*q)*s,cz+(u*q+v*c)*s)
        d.polygon([px(*P(*p)) for p in smooth_line([(-.05,-.09),(.05,-.09),(.065,0),(.055,.06),(-.055,.06),(-.065,0)])],fill=255)
        for u,ang,l in((-.043,.22,.095),(-.015,.07,.12),(.016,-.06,.115),(.045,-.22,.085),(-.055,1.05,.08)):
            v=.035 if ang<1 else -.035; stroke(d,[P(u,v),P(u-math.sin(ang)*l,v+math.cos(ang)*l)],.033*s,.026*s)
    for cx,cz,a,s in((-.95,1.62,.2,1.15),(2.35,3.35,-.3,1.05),(-2.3,3.25,.15,1.0),(.95,1.55,-.15,.9)):   # stencils: paint blown round a hand
        m,d=layer(); u,v=px(cx,cz+.02*s)
        for k in range(1500):
            r=abs(R.gauss(0,.1*s))*ppm; an=R.uniform(0,6.3); q=R.uniform(1,3.2); d.ellipse((u+r*math.cos(an)-q,v+r*math.sin(an)*1.15-q,u+r*math.cos(an)+q,v+r*math.sin(an)*1.15+q),fill=R.randint(150,255))
        base,bd=layer(); bd.ellipse((u-.17*s*ppm,v-.2*s*ppm,u+.17*s*ppm,v+.2*s*ppm),fill=170)
        from PIL import ImageChops
        m=ImageChops.lighter(m,base.filter(ImageFilter.GaussianBlur(.04*s*ppm)))
        h,hd=layer(); hand(cx,cz,a,s*1.3,h,hd); m=ImageChops.subtract(m,h); put(m,RED,1.0,1.5)
    for cx,cz,a,s in((-1.2,3.55,.4,1.0),(-.82,3.66,-.1,.95),(-.45,3.54,-.35,1.0),(2.15,1.35,.1,.9),(-2.0,1.45,-.2,.95)):
        m,d=layer(); hand(cx,cz,a,s*1.3,m,d); put(m,RED,.9,2)
    m,d=layer()
    for k in range(9): u,v=px(.55+k*.1+R.uniform(-.01,.01),1.45+.02*math.sin(k)); d.ellipse((u-9,v-9,u+9,v+9),fill=255)
    for k in range(6): stroke(d,[(-3.3+k*.13,1.4),(-3.27+k*.13,1.72)],.03,.02)
    put(m,RED,.85,2)
    im.save(path)

def cave():
    art=os.path.join(tempfile.mkdtemp(prefix='cave-'),'art.png'); cave_art(art,-4,4,.5,4.3)
    def stonem(name,tex,size,tint,keep,bright,bump,paint=False,**d):
        s=Surface(name).scanned(tex,size,tint,keep,bright,bump,(.55,.95))
        s.dirt(**d)
        big=s.span(s.noise(.7,6),.35,.68); s.col=s.mix(s.col,s.rgb('#8a5a30'),s.math('MULTIPLY',big,.28))
        s.col=s.mix(s.col,s.rgb('#e0d2b0'),s.math('MULTIPLY',s.span(s.noise(1.3,8,(2,2,.35),(4,0,0)),.54,.7),.35))
        if paint:
            uv=s.n('Mapping',{'Vector':s.n('CombineXYZ',{'X':s.n('SeparateXYZ',{'Vector':s.pos()},out='X'),'Y':s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')}),'Location':(.5,-.5/3.8,0),'Scale':(1/8,1/3.8,1)})
            node=s.nt.nodes.new('ShaderNodeTexImage'); node.image=D.images.load(art); node.extension='CLIP'; s.nt.links.new(uv,node.inputs['Vector'])
            a=s.math('MULTIPLY',node.outputs['Alpha'],s.span(s.noise(11,8,rough=.75),.3,.56,.3,1))
            s.col=s.mix(s.col,node.outputs['Color'],a)
        s.height.append((s.noise(5,8,rough=.7),.035)); return s.done()
    wall=stonem('cavewall','sandstone_cracks',3.2,'#c4b49a',.28,1.12,.04,True,crease=.75,blotch=.4,reach=.3)
    rk=stonem('caverock','rock_surface',2.0,'#a89070',.4,.95,.05,crease=.85,blotch=.5,reach=.3)
    drip=stonem('drip','rock_surface',.9,'#c0a884',.35,1.05,.03,crease=.8,blotch=.4,reach=.15)
    sand=Surface('cavefloor').scanned('dense_sand',2.0,'#8a6e50',.6,.8,.03,rough=(.8,1))
    sand.col=sand.mix(sand.col,sand.image('rock_ground','diff',2.6,False),sand.span(sand.noise(.8,7),.46,.58,0,.8)); sand.dirt('#1c120a',blotch=.6,crease=.7); sand=sand.done()
    charm=mottled('soot',['#14100c','#241a12'],8,.85,.01)
    bowlm=scanned('bowl','rock_boulder_cracked',.6,'#8a7460',.4,.8,.02,(.6,.9),crease=.9)
    bonem=mottled('bone',['#a8926c','#80684a'],5,.7,.004,crease=.9)
    def wy(x,z):
        calm=max(0,1-((x/3.6)**2+((z-2.4)/2.1)**2))
        y=10.0+(1-.8*calm)*(.55*N.fractal(Vector((x*.55,z*.75,1)),1,2,5)+.12*fbm((x,z,3),2.6))+.035*fbm((x,z,8),7)
        y-=2.6*smooth_step(3.9,6.2,abs(x))                 # the walls come forward at the sides
        y-=1.3*smooth_step(3.3,4.7,z+.35*fbm((x,0,2),.9))   # and the roof overhangs
        y+=1.6*math.exp(-(((x-4.05)/.55)**2+(max(0,z-1.4+.0)/1.0)**2)*1.2)   # a passage going off
        y-=.35*(1-smooth_step(0,.6,z))
        return y
    nx,nz=560,240
    v=[(float(x),wy(float(x),float(z)),float(z)) for z in np.linspace(-.1,5,nz) for x in np.linspace(-7,7,nx)]
    mesh(v,[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(nz-1) for i in range(nx-1)],wall,True)
    block(4.1,12.4,1.5,2.4,.3,3.4,charm,0)
    def spike(x,y,z0,h,r,down=True):
        S=Soup(); n=22; s=-1 if down else 1; off=rnd(0,9)
        pts=[(x+.05*fbm((x,i*.2,off),1),y+.04*fbm((i*.2,x,off),1),z0+s*h*i/n) for i in range(n+1)]
        tube(S,pts,[max(.006,r*((1-i/n)**1.35+.04)*(1+.22*math.sin(i*1.9+off)+.2*N.noise(Vector((i*.5,x,off))))+(r*.5 if i==0 else 0)) for i in range(n+1)],16,0,.28,11)
        S.make([drip])
    for x,h,r in((-5.0,1.5,.22),(-4.25,.8,.14),(-3.4,1.15,.17),(-3.05,.55,.09),(-2.1,.45,.1),(-1.2,.72,.11),(-.55,.3,.07),(.4,.45,.09),(1.35,.85,.14),(1.6,.4,.08),(2.55,.6,.12),(3.35,1.35,.2),(3.75,.7,.11),(4.9,1.7,.26),(5.4,.9,.15)):
        y=wy(x,4.1)-rnd(.1,.35); z=1.6+.3*y+rnd(-.05,.1); spike(x,y,z,h,r)
        for k in range(3): spike(x+rnd(-.35,.35),y+rnd(-.1,.2),z+.05,h*rnd(.15,.45),r*.4)
    for _ in range(90):
        x=rnd(-6,6); y=wy(x,4.1)-rnd(.05,.4); spike(x,y,1.55+.3*y+rnd(0,.2),rnd(.12,.4),rnd(.028,.065))
    for x,y,h,r in((-4.4,8.3,1.5,.36),(-3.8,8.9,.7,.22),(4.95,8.0,1.9,.42),(3.3,9.3,.55,.2),(-5.2,7.0,.6,.3),(5.3,6.8,.45,.26)):
        spike(x,y,-.05,h,r,False); spike(x+r*.9,y-.1,-.05,h*.4,r*.6,False)
    # flowstone and boulders at the foot of the wall
    for _ in range(46):
        x=rnd(-6,6); big=abs(x)>2.3
        r=rnd(.2,.55) if big else rnd(.07,.2); y=wy(x,.2)-r*.5
        rock((x,y,r*.12),(r*rnd(.9,1.4),r,r*rnd(.5,.9)),rk,.45,4,1.8)
    for x,z,sx,sz in((-6.3,1.2,1.1,2.2),(6.5,1.6,1.0,2.6),(-6.6,4.4,1.4,1.2),(6.4,4.6,1.5,1.0)): rock((x,7.6,z),(sx,1.0,sz),rk,.4,5,1.9)
    def fz(x,y): return .03*fbm((x,y,0),.9)+.008*fbm((x,y,4),7)+.015*smooth_step(8,10,y)*fbm((x,y,9),2)
    ground(-7,7,4.2,10.4,420,240,fz,sand)
    peb=[K.stone(rk,1,.45) for i in range(8)]
    pebbles(peb,650,-6,6,4.3,9.8,fz,.008,.035,1.0); pebbles(peb,450,-6,6,8.8,9.9,fz,.025,.09,1)
    for x,y in((-3.4,6.4),(3.7,7.2),(2.9,5.5),(-4.6,9)): rock((x,y,.04),(rnd(.14,.24),rnd(.12,.2),rnd(.07,.12)),rk,.35,4)
    B=Soup()
    for _ in range(14):
        x,y=pick((-1,1))*rnd(1.8,4),rnd(7.5,9.4); a=rnd(0,3.1); l=rnd(.1,.3); bone(B,(x,y,fz(x,y)+.02),(x+l*math.cos(a),y+l*math.sin(a),fz(x,y)+.03),rnd(.012,.022))
    B.make([bonem])
    def bowl(x,y,z,power,h,see=True):
        rock((x,y+.1,z-.3),(.34,.3,.24),rk,.3,4)
        lathe([(0,-.08),(.12,-.075),(.2,-.02),(.235,.06),(.22,.075),(.18,.045),(.1,.015),(0,.01)],bowlm,(x,y,z),32)
        if see: flames(x,y,z+.03,h,.13,power)
    lamp('AREA',(0,6.5,1.7),22,'#d0a890',(3,.5),(0,9.3,4.3))
    bowl(-1.95,9.15,1.05,38,.4); bowl(2.45,9.0,.78,20,.3)
    for k in range(22):   # a low hearth, gone to embers
        a=k*.29+rnd(-.1,.1); rock((-3.0+.3*math.cos(a*1.0),8.6+.3*math.sin(a),.035),(.08,.07,.055),rk,.3,3)
    for k in range(26): rock((-3.0+rnd(-.2,.2),8.6+rnd(-.18,.18),.03),(.022,.02,.014),emitter('#ff4a0c',rnd(.2,2.5),'em%d'%k),.4,1)
    lamp('AREA',(-2.6,6.2,2.9),80,'#ffb46c',(.6,.6),(.3,10,2.2))
    lamp('AREA',(2.6,6.6,3.0),32,'#ffc890',(.8,.8),(1,10,2.1))
    lamp('AREA',(.2,8.2,3.9),10,'#ffc080',(2,.4),(0,10,2))
    lamp('AREA',(4.6,10.9,3.2),14,'#6f90c0',(.6,.6),(3.9,11.5,0))
    return dict(bloom=.6,vignette=.36,limit=188)

# ---------------- 60, Ancient Public Baths ----------------
def tinted(o,cols):
    a=o.data.color_attributes.new('tint','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.array(cols,np.float32).ravel())
def tesserae(pick_col,x0,x1,y0,y1,size,fz,m):
    """A floor of small cut stones, each a little out of true; pick_col(x,y) gives its colour."""
    S=Soup(); cols=[]; gap=size*.09
    for j in range(int((y1-y0)/size)):
        for i in range(int((x1-x0)/size)):
            x=x0+(i+.5)*size+rnd(-1,1)*gap*.4; y=y0+(j+.5)*size+rnd(-1,1)*gap*.4
            if K.R.random()<.006: continue
            h=(size-gap)/2; z=fz(x,y)+rnd(-.0012,.0012)
            v=[(x+a*h*rnd(.85,1.1),y+b*h*rnd(.85,1.1),z+rnd(-.0008,.0008)) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
            v+=[(a,b,c-.008) for a,b,c in v]
            S.add(v,[(0,1,2,3),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
            cols+=[K.shade(pick_col(x,y),.14,.04)]*8
    o=S.make([m],False); tinted(o,cols); return o

def baths():
    sky([(-.05,'#181410'),(.2,'#27303c'),(1,'#38485c')],.5)
    def marblem(name,tint,size=1.6,rough=(.18,.45),**d):
        s=Surface(name,coat=.2).scanned('marble_01',size,tint,.5,.9,.002,rough)
        s.dirt(**(d or dict(blotch=.45,streak=.45,low=.5,crease=.8))); return s.done()
    marble=marblem('marble','#cfc4ae'); veined=marblem('greenstone','#56685a',1.0); rose=marblem('rose','#9a5a48',1.0)
    def plasterm(name,col,worn=.5):
        s=Surface(name).scanned('painted_plaster_wall',2.4,'#ffffff',0,1.25,.006,(.6,.95))
        s.col=s.mix(s.col,s.rgb(col),1,'MULTIPLY')
        chip=s.span(s.noise(3.2,10,rough=.75),.6,.63); s.col=s.mix(s.col,s.rgb('#8f7e64'),s.math('MULTIPLY',chip,s.span(s.noise(.8,3),.5,.65,0,worn*1.6)))
        s.dirt('#2e1e10',blotch=.5,streak=.6,low=.3,crease=.8,reach=.2); return s.done()
    red=plasterm('red','#8a3020'); ochre=plasterm('ochre','#b0843c'); cream=plasterm('cream','#c8b48c',.3); black=plasterm('black','#262220'); green=plasterm('green','#405a44'); blue=plasterm('blue','#2e4c60')
    bronze=Surface('bronze',.35,1,'#8a6430').dirt('#2c4030',blotch=.7,crease=.9).done()
    dark=mottled('hollow',['#0a0806','#14100c'],6,.9,0)
    water=Surface('channel',.03,col='#0e1a18'); water.height.append((water.noise(5,2,(1,2,1)),.004)); water=water.done()
    grout=scanned('grout','dirty_concrete',.9,'#7a6e5c',.4,.7,.004,(.8,1),blotch=.7,crease=.8)
    stonev=Surface('tessera'); stonev.col=stonev.attr('tint'); stonev.col=stonev.mix(stonev.col,stonev.rgb('#201810'),stonev.span(stonev.noise(1.3,9),.45,.75,0,.55))
    stonev.rough=stonev.span(stonev.noise(2.5,8),.35,.65,.22,.7); stonev.height.append((stonev.noise(60,3),.001)); stonev=stonev.done()
    lintel=scanned('timber','dark_wood',1.2,'#8a6446',.8,.8,.006,(.4,.8),blotch=.5,crease=.9)
    # ---- the wall: marble foot, painted panels, a cornice; an arched niche in the middle
    Y=10.0; NW=.95; NZ=2.25
    def arch_pts(r,z,n=30): return [(r*math.cos(a),z+r*math.sin(a)) for a in np.linspace(0,math.pi,n)]
    wall=[(-7,0),(-NW,0),*arch_pts(NW,NZ)[::-1],(NW,0),(7,0),(7,4.7),(-7,4.7)]
    mesh([(x,Y,z) for x,z in wall],[tuple(range(len(wall)))],cream)
    mesh([(x,Y+.45,z) for x,z in [(-NW,0),(NW,0),*arch_pts(NW,NZ)]],[tuple(range(32))],blue)
    edge=[(-NW,0),*arch_pts(NW,NZ)[::-1],(NW,0)]
    mesh([(x,y,z) for y in(Y,Y+.45) for x,z in edge],[(i,i+1,len(edge)+i+1,len(edge)+i) for i in range(len(edge)-1)],ochre,True)
    def panel(x0,x1,z0,z1,m,y=Y-.004,frame=None,w=.035):
        block((x0+x1)/2,y,(z0+z1)/2,x1-x0,.006,z1-z0,m,.002)
        if frame:
            for a,b,c,d in(((x0+x1)/2,z0,x1-x0+w,w),((x0+x1)/2,z1,x1-x0+w,w),(x0,(z0+z1)/2,w,z1-z0),(x1,(z0+z1)/2,w,z1-z0)): block(a,y-.006,b,c,.012,d,frame,.003)
    for a,b in((-6.9,-4.55),(-4.15,-1.95),(1.95,4.15),(4.55,6.9)):
        panel(a+.08,b-.08,1.35,3.1,red,frame=black,w=.09); panel(a+.24,b-.24,1.52,2.93,red,Y-.008,cream,.018)
        c=(a+b)/2
        # a garland sprig in the middle of each panel
        G=Soup()
        for sd in(-1,1):
            pts=[(c+sd*.5*t,Y-.022,2.25-.22*math.sin(t*math.pi*.9)) for t in np.linspace(0,1,14)]
            tube(G,pts,.007,6,0)
            for p in pts[1:]:
                for q in(-1,1): blade(G,[(p[0]+sd*.11*k*.6,p[1]-.004,p[2]+q*.09*k) for k in np.linspace(0,1,5)],[.006,.035,.04,.025,.003],(-q*sd,0,.6),.0,.002,0)
        G.make([ochre if int(c)%2 else green],False)
    for a,b in((-6.9,-1.95),(1.95,6.9),(-1.55,-NW-.12),(NW+.12,1.55)):
        x=a
        while x<b-.05:
            w=min(1.15,b-x); block(x+w/2,Y-.025,.62,w-.008,.05,1.14,marble,.006); x+=w
    for a,b in((-7,-NW-.12),(NW+.12,7)):
        run([(Y,1.19),(Y-.09,1.21),(Y-.09,1.25),(Y-.06,1.28),(Y,1.3)],a,b,marble)
    for i in range(28):
        a0=math.pi*i/28+.004; a1=math.pi*(i+1)/28-.004
        prism([(r*math.cos(a),NZ+r*math.sin(a)) for r,a in((NW,a0),(NW+.2,a0),(NW+.2,a1),(NW,a1))],Y-.06,Y+.02,veined if i%2 else marble,.006)
    for sd in(-1,1): block(sd*(NW+.1),Y-.03,(NZ)/2,.2,.09,NZ,marble,.008); block(sd*(NW+.1),Y-.06,NZ-.02,.3,.16,.09,marble,.01)
    run([(Y,3.28),(Y-.07,3.3),(Y-.07,3.36),(Y-.14,3.42),(Y-.14,3.48),(Y,3.52)],-7,7,marble)
    for a,m in((-6.6,green),(-4.0,black),(-1.45,black),(1.45,black),(4.0,black),(6.6,green)): panel(a-.9,a+.9,3.66,4.12,m,frame=ochre,w=.04)
    for k in range(95): block(-6.6+k*.14,Y-.05,3.22,.075,.1,.075,marble,.006)
    # the basin in the niche, and its spout
    lathe([(0,-.12),(.12,-.1),(.3,-.02),(.52,.08),(.56,.13),(.53,.16),(.47,.14),(.28,.07),(0,.05)],marble,(0,Y+.1,1.08),48)
    lathe([(0,0),(.16,0),(.17,.06),(.09,.12),(.07,.7),(.1,.82),(.14,.96),(0,.98)],veined,(0,Y+.13,0),32)
    lathe([(0,0),(.47,0),(0,.001)],water,(0,Y+.1,1.205),48)
    lathe([(.12,0),(.11,.03),(.075,.04),(.055,.07),(0,.075)],bronze,(0,Y+.44,1.75),32,(math.pi/2,0,0))
    rod([(0,Y+.38,1.73),(0,Y+.25,1.7),(0,Y+.22,1.62)],.022,bronze)
    rod([(0,Y+.215,1.62),(0,Y+.19,1.4),(0,Y+.185,1.21)],.007,Surface('jet',.05,col='#a8c0c0').done(),2)
    for k in range(12):
        a=k*math.pi/6; block(math.cos(a)*.19,Y+.435,1.75+math.sin(a)*.19,.07,.012,.035,bronze,.004,(0,-a,0))
    # ---- the long bench: marble slabs on carved feet, slots cut in the front
    for a,b in((-6.9,-.72),(.72,6.9)):
        n=round((b-a)/1.03); w=(b-a)/n
        for i in range(n):
            x=a+(i+.5)*w
            block(x,9.6,.54,w-.012,.62,.085,marble,.012)
            block(x,9.34,.28,w-.012,.06,.43,marble,.008)
            prism([(x+.04*math.cos(t),.34+.04*math.sin(t)) for t in np.linspace(-1.2,4.34,18)]+[(x-.016,.14),(x+.016,.14)],9.306,9.32,dark,0)
            lathe([(0,0),(.075,0),(.1,.006),(0,.007)],dark,(x,9.52,.583),20)
        for x in np.arange(a+.05,b+.01,w):
            prism([(x-.07,0),(x+.07,0),(x+.055,.1),(x+.075,.32),(x+.1,.5),(x-.1,.5),(x-.075,.32),(x-.055,.1)],9.27,9.33,veined,.012)
    # ---- the water channel in the floor, a stone gutter
    for y,d,z in((8.45,.14,.0),(9.0,.14,.0)): 
        for i in range(12): block(-6.6+i*1.2,y,z-.045,1.19,d,.11,marble,.012)
    mesh([(-7,8.5,-.075),(7,8.5,-.075),(7,8.95,-.075),(-7,8.95,-.075)],[(0,1,2,3)],water)
    block(0,8.72,-.2,14,.45,.1,grout,0)
    # ---- the mosaic floor
    def col(x,y):
        cell=.052; ax=abs(x)
        u=x; v=y-6.6
        def pale(): return '#b9ab8c'
        if abs(y-8.2)<.075 or abs(y-4.75)<.075: return pale()
        if 7.6<y<8.08:   # a running key
            q=int((x+20)/cell)%12; r=int((y-7.6)/cell)
            key=['111111111100','000000000100','111111100100','100000100100','100111100100','100100000100','100111111100','100000000000','111111111111']
            return pale() if key[8-min(8,r)][q]=='1' else '#2a2420'
        if ax>1.95:
            d=abs(((x+20)%1.1)-.55)+abs(((y+.25)%1.1)-.55)
            if d<.13: return '#8a3a24'
            if .2<d<.27: return pale()
            if .42<d<.49: return '#9a7a48'
            return '#33302a'
        if 1.72<ax<1.83: return pale()
        d=abs(((x+20+.35)%.7)-.35)+abs(((y+.0)%.7)-.35)
        if d<.05: return '#7a6a50'
        return '#2c2925' if int((x+20)/.35+(y/.35))%2 else '#3a332a'
    tesserae(col,-6.4,6.4,4.35,8.36,.042,lambda x,y:.004*fbm((x,y,0),1.5),stonev)
    block(0,6.3,-.06,14,4.3,.11,grout,0); block(0,9.55,-.06,14,.95,.115,marble,0)
    peb=[K.stone(grout,1,.4) for i in range(4)]
    pebbles(peb,350,-6,6,4.4,8.35,lambda x,y:0,.004,.012,1.0); pebbles(peb,200,-6,6,9.1,9.3,lambda x,y:0,.006,.02,1)
    # ---- columns
    def column(x,y):
        block(x,y,.07,.62,.62,.14,marble,.015)
        lathe([(0,.14),(.3,.14),(.31,.19),(.26,.23),(.28,.28),(.23,.31),(0,.31)],marble,(x,y,0),48)
        n=120; zs=np.linspace(.31,3.55,26)
        v=[]
        for z in zs:
            u=(z-.31)/3.24; r=.22-.035*u**1.6
            for i in range(n):
                a=2*math.pi*i/n; fl=1-.085*abs(math.sin(a*10))**.6 if z<3.5 else 1
                chip=1-.12*max(0,fbm((math.cos(a)*r+x,math.sin(a)*r,z),7)-.45)
                v.append((x+r*fl*chip*math.cos(a),y+r*fl*chip*math.sin(a),float(z)))
        mesh(v,[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(25) for i in range(n)],marble,True).data.set_sharp_from_angle(angle=math.radians(40))
        lathe([(0,3.55),(.2,3.55),(.22,3.6),(.19,3.63),(.2,3.7),(.27,3.84),(.3,3.88),(0,3.9)],marble,(x,y,0),48)
        L=Soup()
        for k in range(16):
            a=k*math.pi/8
            for h,rr,hh in((3.63,.19,.19),(3.66,.2,.11))[k%2:k%2+1]:
                d=Vector((math.cos(a),math.sin(a),0))
                blade(L,[Vector((x,y,h))+d*(rr+.015+.1*t**3)+Vector((0,0,hh*t-(.05*t**5))) for t in np.linspace(0,1,7)],[.07,.085,.09,.075,.06,.035,.006],(-math.sin(a),math.cos(a),0),.3,.012)
        L.make([marble],False)
        block(x,y,3.93,.66,.66,.09,marble,.012)
    for x in(-4.3,-1.55,1.55,4.3): column(x,9.0)
    block(0,9.0,4.14,14,.5,.34,marble,.015); run([(8.75,4.3),(8.6,4.36),(8.6,4.45),(8.75,4.47)],-7,7,marble)
    for k in range(50): block(-7+k*.29,8.74,4.14,.1,.03,.26,veined,.004)
    block(0,9.5,4.8,14,1.6,.3,lintel,0)
    # ---- oil lamps
    flame=emitter('#ffb050',18)
    def lampbowl(x,y,z,p):
        lathe([(0,-.05),(.05,-.045),(.1,-.01),(.105,.015),(.08,.02),(.07,0),(0,-.005)],bronze,(x,y,z),24)
        lathe([(0,0),(.016,.02),(.011,.055),(0,.095)],flame,(x,y,z),12)
        lamp('POINT',(x,y-.02,z+.09),p,'#ff9c48',.035)
    for x in(-3.05,3.05):
        for dx in(-.16,0,.16): rod([(x,9.93,3.0),(x+dx*.6,9.75,2.55),(x+dx,9.7,2.22 if dx else 2.2)],.004,bronze,1)
        rod([(x,10,3.02),(x,9.93,3.0)],.012,bronze)
        for dx in(-.16,.16): lampbowl(x+dx,9.7,2.2,9)
        lathe([(0,0),(.05,0),(.19,.035),(.2,.05),(0,.05)],bronze,(x,9.72,2.14),32)
    for x in(-1.12,1.12):
        for k in range(3):
            a=k*2.1+1; rod([(x+.17*math.cos(a),9.05+.17*math.sin(a),.0),(x+.04*math.cos(a),9.05+.04*math.sin(a),.22),(x,9.05,.3)],.012,bronze)
        rod([(x,9.05,.28),(x,9.05,1.55)],.016,bronze); lathe([(0,0),(.03,0),(.09,.03),(.1,.045),(0,.045)],bronze,(x,9.05,1.55),24)
        lampbowl(x,9.05,1.65,10)
    lamp('AREA',(-4.5,5.6,4.0),120,'#ffdcb0',(1.2,1.2),(.5,10,1))
    lamp('AREA',(3.8,6.0,4.2),45,'#98b4d8',(1.4,1.0),(-.5,10,1.2))
    lamp('AREA',(0,9.95,3.0),16,'#a8c4e0',(.8,.3),(0,10.4,1.2))
    return dict(bloom=.55,vignette=.34,limit=188)

# ---------------- 59, Bronze Age Brick Town ----------------
def brickm(name,size=.7,bump=.008,**d):
    """Fired clay: the grain of a scan, the colour of each brick from its own tint."""
    s=Surface(name).scanned('clay_floor_001',size,'#ffffff',0,2.1,bump,(.7,1)); s.col=s.mix(s.col,s.attr('tint'),1,'MULTIPLY')
    s.col=s.mix(s.col,s.rgb('#3a2016'),s.span(s.noise(2.2,9),.5,.72,0,.55))
    s.col=s.mix(s.col,s.rgb('#c4aa8c'),s.span(s.noise(3.4,9,shift=(3,1,5)),.58,.75,0,.4))   # salt
    s.height.append((s.noise(30,4),.003)); s.dirt(**(d or dict(low=.6,streak=.4,crease=.7,blotch=.3))); return s.done()
TONES=['#a86a4c','#985a40','#b47e5a','#8a5440','#a8765a','#9c664a']
def courses(T,x0,x1,z0,z1,y,holes=(),w=.27,h=.082,joint=.012,shift=0):
    for j in range(int(round((z1-z0)/h))):
        z=z0+(j+.5)*h; x=x0-((j+shift)%2)*w/2
        while x<x1:
            a,b=max(x,x0),min(x+w,x1)
            for hx0,hx1,hz0,hz1 in holes:
                if hz0<z<hz1:
                    if a<hx0<b: b=hx0
                    if a<hx1<b: a=hx1
                    if a>=hx0 and b<=hx1: b=a
            if b-a>.035: T.add((a+b)/2,z,b-a-joint*rnd(.7,1.4),h-joint*rnd(.7,1.3),y+rnd(-.008,.008),K.shade(pick(TONES),.13,.04),.09,.007,.02,0,K.R.random()<.12)
            x+=w
def town():
    sky([(-.05,'#5a3a28'),(.01,'#d8b088'),(.1,'#98a4b4'),(.35,'#3c5c8c'),(1,'#18284c')],1.0,'#d8c4ac',.45)
    face=brickm('brick'); pave=brickm('paver',.8,.006,blotch=.6,crease=.8)
    slab=brickm('slab',1.1,.01,blotch=.5,crease=.9)
    mortar=scanned('mortar','brown_mud_dry',1.0,'#8a6c50',.4,.9,.012,(.9,1),crease=.8,blotch=.4)
    plaster=scanned('mudplaster','clay_plaster',2.0,'#b88c60',.5,.9,.012,(.85,1),blotch=.6,streak=.7,low=.6,crease=.8,reach=.2)
    wood=scanned('door','weathered_brown_planks',1.1,'#8a6444',.75,.8,.01,(.5,.95),blotch=.6,low=.7,crease=.9)
    beam=scanned('beam','bark_brown_02',.7,'#9a7a5a',.6,.8,.012,(.7,1),crease=.8)
    clay=scanned('clay','clay_floor_001',.7,'#c07048',.55,1.0,.004,(.55,.85),blotch=.55,crease=.8,low=.4)
    clay2=scanned('clay2','clay_floor_001',.9,'#b89068',.4,1.0,.004,(.6,.9),(2,1,0),blotch=.7,crease=.8)
    dark=mottled('slip',['#2c1a12','#3c2418'],8,.6,.001)
    dk=mottled('hollow',['#0c0806','#161008'],6,.95,0)
    water=Surface('gutter',.05,col='#1a1610').done()
    reed=mottled('reed',['#8a7444','#a89058','#5c4c2e'],6,.7,.001)
    Y=10.0; DX=-.8; DW=.6; DH=2.25; LX0,LX1=.55,1.95; TOP=3.5
    # ---- the front wall, the door in it, a lane going off beside it
    T=K.Tiles()
    doorhole=(DX-DW,DX+DW,0,DH+.32); win=(-3.55,-2.95,1.75,2.35); win2=(3.05,3.6,1.9,2.5)
    courses(T,-7,LX0,0,TOP,Y,[doorhole,win]); courses(T,LX1,7,0,TOP,Y,[win2])
    for a,b in((-7,LX0),(LX1,7)):
        courses(T,a,b,TOP+.085,TOP+.17,Y-.06,w=.135); courses(T,a,b,TOP+.17,TOP+.34,Y-.03,shift=1)
    # corbelled head over the door, steps inward course by course
    for k in range(4):
        z=DH+k*.082+.041; inner=DW*(.42+.19*k) if k<3 else 0
        if k<3:
            for sd in(-1,1):
                a,b=DX+sd*inner,DX+sd*DW; T.add((a+b)/2,z,abs(b-a)-.008,.07,Y-.012,K.shade(pick(TONES),.12),.09,.006)
        else:
            x=DX-DW
            while x<DX+DW-.02: T.add(x+.05,z,.09,.078,Y-.02,K.shade(pick(TONES),.14),.09,.006); x+=.1
    for a in(DH+.33,):
        x=DX-DW-.1
        while x<DX+DW+.08: T.add(x+.045,a+.045,.08,.085,Y-.04,K.shade('#b06844',.14),.09,.006); x+=.09
    T.make([face])
    def back(x0,x1,z0,z1,y=Y+.09): block((x0+x1)/2,y+.1,(z0+z1)/2,x1-x0,.2,z1-z0,mortar,0)
    back(-7,-3.55,0,TOP+.3); back(-2.95,DX-DW,0,TOP+.3); back(-3.55,-2.95,0,1.75); back(-3.55,-2.95,2.35,TOP+.3); back(DX+DW,LX0,0,TOP+.3); back(DX-DW,DX+DW,DH+.32,TOP+.3)
    back(LX1,3.05,0,TOP+.3); back(3.6,7,0,TOP+.3); back(3.05,3.6,0,1.9); back(3.05,3.6,2.5,TOP+.3)
    for x0,x1,z0,z1 in(win,win2):
        block((x0+x1)/2,Y+.3,(z0+z1)/2,x1-x0,.05,z1-z0,dk,0)
        for x in np.arange(x0+.1,x1,.13): rod([(x,Y+.06,z0),(x,Y+.06,z1)],.018,wood,2)
        block((x0+x1)/2,Y-.03,z0-.03,x1-x0+.14,.16,.07,wood,.01); block((x0+x1)/2,Y-.02,z1+.035,x1-x0+.18,.14,.08,wood,.01)
    # door of planks
    block(DX,Y+.42,DH/2,2*DW,.1,DH+.6,dk,0)
    x=DX-DW+.09
    while x<DX+DW-.12:
        w=rnd(.17,.24); w=min(w,DX+DW-.09-x); block(x+w/2,Y+.16+rnd(-.006,.006),DH/2,w-.012,.06,DH-.05,wood,.008); x+=w
    for z in(.42,1.62):
        block(DX,Y+.11,z,2*DW-.2,.04,.13,wood,.01)
        for x in np.linspace(DX-DW+.16,DX+DW-.16,7): lathe([(.022,0),(.015,.014),(0,.018)],dk,(x,Y+.088,z),12,(math.pi/2,0,0))
    for x in(DX-DW+.045,DX+DW-.045): block(x,Y+.06,DH/2,.09,.2,DH,beam,.02)
    block(DX,Y+.02,DH+.02,2*DW,.2,.11,beam,.02)
    rod([(DX+.3+.07*math.cos(a),Y+.075,1.1+.07*math.sin(a)) for a in np.linspace(0,6.29,20)],.012,dk,2)
    block(DX,Y-.14,.05,2*DW+.3,.42,.1,mortar,.02)
    # beam ends and a clay rain spout under the parapet
    for x in np.arange(-6.6,6.8,.62):
        if LX0-.1<x<LX1+.1: continue
        rod([(x,Y+.1,TOP-.17),(x+rnd(-.01,.01),Y-.16-rnd(0,.05),TOP-.17)],.055,beam,2)
    for x in(-2.35,2.5):
        rod([(x,Y,TOP+.02),(x,Y-.42,TOP-.06)],.07,clay,3); rod([(x,Y-.425,TOP-.061),(x,Y-.43,TOP-.062)],.048,dk,3)
    # ---- the lane beside: brick sides, a well, another door, houses beyond
    T=K.Tiles(); courses(T,Y,19,0,3.3,0,[(12.2,13.2,0,2.0)])
    o=T.make([face]); o.rotation_euler=(0,0,math.pi/2); o.location=(LX0,0,0)
    T=K.Tiles(); courses(T,-19,-Y,0,2.9,0,shift=1)
    o=T.make([face]); o.rotation_euler=(0,0,-math.pi/2); o.location=(LX1,0,0)
    block(LX0-.17,14.6,1.65,.2,8.8,3.3,mortar,0); block(LX1+.17,14.6,1.45,.2,8.8,2.9,mortar,0)
    for x,zt in((LX0,3.3),(LX1,2.9)):
        for y in np.arange(Y+.14,19,.28): block(x,y,zt+.05,.2,.26,.09,plaster,.02)
    block(LX0-.02,12.7,1.0,.04,1.0,2.0,wood,.01); block(LX0+.02,12.7,2.05,.1,1.3,.11,beam,.02)
    for y in(10.9,11.6,13.9,14.6,15.3): rod([(LX0-.05,y,2.55),(LX0+.14,y,2.55)],.05,beam,2)
    def house(x,y,w,h,m):
        block(x,y+.6,h/2,w,1.2,h,m,.05); block(x,y+.6,h+.07,w+.1,1.3,.12,mortar,.03)
        for dx in np.linspace(-w*.3,w*.3,3): block(x+dx,y-.01,h*.68,.2,.05,.34,dk,.01); block(x+dx,y-.04,h*.68+.2,.3,.08,.05,beam,.01)
    house(1.0,19.2,2.6,3.0,plaster); house(2.9,22,2.4,4.6,plaster); house(-.9,26,3,5.4,plaster); house(5.5,30,5,4.0,plaster); house(-6,14,4,4.6,plaster); house(7.5,16,4,5.0,plaster)
    def well(x,y,r,h):
        T=Soup(); cols=[]
        for j in range(int(h/.085)):
            n=16
            for i in range(n):
                a0=(i+(j%2)*.5)*2*math.pi/n+.02; a1=a0+2*math.pi/n-.05; z=j*.085
                v=[(x+rr*math.cos(a),y+rr*math.sin(a),zz+rnd(-.003,.003)) for zz in(z,z+.072) for rr,a in((r-.13,a0),(r,a0),(r,a1),(r-.13,a1))]
                T.add(v,[(0,3,2,1),(4,5,6,7),(1,2,6,5),(0,4,7,3),(0,1,5,4),(2,3,7,6)]); cols+=[K.shade(pick(TONES),.14,.04)]*8
        o=T.make([face],False); tinted(o,cols); b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=2
        lathe([(0,0),(r-.12,0),(r-.12,h-.1)],dk,(x,y,0),32)
    well(1.4,12.6,.42,.68); well(3.0,9.25,.46,.6)
    for sd in(-1,1): tube_=Soup(); tube(tube_,[(3.0+sd*.5,9.25,0),(3.0+sd*.5,9.25,1.35),(3.0+sd*.47,9.25,1.55)],[.055,.05,.04],10,0,.15,8); tube_.make([beam])
    rod([(2.45,9.25,1.42),(3.55,9.25,1.42)],.045,beam,2)
    rod([(3.0,9.2,1.42),(3.02,9.18,1.02)],.009,reed,1); jar(clay2,3.02,9.18,.78,.24,.11,.7)
    # ---- paving in herringbone, the covered drain across it
    def paving(x0,x1,y0,y1):
        T=K.Tiles(); w=.125
        for i in range(int(x0/w)-2,int(x1/w)+2):
            for j in range(int(y0/w)-2,int(y1/w)+2):
                k=(i-j)%4
                if k==0: cx,cy,sx,sy=(i+1)*w,(j+.5)*w,2*w,w
                elif k==2: cx,cy,sx,sy=(i+.5)*w,(j+1)*w,w,2*w
                else: continue
                if not(x0<cx<x1 and y0<cy<y1): continue
                T.add(cx,cy,sx-.01,sy-.01,-(.006*fbm((cx,cy,0),1.4)+rnd(-.003,.003)),K.shade(pick(['#80503c','#744636','#8a5a42','#6c4434']),.12,.04) if K.R.random()<.9 else K.shade('#5a3a2e',.2),.05,.007,.02,0,K.R.random()<.1)
        o=T.make([pave]); o.rotation_euler=(-math.pi/2,0,0)
    paving(-6.4,6.4,4.3,8.3); paving(-6.4,6.4,8.82,9.98); paving(LX0,LX1,10,19)
    block(0,6.3,-.07,14,4.0,.1,mortar,0); block(0,9.5,-.07,14,1.4,.1,mortar,0); block(1.25,14.5,-.07,1.4,9,.1,mortar,0)
    mesh([(-7,8.3,-.09),(7,8.3,-.09),(7,8.82,-.09),(-7,8.82,-.09)],[(0,1,2,3)],water)
    T=K.Tiles(); x=-6.5
    while x<6.5:
        w=rnd(.19,.3)
        if not(.15<x<.55 or -3.5<x<-3.15): T.add(x+w/2,8.56+rnd(-.012,.012),w-.014,.55,-(.012+rnd(-.004,.006)),K.shade(pick(['#c2a27e','#b0906c','#c8aa84']),.1),.07,.012,.015,0,K.R.random()<.25)
        x+=w
    o=T.make([slab]); o.rotation_euler=(-math.pi/2,0,0)
    for y in(8.27,8.85):
        T=K.Tiles()
        for i in range(52): T.add(-6.5+i*.25,y,.24,.075,-.008+rnd(-.003,.003),K.shade('#8a4a30',.14),.08,.008)
        o=T.make([pave]); o.rotation_euler=(-math.pi/2,0,0)
    rod([(-2.2,10.05,.28),(-2.2,9.72,.2)],.075,clay,3); rod([(-2.2,9.718,.199),(-2.2,9.712,.198)],.052,dk,3)
    # ---- pots, baskets, a reed mat hung up, grit and straw
    jar(clay,-1.72,9.6,0,.72,.26,.55,dark); jar(clay2,-2.7,9.65,0,1.0,.33,.45,dark); jar(clay,-3.15,9.3,0,.46,.25,.75); jar(clay2,-1.95,9.05,0,.34,.19,.7,dark)
    jar(clay,.22,9.75,0,.5,.19,.55,dark); jar(clay2,4.4,9.6,0,.85,.34,.5,dark); jar(clay,4.95,9.4,0,.5,.24,.7); jar(clay2,-4.7,9.55,0,.6,.3,.65)
    jar(clay,1.8,14.5,0,.7,.22,.55,dark); jar(clay2,.75,15.3,0,.55,.24,.7)
    for x in np.arange(2.15,2.95,.028): rod([(x,9.93,2.45),(x+rnd(-.006,.006),9.9,.95+rnd(-.03,.03))],.012,reed,1)
    for z in(1.2,1.75,2.3): rod([(2.12,9.885,z),(2.98,9.885,z)],.008,dark,1)
    grit=[K.stone(mortar,1,.4) for i in range(5)]
    pebbles(grit,500,-6,6,4.4,9.95,lambda x,y:.004,.005,.018,1.0); pebbles(grit,220,-6,6,9.75,9.98,lambda x,y:0,.012,.045,1)
    for _ in range(260):
        x,y=rnd(-5,5),rnd(5,9.95); a=rnd(0,3.2); l=rnd(.03,.1); rod([(x,y,.01),(x+l*math.cos(a),y+l*math.sin(a),.012)],.0022,reed,1,False)
    weed=clump(mottled('weed',['#566a2a','#7a7a34'],8,.7,.001),34,.2,.014,.05,.8)
    for x in(-5.3,-3.6,-.1,.5,2.05,3.6,5.2): place(weed,(x,9.93,0),(0,0,rnd(0,6)),rnd(.6,1.2))
    sun((-.55,-.38,.74),4.6,'#ffdcb0',1.5)
    lamp('AREA',(1.2,11.2,3.6),35,'#ffd0a0',(.8,1.5),(1.3,14,.5))
    lamp('AREA',(3.5,5,3.5),40,'#98b0d8',(2.5,2),(0,10,1))
    lamp('AREA',(1.25,15,6),120,'#ffd8a8',(1,3),(1.25,15,0))
    return dict(bloom=.4,vignette=.34,limit=188)

# ---------------- 61, Viking Village ----------------
def shield(mats,x,y,z,r,design,wood,iron,tilt=0):
    """A round board shield, its boss and rim, painted in an invented pattern of wedges or rings."""
    a_,b_=mats; n=96; rs=np.linspace(0,r,26)
    V=[(x+rr*math.cos(2*math.pi*i/n),y-.035*(1-(rr/r)**2)+.004*math.sin(rr*math.cos(2*math.pi*i/n)*34)**8,z+rr*math.sin(2*math.pi*i/n)) for rr in rs for i in range(n)]
    F=[]; I=[]
    for k in range(25):
        for i in range(n):
            F.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i)); t=2*math.pi*(i+.5)/n+tilt; q=(k+.5)/25
            I.append(design(t,q)%2)
    o=mesh(V,F,a_,True); o.data.materials.append(b_); o.data.polygons.foreach_set('material_index',I)
    so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.025
    rod([(x+r*math.cos(t),y,z+r*math.sin(t)) for t in np.linspace(0,6.29,72)],.022,wood,3)
    for t in np.linspace(0,6.28,18)[:-1]: ball_=Soup(); ball(ball_,(x+r*.99*math.cos(t),y-.024,z+r*.99*math.sin(t)),.011,6); ball_.make([iron])
    lathe([(r*.27,0),(r*.25,.012),(r*.18,.02),(r*.16,.045),(r*.11,.085),(r*.05,.1),(0,.103)],iron,(x,y-.028,z),32,(math.pi/2,0,0))
    for t in np.linspace(0,6.28,7)[:-1]: ball_=Soup(); ball(ball_,(x+r*.225*math.cos(t),y-.052,z+r*.225*math.sin(t)),.012,6); ball_.make([iron])

def village():
    sky([(-.05,'#202a28'),(.01,'#a8b4b4'),(.08,'#c4b49c'),(.2,'#7890a8'),(.5,'#3c5478'),(1,'#1c2c48')],1.0,'#d0d0d4',.6,((.2,1,.06),'#ffd8a0',30,.8))
    timbers=[scanned('plank%d'%i,'rough_wood',1.5,c,.6,b*1.1,.02,(.6,1),(i*.7,0,i),blotch=.7,streak=.7,low=.8,crease=.9,reach=.1) for i,(c,b) in enumerate((('#8a6a50',.75),('#7a5c44',.65),('#9a7c60',.7)))]
    carve=scanned('carved','dark_wood',1.0,'#9a7050',.8,1.0,.008,(.45,.85),blotch=.5,crease=.9)
    split=scanned('split','rough_wood',.8,'#c09a68',.7,.85,.008,(.7,1),crease=.8,blotch=.5)
    bark=scanned('bark','bark_brown_02',.5,'#8a6c54',.7,.7,.02,(.7,1),crease=.8)
    soil=scanned('sod','forest_floor',1.4,'#6a5a40',.6,.7,.05,(.9,1),crease=.8)
    mud=Surface('mud').scanned('brown_mud_02',2.0,'#80705c',.6,.55,.04,(.25,.85)).dirt('#14100a',blotch=.8,crease=.6).done()
    stonem=scanned('footing','rock_boulder_cracked',1.0,'#8a8478',.35,.8,.03,(.7,1),dust=.3,crease=.8,blotch=.4)
    iron=Surface('iron',.45,.9,'#4a4a4e').dirt('#2a1a10',blotch=.8,crease=.8).done()
    def paint(n,c): return Surface(n,.6,col=c).scanned('weathered_planks',.9,c,0,2.2,.004,(.45,.85)).dirt('#3a2a1c',blotch=.7,crease=.8).done()
    red,cream,blue,black,ochre=(paint(n,c) for n,c in(('sred','#7a2418'),('scream','#b8a47c'),('sblue','#274054'),('sblack','#1c1a18'),('sochre','#a87428')))
    grass=[mottled('grass%d'%i,c,3,.6,.001) for i,c in enumerate((['#4a6a24','#647c2c','#30481a'],['#6a7430','#8a8440','#40501e']))]
    water=Surface('fjord',.07,col='#14242c'); water.height.append((water.noise(1.6,3,(.6,2.4,1)),.02)); water=water.done()
    rockm=Surface('cliff',.95,col='#2c3430'); nz=rockm.n('SeparateXYZ',{'Vector':rockm.n('NewGeometry',out='Normal')},out='Z'); z_=rockm.n('SeparateXYZ',{'Vector':rockm.pos()},out='Z')
    rockm.col=rockm.mix(rockm.col,rockm.rgb('#22381c'),rockm.span(nz,.5,.75)); rockm.col=rockm.mix(rockm.col,rockm.rgb('#d0dae4'),rockm.math('MULTIPLY',rockm.span(z_,26,40),rockm.span(rockm.noise(.12,9,rough=.7),.42,.54)))
    rockm.height.append((rockm.noise(.25,9,rough=.7),1.2)); rockm=rockm.done()
    fir=mottled('fir',['#142418','#1e3020'],1,.9,.02)
    Y=10.0; EAVE=2.85; GX0,GX1=.75,2.45
    # ---- walls of upright planks on a stone footing, a door
    DX=-.66; DW=.52; DH=2.05
    def wall(x0,x1):
        x=x0
        while x<x1-.02:
            w=min(rnd(.19,.31),x1-x); h0=.24
            if abs(x+w/2-DX)<DW+.05: h0=DH+.1
            h=EAVE-h0; block(x+w/2,Y+rnd(-.012,.012),h0+h/2,w-.008,.09,h,pick(timbers),.014,(0,rnd(-.004,.004),0))
            if K.R.random()<.5: rod([(x+w-.004,Y-.05,h0),(x+w-.004,Y-.05,EAVE)],.018,timbers[1],2)
            x+=w
        for a,b in((x0,min(x1,DX-DW)),(max(x0,DX+DW),x1)):
            if b>a: block((a+b)/2,Y+.12,EAVE/2,b-a,.1,EAVE,soil,0)
        if x0<DX<x1: block(DX,Y+.12,(DH+EAVE)/2,2*DW,.1,EAVE-DH,soil,0)
        x=x0
        while x<x1:
            r=rnd(.13,.24)
            if abs(x+r-DX)>DW+r*.6: rock((x+r*.8,Y-.04,rnd(.08,.13)),(r,.17,rnd(.11,.17)),stonem,.35,4)
            x+=r*1.55
        for z in(.34,EAVE-.1): 
            for a,b in ((x0,min(x1,DX-DW)),(max(x0,DX+DW),x1)) if z<1 else ((x0,x1),):
                if b-a>.1: block((a+b)/2,Y-.08,z,b-a,.09,.14,timbers[2],.02)
    wall(-7,GX0); wall(GX1,7)
    block(DX,Y+.4,DH/2,2*DW,.06,DH+.2,black,0)
    x=DX-DW
    while x<DX+DW-.02:
        w=min(rnd(.18,.23),DX+DW-x); block(x+w/2,Y+.1,DH/2,w-.01,.06,DH,timbers[0],.01); x+=w
    for z in(.45,1.5):
        rod([(DX-DW+.08,Y+.055,z),(DX+.2,Y+.05,z),(DX+.36,Y+.05,z+.07),(DX+.28,Y+.05,z+.12),(DX+.22,Y+.05,z+.07)],.018,iron,2)
        rod([(DX+.2,Y+.05,z),(DX+.36,Y+.05,z-.07),(DX+.28,Y+.05,z-.12),(DX+.22,Y+.05,z-.07)],.018,iron,2)
    def knot(path,r,m,amp,turns,y):
        """Two cords twined along a path of (x,z)."""
        n=len(path)
        for ph in(0,math.pi):
            pts=[]
            for i,(x,z) in enumerate(path):
                a=Vector((path[min(i+1,n-1)][0]-path[max(i-1,0)][0],path[min(i+1,n-1)][1]-path[max(i-1,0)][1]))
                a.normalize(); k=amp*math.sin(i/(n-1)*turns*2*math.pi+ph)
                pts.append((x-a.y*k,y-.012*math.cos(i/(n-1)*turns*2*math.pi+ph),z+a.x*k))
            rod(pts,r,m,3)
    for sd in(-1,1):
        block(DX+sd*(DW+.08),Y-.08,DH/2,.19,.1,DH,carve,.02)
        knot([(DX+sd*(DW+.08),z) for z in np.linspace(.12,DH-.1,120)],.017,carve,.045,6,Y-.135)
    block(DX,Y-.1,DH+.12,2*DW+.5,.13,.22,carve,.025)
    knot([(x,DH+.12) for x in np.linspace(DX-DW-.15,DX+DW+.15,120)],.018,carve,.055,5,Y-.17)
    # ---- the turf roof: eave boards, sod, grass hanging over
    tufts=[clump(grass[i%2],70,.34,.014,.14,1.1) for i in range(4)]
    for a,b in((-7,GX0+.12),(GX1-.12,7)):
        block((a+b)/2,Y-.24,EAVE+.06,b-a,.62,.13,timbers[1],.02)
        for x in np.arange(a+.2,b,.55): rod([(x,Y,EAVE-.06),(x,Y-.62,EAVE-.04)],.06,bark,2)
        rod([(a,Y-.55,EAVE+.17),(b,Y-.55,EAVE+.17)],.075,bark,2)
        def f(x,y): u=(y-(Y-.5))/3.3; return EAVE+.18+1.75*max(0,u)**.8+.08*fbm((x,y,0),1.5)
        ground(a,b,Y-.5,Y+2.8,int((b-a)*14),40,f,soil)
        for _ in range(int((b-a)*150)):
            x=rnd(a+.05,b-.05); u=rnd(0,1)**1.6; y=Y-.52+u*3.2; place(pick(tufts),(x,y,f(x,y)-.03),(rnd(-.2,.5) if u<.08 else 0,0,rnd(0,6)),rnd(.6,1.3))
        block((a+b)/2,Y-.5,EAVE+.15,b-a,.1,.12,soil,.04)
    for x in(GX0+.02,GX1-.02):
        block(x,Y-.1,EAVE/2,.2,.24,EAVE,timbers[2],.03)
    # ---- a carved post with a curling head
    PX,PY=-1.62,9.45
    S=Soup(); tube(S,[(PX,PY,z) for z in np.linspace(0,2.45,30)],.105,20,0,.04,5); S.make([carve])
    for ph in(0,math.pi*2/3,math.pi*4/3):
        rod([(PX+.112*math.cos(z*7.5+ph),PY+.112*math.sin(z*7.5+ph),z) for z in np.linspace(.35,1.85,110)],.016,carve,3)
    for z in(.3,1.9,2.4): lathe([(.1,-.04),(.135,-.02),(.135,.02),(.1,.04)],carve,(PX,PY,z),32)
    S=Soup(); curl=[(PX+.2-.2*math.cos(t)*(1-t/9),PY,2.48+.2*math.sin(t)*(1-t/9)+.12*min(1,t)) for t in np.linspace(0,5.3,40)]
    tube(S,curl,[.085*(1-i/52) for i in range(40)],14); S.make([carve])
    # ---- shields on the wall
    mats=(red,cream)
    shield((red,cream),-2.45,9.86,1.72,.47,lambda t,q:int(t/(math.pi/4))+(1 if .84<q else 0)*0,carve,iron,.2)
    shield((blue,ochre),.24,9.86,1.78,.3,lambda t,q:int((t+q*3.2)/(math.pi/3)),carve,iron)
    shield((black,cream),-3.6,9.86,1.9,.45,lambda t,q:int(q*5.2),carve,iron)
    shield((cream,blue),3.6,9.86,1.75,.46,lambda t,q:int(t/(math.pi/2))+int(q>.62),carve,iron,.5)
    shield((red,black),4.7,9.86,1.9,.43,lambda t,q:int((t-q*4)/(math.pi/5)),carve,iron)
    # a spear and a coil of rope
    rod([(3.05,9.82,0),(3.2,9.93,2.6)],.022,split,2); lathe([(0,0),(.022,.02),(.05,.1),(0,.34)],iron,(3.2,9.93,2.58),8)
    for k in range(5): rod([(-4.6+(.2-.008*k)*math.cos(a),9.86-.012*(k%2),1.25+(.24-.012*k)*math.sin(a)) for a in np.linspace(0,6.29,40)],.017,split,2)
    # ---- the wood stack
    for j in range(7):
        x=-4.5+(j%2)*.09+j*.03
        while x<-1.98-j*.05:
            r=rnd(.07,.115); zz=.1+j*.165+rnd(-.015,.015); y0=9.28+rnd(-.06,.06)
            S=Soup(); n=12; rad=[r*(1+rnd(-.18,.18)) for _ in range(n)]; a0=rnd(0,6)
            vv=[(x+r+rad[k]*math.cos(a0+2*math.pi*k/n),yy,zz+rad[k]*math.sin(a0+2*math.pi*k/n)) for yy in(y0,9.85) for k in range(n)]
            S.add(vv,[(k,(k+1)%n,n+(k+1)%n,n+k) for k in range(n)],1); S.add(vv[:n],[tuple(range(n))],0); S.make([split,bark],False)
            x+=2*r*.98
    block(-4.62,9.4,.6,.12,.14,1.25,bark,.03)
    # ---- through the gap: a shore, the fjord, mountains with snow, firs
    ground(-12,18,10.4,19,120,40,lambda x,y:-.04-.55*smooth_step(14.5,18.5,y)+.06*fbm((x,y,0),.9),mud)
    mesh([(-300,15,-.4),(300,15,-.4),(300,400,-.4),(-300,400,-.4)],[(0,1,2,3)],water)
    def mount(x0,x1,y0,y1,h,peak,wid,off):
        def f(x,y):
            u=(y-y0)/(y1-y0); k=math.exp(-((x-peak)/wid)**2)
            return -1+h*k*math.sin(math.pi*u)**.8*(1+.5*N.fractal(Vector((x*.03+off,y*.03,off)),.8,2.1,6))
        ground(x0,x1,y0,y1,200,80,f,rockm)
    mount(-60,75,150,260,52,-20,34,2.3); mount(5,150,110,200,40,70,30,7.7); mount(-110,200,280,380,46,40,90,4.2)
    for x,y in((2.6,12.6),(1.0,15.5),(4.2,15)): rock((x,y,0),(rnd(.25,.5),.35,rnd(.2,.3)),stonem,.4,4)
    # a little jetty with posts
    for y in np.arange(14.2,22,.34): block(2.45+rnd(-.03,.03),y,-.12,1.0,.28,.06,timbers[2],.01,(0,0,rnd(-.03,.03)))
    for y in(15,17.5,20,22):
        for x in(1.92,2.98): rod([(x,y,-.6),(x,y,.25+rnd(0,.15))],.07,bark,2)
    def spruce(x,y,z,h):
        S=Soup(); tube(S,[(x,y,z),(x,y,z+h)],[h*.025,.02],7)
        for i in range(22):
            k=.12+.88*i/22; w=h*.24*(1-k)+.12
            for a in range(9):
                an=a*.7+i*2.1+rnd(-.2,.2); p=Vector((x,y,z+h*k)); d=Vector((math.cos(an),math.sin(an),0))
                blade(S,[p+d*w*t+Vector((0,0,-.3*w*t*t+.05*h/10)) for t in np.linspace(0,1,5)],[w*q for q in(.15,.55,.5,.3,.02)],(-d.y,d.x,0),-.3,.01)
        return S.make([fir])
    base=template(spruce(0,0,0,6))
    for _ in range(130):
        x=rnd(14,75); y=rnd(105,135); place(base,(x,y,-.5),(0,0,rnd(0,6)),rnd(.5,1.2))
    for x,y,s_ in((8.5,40,1.0),(10,44,1.3),(12,39,.8),(-4,60,1.1)):
        rock((x,y,-.6),(3.2,2.5,1.0),rockm,.4,4); place(base,(x,y,.1),(0,0,rnd(0,6)),s_)
    fog([rockm,fir],'#8c9cac',60,320,.9); mist(95,-.4,7,'#aab4bc',.6,120,1,.04)
    # ---- the floor: trampled mud, a way of planks across it
    def fz(x,y):
        pud=smooth_step(.12,.4,fbm((x*.9,y*1.3,2),.8,3))*(.3+.7*smooth_step(.6,1.8,abs(x)))
        return .025*fbm((x,y,0),1.4)*(1-pud)+.007*fbm((x,y,3),7)*(1-pud)-.03*pud
    ground(-8,8,4.2,10.5,460,260,fz,mud)
    mesh([(-8,4,-.016),(8,4,-.016),(8,10,-.016),(-8,10,-.016)],[(0,1,2,3)],Surface('puddle',.05,col='#12100c').done())
    y=4.6
    while y<8.9:
        d=rnd(.24,.34); w=rnd(2.6,3.1); cx=-.1+rnd(-.12,.12)
        block(cx,y+d/2,.028+rnd(-.008,.008),w,d-.035,.055,pick(timbers),.012,(rnd(-.012,.012),rnd(-.012,.012),rnd(-.03,.03)))
        for sd in(-1,1): lathe([(.016,0),(.01,.006),(0,.007)],iron,(cx+sd*(w/2-.14),y+d/2,.058),10)
        y+=d
    peb=[K.stone(stonem,1,.4) for i in range(6)]
    pebbles(peb,550,-6,6,4.4,9.9,fz,.008,.03,1.0); pebbles(peb,200,-6,6,9.6,9.9,fz,.02,.06,1)
    for _ in range(380):
        x=rnd(-6,6); y=rnd(9.55,9.95) if K.R.random()<.5 else rnd(5,9.5)
        if abs(x-DX)<.8 or (abs(x)<1.7 and y<9): continue
        place(pick(tufts),(x,y,-.02),(0,0,rnd(0,6)),rnd(.15,.5))
    # a barrel and a bucket
    for x,y,s_ in((4.2,9.35,1.0),(5.0,9.5,.85)):
        lathe([(0,0),(.27*s_,0),(.33*s_,.25*s_),(.35*s_,.42*s_),(.33*s_,.6*s_),(.28*s_,.85*s_),(.25*s_,.85*s_),(.25*s_,.8*s_),(0,.8*s_)],split,(x,y,0),32)
        for z,r in((.08,.29),(.25,.335),(.62,.33),(.78,.295)): lathe([(r*s_,-.025),(r*s_+.01,0),(r*s_,.025)],iron,(x,y,z*s_),32)
    sun((-.6,-.5,.45),2.6,'#ffc890',3)
    sun((.4,.85,.28),2.0,'#ffd0a0',2)
    lamp('AREA',(3,5,3.8),40,'#98b4d8',(2.5,2),(0,10,1))
    return dict(bloom=.45,vignette=.34,limit=188)

PLACES={55:(swamp,0.2),56:(camp,0.2),57:(cave,0.3),58:(river_house,0.95),59:(town,0.4),60:(baths,0.55),61:(village,0.75)}
PLACES={k:v for k,v in PLACES.items() if v}
K.PLACES.update(PLACES)

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=sorted(PLACES)); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=4); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 48),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
