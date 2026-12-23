"""Render the arcade places (art/scenes/room-43.webp .. room-54.webp) with Blender (`bpy`) / Cycles.

    python tools/scenes.py ID                      final, written to art/scenes/room-ID.webp
    python tools/scenes.py ID --preview OUTDIR     480 px wide, 16 samples
    python tools/scenes.py ID --samples N --size PERCENT

A picture is 2160x1200: the back of the place down to row 900, the floor in front of it below.
The camera is level, 1.5 m up, its horizon on row 600, so the seam (y = SEAM metres ahead) is row 900
and at(col,row,y) gives the world point that lands on a pixel. One process renders one picture.
"""
import sys, os, math, random, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_kit import *
from blender_kit import tiles as kit_tiles
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','scenes')
SEAM=10.0; EYE=1.5; FOC=2000.0; TMP=tempfile.mkdtemp(prefix='scn-')
def at(col,row,y): return ((col-1080)*y/FOC, y, EYE+(600-row)*y/FOC)
def X(col,y=SEAM): return (col-1080)*y/FOC
def Z(row,y=SEAM): return EYE+(600-row)*y/FOC
R=random.Random(7)
def rnd(a,b): return R.uniform(a,b)
def lin(h):
    """'#rrggbb' to linear RGB."""
    f=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2],16)/255) for i in (1,3,5))

# ---------------- materials ----------------
_M={}
def M(c,rough=.55,metal=0,emit=None,estr=1,var=0,scale=6,bump=0,coat=0,sheen=0,alpha=1,spec=None):
    key=(c,rough,metal,emit,estr,var,scale,bump,coat,sheen,alpha,spec)
    if key in _M: return _M[key]
    m=mat('m%d'%len(_M),lin(c),rough,metal,coat=coat,sheen=sheen,noise_amt=var,scale=scale,bump=bump)
    nt=m.node_tree; p=nt.nodes['Principled BSDF']
    if emit: p.inputs['Emission Color'].default_value=(*lin(emit),1); p.inputs['Emission Strength'].default_value=estr
    if alpha<1: p.inputs['Alpha'].default_value=alpha
    if spec is not None: p.inputs['Specular IOR Level'].default_value=spec
    if var or bump:  # textures follow the world, not the scaled object
        g=nt.nodes.new('ShaderNodeNewGeometry')
        for n in nt.nodes:
            if n.type=='TEX_NOISE': nt.links.new(g.outputs['Position'],n.inputs['Vector'])
    _M[key]=m; return m
def glow(c,s=4): return M('#000000',.5,emit=c,estr=s,spec=0)
def wood(dark,light,rough=.4,axis='z',coat=.2):
    m=M(dark,rough,coat=coat+1e-4*len(_M)); nt=m.node_tree; p=nt.nodes['Principled BSDF']; L=nt.links.new
    g=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); s=[9,9,9]; s['xyz'.index(axis)]=.7; mp.inputs['Scale'].default_value=s
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2; n.inputs['Detail'].default_value=8; n.inputs['Distortion'].default_value=1
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].color=(*lin(dark),1); e[1].color=(*lin(light),1); e[0].position=.35; e[1].position=.68
    L(g.outputs['Position'],mp.inputs[0]); L(mp.outputs[0],n.inputs['Vector']); L(n.outputs[0],r.inputs[0]); L(r.outputs[0],p.inputs['Base Color'])
    b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.3; b.inputs['Distance'].default_value=.01; L(n.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); return m
def picture(a,axis,u0,v0,w,h,rough=.6,emit=0,coat=0,bump=0,metal=0,base=True):
    """A material painted from the array a (rows,cols,3 in 0..255), laid flat on two world axes."""
    path=f'{TMP}/{len(_M)}.png'; Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(path)
    m=D.materials.new('pic'); _M[('pic',len(_M))]=m; m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; L=nt.links.new
    g=nt.nodes.new('ShaderNodeNewGeometry'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); c=nt.nodes.new('ShaderNodeCombineXYZ'); L(g.outputs['Position'],s.inputs[0])
    for i,(ax,o,d) in enumerate(((axis[0],u0,w),(axis[1],v0,h))):
        n=nt.nodes.new('ShaderNodeMapRange'); n.clamp=False; n.inputs[1].default_value=o; n.inputs[2].default_value=o+d
        L(s.outputs['xyz'.index(ax)],n.inputs[0]); L(n.outputs[0],c.inputs[i])
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=D.images.load(path); L(c.outputs[0],t.inputs['Vector'])
    if base: L(t.outputs['Color'],p.inputs['Base Color'])
    else: p.inputs['Base Color'].default_value=(0,0,0,1); p.inputs['Specular IOR Level'].default_value=0
    if emit: L(t.outputs['Color'],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=emit
    if bump:
        b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.02
        L(t.outputs['Color'],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal'])
    p.inputs['Roughness'].default_value=rough; p.inputs['Coat Weight'].default_value=coat; p.inputs['Metallic'].default_value=metal; return m
def rgb(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def noisy(h,w,k=8,seed=1):
    """Soft random field 0..1."""
    g=np.random.RandomState(seed); a=np.zeros((h,w)); t=0
    for i,o in enumerate((k,k*3,k*9)):
        amp=.6**i; t+=amp
        a+=amp*np.array(Image.fromarray((g.rand(max(2,o*h//w+1),o+1)*255).astype(np.uint8)).resize((w,h),Image.BICUBIC),float)/255
    return a/t

# ---------------- shapes ----------------
def mesh(verts,faces,m,smooth=False,name='g'):
    me=D.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    o=D.objects.new(name,me); bpy.context.collection.objects.link(o); return add(o,m,smooth)
_F=((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))
def boxes(items,mats):
    """Many boxes (x,y,z,sx,sy,sz,material index[,lean]) as one mesh."""
    V=[];F=[];I=[]
    for it in items:
        x,y,z,sx,sy,sz,mi=it[:7]; lean=it[7] if len(it)>7 else 0; n=len(V)
        for a in(-.5,.5):
            for b in(-.5,.5):
                for c in(-.5,.5): V.append((x+a*sx+lean*c*sz,y+b*sy,z+c*sz))
        F+=[tuple(n+i for i in f) for f in _F]; I+=[mi]*6
    o=mesh(V,F,None)
    for m in mats: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index',I); return o
def lathe(prof,m,loc=(0,0,0),n=32,s=1,smooth=True):
    """Turn a profile of (radius, height) about the upright axis."""
    V=[(loc[0]+s*r*math.cos(2*math.pi*i/n),loc[1]+s*r*math.sin(2*math.pi*i/n),loc[2]+s*z) for r,z in prof for i in range(n)]
    F=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]
    o=mesh(V,F,m,smooth)
    if smooth:
        try: o.data.set_sharp_from_angle(angle=math.radians(38))
        except Exception: pass
    return o
def cyl(p0,p1,r,m,n=12):
    a=Vector(p0); b=Vector(p1); d=(b-a).normalized(); u=d.orthogonal().normalized(); v=d.cross(u)
    V=[tuple(q+(u*math.cos(2*math.pi*i/n)+v*math.sin(2*math.pi*i/n))*r) for q in(a,b) for i in range(n)]
    F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]
    return mesh(V,F,m,n>8)
def path(pts,r,m):
    return tube([Vector(p) for p in pts],[r]*len(pts),m)
def disc(x,y,z,r,depth,m,n=48,bev=0):
    o=cyl((x,y,z),(x,y+depth,z),r,m,n)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'
    return o
def ring(x,y,z,R_,r,m,a0=0,a1=360,n=48):
    pts=[(x+R_*math.cos(math.radians(a0+(a1-a0)*i/n)),y,z+R_*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
    cu=D.curves.new('r','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4; cu.use_fill_caps=True
    s=cu.splines.new('POLY'); s.points.add(n)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=D.objects.new('r',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o
def poly(pts,y,depth,m,bev=0):
    """A flat shape of (x,z) points given thickness along y."""
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,z)) for x,z in pts]); f.normal_update()
    if f.normal.y>0: f.normal_flip()
    if depth:
        r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,depth,0))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=D.meshes.new('p'); bm.to_mesh(me); bm.free(); o=D.objects.new('p',me); bpy.context.collection.objects.link(o); add(o,m,False)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2; b.limit_method='ANGLE'
    return o
def lump(x,y,z,sx,sy,sz,m,rough=.35,sub=4,freq=1.3):
    """A rock or heap: a ball pushed about by noise."""
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); off=Vector((rnd(0,50),rnd(0,50),rnd(0,50)))
    for v in bm.verts:
        d=1+rough*noise.fractal(v.co*freq+off,1,2,4); v.co=(x+v.co.x*sx*d,y+v.co.y*sy*d,z+v.co.z*sz*d)
    me=D.meshes.new('k'); bm.to_mesh(me); bm.free(); o=D.objects.new('k',me); bpy.context.collection.objects.link(o); return add(o,m,False)
def soft(x,y,z,sx,sy,sz,m,r=.06):
    o=box(x,y,z,sx,sy,sz,m,min(r,sx/2.2,sy/2.2,sz/2.2))
    for f in o.data.polygons: f.use_smooth=True
    return o

# ---------------- light and sky ----------------
def lamp(loc,power,col='#ffe2b8',r=.1):
    l=D.lights.new('p','POINT'); l.energy=power; l.color=lin(col); l.shadow_soft_size=r
    o=D.objects.new('p',l); o.location=loc; bpy.context.collection.objects.link(o); return o
def area(loc,to,sx,sy,power,col='#ffffff',see=False):
    o=light(*loc,sx,sy,power,lin(col)); o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=see; return o
def sun(elev,az,strength,col):
    l=D.lights.new('s','SUN'); l.energy=strength; l.color=lin(col); l.angle=math.radians(3)
    o=D.objects.new('s',l); o.rotation_euler=(math.radians(90-elev),0,math.radians(az)); bpy.context.collection.objects.link(o); return o
def sky(stops,strength=1):
    """A world shaded by height: [(elevation in -1..1, colour)]."""
    w=bpy.context.scene.world; nt=w.node_tree; bg=nt.nodes['Background']; L=nt.links.new
    g=nt.nodes.new('ShaderNodeTexCoord'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange')
    mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; L(g.outputs['Generated'],s.inputs[0]); L(s.outputs['Z'],mr.inputs[0]); L(mr.outputs[0],r.inputs[0])
    e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for el,(p,c) in zip(e,stops): el.position=(p+1)/2; el.color=(*lin(c),1)
    L(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength

# ---------------- the places ----------------
# Each builds its scene and returns how to finish it: glows, shafts of light and colour.
def stadium():
    sky([(-1,'#0b1438'),(0,'#2a4a96'),(.12,'#16306e'),(.5,'#050c2c')])
    # mown stripes and touch line
    g=np.zeros((64,512,3)); g[:]=rgb('#2f8a3a'); g[:,(np.arange(512)//64)%2==0]=rgb('#1f6a30'); g*=(.82+.36*noisy(64,512,120))[:,:,None]
    box(0,13,-.06,40,20,.1,picture(g,'xy',-8,0,16,20,.85),0)
    white=M('#cfd8d6',.6); box(0,10.05,.004,40,.09,.01,white,0); box(0,7.2,.002,.07,5.6,.01,white,0)
    blades=[(rnd(-6,6),rnd(4.6,9.9),.025,.008,.008,rnd(.03,.07),R.randrange(3),rnd(-.6,.6)) for _ in range(9000)]
    boxes(blades,[M(c,.8) for c in('#3f9a44','#2a7c36','#5cae4a')])
    # hoardings: lit panels of club colours
    for i,c in enumerate(('#1f4fb8','#a81e3a','#0f7f86','#5a2a9a','#1f4fb8','#a81e3a','#0f7f86','#5a2a9a')):
        x=-7+i*2; box(x,12,.33,1.94,.12,.66,M(c,.3,emit=c,estr=.55),.02)
        for k in range(3): poly([(x-.55+k*.45,.14),(x-.3+k*.45,.14),(x-.08+k*.45,.52),(x-.33+k*.45,.52)],11.92,0,M('#c8d8f0',.4,emit='#c8d8f0',estr=.35))
    # stands: stepped concrete, seats and a crowd
    conc=M('#27304c',.9); seats=[]; crowd=[]; heads=[]
    for r in range(12):
        y=14+r*.75; z=.35+r*.36; box(0,y+.4,z-.3,48,.75,.5,conc,0); box(0,y+.02,z+.02,48,.06,.09,M('#5d6a8c',.7),0)
        x=-14.0
        while x<14:
            x+=.4
            if abs((x+1.2)%5.6-2.8)<.32: continue
            sec=int((x+14)//5.6)%2; seats.append((x,y+.3,z+.14,.34,.08,.3,sec))
            if R.random()<.86:
                k=R.choice([0,0,0,2,3,4] if sec==0 else [1,1,1,2,3,5]); h=rnd(0,.08)
                crowd.append((x+rnd(-.05,.05),y+.16,z+.3+h,.27,.18,.3,k)); heads.append((x,y+.14,z+.52+h,.13,.13,.14,R.randrange(3)))
                if R.random()<.07: crowd.append((x+.14,y+.1,z+.6,.06,.06,.25,k))
    boxes(seats,[M('#1c3f8f',.5),M('#8a1f30',.5)])
    def people(items,mats):
        """One round shape per colour, shared by every fan who wears it."""
        base=[]
        for m in mats:
            bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.56)
            for f in bm.faces: f.smooth=True
            me=D.meshes.new('fan'); bm.to_mesh(me); bm.free(); me.materials.append(m); base.append(me)
        for x,y,z,sx,sy,sz,k in items:
            o=D.objects.new('fan',base[k]); o.location=(x,y,z); o.scale=(sx*1.1,sy,sz*1.12); bpy.context.collection.objects.link(o)
    people(crowd,[M(c,.8,emit=c,estr=.05) for c in('#2a5cc0','#b02a3c','#b8b4ac','#1c9a88','#7240b0','#c8701c')])
    people(heads,[M(c,.7,emit=c,estr=.06) for c in('#d99a78','#8a5236','#efc0a0')])
    # canopy edge above the crowd, with a row of lamps
    box(0,21.4,5.5,48,1.6,.3,M('#141b36',.6),.04); box(0,20.6,5.31,48,.05,.06,glow('#7fd8ff',5),0)
    for x in range(-12,13,3): cyl((x,22.4,.4),(x,22.4,5.45),.07,M('#59627e',.4,.8))
    for y in(16,19):
        box(0,y,.35+(y-14)*.48+.42,48,.05,.05,M('#aab4cc',.3,1),0)
    # floodlight masts
    steel=M('#8a93ad',.4,.8); halos=[]
    for col,row,y in((760,240,24),(1400,240,24),(170,190,19),(1990,190,19)):
        x,_,z=at(col,row,y); s=y/22
        for k in(-.22,.22): cyl((x+k*1.6,y,0),(x+k*.5,y,z-.5),.06*s,steel,8)
        zz=1.0
        while zz<z-1:
            cyl((x-.3,y,zz),(x+.3,y,zz+.6),.025*s,steel,6); cyl((x+.3,y,zz+.6),(x-.3,y,zz+1.2),.025*s,steel,6); zz+=1.2
        box(x,y-.1,z,2.0*s,.2,1.1*s,M('#20263a',.5,.6),.03)
        for i in range(5):
            for j in range(3): disc(x+(i-2)*.36*s,y-.24,z+(j-1)*.32*s,.13*s,.05,glow('#eaf4ff',9),16)
        lamp((x,y-1.5,z-.4),380,'#dcebff',.6); halos.append((col,row,230,'#9fc4ff',.5))
    area((0,6,9),(0,13,0),8,3,700,'#cfe0ff'); area((0,2,3),(0,10,0),6,2,70,'#b8d0ff')
    stars=[(rnd(-30,30),45,rnd(12,20),.04,.02,.04,0) for _ in range(160)]; boxes(stars,[glow('#cfe0ff',1.4)])
    return dict(halos=halos,bloom=.55,sat=1.08,blur=(0,720,2.2),
        rays=[([(760,230),(330,900),(720,900)],'#8fb4ff',.09),([(1400,230),(1440,900),(1830,900)],'#8fb4ff',.09)])

def airport():
    sky([(-1,'#3a2a30'),(-.02,'#c8745a'),(.03,'#ffb066'),(.09,'#f28a78'),(.2,'#8a86c4'),(.6,'#2f5aa0')])
    floor=picture(np.dstack([rgb('#6e6670')[i]+22*(noisy(256,256,60)-.5) for i in range(3)]),'xy',0,0,3,3,.09,coat=.5)
    box(0,7,-.06,30,6.4,.1,floor,0)
    for x in range(-9,10,2): box(x,7,-.004,.012,6,.012,M('#3a3640',.3,.5),0)
    for y in(5.6,7.4,9.2): box(0,y,-.004,30,.012,.012,M('#3a3640',.3,.5),0)
    # apron outside
    box(0,40,-.1,160,58,.1,M('#5a4a52',.8,var=.2,scale=.4),0)
    for x in(-6,3,12): box(x,22,-.04,.18,16,.02,M('#c89a50',.7),0)
    # the airliner, nose to the left
    paint=M('#dfe3ea',.25,coat=.5); teal=M('#0c7f96',.3,coat=.5); red=M('#c2303c',.3,coat=.5); dark=M('#131a2a',.1,.3)
    Y=0; cz=2.6; before=set(bpy.context.scene.objects); xs=[(-9.2,.05,-.55),(-8.9,.55,-.4),(-8.2,1.05,-.2),(-7,1.45,-.05),(-5.6,1.65,0),(4,1.65,0),(7,1.3,.3),(9.5,.6,.85),(10.6,.15,1.1)]
    def hull(sec,m,a0,a1,grow=1.0,n=30):
        V=[(x,Y-r*grow*math.cos(math.radians(a0+(a1-a0)*i/n)),cz+dz+r*grow*math.sin(math.radians(a0+(a1-a0)*i/n))) for x,r,dz in sec for i in range(n+1)]
        F=[(k*(n+1)+i,k*(n+1)+i+1,(k+1)*(n+1)+i+1,(k+1)*(n+1)+i) for k in range(len(sec)-1) for i in range(n)]
        return mesh(V,F,m,True)
    hull(xs,paint,-180,180,n=60); hull(xs[2:8],teal,-26,-8,1.012,6); hull(xs[3:],M('#27435e',.3),-90,-42,1.014,10)
    for i in range(34): 
        x=-5.6+i*.3; disc(x,Y-1.66,cz+.38,.085,.04,dark,12)
    hull([(-8.05,1.09,-.19),(-7.4,1.34,-.09),(-7.0,1.45,-.05)],dark,14,40,1.02,8)
    for x in(-6.3,3.4): box(x,Y-1.62,cz+.05,.5,.06,1.05,M('#aab2bc',.3,.6),.03)
    poly([(5.6,cz+1.2),(8.9,cz+1.3),(11.6,cz+5.4),(9.8,cz+5.4)],Y-.1,.25,teal,.06)
    poly([(9.0,cz+2.1),(9.8,cz+2.15),(11.3,cz+5.1),(10.6,cz+5.1)],Y-.14,.04,red)
    poly([(8.0,cz+.9),(11.6,cz+1.25),(11.8,cz+1.55),(9.6,cz+1.4)],Y-2.4,.3,M('#9aa4b4',.3,.4),.04)
    for s_ in(-1,1):
        V=[(-2.2,s_*1.2,cz-.6),(2.0,s_*1.2,cz-.6),(5.8,s_*9,cz-.1),(4.6,s_*9,cz-.1)]
        V+=[(x,y,z-.22) for x,y,z in V]; mesh(V,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],M('#b8c0cc',.3,.4))
        cyl((4.6,s_*9,cz-.2),(5.5,s_*9.1,cz+.8),.09,teal)
    for s_ in(-1,1):
        for r_,m,x0 in((1.0,M('#c6ccd6',.25,.6),0),):
            o=lathe([(.62,0),(.86,.3),(.9,1),(.74,2.1),(.3,2.5)],m,(0,0,0),32); o.rotation_euler=(0,math.pi/2,0); o.location=(-1.9,s_*3.6,1.1)
            o=lathe([(0,.02),(.5,0),(.62,.06)],dark,(0,0,0),32); o.rotation_euler=(0,math.pi/2,0); o.location=(-1.9,s_*3.6,1.1)
            box(-.8,s_*3.6,1.75,1.2,.2,.6,paint,.08)
    for x in(-6.4,1.2,2.1):
        cyl((x,0 if x<0 else 1.4*(1 if x>1.5 else -1),.3),(x,0 if x<0 else 1.4*(1 if x>1.5 else -1),cz-1.4),.09,M('#777f8c',.4,.8)); disc(x,-.2 if x<0 else 1.4*(1 if x>1.5 else -1)-.2,.34,.34,.3,M('#101014',.7),20)
    e=empty(.3,31,0,1.08,math.radians(38))
    for o in set(bpy.context.scene.objects)-before-{e}: o.parent=e
    # control tower and hangars on the skyline
    far=M('#4a3a5c',.9,emit='#4a3a5c',estr=.35)
    for x,w,h in((-28,9,3),(-15,6,2.2),(20,11,3.4),(33,8,2.4)): box(x,66,h/2,w,1,h,far,.3)
    cyl((-19,60,0),(-19,60,9),.5,far); lathe([(.6,9),(1.3,9.9),(1.3,10.4),(.2,10.9)],far,(-19,60,0))
    for x in range(-30,31,2): ball(x+rnd(-.5,.5),64,rnd(.2,.5),.09,.09,.09,glow('#ffd9a0',6))
    disc(-9,69,6.4,1.5,.1,glow('#ffdca0',5),40)
    for _ in range(9): lump(rnd(-30,30),72,rnd(6,13),rnd(3,8),.5,rnd(.25,.6),M('#f09080',.9,emit='#f08878',estr=.8),.5,3)
    # glazing: mullions, transoms and a sill on the seam
    frame=M('#2b2f3a',.3,.8)
    for col in(120,480,840,1560,1920): box(X(col),10.15,2.6,.08,.16,5.4,frame,.015)
    for row in(330,): box(0,10.15,Z(row,10.15),14,.14,.07,frame,.01)
    box(0,10.12,.07,14,.22,.14,M('#8a8f9a',.3,.9),.02)
    for row,y in((150,9.6),(95,8.8)): box(0,y,Z(row,y),14,.5,.16,M('#d9d2c6',.6),.03)
    for col in(300,700,1100,1500,1900): disc(X(col,9.3),9.3,Z(120,9.3),.09,.06,glow('#fff0d0',6),20)
    # departures board
    bx,bz=X(1080,9.4),Z(235,9.4); box(bx,9.4,bz,2.2,.12,.62,M('#0d1420',.3,.5),.03)
    for c in(-1,1): cyl((bx+c*.85,9.45,bz+.3),(bx+c*.85,9.45,bz+1.5),.015,frame)
    bits=[]
    for j in range(5):
        x=-.99
        while x<.9:
            w=rnd(.04,.2); k=0 if x<-.55 else (2 if x>.6 else 1)
            bits.append((bx+x+w/2,9.33,bz+.22-j*.11,w*.8,.01,.036,k)); x+=w+.04
    boxes(bits,[glow('#57d8ff',1.6),glow('#dfe8f0',.9),glow('#5cf09a',1.6)])
    # rows of seats to both sides
    chrome=M('#c8ced6',.18,1); cush=M('#12607a',.45,sheen=.3); cush2=M('#0e4a62',.45,sheen=.3)
    for side in(-1,1):
        y=9.45; x0=side*2.95
        cyl((x0-.2*side,y,.3),(x0+side*2.6,y,.3),.045,chrome)
        for i in range(5):
            x=x0+side*i*.56
            soft(x,y-.08,.46,.48,.5,.11,cush if i%2 else cush2); o=soft(x,y+.24,.82,.46,.11,.58,cush if i%2 else cush2); o.rotation_euler.x=-.14
            path([(x-.27*side,y-.25,.62),(x-.27*side,y+.2,.6),(x-.27*side,y+.22,.3)],.022,chrome)
        for x in(x0,x0+side*2.3): cyl((x,y,.02),(x,y,.3),.04,chrome); box(x,y,.015,.08,.6,.03,chrome,.01)
    # a suitcase or two
    for x,c in((-2.45,'#b8332e'),(2.5,'#2a6a4a')):
        soft(x,9.2,.38,.34,.24,.56,M(c,.3,coat=.4),.07); path([(x-.09,9.2,.66),(x-.09,9.2,.95),(x+.09,9.2,.95),(x+.09,9.2,.66)],.018,chrome)
        for k in(-.12,.12): disc(x+k,9.15,.055,.05,.1,M('#111111',.6),16)
    sun(9,150,2.2,'#ffb070'); sun(30,-30,1.1,'#ffc9a0')
    area((0,3,4),(0,10,0),8,2,110,'#b8c8ff'); area((0,9,4.6),(0,9,0),9,.6,60,'#ffe0b0')
    return dict(halos=[(560,430,260,'#ffc070',.45)],bloom=.35,sat=1.14)

def library():
    sky([(-1,'#20120c'),(0,'#3a2418'),(1,'#20140e')],.5)
    # herringbone parquet
    mats=[wood(a,b,.22,'x',.5) for a,b in(('#5a3016','#8a5228'),('#6e3c1c','#9a6030'),('#4a2812','#70421e'))]
    W=.14; L_=.56; planks={}
    def parquet():
        for i in range(-42,43):
            for j in range(-8,30):
                x=i*.396; y=4+j*.198+ (i%2)*0
                a=math.radians(45 if i%2 else -45); c,s=math.cos(a),math.sin(a)
                pts=[(x+c*u-s*v,y+s*u+c*v) for u,v in((-.275,-.068),(.275,-.068),(.275,.068),(-.275,.068))]
                if 4<y<10 and -7<x<7: mesh([(px,py,(i%2)*.0004) for px,py in pts],[(0,1,2,3)],mats[R.randrange(3)])
    box(0,7,-.07,20,6.4,.1,M('#3a2010',.4),0); parquet()
    dk=wood('#2a1308','#5a2e14',.35); md=wood('#3e1d0a','#74401c',.3); brass=M('#c8923c',.25,1)
    back=10.6
    box(0,back+.55,2.6,14,.1,5.6,dk,0)
    cols=['#8a1e24','#1e5a40','#1d3a6e','#b0702a','#5a2a5a','#d8c49a','#2a6a78','#9a3a1e','#384020']
    mats=[M(c,.55) for c in cols]+[M('#d8a848',.3,1)]
    books=[]
    def shelf(x0,x1,z,h,y):
        x=x0+.04
        while x<x1-.1:
            if R.random()<.04: x+=rnd(.08,.2); continue
            w=rnd(.038,.085); hh=h*rnd(.62,.92); k=R.randrange(len(cols)); lean=rnd(-.25,.25) if R.random()<.04 else 0
            books.append((x+w/2,y,z+hh/2,w*.9,.22,hh,k,lean))
            for f in(.82,.18)[:R.randrange(3)]: books.append((x+w/2,y-.113,z+hh*f,w*.86,.01,.022,len(cols)))
            x+=w+(abs(lean)*hh)
    bays=[(40,375),(395,800),(1360,1765),(1785,2120)]
    for c0,c1 in bays:
        x0,x1=X(c0),X(c1)
        for k in range(5): z=.55+k*.36; shelf(x0,x1,z,.33,back+.28); box((x0+x1)/2,back+.28,z-.02,x1-x0,.34,.035,md,.006)
        for k in range(5): z=2.72+k*.4; shelf(x0,x1,z,.36,back+.28); box((x0+x1)/2,back+.28,z-.02,x1-x0,.34,.035,md,.006)
        box((x0+x1)/2,back+.2,.27,x1-x0,.5,.52,dk,.02)
        for dx in(.25,.75): box(x0+(x1-x0)*dx,back-.06,.28,(x1-x0)*.4,.03,.34,md,.015); ball(x0+(x1-x0)*dx,back-.09,.3,.025,.025,.025,brass)
    for c in(20,385,812,1348,1775,2140):
        x=X(c); box(x,back+.15,2.6,.16,.5,5.2,md,.02)
        for z in(.55,2.3,4.6): box(x,back-.14,z,.22,.1,.14,brass,.02)
    boxes(books,mats)
    # gallery with a brass rail, over the lower cases
    for c0,c1 in((0,825),(1335,2160)):
        x0,x1=X(c0),X(c1); box((x0+x1)/2,back-.05,2.5,x1-x0,.75,.16,dk,.03)
        box((x0+x1)/2,back-.44,2.44,x1-x0,.04,.05,brass,.01)
        cyl((x0,back-.38,3.08),(x1,back-.38,3.08),.035,brass)
        for i in range(int((x1-x0)/.2)+1): cyl((x0+i*.2,back-.38,2.58),(x0+i*.2,back-.38,3.08),.012,brass,8)
    # the arched window
    y=back+.42; cx=0; hw=X(1275,y); zs=Z(330,y); zb=Z(640,y)
    y2,y2x=y,hw
    h,w=256,192; a=np.zeros((h,w,3))
    for i in range(3): a[:,:,i]=np.interp(np.linspace(0,1,h),[0,.45,1],[rgb(c)[i] for c in('#24509a','#c88a90','#e09050')])[:,None]
    a*=(.75+.5*noisy(h,w,7))[:,:,None]; a[(noisy(h,w,11,3)+np.linspace(-.55,.5,h)[:,None])>.72]=rgb('#1c3a30')
    sh=[(-hw,zb),(hw,zb)]+[(hw*math.cos(t),zs+hw*math.sin(t)) for t in np.linspace(0,math.pi,32)]
    poly(sh,y,0,picture(a,'xz',-hw,zb,2*hw,zs+hw-zb,emit=.85,base=False))
    lead=M('#2a1c14',.4,.6)
    for k in(-.5,0,.5): box(k*hw,y-.03,(zb+zs+hw*math.sqrt(1-k*k))/2,.04,.04,zs+hw*math.sqrt(1-k*k)-zb,lead,.008)
    for z in np.arange(zb+.45,zs+.1,.45): box(0,y-.03,z,2*hw,.04,.035,lead,.008)
    ring(0,y-.04,zs,hw*.5,.022,lead,0,180)
    ring(0,y-.1,zs,hw+.06,.11,md,0,180); ring(0,y-.22,zs,hw+.2,.05,brass,0,180)
    for s in(-1,1):
        x=s*(hw+.14); box(x,y-.12,(zb+zs)/2,.26,.24,zs-zb,md,.03); box(x,y-.14,zs,.36,.3,.12,brass,.02)
    box(0,y-.15,zb-.07,2*hw+.7,.4,.13,md,.025)
    box(0,y-.05,zb/2-.05,2*hw+.5,.2,zb-.1,dk,.02)
    for k in(-.62,0,.62): box(k*hw,y-.17,zb*.46,hw*.55,.04,zb*.6,md,.02)
    # reading tables with green lamps
    green=M('#0f7a4a',.15,emit='#18a860',estr=.7,coat=1)
    for x in(-3.5,-1.95,1.95,3.5):
        box(x,9.75,.74,.95,.6,.07,md,.015)
        for dx in(-.4,.4): cyl((x+dx,9.75,0),(x+dx,9.75,.72),.04,dk)
        lathe([(.12,0),(.12,.03),(.025,.06),(.02,.34)],brass,(x,9.7,.78))
        o=cyl((x-.2,9.66,1.16),(x+.2,9.66,1.16),.095,green,24)
        lamp((x,9.5,1.02),22,'#ffd690',.05)
    # ladder against the left case
    for s in(0,.42): cyl((-4.35+s,9.7,0),(-4.1+s,10.35,2.5),.035,md)
    for i in range(1,10): cyl((-4.35+i*.025,9.7+i*.065,i*.25),(-3.93+i*.025,9.7+i*.065,i*.25),.022,md)
    # globe
    ball(2.85,9.9,1.05,.27,.27,.27,M('#2a6a90',.3,var=.7,scale=7,coat=.5)); ring(2.85,9.9,1.05,.32,.018,brass,-60,230)
    lathe([(.22,0),(.05,.06),(.03,.6),(.05,.74)],md,(2.85,9.9,0))
    area((0,y-.5,3.2),(0,5,0),1.8,2.4,120,'#ffe6c0'); area((-4,5,4.5),(-2,11,1),2,1,110,'#ffc880'); area((4,5,4.5),(2,11,1),2,1,110,'#ffc880'); area((0,3,2),(0,10,1),6,1,40,'#a8b8ff')
    return dict(rays=[([(850,230),(1010,200),(620,1150),(300,1150)],'#ffdca0',.2),([(1080,190),(1240,230),(1010,1150),(800,1150)],'#ffdca0',.15),([(1290,300),(1400,380),(1600,1150),(1320,1150)],'#ffdca0',.1)],bloom=.3,sat=1.12)

def relief(h=384,w=1024):
    """A painted wall of registers: walkers with staffs, signs and borders, cut shallow into stone."""
    im=Image.new('RGB',(w,h),(164,112,80)); d=ImageDraw.Draw(im); r=random.Random(3)
    ink=['#2a7a80','#8a3226','#274a8a','#dcc59a','#3a2a22','#4a8a5a']
    def band(y,t,c): d.rectangle([0,y,w,y+t],fill=c)
    for y in(4,128,252,372):
        band(y,4,'#3a2a22'); band(y+4,6,'#2a7a80'); band(y+10,3,'#3a2a22')
        for x in range(0,w,18): d.rectangle([x,y+4,x+8,y+10],fill='#8a3226')
    for y0 in(20,144,268):
        x=20
        while x<w-60:
            if r.random()<.62:
                skin=r.choice(['#8a3e22','#a85a30']); c=r.choice(ink[:4]); s=r.choice([-1,1]); cx=x+26
                d.polygon([(cx-13,y0+38),(cx+13,y0+38),(cx+6,y0+62),(cx-6,y0+62)],fill=skin)
                d.polygon([(cx-8,y0+60),(cx+8,y0+60),(cx+15,y0+80),(cx-15,y0+80)],fill=c)
                for dx in(-9,8): d.polygon([(cx+dx,y0+80),(cx+dx+6,y0+80),(cx+dx+s*9+5,y0+104),(cx+dx+s*9,y0+104)],fill=skin)
                d.ellipse([cx-9,y0+16,cx+9,y0+36],fill=skin); d.polygon([(cx-11,y0+18),(cx+10,y0+14),(cx-s*12,y0+38),(cx-s*3,y0+22)],fill='#2a1a16')
                d.line([(cx,y0+44),(cx+s*24,y0+50),(cx+s*26,y0+30)],fill=skin,width=5); d.line([(cx+s*26,y0+14),(cx+s*26,y0+104)],fill='#3a2a22',width=3)
                d.arc([cx-14,y0+34,cx+14,y0+48],0,180,fill='#dcc59a',width=4)
                if r.random()<.4: d.ellipse([cx-8,y0+2,cx+8,y0+16],fill='#8a3226')
                x+=66
            else:
                for k in range(4):
                    yy=y0+14+k*24; c=r.choice(ink); t=r.randrange(5)
                    if t==0: d.ellipse([x+4,yy,x+22,yy+16],outline=c,width=4)
                    elif t==1: d.polygon([(x+3,yy+16),(x+13,yy),(x+23,yy+16)],fill=c)
                    elif t==2: d.line([(x+3,yy+4),(x+8,yy+14),(x+13,yy+4),(x+18,yy+14),(x+23,yy+4)],fill=c,width=3)
                    elif t==3: d.ellipse([x+5,yy+2,x+17,yy+12],fill=c); d.line([(x+11,yy+12),(x+22,yy+18)],fill=c,width=4)
                    else: d.rectangle([x+5,yy+2,x+21,yy+15],fill=c); d.rectangle([x+10,yy+6,x+16,yy+11],fill=(164,112,80))
                x+=34
    a=np.array(im,float)*(.72+.5*noisy(h,w,14))[:,:,None]*(.9+.2*noisy(h,w,200,4))[:,:,None]
    return a
def pharaoh():
    sky([(-1,'#120c10'),(1,'#0c0a14')],1)
    back=10.4; wall=picture(relief(),'xz',-7,0,14,5.25,.85,bump=.4)
    # wall with a doorway into the burial chamber
    dw=X(1440,back); top=Z(260,back)
    for s in(-1,1): box(s*(dw+6)/2,back+.2,3,6-dw,.4,6,wall,0)
    box(0,back+.2,(top+6)/2,2*dw,.4,6-top,wall,0)
    stone=M('#9a6a52',.85,var=.3,scale=5,bump=.6); gold=M('#d8a030',.28,1,bump=.05); blue=M('#1c3f9a',.3,coat=.6); teal=M('#1f8a86',.45); red=M('#9a2e22',.5)
    for s in(-1,1): box(s*(dw+.12),back-.05,top/2,.28,.22,top,stone,.02)
    box(0,back-.08,top+.14,2*dw+.7,.3,.3,stone,.03); box(0,back-.16,top+.36,2*dw+.9,.3,.12,teal,.02)
    disc(0,back-.3,top+.14,.14,.08,red)
    for s in(-1,1):
        for k in range(6):
            w=.95-k*.1; box(s*(.2+w/2),back-.27,top+.24-k*.06,w,.04,.045,[teal,gold,red,blue][k%4],.012)
    # chamber
    ch=14.2; box(0,ch+.2,3,9,.4,6,picture(relief(),'xz',-3,.4,8,3,.85,bump=.4),0)
    for s in(-1,1): box(s*3.4,12.4,3,.3,4,6,stone,0)
    for i,(z,w) in enumerate(((.12,2.3),(.34,1.9),(.56,1.5))): box(0,13.2,z,w,1.3,.22,stone,.03)
    # upright gold coffin with its mask
    y=13.1
    sar=[(-.3,.67),(.3,.67),(.38,1.2),(.56,2.1),(.5,2.5),(.34,2.62),(-.34,2.62),(-.5,2.5),(-.56,2.1),(-.38,1.2)]
    poly(sar,y,.45,gold,.08)
    hood=[(-.46,2.3),(-.5,2.85),(-.34,3.2),(0,3.3),(.34,3.2),(.5,2.85),(.46,2.3),(.24,2.45),(-.24,2.45)]
    poly(hood,y-.12,.3,blue,.05)
    for k in range(7):
        z=2.42+k*.12; box(-.38,y-.13,z,.17,.02,.045,gold,.008); box(.38,y-.13,z,.17,.02,.045,gold,.008)
    ball(0,y-.14,2.78,.23,.14,.3,gold)
    for s in(-1,1): ball(s*.085,y-.27,2.84,.055,.02,.022,M('#10141c',.2)); box(s*.1,y-.27,2.9,.14,.02,.025,blue,.008)
    soft(0,y-.28,2.74,.055,.08,.13,gold,.025); box(0,y-.26,2.63,.11,.03,.03,red,.01); soft(0,y-.2,2.4,.1,.1,.3,gold,.04)
    ball(0,y-.18,3.12,.05,.05,.07,red)
    for k in range(3): ring(0,y-.02,2.35+.0*k,.42-k*.09,.035,[teal,red,gold][k],195,345)
    for k,z in enumerate((2.0,1.86,1.5,1.36,1.0,.86)): box(0,y-.02,z,.95 if k<2 else .68-.04*k,.03,.07,[blue,teal,red][k%3],.01)
    for s in(-1,1): path([(s*.42,y-.05,2.1),(-s*.05,y-.12,1.78),(-s*.3,y-.1,2.05)],.055,gold); cyl((-s*.3,y-.14,1.62),(-s*.34,y-.14,2.3),.028,blue)
    lamp((0,11.6,3.2),90,'#ffc270',.3); lamp((-1.7,12.6,1.5),40,'#40c8d0',.3); lamp((1.7,12.6,1.5),40,'#40c8d0',.3)
    # lotus columns
    def column(x,y,s=1):
        lathe([(.42,0),(.44,.14),(.33,.2),(.3,.4),(.34,1.4),(.3,2.9),(.27,3.0),(.3,3.05),(.36,3.3),(.55,3.75),(.6,3.9),(.5,3.93)],stone,(x,y,0),32,s)
        for z,m in((.55,teal),(.68,red),(2.7,teal),(2.83,red),(2.96,gold)): lathe([(.345,z),(.355,z+.045),(.345,z+.09)],m,(x,y,0),32,s)
        for k in range(14):
            a=2*math.pi*k/14
            path([(x+s*.3*math.cos(a),y+s*.3*math.sin(a),3.06*s),(x+s*.4*math.cos(a),y+s*.4*math.sin(a),3.45*s),(x+s*.57*math.cos(a),y+s*.57*math.sin(a),3.82*s)],.04*s,teal if k%2 else gold)
        box(x,y,4.08*s,.9*s,.9*s,.3*s,stone,.03)
    for c in(430,1730): column(X(c,9.9),9.9)
    for c in(70,2090): column(X(c,9.3),9.3)
    box(0,9.6,4.75,13,1,.55,stone,.03)
    for x in np.arange(-6,6.1,.34): box(x,9.08,4.72,.17,.03,.3,[teal,red,gold,blue][int(x*3)%4],.01)
    # torches and braziers
    bronze=M('#6a4a2a',.35,.9)
    halos=[]
    def flame(x,y,z,s=1):
        for dx,dz,r,h,c,st in((0,0,.1,.34,'#ff5a10',5),(.02,.02,.065,.24,'#ff9a20',8),(0,0,.035,.13,'#ffd060',12)):
            lathe([(0,0),(r,h*.25),(r*.75,h*.55),(r*.2,h*.85),(0,h)],glow(c,st),(x+dx*s,y-r*s,z+dz*s),12,s)
        lamp((x,y-.25,z+.2*s),55*s,'#ff9a40',.12)
        halos.append((1080+x*FOC/y,600-(z+.15-EYE)*FOC/y,170*s,'#ff7a20',.35))
    for c in(610,1550):
        x=X(c,10.1); path([(x,10.35,1.75),(x,10.1,1.85),(x,10.1,2.3)],.04,bronze); lathe([(.05,0),(.14,.18)],bronze,(x,10.1,2.25)); flame(x,10.1,2.42)
    for c in(250,1910):
        x=X(c,9.6)
        for a in(0,2.1,4.2): cyl((x+.3*math.cos(a),9.6+.3*math.sin(a),0),(x,9.6,.8),.035,bronze)
        lathe([(.08,.76),(.3,.92),(.33,1.02),(.28,1.0)],bronze,(x,9.6,0)); flame(x,9.6,1.0,1.4)
    # floor of stone slabs under drifted sand, jars at the sides
    slab=[]
    for j in range(12):
        x=-9+(j%3)*.4
        while x<9:
            w=rnd(.9,1.5); slab.append((x+w/2,4+j*.55,-.06+rnd(0,.008),w-.03,.52,.1,R.randrange(2))); x+=w
    boxes(slab,[M('#7a5448',.8,var=.3,scale=4,bump=.5),M('#8a6050',.8,var=.3,scale=4,bump=.5)])
    box(0,8,-.09,20,10,.1,M('#c0906a',.95,var=.2,scale=8),0)
    sand=M('#b8855c',.95,var=.2,scale=30,bump=.9)
    for x,y,rx in((-3.3,9.9,1.3),(3.4,9.8,1.1),(-5,8.6,1.2),(5,8.9,1.4),(-1.5,10.2,.6),(1.6,10.2,.7),(.3,10.6,1)): lump(x,y,-.03,rx,rx*.4,.12,sand,.4,4)
    jar=[(.08,0),(.2,.08),(.26,.34),(.18,.56),(.09,.62),(.11,.7),(.14,.72),(.1,.74)]
    for x,y,s,c in((-3.55,9.5,1,'#8a3c24'),(-3.1,9.75,.7,'#2a6a70'),(3.3,9.55,.9,'#2a6a70'),(3.75,9.8,1.1,'#8a3c24')): lathe(jar,M(c,.35,var=.2,coat=.3),(x,y,0),32,s)
    area((-3,4,4),(0,11,1),3,2,200,'#5a90f0'); area((3,6,4.5),(0,10,2),2,2,80,'#70c8e0')
    return dict(halos=halos,bloom=.45,sat=1.1)

def carpet():
    """An art-deco cinema carpet: interlocking fans."""
    n=512; im=Image.new('RGB',(n,n),'#4a1230'); d=ImageDraw.Draw(im)
    for j in range(-1,9):
        for i in range(-1,5):
            cx=i*128+(64 if j%2 else 0); cy=j*64+64
            for r,c in((72,'#c89040'),(64,'#14465a'),(50,'#8a1c34'),(36,'#c89040'),(30,'#4a1230'),(14,'#1e6a70')):
                d.pieslice([cx-r,cy-r,cx+r,cy+r],180,360,fill=c)
            for a in range(195,360,22): d.line([(cx,cy),(cx+50*math.cos(math.radians(a)),cy+50*math.sin(math.radians(a)))],fill='#c89040',width=3)
    return np.array(im,float)*(.8+.4*noisy(n,n,120))[:,:,None]
def cinema():
    sky([(-1,'#10060c'),(1,'#0c0610')],1)
    back=12.6
    box(0,7.6,-.06,20,7.6,.1,picture(carpet(),'xy',0,0,2.6,2.6,.9),0)
    box(0,back+.4,3,16,.2,7,M('#2a0c18',.9,var=.2),0)
    # the picture on the screen: dusk over mountains
    y=back; x0,x1=X(730,y),X(1430,y); z0,z1=Z(610,y),Z(215,y); h,w=420,960
    a=np.zeros((h,w,3))
    for i in range(3): a[:,:,i]=np.interp(np.linspace(0,1,h),[0,.45,.72,1],[rgb(c)[i] for c in('#1a2a80','#8a3aa8','#f06a70','#ffb068')])[:,None]
    im=Image.fromarray(a.astype(np.uint8)); d=ImageDraw.Draw(im)
    d.ellipse([560,150,700,290],fill='#ffe0b0')
    for k,(c,base,amp) in enumerate((('#5a2a78',300,110),('#32185a',350,80),('#180c34',395,45))):
        r=random.Random(k+2); pts=[(0,h)]+[(x,base-r.uniform(0,amp)) for x in range(0,w+80,80)]+[(w,h)]; d.polygon(pts,fill=c)
    poly([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],y,0,picture(np.array(im),'xz',x0,z0,x1-x0,z1-z0,emit=1.0,base=False))
    area((0,y-.3,(z0+z1)/2),(0,5,.5),x1-x0,z1-z0,130,'#b890ff')
    gold=M('#d8a448',.28,1); gold2=M('#8a6428',.35,1)
    for dx,m,t in((.1,gold,.08),(.3,gold2,.05),(.44,gold,.03)):
        for x in(x0-dx,x1+dx): box(x,y-.1,(z0+z1)/2,t,.1,z1-z0+2*dx,m,.02)
        for z in(z0-dx,z1+dx): box(0,y-.1,z,x1-x0+2*dx+t,.1,t,m,.02)
    # deco fan above the screen
    zc=z1+.45
    for i in range(15):
        a_=math.radians(8+i*11.7); L_=1.25 if i%2 else .95
        cyl((0,y-.2,zc),(L_*math.cos(a_)*1.5,y-.2,zc+L_*math.sin(a_)*.8),.025,gold)
    disc(0,y-.35,zc,.22,.15,gold,32,.03)
    # velvet curtains in folds, and a pelmet
    velvet=M('#9a0c22',.75,sheen=.8,var=.08,scale=2); velvet2=M('#6a0618',.8,sheen=.8)
    def curtain(xa,xb,y,za,zb,m,pinch=0,side=1,n=90,k=.26,rows=30):
        V=[]
        for j in range(rows+1):
            t=j/rows; z=za+(zb-za)*t
            sq=1-pinch*math.exp(-((t-.33)/.22)**2)
            for i in range(n+1):
                u=i/n; x=xa+(xb-xa)*(u*sq if side>0 else 1-(1-u)*sq)
                V.append((x,y+.14*math.sin(x*2*math.pi/k/max(.4,sq))+.05*math.sin(u*31),z))
        F=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(rows) for i in range(n)]
        mesh(V,F,m,True)
    curtain(-6.8,X(690,11.9),11.9,0,5.6,velvet,.45,1); curtain(X(1470,11.9),6.8,11.9,0,5.6,velvet,.45,-1)
    for s in(-1,1): cyl((s*5.1,11.6,1.8),(s*3.6,11.6,1.95),.07,gold)
    for i in range(9):
        x=-5.6+i*1.4; z=Z(130,11.4)
        V=[];n=30
        for j in range(9):
            t=j/8
            for q in range(n+1):
                u=q/n; V.append((x-.72+1.44*u,11.4+.1*math.sin(u*40)-.15*math.sin(t*3.14),z+.9-t*(1.0+.34*math.sin(u*math.pi))))
        mesh(V,[(j*(n+1)+q,j*(n+1)+q+1,(j+1)*(n+1)+q+1,(j+1)*(n+1)+q) for j in range(8) for q in range(n)],velvet2,True)
        ball(x+.72,11.15,z-.1,.07,.07,.1,gold)
    # sconces
    halos=[]
    for c in(330,1830):
        x=X(c,11.3); z=Z(430,11.3)
        for i in range(5):
            a_=math.radians(50+i*20); path([(x,11.3,z),(x+.55*math.cos(a_),11.3,z+.55*math.sin(a_))],.035,gold)
        ball(x,11.2,z,.13,.09,.13,glow('#ffc070',9)); lamp((x,11,z),60,'#ffb060',.1); halos.append((c,430,200,'#ff9a50',.4))
    # seats seen from behind, row on row toward the screen
    seat=M('#a81428',.65,sheen=.7); arm=wood('#2a1008','#5a2812',.3)
    for r,(yy,lift) in enumerate(((10.55,0),(11.35,.0))):
        for i in range(-8,9):
            x=i*.72+(r*.36); zt=.64-r*.05+lift
            soft(x,yy,zt-.22,.6,.16,.58,seat,.13); soft(x,yy-.09,zt-.05,.44,.04,.24,seat,.05)
            soft(x+.36,yy-.05,zt-.28,.09,.4,.11,arm,.04); box(x+.36,yy+.06,zt/2-.2,.07,.1,zt-.2,M('#1c1216',.5,.6),.02)
    # aisle lights on the floor edge
    for i in range(-7,8): ball(i*.8+.2,10.12,.035,.03,.03,.025,glow('#ffb860',14))
    box(0,10.15,.01,16,.08,.025,gold2,.008)
    area((0,4,4),(0,11,1),5,2,90,'#ffd0a0'); area((-5,9,5),(-4,12,1),1,1,80,'#ff9080'); area((5,9,5),(4,12,1),1,1,80,'#ff9080')
    return dict(halos=halos,bloom=.45,sat=1.08,rays=[([(1060,0),(1100,0),(1420,240),(740,240)],'#d0c8ff',.22)])

def market():
    sky([(-1,'#6a7480'),(0,'#b8c8d0'),(1,'#c8d8e8')],.35)
    tile=picture(np.dstack([rgb('#98a4a8')[i]+30*(noisy(256,256,70)-.5) for i in range(3)]),'xy',0,0,2,2,.07,coat=.6)
    box(0,20,-.06,30,34,.1,tile,0)
    for x in np.arange(-9,9.1,.9): box(x,20,-.006,.008,34,.012,M('#59656c',.3),0)
    for y in np.arange(4.5,30,.9): box(0,y,-.006,20,.008,.012,M('#59656c',.3),0)
    box(0,10,.0,3.6,.09,.008,M('#b83a30',.3),0)
    cols=['#d8262e','#1f6fd0','#1a9a50','#f07a18','#8a3ac0','#18b0b8','#e83a7a','#f4f0e6','#2a3a90','#7ab828','#e8c060']
    mats=[M(c,.3,coat=.3) for c in cols]+[M('#f6f2ea',.4)]
    n_=len(cols); items=[]; frame=M('#e8ecf0',.35,.3); upright=M('#8a949c',.3,.7)
    V=[];F=[];I=[]
    def turned(prof,m,loc,n,smooth=True):
        """Like lathe, but every bottle and tin goes into one mesh."""
        b0=len(V); V.extend((loc[0]+r*math.cos(2*math.pi*i/n),loc[1]+r*math.sin(2*math.pi*i/n),loc[2]+z) for r,z in prof for i in range(n))
        for k in range(len(prof)-1):
            for i in range(n): F.append((b0+k*n+i,b0+k*n+(i+1)%n,b0+(k+1)*n+(i+1)%n,b0+(k+1)*n+i)); I.append(mats.index(m))
    def goods(a0,a1,fixed,z,h,axis,face):
        """A run of like goods along a shelf; face is the way their fronts point."""
        u=a0+.03
        while u<a1-.08:
            k=R.randrange(n_); w=rnd(.09,.2); hh=h*rnd(.55,.95); kind=R.random(); run=R.randint(2,5)
            for _ in range(run):
                if u+w>a1: break
                c=u+w/2
                if kind<.3:
                    x,y=(c,fixed) if axis=='x' else (fixed,c)
                    turned([(w*.42,0),(w*.44,hh*.62),(w*.16,hh*.82),(w*.16,hh*.95),(0,hh)],mats[k],(x,y,z),10)
                    turned([(w*.45,hh*.2),(w*.45,hh*.5)],mats[n_],(x,y,z),10)
                elif kind<.45:
                    x,y=(c,fixed) if axis=='x' else (fixed,c)
                    turned([(0,0),(w*.45,0),(w*.45,hh*.6),(0,hh*.6)],mats[k],(x,y,z),12,smooth=False); turned([(w*.46,hh*.18),(w*.46,hh*.42)],mats[(k+3)%n_],(x,y,z),12)
                else:
                    if axis=='x': items.append((c,fixed,z+hh/2,w*.9,.2,hh,k)); items.append((c,fixed+face*.102,z+hh*.45,w*.66,.006,hh*.36,(k+4)%n_ if k%3 else n_))
                    else: items.append((fixed,c,z+hh/2,.2,w*.9,hh,k)); items.append((fixed+face*.102,c,z+hh*.45,.006,w*.66,hh*.36,(k+4)%n_ if k%3 else n_))
                u+=w
            u+=.015
    levels=(.16,.62,1.08,1.54,2.0,2.46)
    # the two long runs, receding
    for s in(-1,1):
        x=s*2.05
        box(x+s*.3,19,1.5,.06,18,3.1,upright,0)
        for z in levels:
            box(x,19,z-.025,.55,18,.045,frame,0); box(x-s*.28,19,z-.04,.012,18,.075,M(R.choice(['#d8262e','#1f6fd0','#1a9a50']),.4),0)
            goods(10.0,18,x-s*.1,z,.4,'y',-s); goods(18,28,x-s*.1,z,.4,'y',-s)
        for y in(10,12.5,15,17.5,20,23,26): box(x-s*.3,y,1.5,.05,.06,3.05,upright,.008)
        box(x,19,3.08,.62,18,.1,frame,.01)
        # end shelves facing the shopper
        x0,x1=sorted((s*2.3,s*6.2))
        box((x0+x1)/2,10.55,1.5,x1-x0,.08,3.0,M('#3a4a5a',.6),0)
        for z in levels:
            box((x0+x1)/2,10.25,z-.025,x1-x0,.55,.045,frame,.006); box((x0+x1)/2,9.97,z-.04,x1-x0,.012,.075,M(R.choice(['#d8262e','#1f6fd0','#f07a18']),.4),0)
            goods(x0,x1,10.1,z,.4,'x',-1)
        for x_ in(x0,(x0+x1)/2,x1): box(x_,9.98,1.52,.07,.05,3.05,upright,.01)
        box((x0+x1)/2,10.2,3.1,x1-x0,.6,.14,M('#1f8a5a' if s<0 else '#1f6fd0',.4,emit='#1f8a5a' if s<0 else '#1f6fd0',estr=.25),.02)
    boxes(items,mats)
    o=mesh(V,F,None,True)
    for m in mats: o.data.materials.append(m)
    o.data.polygons.foreach_set('material_index',I); o.data.set_sharp_from_angle(angle=math.radians(38))
    # far wall of chilled cabinets
    y=29; box(0,y+.3,3,20,.2,7,M('#7a8a98',.6),0)
    for i in range(-6,7):
        x=i*.95; box(x,y,1.3,.86,.3,2.3,M('#9fe0f0',.2,emit='#a8e8ff',estr=.55),.02)
        for k in range(5):
            for j in range(4): box(x-.3+j*.2,y-.17,.4+k*.45,.13,.04,.28,mats[R.randrange(n_)],.02)
        box(x+.46,y-.2,1.3,.05,.06,2.4,upright,0)
    box(0,y-.1,2.75,13,.2,.45,M('#d8262e',.4,emit='#d8262e',estr=.3),.02)
    # ceiling, lamps and hanging signs
    box(0,19,4.5,30,30,.1,M('#c8ced6',.8),0)
    for y in np.arange(9,29,2.6):
        for x in(-.9,.9,-4,4):
            box(x,y,4.3,.18,1.7,.08,glow('#f4f8ff',5 if abs(x)<2 else 3),.02)
    for y,c in((12,'#1a9a50'),(17,'#f07a18'),(23,'#8a3ac0')):
        box(0,y,3.25,1.5,.07,.5,M(c,.4,emit=c,estr=.35),.06)
        for k,w in enumerate((.7,.9)): box(0,y-.05,3.34-k*.18,w,.01,.07,M('#f8f8f8',.4),.01)
        for s in(-.6,.6): cyl((s,y,3.5),(s,y,4.5),.012,upright)
    for y in(11,15,20,25): area((0,y,4.1),(0,y,0),2.4,1.4,65,'#fff4e6')
    area((0,5,3.6),(0,10,1),6,1,70,'#ffffff'); area((-3,7,2.5),(-4,10,1),1,1,25); area((3,7,2.5),(4,10,1),1,1,25)
    return dict(bloom=.22,sat=1.18,gamma=1.06)

def barn():
    sky([(-1,'#4a3a2a'),(-.01,'#ffc08a'),(.05,'#ff9a80'),(.14,'#d878a0'),(.35,'#6a6ab8'),(1,'#35508a')])
    planks=[wood(a,b,.75) for a,b in(('#3a1c10','#6e3820'),('#4a2414','#84452a'),('#301810','#5a3020'),('#52301e','#8a5434'))]
    back=10.4; ox=X(1385,back); top=Z(250,back)
    # plank wall round the open doorway, with gaps the sun finds
    x=-7.0
    while x<7:
        w=rnd(.2,.3); c=x+w/2; m=R.choice(planks)
        if abs(c)<ox+w/2: box(c,back,(top+6)/2,w-.02,.08,6-top,m,.012)
        else: box(c,back,3,w-.02-(0.02 if R.random()<.15 else 0),.08,6,m,.012)
        x+=w
    beam=wood('#3a2012','#6a4024',.6,'x'); post=wood('#3a2012','#6a4024',.6); iron=M('#22201e',.45,.9)
    for s in(-1,1):
        box(s*(ox+.13),back-.12,top/2,.28,.24,top,post,.035)
        path([(s*(ox+.12),back-.2,top-.9),(s*(ox-.45),back-.2,top-.06)],.09,post)
        # doors swung out
        for i in range(6):
            x=s*(ox+.42+i*.26); box(x,back-.2,top/2,.24,.08,top-.06,planks[i%4],.012)
        for z in(.35,top-.45): box(s*(ox+1.07),back-.27,z,1.56,.05,.16,beam,.015)
        path([(s*(ox+.35),back-.29,.42),(s*(ox+1.8),back-.29,top-.52)],.07,beam)
        for z in(.35,top-.45): box(s*(ox+.55),back-.31,z,.55,.02,.06,iron,.008)
    box(0,back-.16,top+.14,2*ox+.9,.34,.3,beam,.035)
    for z,y in((Z(120,9.6),9.6),(Z(60,8.6),8.6)): box(0,y,z,14,.24,.26,beam,.035)
    for x in(-4.6,4.6):
        box(x,9.35,2.6,.26,.26,5.2,post,.04); path([(x,9.35,3.0),(x-math.copysign(1.2,x),9.45,Z(130,9.5))],.09,post)
    # loft with hay over the doors
    for s in(-1,1):
        box(s*4.6,9.9,3.25,3.6,.9,.16,beam,.02)
        for i in range(9): lump(s*(3.1+i*.38),9.9,3.55+rnd(0,.15),.34,.3,.3,M('#b8863a',.9,var=.45,scale=20,bump=1),.55,4,2)
    # the field outside
    grass=M('#5a7a28',.95,var=.45,scale=.9)
    box(0,40,-.12,90,59,.1,grass,0)
    for y,z,rx,rz,c in((34,-.2,14,1.6,'#4a6a3a'),(46,0,20,2.8,'#5a5a70'),(58,0,30,4.4,'#8a6a90')):
        for x in(-22,-6,11,27): lump(x+rnd(-4,4),y,z-.4,rx*rnd(.6,1),3,rz*rnd(.7,1),M(c,.95,var=.2,scale=.3,emit=c,estr=.12),.25,4,.9)
    fence=wood('#5a3a20','#94643a',.8)
    for x in np.arange(-9,9.1,1.0): box(x,17,.5,.12,.12,1.0,fence,.02)
    for z in(.4,.78): box(0,16.93,z,18,.05,.1,fence,.01)
    for x,y,s in((-4,24,1.1),(5.2,28,1.35),(1.9,40,1.0)):
        cyl((x,y,0),(x,y,1.6*s),.16*s,M('#3a2418',.9))
        for i in range(7): lump(x+rnd(-.8,.8)*s,y,(2.2+rnd(-.5,.7))*s,.8*s,.6*s,.7*s,M('#2f5228',.95,var=.5,scale=6,bump=1),.45,3,2)
    blades=[(rnd(-6,6),rnd(10.6,19),.07,.012,.012,rnd(.06,.22),R.randrange(3),rnd(-.5,.5)) for _ in range(5000)]
    boxes(blades,[M(c,.8) for c in('#86a832','#b8a848','#5a8a2a')])
    red=M('#b03428',.7,var=.2,scale=2)
    lathe([(1.0,0),(1.0,4.2)],red,(3.4,31,0),24); lathe([(1.1,4.2),(.8,4.9),(0,5.3)],M('#8a94a0',.3,.8),(3.4,31,0),24)
    for z in(1,2,3,4): lathe([(1.02,z),(1.02,z+.1)],M('#e0d0c0',.6),(3.4,31,0),24)
    disc(X(1250,70),70,Z(505,70),1.9,.1,glow('#ffd890',6),48)
    for _ in range(7): lump(rnd(-30,30),75,rnd(8,17),rnd(3,9),.4,rnd(.25,.7),M('#ffa090',.9,emit='#ff9488',estr=.7),.5,3)
    # hay bales and straw
    hay=M('#c09040',.9,var=.45,scale=45,bump=1); twine=M('#a03a20',.7)
    straws=[]
    def bale(x,y,z,w=1.05,h=.5,rz=0):
        o=soft(x,y,z+h/2,w,.6,h,hay,.09)
        for k in(-.25,.25): box(x+k*w,y,z+h/2,.035,.62,h+.015,twine,.01)
        for _ in range(130): straws.append((x+rnd(-w/2,w/2),y-.31+rnd(-.03,.03),z+rnd(0,h),rnd(.05,.16),.008,.008,R.randrange(3),rnd(-3,3)))
    bale(-2.25,9.9,0,.85,.45); bale(2.2,9.95,0,.75,.42); bale(-3.55,9.75,0); bale(-4.65,9.7,0); bale(-4.1,9.75,.5); bale(3.7,9.8,0,1.2); bale(4.95,9.6,0); bale(4.3,9.75,.5); bale(-2.75,9.95,0,.8,.45)
    straws+=[(rnd(-7,7),rnd(4.6,10.3),.012+rnd(0,.02),rnd(.08,.22),.008,.006,R.randrange(3),0) for _ in range(7000)]
    V=[];F=[];I=[]
    for x,y,z,l,w,h,k,lean in straws:
        a=rnd(0,math.pi); dx,dy=math.cos(a)*l/2,math.sin(a)*l/2; n=len(V)
        if y<10 and z<.05: V+=[(x-dx,y-dy,z),(x+dx,y+dy,z+rnd(0,.02)),(x+dx,y+dy+.009,z+.006),(x-dx,y-dy+.009,z+.006)]
        else: V+=[(x-dx,y,z-dy/2),(x+dx,y,z+dy/2),(x+dx,y,z+dy/2+.007),(x-dx,y,z-dy/2+.007)]
        F.append((n,n+1,n+2,n+3)); I.append(k)
    o=mesh(V,F,None)
    for c in('#d8a850','#b88838','#e8c070'): o.data.materials.append(M(c,.7))
    o.data.polygons.foreach_set('material_index',I)
    box(0,7.5,-.07,16,5.8,.1,M('#6a4428',.9,var=.45,scale=2.5,bump=.6),0)
    # tools, a wheel, a churn and a lantern
    for x,c in((-5.35,'#'),(2.85,'#')):
        cyl((x,10.2,0),(x+.15,10.3,1.9),.028,post)
        for k in(-.1,0,.1): path([(x+.15,10.3,1.9),(x+.17+k,10.3,2.0),(x+.18+k,10.3,2.28)],.014,iron)
    for r_ in(.55,.48): ring(-2.55,10.25,.58,r_,.035,fence)
    for a in range(0,360,30): cyl((-2.55,10.25,.58),(-2.55+.5*math.cos(math.radians(a)),10.25,.58+.5*math.sin(math.radians(a))),.02,fence)
    lathe([(.2,0),(.22,.45),(.12,.6),(.1,.72),(.15,.74),(.12,.8)],M('#9aa0a8',.3,.9),(2.75,9.75,0))
    x=X(560,9.9); cyl((x,9.9,Z(90,9.9)),(x,9.9,2.55),.008,iron)
    lathe([(.14,2.18),(.14,2.22),(.05,2.24)],iron,(x,9.9,0)); lathe([(.09,2.24),(.11,2.34),(.08,2.46)],glow('#ffb040',7),(x,9.9,0)); lathe([(.12,2.46),(.04,2.56)],iron,(x,9.9,0))
    lamp((x,9.7,2.35),35,'#ffa040')
    sun(11,200,3.4,'#ffa860')
    area((0,13,2.6),(0,6,0),3,2.4,160,'#ffc090'); area((-4,4,3.5),(-2,10,1),2,2,110,'#ffd0a0'); area((4,5,3.5),(3,10,1),2,2,80,'#c8a8ff')
    return dict(bloom=.4,sat=1.12,halos=[(1250,505,330,'#ffb060',.55),(560,330,150,'#ffa040',.4)],
        rays=[([(760,250),(980,250),(640,1200),(120,1200)],'#ffc880',.17),([(1100,250),(1300,250),(1180,1200),(760,1200)],'#ffc880',.13),([(1360,250),(1480,250),(1700,1200),(1380,1200)],'#ffc880',.11)])

def cave():
    sky([(-1,'#061a20'),(0,'#0a2830'),(1,'#04101c')],1)
    rock=M('#4a4658',.85,var=.45,scale=1.6,bump=1); rock2=M('#5a4650',.85,var=.4,scale=2.2,bump=1); wet=M('#2a3848',.3,var=.3,scale=3,bump=.7)
    # turquoise water from the ledge to the mouth of the cave
    water=M('#0a9aa8',.04,emit='#06858f',estr=.3,bump=.3,scale=2.6,var=.001)
    box(0,23,-.28,44,25,.1,water,0)
    for x,y in((-5,13),(1,15),(5,13.5),(-1,21),(9,19),(-9,18)): lamp((x,y,-.1),45,'#20f0e0',1)
    # the far mouth: moonlit sea and sky
    disc(X(1330,40),40,Z(250,40),1.2,.1,glow('#e8f4ff',4),40)
    box(0,42,6,40,.2,14,M('#000000',.9,emit='#16528a',estr=.8),0)
    for _ in range(70): ball(rnd(-12,12),41.5,rnd(1.5,9),.03,.03,.03,glow('#e0f0ff',5))
    for i in range(16):
        a=math.pi*i/15; lump(11*math.cos(a),30+rnd(-1,1),1+8*math.sin(a),2.6,2,2.4,rock,.6,4)
    for x in(-15,-11,11,15): lump(x,27,2,4,3,6,rock,.55,4)
    for x,y,r in((-5.2,17,1.0),(3.9,16,.8),(4.8,22,1.3),(-6,23,1.5),(2.6,12.6,.35),(-2.9,13.5,.45)): lump(x,y,-.2,r,r*.8,r*.8,wet,.6,4)
    # near walls, roof and hanging stone
    for s in(-1,1):
        for x,y,z,r in((6.3,11,.6,1.6),(6.6,11.2,2.8,1.7),(5.8,11.4,4.8,1.6),(7.5,9.8,1.8,1.5),(5.6,14,.8,1.5),(7,16,3,2.2),(4.2,11.2,5.6,1.3),(5.6,10.6,-.1,1)):
            lump(s*x,y,z,r,r*.8,r,R.choice([rock,rock2]),.55,5)
    for i in range(-5,6): lump(i*1.25,11.4,6.0+rnd(-.2,.3),1.1,1,.9,rock,.6,4)
    for i in range(46):
        x=rnd(-6.5,6.5); y=rnd(9.5,15); z=Z(rnd(40,140),y)+.3; L_=rnd(.25,1.0)*(1.2 if abs(x)>2.5 else .6)
        lathe([(rnd(.09,.2),0),(.07,-L_*.45),(.03,-L_*.8),(0,-L_)],R.choice([rock,rock2,wet]),(x,y,z),9,smooth=False)
    # the ledge we stand on
    box(0,7.4,-.16,18,5.2,.3,M('#6a5a58',.7,var=.35,scale=3,bump=1),0)
    for i in range(46): lump(-8+i*.36,10+rnd(-.08,.08),-.14,rnd(.2,.3),.2,.14,rock2,.35,3)
    for _ in range(260): lump(rnd(-6,6),rnd(4.8,9.8),0,rnd(.015,.05),rnd(.015,.05),.012,wet,.4,1)
    # the ship, bow to the right
    Y=19; hullm=wood('#3a1c0c','#7a431e',.45,'x'); trim=M('#c8902c',.3,.9); sail=M('#d8c49c',.9,var=.3,scale=2,sheen=.3); stripe=M('#a8302c',.8,var=.2,scale=3); mast=wood('#2a160a','#5a3418',.6)
    def sec(x):
        u=(x+3.6)/7.2
        top=1.55+1.1*max(0,1-u*3.2)+.75*max(0,u-.62)*2.2; bot=-.5+1.5*max(0,u-.8)**1.2*2.2+.3*max(0,.12-u)*4
        half=1.25*max(.08,math.sin(math.pi*min(.93,.12+u*.86))**.6)
        return top,bot,half
    n=20; xs=np.linspace(-3.6,3.6,37); V=[]
    for x in xs:
        t,b,h=sec(x)
        for i in range(n+1):
            a=math.pi*i/n; V.append((x-1.2,Y-h*math.cos(a)*(1 if a!=math.pi/2 else 1),t-(t-b)*math.sin(a)**.55))
    F=[(k*(n+1)+i,(k+1)*(n+1)+i,(k+1)*(n+1)+i+1,k*(n+1)+i+1) for k in range(36) for i in range(n)]
    F+=[tuple(range(n+1)),tuple(range(36*(n+1),37*(n+1)))]
    mesh(V,F,hullm,False)
    for f,m,r in((0,trim,.06),(.17,mast,.05),(.3,trim,.035),(.45,mast,.05),(.62,mast,.04)):
        pts=[]
        for x in xs:
            t,b,h=sec(x); a=math.asin(min(1,max(0,f))**(1/.55)) if f else 0
            pts.append((x-1.2,Y-h*math.cos(a)-.02,t-(t-b)*f-.01))
        path(pts,r,m)
    for i in range(6):
        x=-3.0+i*.85; t,b,h=sec(x+1.2 if False else x); z=t-(t-b)*.3
        box(x-1.2,Y-h-.0,z,.24,.14,.22,M('#1a0e08',.6),.02); box(x-1.2,Y-h-.07,z,.14,.03,.12,glow('#ffa030',6),.01)
    for x,ht,w in((-3.2,6.2,1.5),(-.9,7.2,2.1),(1.3,5.6,1.4)):
        cyl((x,Y,1.2),(x,Y,ht),.09,mast)
        for zz,ww,hh in((ht-.5,w,1.5),(ht-2.4,w*1.15,1.7)):
            cyl((x-ww/2,Y-.12,zz),(x+ww/2,Y-.12,zz),.05,mast)
            V=[]; q=16
            for j in range(9):
                v=j/8
                for i in range(q+1):
                    u=i/q; V.append((x-ww*.47+ww*.94*u,Y-.15-.8*math.sin(v*2.6)*math.sin(u*math.pi),zz-v*hh*(1-.18*(j>6)*((i*7)%5)/4)-.14*math.sin(u*math.pi)*v))
            mesh(V,[(j*(q+1)+i,j*(q+1)+i+1,(j+1)*(q+1)+i+1,(j+1)*(q+1)+i) for j in range(8) for i in range(q)],sail,True)
            sl=bpy.context.collection.objects[-1]; sl.data.materials.append(stripe)
            sl.data.polygons.foreach_set('material_index',[1 if (i%q)//3%2 else 0 for j in range(8) for i in range(q)])
        for s in(-1,1): cyl((x,Y,ht),(x+s*1.3,Y-1,1.8),.012,mast,5)
    cyl((2.2,Y,2.4),(4.4,Y,3.5),.06,mast)
    poly([(-.9,7.2),(-.1,7.05),(-.15,6.7),(-.9,6.6)],Y,.03,M('#14141c',.8))
    ball(-.55,Y-.03,6.92,.1,.02,.1,M('#e8e4d8',.6))
    area((-4,14,4),(-1,19,2),2,2,200,'#ffb060'); area((5,13,6),(-1,19,2),2,2,260,'#60a8ff')
    # treasure and lanterns at both sides
    gold=M('#f0b428',.22,1); iron=M('#2a2420',.4,.9); chestw=wood('#3a1a08','#6a3414',.4,'x')
    coins=[]
    for cx,cy,rx,hh in((-3.6,9.4,1.2,.55),(3.7,9.3,1.1,.45),(-2.6,9.7,.5,.2)):
        lump(cx,cy,-.05,rx*.85,rx*.45,hh*.8,gold,.2,4)
        for _ in range(int(420*rx)):
            a=rnd(0,6.3); r=math.sqrt(R.random()); x=cx+rx*r*math.cos(a); y=cy+rx*.55*r*math.sin(a)
            coins.append((x,y,hh*max(0,1-r*r)*.95+rnd(0,.03)))
    V=[];F=[]
    for x,y,z in coins:
        n0=len(V); tx,ty=rnd(-.5,.5),rnd(-.5,.5)
        V+=[(x+.055*math.cos(i*.785),y+.055*math.sin(i*.785),z+.055*(tx*math.cos(i*.785)+ty*math.sin(i*.785))) for i in range(8)]; F.append(tuple(range(n0,n0+8)))
    mesh(V,F,gold)
    for _ in range(40): ball(rnd(-4.4,-2.8),rnd(9,9.6),rnd(.25,.6),.035,.035,.035,M(R.choice(['#e8203a','#20d868','#3080ff']),.05,.6,coat=1))
    def chest(x,y,z):
        box(x,y,z+.25,.95,.55,.5,chestw,.03)
        V=[(x+dx,y+.28-.28*math.sin(a)*.3+.28*(1-math.cos(a))*.0+.3*math.sin(a)*.6,z+.5+.55*math.sin(a)+.0*math.cos(a)) for dx in(-.48,.48) for a in np.linspace(0,1.25,8)]
        mesh(V,[(i,i+1,i+9,i+8) for i in range(7)],chestw,True)
        for k in(-.32,.32): box(x+k,y-.285,z+.25,.07,.02,.52,gold,.008)
        box(x,y-.29,z+.4,.13,.03,.16,gold,.01); lump(x,y,z+.52,.4,.22,.14,gold,.3,3)
    chest(-4.1,9.75,.3); chest(3.4,9.7,.3)
    halos=[(1330,250,200,'#bfe0ff',.4)]
    for c,row,y in((420,470,9.8),(1750,450,9.8),(300,230,11)):
        x=X(c,y); z=Z(row,y); cyl((x,y,z+.3),(x,y,6),.008,iron)
        lathe([(.15,-.2),(.16,-.15),(.05,-.13)],iron,(x,y,z)); lathe([(.1,-.13),(.13,.02),(.09,.14)],glow('#ffb040',6),(x,y,z)); lathe([(.15,.14),(.11,.2),(.04,.26),(.02,.3)],iron,(x,y,z))
        for a in range(4): path([(x+.15*math.cos(a*1.57+.4),y+.15*math.sin(a*1.57+.4),z-.15),(x+.16*math.cos(a*1.57+.4),y+.16*math.sin(a*1.57+.4),z),(x+.13*math.cos(a*1.57+.4),y+.13*math.sin(a*1.57+.4),z+.16)],.012,iron)
        lamp((x,y-.4,z),60,'#ffa040'); halos.append((c,row,170,'#ff9a30',.45))
    area((0,6,4.5),(0,10,0),4,2,90,'#8ab0ff'); area((-6,6,3),(-4,10,0),1,1,60,'#ffb070'); area((6,6,3),(4,10,0),1,1,60,'#40e0d0')
    return dict(halos=halos,bloom=.45,sat=1.12,gamma=1.08,rays=[([(1280,200),(1380,230),(1000,800),(780,800)],'#80d0ff',.1)])

def bowling():
    sky([(-1,'#060414'),(1,'#0a0620')],1)
    lane=[wood('#7a4420','#a86830',.07,'y',.8),wood('#8a5028','#b87838',.07,'y',.8)]
    END=16.5; W=1.3; blue='#2090ff'; pink='#ff20a8'
    box(0,13,-.14,30,14,.1,M('#141030',.5),0)
    # approach, in front of the foul line
    for i in range(-22,23): box(i*.3,7,-.05,.296,6,.1,lane[i%2],0)
    box(0,10.02,.0,16,.09,.006,M('#1a1420',.2),0)
    for k in(-2,-1,0,1,2): 
        for dx in(-.3,0,.3): disc(k*1.75+dx,9.35-.09*abs(dx)*3,0,.001,.001,M('#202020',.3)); box(k*1.75+dx,9.3+abs(dx),.002,.07,.07,.004,M('#201418',.3),.0)
    pin=[(0,0),(.05,0),(.085,.07),(.115,.19),(.1,.3),(.055,.45),(.042,.54),(.06,.63),(.065,.7),(.045,.76),(0,.775)]
    white=M('#f4f0ea',.12,coat=1); red=M('#d01828',.15,coat=1)
    for k in range(-4,5):
        x=k*1.75
        for i in range(8): box(x-W/2+(i+.5)*W/8,(10.05+END)/2,-.055,W/8-.002,END-10.05,.1,lane[(i+k)%2],0)
        for a in range(-2,3): poly([(x+a*.16-.035,0),(x+a*.16+.035,0),(x+a*.16,0)],0,0,red) if False else mesh([(x+a*.16-.035,11.6+abs(a)*.25,.002),(x+a*.16+.035,11.6+abs(a)*.25,.002),(x+a*.16,11.95+abs(a)*.25,.002)],[(0,1,2)],M('#3a1c10',.2))
        for s in(-1,1):
            box(x+s*(W/2+.11),(10.05+END)/2,-.08,.2,END-10.05,.06,M('#1c1a24',.18,.8),.02)
        box(x+W/2+.225,(10.05+END)/2,.0,.03,END-10.05,.05,glow(blue if k%2 else pink,4),.006)
        for row in range(4):
            for j in range(row+1):
                px=x+(j-row/2)*.29; py=END-.95+row*.27
                lathe(pin,white,(px,py,0),20,.95)
                for z in(.49,.535): lathe([(.05,z),(.047,z+.022)],red,(px,py,0),20,.95)
        box(x,END+.2,.45,1.55,.1,1.0,M('#0a0814',.6),0)
        area((x,END-1.2,1.25),(x,END,.2),1.2,.25,28,'#fff0e0')
    # masking unit over the pins, painted with stars and arcs
    w_,h_=2048,256; im=Image.new('RGB',(w_,h_),'#1c0c48'); d=ImageDraw.Draw(im)
    r=random.Random(9)
    for i in range(12):
        x=i*180; d.polygon([(x,h_),(x+90,h_),(x+260,0),(x+170,0)],fill=r.choice(['#3a1680','#14307a','#6a1270']))
    for _ in range(80):
        x,y,s=r.uniform(0,w_),r.uniform(10,h_-10),r.uniform(4,15)
        d.polygon([(x+s*math.cos(i*math.pi/5)*(1 if i%2==0 else .4),y+s*math.sin(i*math.pi/5)*(1 if i%2==0 else .4)) for i in range(10)],fill=r.choice(['#ff40b0','#30c8ff','#c890ff','#ffffff']))
    top=Z(540,END)
    box(0,END-.1,(1.12+top)/2,18,.12,top-1.12,picture(np.array(im),'xz',-6,1.12,12,top-1.12,.4,emit=.65),.01)
    for z,c in((1.12,pink),(top,blue)): box(0,END-.2,z,18,.05,.06,glow(c,5),.01)
    box(0,END+.6,3.5,30,.2,7,M('#120a30',.7),0)
    # neon sign: a great ball and three pins
    y=END-.3
    def neon(pts,c,r=.05): path([(X(a,y),y,Z(b,y)) for a,b in pts],r,glow(c,6))
    ring(X(960,y),y,Z(345,y),.95,.055,glow(blue,6))
    ring(X(960,y),y,Z(345,y),.78,.025,glow(blue,3))
    for dc,dr in((-30,-40),(20,-55),(5,-5)): ring(X(960+dc,y),y,Z(345+dr,y),.11,.03,glow('#d8f0ff',5))
    for cx,lean,s in((1170,-.1,1.0),(1262,.12,.9)):
        o=[(0,0),(.07,0),(.14,.2),(.17,.45),(.11,.7),(.08,.85),(.11,1.0),(.09,1.13),(0,1.18)]
        pts=[(X(cx,y)+s*1.25*(a+lean*b),y,Z(490,y)+s*1.55*b) for a,b in o]+[(X(cx,y)+s*1.25*(-a+lean*b),y,Z(490,y)+s*1.55*b) for a,b in o[::-1]]
        path(pts,.042,glow(pink,6))
        for zz in(.8,.9): path([(X(cx,y)+s*1.25*(k*.085+lean*zz),y,Z(490,y)+s*1.55*zz) for k in(-1,0,1)],.028,glow(pink,5))
    for k in range(3): neon([(820-k*50,300+k*55),(740-k*30,300+k*55)],pink,.03)
    for s in(-1,1):
        for i,c in enumerate((pink,blue,pink)):
            neon([(1080+s*(470+i*95),200),(1080+s*(600+i*95),340),(1080+s*(470+i*95),480)],c,.045)
    # ceiling strips running away
    for x,c in((-5.2,pink),(-2.6,blue),(2.6,blue),(5.2,pink),(0,'#9030ff')): box(x,13,4.45 if x else 4.6,.07,9,.05,glow(c,5),.01)
    box(0,13,4.75,30,12,.1,M('#100a28',.4),0)
    for y_ in(11,13,15): box(0,y_,4.4,14,.06,.05,glow(blue,1.6),.01)
    # ball return and balls at both sides
    chrome=M('#c8d0dc',.1,1); base=M('#201a44',.3,.4,coat=.5)
    for s in(-1,1):
        x=s*3.1
        soft(x,9.55,.24,1.5,.62,.48,base,.2); box(x,9.22,.24,1.3,.02,.07,glow(blue if s<0 else pink,4),.02)
        for k in(-.14,.14): path([(x-.62,9.55+k,.6),(x+.62,9.55+k,.6),(x+.74,9.55+k,.45)],.025,chrome)
        for i,c in enumerate(('#e81848','#1868e8','#10b860','#8a20d0')):
            ball(x-.46+i*.31,9.55,.74,.15,.15,.15,M(c,.06,var=.5,scale=9,coat=1))
    area((-5,8,4),(-1,13,0),1,1,160,blue); area((5,8,4),(1,13,0),1,1,160,pink); area((0,5,3),(0,10,0),4,1,60,'#c0b0ff'); area((0,14,3.8),(0,16.5,0),8,.4,90,'#a080ff')
    return dict(bloom=.85,sat=1.12,halos=[(960,345,300,'#2070ff',.3),(1215,390,240,'#ff20a0',.3)])

def laundry():
    sky([(-1,'#081420'),(0,'#163048'),(1,'#0a1028')],1)
    back=10.55
    teal='#12808a'; pink='#ff3a90'
    chk=[picture(np.kron([[1,0],[0,1]],np.ones((64,64)))[:,:,None]*(rgb('#2a8a8c')-rgb('#c8a8b8'))+rgb('#c8a8b8')+18*(noisy(128,128,40)-.5)[:,:,None],'xy',0,0,.9,.9,.12,coat=.6)]
    box(0,7.6,-.06,18,6,.1,chk[0],0)
    wall=kit_tiles('lw',lin('#186068'),lin('#1c707a'),lin('#0c3038'),.22,.22,offset=0)
    # wall below and beside the window
    x0,x1=X(560,back+.3),X(1600,back+.3); z0,z1=Z(490,back+.3),Z(150,back+.3)
    box(0,back+.4,z0/2,16,.2,z0,wall,0); box(0,back+.4,(z1+6)/2,16,.2,6-z1,wall,0)
    for s,x in((-1,x0),(1,x1)): box(s*(abs(x)+8)/2,back+.4,(z0+z1)/2,8-abs(x),.2,z1-z0,wall,0)
    # night street through the wet glass
    w_,h_=768,256; g=np.zeros((h_,w_,3))
    for i in range(3): g[:,:,i]=np.interp(np.linspace(0,1,h_),[0,1],[rgb('#0c1440')[i],rgb('#4a2a70')[i]])[:,None]
    im=Image.fromarray(g.astype(np.uint8)); d=ImageDraw.Draw(im); r=random.Random(4); x=0
    while x<w_:
        bw=r.randint(50,120); bh=r.randint(70,200); d.rectangle([x,h_-bh,x+bw,h_],fill=r.choice(['#10183a','#1a1a48','#0c2038']))
        for yy in range(h_-bh+12,h_-10,22):
            for xx in range(x+8,x+bw-10,18):
                if r.random()<.4: d.rectangle([xx,yy,xx+8,yy+11],fill=r.choice(['#ffd890','#80e8ff','#ff80b0']))
        x+=bw+4
    for _ in range(40):
        x,y,s=r.uniform(0,w_),r.uniform(170,250),r.uniform(4,13); d.ellipse([x-s,y-s,x+s,y+s],fill=r.choice(['#ff4a90','#30d0e0','#ffc060','#9060ff']))
    g=np.array(im.filter(ImageFilter.GaussianBlur(2.5)),float)
    poly([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],back+.45,0,picture(g,'xz',x0,z0,x1-x0,z1-z0,emit=1.0,base=False))
    frame=M('#c8d0d8',.2,1)
    for x in(x0,(x0+x1)/2-.95,(x0+x1)/2+.95,x1): box(x,back+.25,(z0+z1)/2,.07,.12,z1-z0,frame,.015)
    for z in(z0,z1): box(0,back+.25,z,x1-x0+.08,.12,.08,frame,.015)
    drop=M('#c8f0ff',.02,emit='#a0d8ff',estr=.45)
    for _ in range(520):
        x=rnd(x0,x1); z=rnd(z0,z1); s=rnd(.005,.017); ball(x,back+.27,z,s*.7,s*.4,s,drop) if R.random()<.3 else box(x,back+.3,z,.005,.005,rnd(.04,.16),drop,0)
    # neon: a washer's drum of bubbles
    y=back+.05
    zc=Z(285,y); ring(0,y,zc,.55,.035,glow(pink,7)); ring(0,y,zc,.66,.02,glow('#20e0d8',6))
    for dx,dz,rr in((-.18,-.08,.19),(.19,.1,.14),(.08,-.22,.09),(-.08,.24,.08)): ring(dx,y,zc+dz,rr,.022,glow('#ffc8e8' if rr>.15 else '#60f0ff',6))
    for s in(-1,1):
        for k,c in enumerate((pink,'#20e0d8')):
            path([(s*(.95+i*.11),y,zc+.14-k*.28+.09*math.sin(i*1.5+k*3)) for i in range(11)],.026,glow(c,6))
    # washers in a row, with a second tier of dryers at the sides
    body=[M('#2a98a0',.25,.3,coat=.6),M('#d86a98',.25,.3,coat=.6)]; chrome=M('#dce4ec',.1,1); rubber=M('#141820',.4)
    cloth=['#ff4a6a','#40a0ff','#ffd0e0','#40d890','#b060ff','#ff9040','#e8f0f8']
    def washer(x,y,z,m,s=1.0):
        w=.86*s
        box(x,y,z+.52*s,w-.03,.62,1.04*s,m,.05*s); box(x,y-.32,z+.91*s,w-.13,.02,.16*s,M('#e0e8ee',.2,.6),.008)
        for k in range(3): disc(x+(-.02+k*.11)*s,y-.36,z+.91*s,.033*s,.03,chrome,16,.006)
        box(x-.23*s,y-.34,z+.91*s,.2*s,.01,.07*s,glow('#30ffd0' if R.random()<.6 else '#ff5080',2.5),0)
        zc=z+.46*s
        disc(x,y-.33,zc,.33*s,.03,chrome,48,.012); ring(x,y-.36,zc,.3*s,.04*s,chrome)
        on=R.random()<.8
        disc(x,y-.345,zc,.25*s,.01,M('#06101a',.3,emit=R.choice(['#1a6a90','#285a8a','#7a2a78']) if on else '#04080c',estr=.7),40)
        for i in range(11):
            a=rnd(0,6.3); rr=rnd(0,.16)*s
            lump(x+rr*math.cos(a),y-.36,zc-.06*s+rr*math.sin(a)*.8,.08*s,.012,.065*s,M(R.choice(cloth),.8,emit=R.choice(cloth),estr=.12),.7,2,2)
        ring(x,y-.385,zc,.235*s,.012,rubber); ring(x,y-.4,zc,.17*s,.006,M('#e8f8ff',.05,emit='#c0e8ff',estr=1.2),100,165)
        box(x+.33*s,y-.39,zc,.05*s,.04,.17*s,chrome,.015)
    for i in range(-6,7):
        x=i*.88
        washer(x,10.1,.08,body[0])
        box(x,10.1,.04,.8,.56,.08,M('#10202a',.5),0)
        if abs(x)>2.0: washer(x,10.15,1.17,body[1])
    box(0,10.1,1.16,4.0,.68,.06,chrome,.015)
    for x,c in((-1.4,'#ff4a90'),(-.95,'#30c0f0'),(1.3,'#40d890')):
        lathe([(.11,0),(.12,.26),(.05,.34),(.05,.39)],M(c,.3,coat=.5),(x,10.0,1.19)); lathe([(.06,.39),(.06,.43)],chrome,(x,10.0,1.19))
    for k,c in enumerate(('#e8f0f8','#ff80b0','#40a0ff','#e8f0f8')): soft(.85,10.05,1.23+k*.075,.46-k*.02,.34,.07,M(c,.85,sheen=.5),.03)
    # ducts, lamps and a basket
    duct=M('#aab8c4',.25,1)
    for x in(-3.9,-2.7,2.7,3.9): cyl((x,10.3,2.3),(x,10.3,6),.12,duct,20); [ring_ for ring_ in()]
    cyl((-7,10.0,Z(95,10)),(7,10.0,Z(95,10)),.17,duct,24)
    halos=[]
    for c in(330,1830):
        x=X(c,9.4); z=Z(215,9.4); cyl((x,9.4,z+.2),(x,9.4,6),.008,rubber)
        lathe([(.3,0),(.24,.12),(.06,.2),(.02,.24)],M('#e83a80',.3,coat=.6),(x,9.4,z)); ball(x,9.4,z,.11,.11,.07,glow('#ffe0c0',9))
        lamp((x,9.3,z-.15),50,'#ffd0c0'); halos.append((c,228,150,'#ff90a0',.35))
    for s in(-1,1):
        x=s*2.45
        lathe([(.24,.04),(.33,.52),(.34,.56),(.31,.55)],M('#f0b0c8' if s<0 else '#50c8c0',.5),(x,9.4,0))
        for i in range(7): lump(x+rnd(-.18,.18),9.4+rnd(-.12,.12),.56+rnd(0,.1),.17,.15,.09,M(R.choice(cloth),.9,sheen=.5),.6,3,2)
    area((-4,6,3.5),(-1,10,1),1.5,1.5,110,pink); area((4,6,3.5),(1,10,1),1.5,1.5,110,'#20e0e0'); area((0,8,4),(0,10.5,.5),6,.5,80,'#e8f0ff'); area((0,back+.1,2.6),(0,6,0),3,1,50,'#b060ff')
    return dict(halos=halos+[(1080,285,330,'#ff40a0',.22)],bloom=.6,sat=1.1)

def barber():
    sky([(-1,'#6a5a48'),(0,'#d8c8b0'),(1,'#e8e0d0')],.3)
    back=10.4
    mint=kit_tiles('bm',lin('#4ab89a'),lin('#54c4a4'),lin('#e8dcc0'),.3,.15,mortar=.006)
    cream=kit_tiles('bc',lin('#e8d8b0'),lin('#dcc8a0'),lin('#8a7a60'),.15,.15,offset=0)
    black=M('#14161a',.15,coat=.8); chrome=M('#d8dce4',.1,1); brass=M('#c89440',.22,1); walnut=wood('#3a1808','#7a3c18',.3,'x')
    box(0,back+.1,.75,16,.2,1.5,mint,0); box(0,back+.1,4,16,.2,5,cream,0)
    for z in(1.52,3.72): box(0,back-.02,z,16,.06,.1,black,.02); box(0,back-.02,z+.09,16,.04,.04,M('#4ab89a',.2),.01)
    chk=np.kron([[1,0],[0,1]],np.ones((64,64)))[:,:,None]*(rgb('#d8ccb4')-rgb('#2a2c34'))+rgb('#2a2c34')+16*(noisy(128,128,50)-.5)[:,:,None]
    box(0,7.5,-.06,18,6,.1,picture(chk,'xy',0,0,.84,.84,.1,coat=.6),0)
    box(0,back-.04,.07,16,.08,.14,black,.01)
    im=Image.new('RGB',(256,256),'#8ab4b0'); d=ImageDraw.Draw(im); d.rectangle([0,150,256,256],fill='#4a7a70'); d.rectangle([0,205,256,256],fill='#6a4434')
    for k in range(5): d.ellipse([20+k*52,35,48+k*52,63],fill='#fff0c0')
    d.rectangle([40,130,110,215],fill='#7a2a28'); d.rectangle([160,90,215,150],fill='#d8c8a0')
    room=np.array(im.filter(ImageFilter.GaussianBlur(5)),float); glare=np.clip(1-np.abs(np.add.outer(np.arange(256),np.arange(256))-200)/40,0,1); room+=70*glare[:,:,None]
    halos=[]
    def mirror(c,row,r):
        x=X(c,back-.1); z=Z(row,back-.1)
        disc(x,back-.06,z,r,.04,picture(room,'xz',x-r,z-r,2*r,2*r,.05,emit=.45,coat=1),64)
        ring(x,back-.08,z,r+.03,.05,brass); ring(x,back-.08,z,r+.17,.025,walnut)
        for i in range(14):
            a=2*math.pi*(i+.5)/14; bx,bz=x+(r+.105)*math.cos(a),z+(r+.105)*math.sin(a)
            ball(bx,back-.12,bz,.047,.047,.047,glow('#ffd890',5))
        lamp((x,back-.6,z),24,'#ffd8a0',.3); halos.append((c,row,int(r*330),'#ffc070',.18))
    for c in(590,1570,120,2040): mirror(c,400,.52)
    # a striped pole each side of the middle
    def pole(c,row0,row1,y,r=.13):
        x=X(c,y); z0,z1=Z(row1,y),Z(row0,y); n=32; k=80; V=[];F=[];I=[]
        for j in range(k+1):
            z=z0+(z1-z0)*j/k
            V+=[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z) for i in range(n)]
        for j in range(k):
            for i in range(n):
                F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)); s=int((i/n*3+j/k*(z1-z0)*2.6*1.5)*2)%4
                I.append({0:0,1:1,2:2,3:1}[s])
        o=mesh(V,F,None,True)
        for col in('#d81e2c','#f4efe4','#1c4aa8'): o.data.materials.append(M(col,.2,emit=col,estr=.25,coat=1))
        o.data.polygons.foreach_set('material_index',I)
        for zz,s in((z1,1),(z0,-1)): lathe([(r*1.25,0),(r*1.3,s*.07),(r*.9,s*.12),(0,s*.14)],chrome,(x,y,zz))
        ball(x,y,z1+.24,.13,.13,.13,glow('#fff0d0',3))
    pole(815,330,640,back-.25,.11); pole(1345,330,640,back-.25,.11)
    # clock between the poles
    zc=Z(300,back); disc(0,back-.08,zc,.36,.05,walnut,48,.015); disc(0,back-.11,zc,.3,.02,M('#f0e8d4',.4),48)
    for i in range(12): a=i*math.pi/6; box(.25*math.sin(a),back-.12,zc+.25*math.cos(a),.02,.01,.02,black,0)
    cyl((0,back-.13,zc),(.11,back-.13,zc+.1),.011,black); cyl((0,back-.13,zc),(-.05,back-.13,zc+.21),.008,black)
    # counters with bottles, basins and towels
    for s in(-1,1):
        x0,x1=sorted((s*1.15,s*6.0))
        box((x0+x1)/2,back-.25,1.02,x1-x0,.5,.08,M('#e8e4da',.12,var=.12,scale=3,coat=.6),.02)
        box((x0+x1)/2,back-.18,.56,x1-x0,.34,.84,walnut,.02)
        x=x0+.12
        while x<x1-.1:
            c=R.choice(['#1a9a8a','#d86a20','#b02a3a','#2a4a9a','#e8e0c8','#6a3a1a']); s_=rnd(.7,1.15)
            if R.random()<.75: lathe([(.05,0),(.058,.17),(.02,.23),(.022,.29),(.035,.3),(.0,.32)],M(c,.08,coat=1),(x,back-.25,1.06),16,s_)
            else: lathe([(.075,0),(.085,.12),(.07,.14),(0,.15)],M(c,.2,coat=.6),(x,back-.3,1.06),16,s_)
            x+=rnd(.14,.3)
        for k in range(3): soft(s*4.1,back-.36,1.1+k*.07,.4,.26,.065,M('#f0ece2',.9,sheen=.4),.03)
        for k in range(int((x1-x0)/.62)): box(x0+.35+k*.62,back-.36,.56,.52,.02,.66,walnut,.02); ball(x0+.55+k*.62,back-.39,.62,.022,.022,.022,brass)
    # barber chairs, turned a little
    leather=M('#8a1c1c',.32,coat=.4,var=.1,scale=30); 
    def chair(x,y,turn):
        before=set(bpy.context.scene.objects)
        lathe([(.34,0),(.34,.04),(.2,.08),(.08,.12),(.07,.36),(.12,.4)],chrome,(0,0,0))
        soft(0,0,.52,.66,.6,.17,leather,.08); box(0,0,.42,.7,.62,.06,chrome,.015)
        o=soft(0,.3,.98,.58,.16,.78,leather,.1); o.rotation_euler.x=-.16
        for k in(-.14,0,.14): path([(k,.19,.7),(k,.215,1.0),(k,.25,1.28)],.007,M('#5a1010',.4))
        soft(0,.42,1.52,.32,.14,.18,leather,.06); cyl((0,.38,1.28),(0,.42,1.47),.025,chrome)
        for s in(-1,1):
            soft(s*.38,.0,.76,.11,.52,.07,leather,.03); path([(s*.38,-.23,.73),(s*.38,-.25,.55),(s*.34,-.1,.45)],.028,chrome); path([(s*.38,.2,.73),(s*.34,.22,.5)],.028,chrome)
            path([(s*.14,-.28,.42),(s*.14,-.46,.3),(s*.14,-.54,.16)],.025,chrome)
        box(0,-.56,.14,.44,.18,.035,chrome,.01)
        e=empty(x,y,0,1,turn)
        for o in set(bpy.context.scene.objects)-before-{e}: o.parent=e
    chair(X(520,9.3),9.3,.75); chair(X(1640,9.3),9.3,-.75)
    # pendant lamps and a hat stand
    for c in(380,1080,1780):
        x=X(c,9.2); z=Z(150,9.2); cyl((x,9.2,z+.1),(x,9.2,6),.01,black)
        lathe([(.36,-.05),(.3,.1),(.1,.2),(.04,.24)],M('#1a6a58',.25,coat=.8),(x,9.2,z)); ball(x,9.2,z-.03,.14,.14,.09,glow('#ffe4b0',7))
        lamp((x,9.1,z-.2),40,'#ffd8a0'); halos.append((c,165,150,'#ffc880',.3))
    x=X(110,9.6)
    lathe([(.22,0),(.03,.05),(.025,1.75),(.05,1.8),(0,1.84)],walnut,(x,9.6,0))
    ball(x+.18,9.6,1.62,.17,.17,.1,M('#2a3a50',.8)); lathe([(.25,0),(.17,.015),(0,.02)],M('#2a3a50',.8),(x+.18,9.6,1.6))
    lathe([(.16,0),(.18,.22),(.2,.24)],M('#2a7a6a',.3,coat=.6),(X(2060,9.6),9.6,0))
    for i in range(16): lump(X(2060,9.6)+rnd(-.2,.2),9.6,.34+rnd(0,.4),.13,.08,.17,M('#2a7a32',.6,var=.4,scale=15),.4,2)
    area((-3,4,4),(0,10,1),3,2,110,'#fff0d8'); area((3,5,4),(1,10,1),2,2,60,'#c8e8ff')
    return dict(halos=halos,bloom=.35,sat=1.12,gamma=1.05)

def pool():
    sky([(-1,'#8ab8d0'),(0,'#c8e8f8'),(.15,'#80c8f8'),(1,'#1868c8')],1.0)
    def caustic(m,strength=1.2,scale=1.6,col='#aef6ff'):
        nt=m.node_tree; p=nt.nodes['Principled BSDF']; L=nt.links.new
        g=nt.nodes.new('ShaderNodeNewGeometry'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.4; L(g.outputs['Position'],n.inputs['Vector'])
        add_=nt.nodes.new('ShaderNodeVectorMath'); L(g.outputs['Position'],add_.inputs[0]); L(n.outputs['Color'],add_.inputs[1])
        v=nt.nodes.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=scale; L(add_.outputs[0],v.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=0; r.inputs[2].default_value=.11; r.inputs[3].default_value=strength; r.inputs[4].default_value=0; L(v.outputs['Distance'],r.inputs[0])
        p.inputs['Emission Color'].default_value=(*lin(col),1); L(r.outputs[0],p.inputs['Emission Strength']); return m
    back=20.0
    wall=caustic(kit_tiles('pw',lin('#8cc0c8'),lin('#98ccd0'),lin('#e8f4f4'),.3,.3,offset=0),.28,1.2)
    box(0,back+.1,1.15,40,.2,2.9,wall,0)
    box(0,back-.02,2.62,40,.1,.16,M('#f0f6f8',.3),.02)
    band=[(x,back-.01,.4,.5,.02,.28,0) for x in np.arange(-12,12,1.0)]; boxes(band,[M('#0c3a80',.2,coat=.6)])
    # water: clear turquoise with ripples, caustic net on top
    water=caustic(M('#067a90',.05,bump=.45,scale=2.2,var=.001),.33,1.7,'#70fff0')
    box(0,15.1,-.22,40,9.6,.1,water,0)
    water.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*lin('#047a98'),1)
    # lane ropes running away, floats in bands of colour
    for x in(-6,-3.6,-1.2,1.2,3.6,6):
        y=10.45; i=0
        while y<back-.2:
            c='#d82030' if i%12<4 or y>back-2 else ('#f4f4f0' if i%12<8 else '#1858c8')
            o=lathe([(.04,0),(.095,.02),(.095,.11),(.04,.13)],M(c,.25,coat=.5),(0,0,0),14); o.rotation_euler.x=math.pi/2; o.location=(x,y+.13,-.15)
            y+=.16; i+=1
    # deck, edge and gutter
    box(0,7.2,-.12,26,5.4,.22,kit_tiles('pd',lin('#c8b8a8'),lin('#beae9e'),lin('#8a8078'),.3,.3,axis='xy',offset=0,rough=.14),0)
    box(0,9.94,.012,26,.16,.05,M('#1a5a98',.2,coat=.8),.018); box(0,10.12,-.04,26,.2,.1,M('#e8f0f0',.25),.02)
    for x in np.arange(-9,9,.14): box(x,9.7,-.005,.07,.22,.02,M('#5a6870',.4),0)
    chrome=M('#e0e8f0',.08,1); blue=M('#0c58c0',.2,coat=.8); white=M('#eef2f2',.3,coat=.4)
    # starting blocks at the near edge, either side of the middle, numbered by dots
    for n_,x in enumerate((-2.55,2.55,-5.9,5.9)):
        y=9.78; mark=set(bpy.context.scene.objects)
        box(x,y,.2,.34,.34,.4,white,.04); o=box(x,y+.02,.47,.58,.62,.12,blue,.03); o.rotation_euler.x=-.12
        box(x,y-.18,.24,.2,.02,.2,M('#d82030',.3),.02); ball(x,y-.2,.24,.045,.02,.045,white)
        path([(x-.24,y+.28,.05),(x-.24,y+.3,.75),(x+.24,y+.3,.75),(x+.24,y+.28,.05)],.022,chrome)
        e=empty(x,y,0,1.35)
        for o in set(bpy.context.scene.objects)-mark-{e}: o.parent=e; o.matrix_parent_inverse=__import__('mathutils').Matrix.Translation((-x,-y,0))
    # ladder rails
    for x in(-4.3,-3.85): path([(x,9.7,0),(x,9.75,.8),(x,10.15,.95),(x,10.45,.7),(x,10.45,-.4)],.035,chrome)
    # diving tower at the far end
    tx,ty=X(850,18.5),18.5
    for z,w in((1.5,1.1),(2.7,1.3),(3.9,1.6)):
        box(tx,ty,z,w,1.4,.12,blue,.03); path([(tx-w/2,ty-.7,z+.06),(tx-w/2,ty-.7,z+.6),(tx+w/2,ty-.7,z+.6),(tx+w/2,ty-.7,z+.06)],.03,chrome)
    for s in(-.35,.35): box(tx+s,ty+.3,1.9,.16,.16,4.4,white,.03)
    for k in range(20): cyl((tx-.2,ty-.75,k*.2),(tx+.2,ty-.75,k*.2),.02,chrome)
    # lifeguard chair and ring buoys
    x=X(1500,back-.8); y=back-.8
    for s in(-1,1): path([(x+s*.55,y,0),(x+s*.3,y,1.9)],.05,white)
    box(x,y,1.9,.75,.6,.1,M('#d82030',.3,coat=.5),.03); box(x,y+.25,2.35,.7,.08,.75,M('#d82030',.3,coat=.5),.03)
    for z in(.5,1.0,1.5): box(x,y-.1,z,.85,.06,.06,white,.01)
    for c,y in((300,back-.2),(1860,back-.2),(760,back-.2)):
        x=X(c,y); z=Z(690,y); ring(x,y,z,.33,.09,M('#f06020',.35))
        for a in(0,90,180,270): ring(x,y-.02,z,.33,.094,white,a-11,a+11,8)
    for c in(560,1600):
        x=X(c,back-.3); cyl((x,back-.3,Z(610,back-.3)),(x,back-.3,Z(490,back-.3)),.02,chrome); disc(x,back-.36,Z(490,back-.3),.34,.05,white,40)
        for a in range(3): cyl((x,back-.38,Z(490,back-.3)),(x+.27*math.sin(a*2.1),back-.38,Z(490,back-.3)+.27*math.cos(a*2.1)),.02,M('#20242c',.4))
    # flags strung across
    flag=[M(c,.6,emit=c,estr=.12) for c in('#e82838','#f8f8f4','#1868d8','#10a868','#ff7820')]
    for yy,row in((13.5,215),(17,285)):
        pts=[]
        for i in range(61):
            u=i/60; x=-9+18*u; z=Z(row,yy)+.5*(2*u-1)**2-.1; pts.append((x,yy,z))
            if i%2: mesh([(x-.14,yy,z),(x+.14,yy,z),(x,yy,z-.34)],[(0,1,2)],flag[(i//2)%5])
        path(pts[::3],.012,chrome)
    # glass roof: white trusses, sky through it
    beam=M('#e8eef4',.35,.3)
    for x in np.arange(-12,12.1,2.0):
        path([(x,back,2.7),(x*.92,back-1.5,5.0),(x*.8,back-5,6.6),(x*.7,back-9,7.3)],.08,beam)
    for y,z in((back,3.6),(back,5.0),(back-1.5,5.6),(back-5,6.9)): cyl((-14,y,z),(14,y,z),.06,beam)
    for x in np.arange(-12,12.1,2.0): cyl((x,back+.05,2.7),(x,back+.05,5.4),.07,beam)
    for i in range(14): lump(rnd(-20,20),50,rnd(8,16),rnd(2,4),1,rnd(.6,1.2),M('#f8fcff',.9,emit='#e8f4ff',estr=.55),.5,4,2)
    for i in range(-12,13,2): lump(i,26,3.0+rnd(-.3,.3),1.4,1,1.0,M('#2a8a4a',.9,var=.5,scale=4,bump=1),.4,4,2)
    # sides: pillars, plants and loungers
    for s in(-1,1):
        x=s*5.0; box(x,10.6,2.8,.34,.34,6,white,.05)
        for k in range(10): box(x,10.42,.4+k*.3,.36,.01,.14,M('#0c58c0' if k%2 else '#20b0c0',.2),0)
        for i in range(12):
            a=i*.53; path([(s*4.3,9.7,.45),(s*4.3+.3*math.cos(a),9.7+.2*math.sin(a),1.05),(s*4.3+.65*math.cos(a),9.7+.4*math.sin(a),.9)],.03,M('#1a9050',.45,var=.3))
        lathe([(.22,0),(.3,.45),(.32,.5)],M('#e8785a',.6),(s*4.3,9.7,0))
    sun(48,35,2.6,'#fff4e0'); area((0,9,4),(0,16,0),8,3,160,'#d8f4ff'); area((0,13,.3),(0,20,1.6),10,.3,70,'#40e8f0'); area((0,4,3),(0,10,0),6,2,60,'#ffffff')
    return dict(bloom=.22,sat=1.14,rays=[([(420,0),(620,0),(1000,700),(640,700)],'#e8fcff',.14),([(1300,0),(1450,0),(1850,700),(1600,700)],'#e8fcff',.11)])

SCENES={43:stadium,44:airport,45:library,46:pharaoh,47:cinema,48:market,49:barn,50:cave,51:bowling,52:laundry,53:barber,54:pool}
EXPOSE={43:0,44:0,45:.15,46:.25,47:.1,48:-.25,49:0,50:.1,51:0,52:0,53:-.1,54:-.15}

# ---------------- finishing and packing ----------------
def finish(png,out,fx,quality=76,limit=112):
    im=Image.open(png).convert('RGB'); W,H=im.size; k=W/2160
    a=np.asarray(im,float)/255
    if fx.get('blur'):  # soften the far stands, fading out toward the action
        row0,row1,r=fx['blur']; b=np.asarray(im.filter(ImageFilter.GaussianBlur(r*k*2)),float)/255
        t=np.clip((row1*k-np.arange(H))/(120*k),0,1)[:,None,None]; a=a*(1-t)+b*t
    def screen(a,l): return 1-(1-a)*(1-np.clip(l,0,1))
    if fx.get('bloom'):
        hi=Image.fromarray((np.clip((a-.72)/.28,0,1)*a*255).astype(np.uint8))
        small=hi.resize((W//4,H//4),Image.BILINEAR); l=0
        for r,g in((3,.55),(10,.4),(30,.35)):
            l=l+g*np.asarray(small.filter(ImageFilter.GaussianBlur(r*k)).resize((W,H),Image.BILINEAR),float)/255
        a=screen(a,l*fx['bloom']*1.3)
    yy,xx=np.mgrid[0:H,0:W]
    for col,row,r,c,s in fx.get('halos',[]):
        d=((xx-col*k)**2+(yy-row*k)**2)/(r*k)**2
        a=screen(a,(np.exp(-d*3.5)*s*.7)[:,:,None]*rgb(c)/255)
    for pts,c,s in fx.get('rays',[]):
        m=Image.new('L',(W//4,H//4)); ImageDraw.Draw(m).polygon([(x*k/4,y*k/4) for x,y in pts],fill=255)
        m=np.asarray(m.filter(ImageFilter.GaussianBlur(9*k)).resize((W,H),Image.BILINEAR),float)/255
        y0=min(p[1] for p in pts)*k; y1=max(p[1] for p in pts)*k
        fade=1-.7*np.clip((yy-y0)/max(1,y1-y0),0,1)
        a=screen(a,(m*fade*s)[:,:,None]*rgb(c)/255)
    a=np.clip(a,0,1)**(1/fx.get('gamma',1.0))
    im=Image.fromarray((a*255+.5).astype(np.uint8))
    im=ImageEnhance.Color(im).enhance(fx.get('sat',1.1))
    soften=0; top=quality
    while True:
        (im.filter(ImageFilter.GaussianBlur(soften)) if soften else im).save(out,'WEBP',quality=quality,method=6)
        if os.path.getsize(out)<=limit*1024 or quality<=40: break
        quality-=4
        if quality<58 and soften<.8: soften+=.35; quality=top-12  # busy pictures: lose grain before edges
    print(out,os.path.getsize(out)//1024,'KiB q',quality)

def render(n,out,samples,percent):
    global R
    R=random.Random(n*31)
    _M.clear()
    s=reset(samples); s.render.film_transparent=False; s.render.image_settings.color_mode='RGB'
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.look='None'; s.view_settings.exposure=EXPOSE[n]
    c=s.cycles; c.max_bounces=4; c.diffuse_bounces=2; c.glossy_bounces=3; c.transparent_max_bounces=6; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    fx=SCENES[n]()
    cam=D.cameras.new('c'); cam.lens=36*FOC/2160; cam.sensor_width=36; cam.sensor_fit='HORIZONTAL'
    o=D.objects.new('c',cam); o.location=(0,0,EYE); o.rotation_euler=(math.pi/2,0,0); bpy.context.collection.objects.link(o); s.camera=o
    s.render.resolution_x=2160; s.render.resolution_y=1200; s.render.resolution_percentage=percent
    png=f'{TMP}/room.png'; s.render.filepath=png; bpy.ops.render.render(write_still=True)
    raw=os.environ.get('RAW')
    if raw: Image.open(png).save(f'{raw}/raw-{n}.png'); __import__('json').dump(fx,open(f'{raw}/fx-{n}.json','w'))
    finish(png,out,fx)

if __name__=='__main__':
    import argparse, time, shutil
    p=argparse.ArgumentParser(); p.add_argument('id',type=int); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int); a=p.parse_args()
    t=time.time(); out=a.preview or ART; os.makedirs(out,exist_ok=True)
    render(a.id,f'{out}/room-{a.id}.webp',a.samples or (16 if a.preview else 24),a.size or (22 if a.preview else 100))
    print('seconds',round(time.time()-t)); shutil.rmtree(TMP,ignore_errors=True)
