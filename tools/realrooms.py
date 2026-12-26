"""Render photographic places (art/scenes/room-ID.webp) with Blender (`bpy`) / Cycles and scanned materials.

    REAL_TEX=/path/to/textures python tools/realrooms.py ID           final, written to art/scenes/room-ID.webp
    python tools/realrooms.py ID --preview OUTDIR                     30 percent, 24 samples, plus the PNG
    python tools/realrooms.py ID --samples N --size PERCENT --threads N

`bpy` comes from PyPI (`pip install --target DIR bpy`, then PYTHONPATH=DIR); it brings numpy. Pillow too.
The scanned textures are Poly Haven's (CC0), 1k maps fetched once into $REAL_TEX (default
~/.cache/polyhaven) from huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k; none are kept here.

The framing is that of tools/scenes.py: 2160x1200, camera level and 1.5 m up, horizon on row 600,
the wall SEAM metres ahead meets the floor on row 900. An upright phone shows only the middle 690
columns, and the man, the toilet and the stream stand in front: keep the middle calm and darkish.

A new place is a function that builds its scene from the helpers below (surface, dirt, block, lights,
haze) and returns the arguments of grade(); add it to PLACES.
"""
import sys, os, math, random, tempfile, urllib.request, warnings
warnings.filterwarnings('ignore',category=DeprecationWarning)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_kit import reset, D, bpy, bmesh, Vector
import numpy as np
from PIL import Image, ImageFilter

ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','scenes')
TEX=os.environ.get('REAL_TEX') or os.path.expanduser('~/.cache/polyhaven')
SOURCE='https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/resolve/main'
SEAM=10.0; EYE=1.5; FOC=2000.0
R=random.Random(1)
def rnd(a,b): return R.uniform(a,b)
def lin(h):
    """'#rrggbb' to linear RGBA."""
    f=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return (*(f(int(h[i:i+2],16)/255) for i in (1,3,5)),1)

# ---------------- materials ----------------
def scan(name,kind,data=True):
    """A scanned map as an image, downloaded on first use."""
    f=f'{name}_{kind}_1k.{"png" if kind=="disp" else "jpg"}'; path=os.path.join(TEX,name,f)
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path),exist_ok=True); urllib.request.urlretrieve(f'{SOURCE}/{name}/{f}',path+'.part'); os.replace(path+'.part',path)
    im=D.images.load(path,check_existing=True)
    if data: im.colorspace_settings.name='Non-Color'
    return im

class Surface:
    """A material built node by node; values may be numbers or sockets."""
    def __init__(s,name,rough=.5,metal=0,col='#808080',spec=None,coat=0):
        s.m=D.materials.new(name); s.m.use_nodes=True; s.nt=s.m.node_tree; s.p=s.nt.nodes['Principled BSDF']
        s.col=s.rgb(col); s.rough=rough; s.height=[]   # what done() plugs in
        s.put(s.p,'Metallic',metal); s.put(s.p,'Coat Weight',coat)
        if spec is not None: s.put(s.p,'Specular IOR Level',spec)
    def put(s,node,key,v):
        i=node.inputs[key]
        if hasattr(v,'is_output'): s.nt.links.new(v,i)
        else: i.default_value=v
    def n(s,kind,inputs={},out=0,**props):
        node=s.nt.nodes.new('ShaderNode'+kind)
        for k,v in props.items(): setattr(node,k,v)
        for k,v in inputs.items(): s.put(node,k,v)
        return node.outputs[out]
    def rgb(s,h):
        n=s.nt.nodes.new('ShaderNodeRGB'); n.outputs[0].default_value=lin(h); return n.outputs[0]
    def math(s,op,a,b=0,clamp=True): return s.n('Math',{0:a,1:b},operation=op,use_clamp=clamp)
    def span(s,v,a,b,c=0,d=1): return s.n('MapRange',{0:v,1:a,2:b,3:c,4:d})
    def mix(s,a,b,f,mode='MIX'):
        n=s.nt.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=mode
        for i,v in ((0,f),(6,a),(7,b)): s.put(n,i,v)
        return n.outputs[2]
    def pos(s,scale=(1,1,1),shift=(0,0,0)):
        g=s.n('NewGeometry',out='Position'); return s.n('Mapping',{'Vector':g,'Scale':scale,'Location':shift})
    def noise(s,scale,detail=6,stretch=(1,1,1),shift=(0,0,0),rough=.62):
        return s.n('TexNoise',{'Vector':s.pos(stretch,shift),'Scale':scale,'Detail':detail,'Roughness':rough})
    def image(s,name,kind,size,data=True,shift=(0,0,0)):
        """A map laid on the world from three sides, one copy every `size` metres."""
        return s.n('TexImage',{'Vector':s.pos((1/size,)*3,shift)},image=scan(name,kind,data),projection='BOX',projection_blend=.25)
    def attr(s,name): return s.n('Attribute',out='Color',attribute_name=name)
    def scanned(s,name,size,tint='#ffffff',keep=1,bright=1,bump=.01,rough=None,shift=(0,0,0)):
        """Colour, roughness and relief of a scanned material; `keep` is how much of its own hue stays."""
        c=s.image(name,'diff',size,False,shift)
        c=s.n('HueSaturation',{'Color':c,'Saturation':keep,'Value':bright})
        s.col=s.mix(c,s.rgb(tint),1,'MULTIPLY')
        r=s.image(name,'rough',size,True,shift)
        s.rough=r if rough is None else s.span(r,0,1,rough[0],rough[1])
        s.height.append((s.image(name,'disp',size,True,shift),bump)); return s
    def dirt(s,col='#241b12',blotch=0,streak=0,low=0,crease=0,dust=0,reach=.07):
        """Grime: patches, runs down the face, splashes near the floor, dirt in creases, dust on top."""
        k=s.rgb(col); f=[]
        if blotch: f.append(s.math('MULTIPLY',s.span(s.noise(1.6,9),.44,.72),blotch))
        if streak:
            runs=s.span(s.noise(1,4,(11,11,.55)),.5,.72); where=s.span(s.noise(.9,3,(1,1,.6),(3,1,7)),.42,.66)
            f.append(s.math('MULTIPLY',s.math('MULTIPLY',runs,where),streak))
        if low:
            z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
            f.append(s.math('MULTIPLY',s.math('MULTIPLY',s.span(z,.02,.55,1,0),s.span(s.noise(5,8),.3,.7,.2,1)),low))
        if crease:
            ao=s.n('AmbientOcclusion',{'Distance':reach},out='AO',samples=4)
            f.append(s.math('MULTIPLY',s.span(ao,.35,.95,1,0),crease))
        if dust:
            up=s.n('SeparateXYZ',{'Vector':s.n('NewGeometry',out='Normal')},out='Z')
            f.append(s.math('MULTIPLY',s.span(up,.6,1),dust))
        for v in f:
            s.col=s.mix(s.col,k,v); s.rough=s.math('ADD',s.rough,s.math('MULTIPLY',v,.35))
        return s
    def done(s):
        normal=None
        for h,d in s.height:
            inp={'Height':h,'Distance':d,'Strength':1}
            if normal: inp['Normal']=normal
            normal=s.n('Bump',inp)
        if normal: s.put(s.p,'Normal',normal)
        s.put(s.p,'Base Color',s.col); s.put(s.p,'Roughness',s.rough); return s.m

def emitter(col,strength,name='e'):
    s=Surface(name,.4,col='#000000',spec=0); s.put(s.p,'Emission Color',lin(col)); s.put(s.p,'Emission Strength',strength); return s.done()

# ---------------- shapes ----------------
def link(o): bpy.context.collection.objects.link(o); return o
def mesh(verts,faces,m,smooth=False,bev=0,name='g'):
    me=D.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    if m: me.materials.append(m)
    if smooth: me.shade_smooth()
    o=link(D.objects.new(name,me))
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2; b.limit_method='ANGLE'; b.harden_normals=False
    return o
_F=((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))
def block(x,y,z,sx,sy,sz,m,bev=.008,rot=(0,0,0)):
    V=[(a*sx,b*sy,c*sz) for a in(-.5,.5) for b in(-.5,.5) for c in(-.5,.5)]
    o=mesh(V,_F,m,bev=bev); o.location=(x,y,z); o.rotation_euler=rot; return o
def prism(pts,y0,y1,m,bev=.006,smooth=False):
    """An outline of (x,z) points drawn out from y0 to y1."""
    n=len(pts); V=[(x,y,z) for y in(y0,y1) for x,z in pts]
    F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]
    return mesh(V,F,m,smooth,bev)
def run(profile,x0,x1,m,bev=.003):
    """A moulding: a profile of (y,z) points running along x."""
    n=len(profile); V=[(x,y,z) for x in(x0,x1) for y,z in profile]
    F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]
    return mesh(V,F,m,bev=bev)
def rod(pts,r,m,res=3,smooth=True):
    cu=D.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=res; cu.use_fill_caps=True
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    cu.materials.append(m); return link(D.objects.new('c',cu))
def lathe(profile,m,loc=(0,0,0),n=40,rot=(0,0,0)):
    V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in profile for i in range(n)]
    F=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(profile)-1) for i in range(n)]
    o=mesh(V,F,m,True); o.location=loc; o.rotation_euler=rot; o.data.set_sharp_from_angle(angle=math.radians(35)); return o
def copy(o,loc,rot=(0,0,0),s=(1,1,1)):
    c=link(D.objects.new('i',o.data)); c.location=loc; c.rotation_euler=rot; c.scale=s; return c
def stone(m,r=1,rough=.35):
    """One broken stone, to be copied many times."""
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=r)
    for v in bm.verts: v.co*=1+rnd(-rough,rough)
    me=D.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(m); return me

class Tiles:
    """Many small bevelled tiles facing -y, each a little out of true and of its own shade, as one mesh."""
    def __init__(s): s.V=[]; s.F=[]; s.C=[]; s.I=[]
    def add(s,x,z,w,h,y,col,thick=.012,bev=.004,tilt=.006,mat=0,chip=False):
        a,b=rnd(-tilt,tilt),rnd(-tilt,tilt); y+=rnd(-.0012,.0012); n=len(s.V)
        ring=[(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]
        face=[(u-math.copysign(bev,u),v-math.copysign(bev,v)) for u,v in ring]
        if chip:
            k=R.randrange(4); u,v=face[k]; cut=rnd(.2,.55)*h
            p=[(u-math.copysign(cut*rnd(.7,1.7),u),v),(u,v-math.copysign(cut,v))]
            if k in(0,2): p=p[::-1]
            front=face[:k]+p+face[k+1:]
        else: front=face
        def pt(u,v,d): return (x+u,y+d+u*a+v*b,z+v)
        base=len(front)
        s.V+=[pt(u,v,0) for u,v in front]+[pt(u,v,bev*.9) for u,v in ring]+[pt(u,v,thick) for u,v in ring]
        F=[tuple(range(base))]
        near=lambda i:min(range(4),key=lambda c:(front[i][0]-ring[c][0])**2+(front[i][1]-ring[c][1])**2)
        for i in range(base):
            j=(i+1)%base; a0,a1=near(i),near(j)
            F.append((i,base+a0,base+a1,j) if a0!=a1 else (i,base+a0,j))
        for c in range(4): F.append((base+c,base+4+c,base+4+(c+1)%4,base+(c+1)%4))
        s.F+=[tuple(n+i for i in f) for f in F]; s.I+=[mat]*len(F); s.C+=[col]*(base+8)
    def make(s,mats):
        o=mesh(s.V,s.F,None)
        for m in mats: o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index',s.I)
        a=o.data.color_attributes.new('tint','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.array(s.C,np.float32).ravel()); return o
def shade(h,v=.08,hue=.025):
    """The colour of one tile: a base, a little darker or lighter, warmer or colder."""
    c=lin(h); k=math.exp(R.gauss(0,v)); d=R.gauss(0,hue)
    return (c[0]*k*(1+d),c[1]*k,c[2]*k*(1-d),1)

# ---------------- light and air ----------------
def aim(o,to): o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler(); return o
def lamp(kind,loc,power,col,size=.1,to=None,see=False,**props):
    l=D.lights.new('l',kind); l.energy=power; l.color=lin(col)[:3]
    if kind=='AREA': l.shape='RECTANGLE'; l.size,l.size_y=size
    else: l.shadow_soft_size=size
    for k,v in props.items(): setattr(l,k,v)
    o=link(D.objects.new('l',l)); o.location=loc; o.visible_camera=see
    if to: aim(o,to)
    return o
def globe(x,y,z,r,brass,glass,power,col='#ffdcb8'):
    """An opal globe under its brass cap, and the light it gives."""
    g=lathe([(r*math.sin(a),-r*math.cos(a)) for a in np.linspace(0,math.pi*.83,20)],glass,(x,y,z)); g.visible_shadow=False
    lathe([(r*.985,-r*.07),(r*1.035,-r*.045),(r*1.035,r*.045),(r*.985,r*.07)],brass,(x,y,z))
    for a in(0,math.pi/2,math.pi,1.5*math.pi): rod([(x+r*1.03*math.sin(t)*math.cos(a+.6),y+r*1.03*math.sin(t)*math.sin(a+.6),z-r*1.03*math.cos(t)) for t in np.linspace(0,2.6,16)],r*.028,brass,1)
    lathe([(r*.56,r*.83),(r*.66,r*.86),(r*.6,r*1.05),(r*.3,r*1.25),(r*.12,r*1.3),(r*.1,r*1.5),(0,r*1.5)],brass,(x,y,z))
    lamp('POINT',(x,y,z),power,col,r*.8)
def haze(x0,x1,y0,y1,z0,z1,density,col='#c8d0d8',anisotropy=.55):
    o=block((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,None,0)
    m=D.materials.new('haze'); m.use_nodes=True; nt=m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    v=nt.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=density; v.inputs['Color'].default_value=lin(col); v.inputs['Anisotropy'].default_value=anisotropy
    nt.links.new(v.outputs[0],nt.nodes['Material Output'].inputs['Volume']); o.data.materials.append(m); return o

# ---------------- grading ----------------
def grade(png,out,bloom=.5,vignette=.28,grain=.008,lift=.014,warm=.004,gain=1.0,limit=235,quality=88,blur=0):
    """What a lens and a film do: bloom round the lamps, darker corners, split tone, grain."""
    im=Image.open(png).convert('RGB'); W,H=im.size; k=W/2160
    a=np.asarray(im,float)/255
    lum=(a@[.3,.6,.1])[:,:,None]
    hi=Image.fromarray((np.clip((lum-.7)/.3,0,1)*a*255).astype(np.uint8)).resize((W//4,H//4),Image.BILINEAR); l=0
    for r,g in((3,.5),(12,.35),(40,.3)):
        l=l+g*np.asarray(hi.filter(ImageFilter.GaussianBlur(max(.5,r*k))).resize((W,H),Image.BILINEAR),float)/255
    a=1-(1-a)*(1-np.clip(l*bloom,0,1))
    yy,xx=np.mgrid[0:H,0:W]
    a*=1-vignette*np.clip(((xx/W-.5)**2*1.7+(yy/H-.52)**2*1.4)/.6,0,1)[:,:,None]**1.3
    lum=(a@[.3,.6,.1])[:,:,None]
    a=a*gain+lift*(1-lum)**2*np.array([.6,.9,1.0])+warm*(lum*(1-lum)*4)*np.array([1,.3,-.8])
    g=np.random.RandomState(5).normal(0,grain,(H,W))
    a=np.clip(a+(g*(1-.6*lum[:,:,0]))[:,:,None],0,1)
    im=Image.fromarray((a*255+.5).astype(np.uint8))
    if blur: im=im.filter(ImageFilter.GaussianBlur(blur*k))
    while True:
        im.save(out,'WEBP',quality=quality,method=6)
        if os.path.getsize(out)<=limit*1024 or quality<=40: break
        quality-=3
    print(out,os.path.getsize(out)//1024,'KiB q',quality)

# ---------------- place 12, Subway Station ----------------
AR=1.25; AZ=1.8   # the tunnel mouth: half its width, and the height its arch springs from
def arc(r,n=40,a0=0,a1=math.pi,z=AZ): return [(r*math.cos(a0+(a1-a0)*i/n),z+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
def subway():
    surf=Surface
    # ---- materials
    def glaze(name,crazing=.5,grime=1.0):
        s=surf(name,.09,coat=.3); c=s.attr('tint')
        mott=s.span(s.noise(9,5),.3,.7,.86,1.08); s.col=s.mix(c,s.n('CombineXYZ',{'X':mott,'Y':mott,'Z':mott}),1,'MULTIPLY')
        v=s.n('TexVoronoi',{'Vector':s.pos(),'Scale':34},out='Distance',feature='DISTANCE_TO_EDGE')
        crack=s.math('MULTIPLY',s.math('MULTIPLY',s.span(v,0,.022,1,0),s.span(s.noise(2.3,3),.48,.62)),crazing)
        s.col=s.mix(s.col,s.rgb('#4a3a28'),crack)
        s.rough=s.span(s.image('dirty_concrete','rough',1.1),.3,1,.05,.28)
        s.dirt('#3a2b1a',blotch=.5*grime,streak=1*grime,low=.8*grime,crease=.9*grime,reach=.025)
        xyz=lambda o:s.n('SeparateXYZ',{'Vector':s.pos()},out=o)
        wob=s.math('ADD',xyz('X'),s.span(s.noise(3,7,(1,1,.25)),.3,.7,-.22,.22),False)
        for x0,wide,z0,col,k in((1.32,.17,2.2,'#4a321a',.8),(-1.95,.22,1.4,'#3c2a18',.75),(-3.75,.34,.3,'#33200f',.95),(-3.62,.09,1.2,'#b9b29c',.7),(2.05,.2,.2,'#2e2012',.85),(4.9,.5,.6,'#3a2a18',.8),(-.6,.12,2.9,'#3a2814',.95),(.55,.2,3.0,'#3a2814',.85),(-1.25,.1,2.45,'#b5ad95',.75),(1.5,.11,.4,'#261a0e',.7)):
            near=s.span(s.math('ABSOLUTE',s.math('SUBTRACT',wob,x0,False),0,False),wide*.2,wide,1,0)
            f=s.math('MULTIPLY',s.math('MULTIPLY',near,s.span(xyz('Z'),z0,z0+.9)),s.span(s.noise(6,8,(2,2,.3)),.34,.62,.15,k))
            s.col=s.mix(s.col,s.rgb(col),f); s.rough=s.math('ADD',s.rough,s.math('MULTIPLY',f,.25))
        s.height.append((s.noise(7,2),.0035)); s.height.append((crack,-.0004)); return s.done()
    tile=glaze('glaze'); tilegreen=glaze('glazegreen',.25,.8)
    biscuit=surf('biscuit',.85,col='#8d735a').dirt(crease=.7,blotch=.5).done()
    grout=surf('grout').scanned('dirty_concrete',.8,'#9a8b74',.3,.75,.004,rough=(.8,1)).dirt(blotch=.7,streak=.8,low=.8).done()
    plaster=surf('plaster').scanned('damaged_plaster',2.6,'#b3a78e',.55,.8,.02,rough=(.75,1)).dirt(blotch=.8,streak=.9,crease=.8,reach=.3).done()
    soot=surf('soot').scanned('worn_plaster_wall',2.2,'#5a5348',.3,.7,.015,rough=(.8,1)).dirt(blotch=.9,crease=.8,reach=.3).done()
    stonem=surf('coping').scanned('concrete_floor_worn_001',1.3,'#c9c0ae',.35,1.1,.006,rough=(.35,.8)).dirt(blotch=.6,crease=.8).done()
    plinth=surf('plinth').scanned('concrete_floor_worn_001',.7,'#4a453e',.2,.9,.008,rough=(.25,.6)).dirt(blotch=.6,low=.6,crease=.8).done()
    def paint(name,col,under='#4a2414',worn=.5,rough=(.22,.55),dirt=1.0,road=0):
        s=surf(name,col=col); s.col=s.mix(s.col,s.rgb('#000000'),s.span(s.noise(3,8),.35,.75,0,.3))
        chips=s.math('MULTIPLY',s.span(s.noise(14,10,rough=.75),.6,.62),s.span(s.noise(1.7,4,shift=(5,2,1)),.62-worn*.35,.75))
        rust=s.image('rust_coarse_01','diff',.6,False)
        s.col=s.mix(s.col,s.mix(rust,s.rgb(under),.45),chips)
        s.rough=s.span(s.image('green_metal_rust','rough',.9),0,1,*rough); s.rough=s.math('ADD',s.rough,s.math('MULTIPLY',chips,.4))
        s.height+= [(s.math('SUBTRACT',1,chips),.0012),(s.noise(22,3),.0015)]
        if road:
            z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
            f=s.math('MAXIMUM',s.math('MULTIPLY',s.span(z,road,.4),s.span(s.noise(7,9),.28,.68)),s.math('MULTIPLY',s.span(z,2.15,2.75),s.span(s.noise(4,7),.35,.65,.2,.85)))
            s.col=s.mix(s.col,s.rgb('#261b12'),f); s.rough=s.math('ADD',s.rough,s.math('MULTIPLY',f,.4))
        return s.dirt(blotch=.45*dirt,streak=.55*dirt,low=.8*dirt,crease=.8*dirt,dust=.6*dirt).done()
    steel=paint('column','#22362e',worn=.55)
    iron=paint('iron','#1b1c1c','#3a1c0e',.45,(.3,.6))
    rivetm=paint('rivet','#2b4036',worn=.8)
    red=paint('trainred','#561210','#2c130c',.7,(.16,.55),1.7,road=1.5)
    cream=paint('traincream','#9a8a66','#4a2a16',.65,dirt=1.5,road=1.4)
    black=paint('black','#101112','#2a160c',.5,(.35,.7))
    brass=surf('brass',.35,1,'#8a6a34').dirt('#1c1408',blotch=.8,crease=.9).done()
    wood=surf('wood',coat=.1).scanned('wood_table_worn',1.1,'#a87850',.85,.62,.004,rough=(.28,.6)).dirt(blotch=.6,crease=.8,dust=.25).done()
    # ---- wall: grout backing, tiles one by one
    top=4.25; R0=AR+.11
    hole=[(-R0,-.55),*arc(R0)[::-1],(R0,-.55)]
    back=[(-8,-.55),*hole,(8,-.55),(8,top),(-8,top)]
    mesh([(x,10.0,z) for x,z in back],[tuple(range(len(back)))],grout)
    def inmouth(x,z,r): return (abs(x)<r and z<AZ) or math.hypot(x,z-AZ)<r
    T=Tiles()
    def field(z0,z1,w,h,col,mat,v=.07,gap=.005,y=9.988,phase=0):
        rows=round((z1-z0)/h)
        for j in range(rows):
            z=z0+(j+.5)*(z1-z0)/rows; x=-6.9+((j+phase)%2)*w/2
            while x<6.9:
                corners=[(x+a*w/2,z+b*h/2) for a in(-1,1) for b in(-1,1)]
                if not all(inmouth(cx,cz,AR+.215) for cx,cz in corners):
                    p=R.random(); c=shade(col,v)
                    if p<.012: c=shade(('#e6e4da' if mat==0 else '#3d5e46'),.05)   # put in later, never quite matching
                    elif p<.05: c=shade(col,.3,.08)
                    chip=R.random()<.035
                    if math.hypot((x-2.12)/.2,(z-1.02)/.12)<1+rnd(-.5,.3):
                        if R.random()<.6: T.add(x+rnd(-.02,.02),z,w*rnd(.3,.8),h*rnd(.5,.9),9.996,shade('#5c5042',.3),.003,.001,.05,2)
                        x+=w; continue
                    T.add(x,z,w-gap,h-gap,y,c,mat=mat,chip=chip)
                    if chip: T.add(x,z,w-gap*2,h-gap*2,y+.004,c,.006,.002,mat=2)
                x+=w
    field(.14,1.14,.152,.0775,'#1d4a33',1,.13)
    field(1.22,2.72,.152,.0775,'#cbc0a2',0)
    field(2.72,2.875,.152,.0775,'#1d4531',1,.1,phase=1)
    field(2.875,3.34,.152,.0775,'#c6ba9b',0)
    T.make([tile,tilegreen,biscuit])
    # skirting, dado rail and cornice in runs of glazed pieces
    rail=glaze('rail',.1,.9)
    def mould(prof,z0,length,col,half=None):
        x=-6.9
        while x<6.9:
            x1=x+length-.004
            spans=[(x,x1)]
            if half: spans=[(a,b) for a,b in ((x,min(x1,-half)),(max(x,half),x1)) if b-a>.02]
            for a,b in spans:
                o=run([(y+rnd(-.0015,.0015),z0+z) for y,z in prof],a,b,rail,.004); o.data.color_attributes.new('tint','FLOAT_COLOR','POINT')
                c=shade(col,.12); o.data.color_attributes['tint'].data.foreach_set('color',np.array(c*len(o.data.vertices),np.float32))
            x+=length
    mould([(10,0),(9.96,0),(9.96,.11),(9.975,.14),(10,.14)],0,.6,'#1a1714',AR+.21)
    mould([(10,0),(9.975,0),(9.955,.025),(9.955,.055),(9.975,.08),(10,.08)],1.14,.152,'#2a170e',AR+.21)
    mould([(10,0),(9.97,0),(9.955,.03),(9.91,.06),(9.905,.085),(9.875,.11),(9.875,.15),(10,.15)],3.34,.46,'#b7ab8b')
    # plaster above, a picture rail, ceiling and its beams
    block(0,10.06,3.9,16,.1,.82,plaster,0)
    run([(10,3.99),(9.93,4.0),(9.93,4.06),(10,4.07)],-7,7,soot)
    block(0,6,4.34,16,9,.1,soot,0)
    for y in(9.62,7.6,5.2): block(0,y,4.22,16,.24,.16,soot,.02)
    for x in(-4.6,-1.57,1.57,4.6): block(x,6.6,4.2,.2,7,.18,soot,.02)
    # ---- the mouth: glazed bricks set round it, real and deep
    def voussoir(pts,col):
        o=prism([(x+rnd(-.0022,.0022),z+rnd(-.0022,.0022)) for x,z in pts],9.93+rnd(-.007,.007),10.32,rail,.009)
        a=o.data.color_attributes.new('tint','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.array(shade(col,.28,.05)*len(o.data.vertices),np.float32))
    n=33
    for i in range(n):
        a0=math.pi*i/n+.0022; a1=math.pi*(i+1)/n-.0022; r1=AR+(.25 if i==n//2 else .22)
        voussoir([(AR*math.cos(a0),AZ+AR*math.sin(a0)),(r1*math.cos(a0),AZ+r1*math.sin(a0)),(r1*math.cos(a1),AZ+r1*math.sin(a1)),(AR*math.cos(a1),AZ+AR*math.sin(a1))],'#a89c7e' if i==n//2 else '#183626')
    for side in(-1,1):
        z=.0; j=0
        while z<AZ-.02:
            h=min(.1125,AZ-z); voussoir([(side*AR,z+.002),(side*(AR+.22),z+.002),(side*(AR+.22),z+h-.002),(side*AR,z+h-.002)],'#183626'); z+=h; j+=1
    # ---- tunnel
    lining=surf('lining').scanned('concrete_wall_004',2.4,'#6d6a62',.35,.75,.03,rough=(.3,.75)).dirt('#120f0a',blotch=.8,streak=1,crease=.8,reach=.3)
    wet=lining.span(lining.noise(2.2,6,(1,1,.25)),.5,.58); lining.rough=lining.math('MULTIPLY',lining.rough,lining.span(wet,0,1,1,.2)); lining=lining.done()
    TW=1.5
    prof=[(-TW,-.5),*arc(TW,36)[::-1],(TW,-.5)]
    ys=[10.3,*np.arange(10.3,40,1.15)[1:]]
    V=[(x,y,z) for y in ys for x,z in prof]; m=len(prof)
    mesh(V,[(k*m+i,k*m+i+1,(k+1)*m+i+1,(k+1)*m+i) for k in range(len(ys)-1) for i in range(m-1)],lining,True)
    mesh([(x,40,z) for x,z in prof],[tuple(range(m))],soot)
    for y in ys[1:]:  # ribs of the lining, bolted
        rod([(x*.985,y,z if z<AZ else AZ+(z-AZ)*.985) for x,z in prof],.028,lining,1)
    # step from the mouth out to the wider bore
    face=[(-TW,-.55),*arc(TW)[::-1],(TW,-.55),(AR+.02,-.55),*arc(AR+.02),(-AR-.02,-.55)]
    mesh([(x,10.31,z) for x,z in face],[tuple(range(len(face)))],soot)
    cable=surf('cable',.45,col='#0c0c0d').dirt('#2a241a',blotch=.7,dust=.8).done()
    for side,zs in((-1,(1.5,1.62,2.05)),(1,(1.2,2.2,2.31))):
        for z in zs:
            x=side*(math.sqrt(max(0,TW**2-max(0,z-AZ)**2))-.075)
            pts=[(x+rnd(-.01,.01),y,z-.05*math.sin(math.pi*((y-10.3)/1.15%1))+rnd(-.008,.008)) for y in np.arange(10.3,34,.2875)]
            rod(pts,.022,cable)
            for y in ys[:18]: block(x+side*.04,y,z,.08,.05,.07,iron,.008)
    glassW=emitter('#ffb866',9)
    for y,x in((17.2,1.36),(23,-1.36),(30,1.36)):
        lathe([(0,0),(.05,.01),(.07,.04),(.07,.07)],glassW,(x,y,2.35),20,(0,math.pi/2 if x<0 else -math.pi/2,0))
        lamp('POINT',(x*.9,y,2.35),14,'#ffb060',.08)
    lamp('AREA',(0,27,2.9),130,'#7f9cc0',(2.2,1.2),(0,14,0))
    lamp('AREA',(-.9,11.6,3.05),9,'#8fa9c8',(.5,.5),(.2,13,1))
    # ---- track
    bed=surf('bed').scanned('gravel_floor_02',1.4,'#6a5c4c',.6,.6,.04,rough=(.5,.95)).dirt('#140e08',blotch=.9).done()
    block(0,25,-.345,3.1,30.2,.1,bed,0)
    rock=[surf('rock%d'%i).scanned('rocky_gravel',.5,c,.5,.8,.01,rough=(.45,.95),shift=(i,0,0)).done() for i,c in enumerate(('#6d665c','#7d6450','#4e4a44'))]
    stones=[stone(rock[i%3],1,.45) for i in range(9)]
    def scatter(me,x,y,z,s):
        o=link(D.objects.new('s',me)); o.location=(x,y,z); o.scale=(s*rnd(.8,1.3),s*rnd(.8,1.3),s*rnd(.5,.9)); o.rotation_euler=(rnd(0,6),rnd(0,6),rnd(0,6))
    for _ in range(5200):
        y=10.02+rnd(0,1)**1.7*12; scatter(R.choice(stones),rnd(-1.48,1.48),y,-.265+rnd(0,.06),rnd(.022,.048))
    sleeper=surf('sleeper').scanned('weathered_planks',1.3,'#5c4434',.7,.6,.02,rough=(.4,.85)).dirt('#100b06',blotch=.9,crease=.8).done()
    for y in np.arange(10.25,36,.62): block(rnd(-.03,.03),y+rnd(-.03,.03),-.215,2.3,.24,.11,sleeper,.012,(0,0,rnd(-.025,.025)))
    web=surf('railside').scanned('rust_coarse_01',.7,'#8a6a55',.8,.7,.006,rough=(.45,.8)).done()
    shine=surf('railtop',.16,1,'#8d8a83'); shine.rough=shine.span(shine.noise(30,4,(1,.05,1)),.35,.65,.09,.3); shine=shine.done()
    for side in(-1,1):
        x=side*.718; before=set(bpy.context.scene.objects)
        pts=[(-.062,-.235),(.062,-.235),(.062,-.218),(.012,-.205),(.012,-.128),(.034,-.115),(.034,-.09),(-.034,-.09),(-.034,-.115),(-.012,-.128),(-.012,-.205),(-.062,-.218)]
        prism([(x+a,z) for a,z in pts],10.04,36,web,.004)
        prism([(x-.031,-.092),(x+.031,-.092),(x+.028,-.081),(x-.028,-.081)],10.04,36,shine,.003)
        for y in np.arange(10.25,24,.62):
            for d in(-.075,.075): block(x+d,y,-.228,.05,.09,.028,web,.006)
        for o in set(bpy.context.scene.objects)-before: o.location.z+=.076
    # ---- the train, seen from the front
    Y=12.45; W=1.08
    roof=[(W*math.cos(a),2.36+.34*math.sin(a)) for a in np.linspace(0,math.pi,26)]
    body=[(-W,.42),(W,.42),*roof,(-W,.42)][:-1]
    prism(body,Y,Y+14,red,.03)
    prism([(x*1.012,z+.012) for x,z in [(W,2.36),*roof[1:-1],(-W,2.36),*[(x*.94,z-.07) for x,z in roof[::-1][1:-1]]]],Y-.035,Y+14,black,.01)
    glass=surf('glass',.06,col='#06080a',coat=.4); glass.rough=glass.span(glass.noise(3,7),.45,.75,.03,.3); glass.dirt('#171310',blotch=.6); glass=glass.done()
    pale=surf('blind',.8,col='#6a5430').dirt(blotch=.8,streak=.5).done()
    i_=surf('saloon',.2,col='#000000',spec=0); z_=i_.n('SeparateXYZ',{'Vector':i_.pos()},out='Z')
    i_.put(i_.p,'Emission Color',i_.mix(i_.rgb('#160c06'),i_.rgb('#6e4a26'),i_.span(z_,1.4,2.1))); i_.put(i_.p,'Emission Strength',i_.span(i_.noise(3,1),.3,.7,.35,.65)); inside=i_.done()
    def window(x0,x1,z0,z1,drop,lit):
        block((x0+x1)/2,Y-.008,(z0+z1)/2,x1-x0+.09,.03,z1-z0+.09,cream,.012)
        block((x0+x1)/2,Y-.024,(z0+z1)/2,x1-x0,.012,z1-z0,glass,.004)
        mx=(x0+x1)/2
        if lit:
            block(mx,Y-.031,(z0+z1)/2,x1-x0-.03,.002,z1-z0-.03,inside,0)
            for k in range(3): block(mx,Y-.0335,z1-.19-k*.06,.075-k*.022,.002,.014,emitter('#ffd9a0',2.6-k*.7),.006)
            for dx,h_ in((-.15,.22),(.13,.19)): prism([(mx+dx-.085,z0),(mx+dx+.085,z0),*[(mx+dx+.085*math.cos(a),z0+h_-.07+.07*math.sin(a)) for a in np.linspace(0,math.pi,14)]],Y-.0345,Y-.0335,black,0)
            block(mx+.06,Y-.034,(z0+z1)/2,.018,.002,z1-z0-.04,black,0)
        if drop: block(mx,Y-.035,z1-drop/2,x1-x0-.02,.006,drop,pale,.002)
        rod([(mx,Y-.052,z0+.02),(mx+.13,Y-.055,z0+.3)],.006,iron,1)
        for xx in(x0,x1): rod([(xx,Y-.05,z0),(xx,Y-.05,z1)],.012,brass,2)
        for a,b,c,d in((mx,z0,x1-x0+.02,.026),(mx,z1,x1-x0+.02,.026),(x0,(z0+z1)/2,.026,z1-z0),(x1,(z0+z1)/2,.026,z1-z0)): block(a,Y-.038,b,c,.02,d,black,.006)
    window(-.96,-.43,1.38,2.12,.12,True); window(.43,.96,1.38,2.12,.31,False); window(-.25,.25,1.42,2.14,.2,False)
    rod([(x*1.03,Y-.05,z+.025) for x,z in roof],.02,black,2)
    prism([(-.6,2.62),(.6,2.62),(.54,2.82),(.3,2.9),(-.3,2.9),(-.54,2.82)],Y+.25,Y+12,black,.02)
    for x in(-.34,.34): block(x,Y+.245,2.76,.24,.02,.085,glass,.008)
    for x in(-.7,.7):
        for k in range(5): block(x,Y-.012,2.33+k*.028,.24-k*.02,.012,.01,black,.003)
    rod([(-.21,Y-.132,2.445),(-.06,Y-.132,2.445),(.04,Y-.132,2.495),(.21,Y-.132,2.495)],.011,black,1)
    for x in(-.21,-.06,.21): lathe([(.022,0),(0,.005)],black,(x,Y-.14,2.445 if x<.1 else 2.495),16,(math.pi/2,0,0))
    for x in np.arange(-W+.06,W,.072):
        if abs(x)>.37: block(x,Y-.004,.86,.064,.012,.62,red,.005)
    # the end door, the waist band, the number-less route box, steps and rails
    for x in(-.33,.33): block(x,Y-.02,1.4,.022,.02,1.9,black,.004)
    block(0,Y-.02,2.34,.68,.02,.022,black,.004)
    for z,h in((1.19,.075),(2.27,.035)):
        for a,b in((-W,-.345),(.345,W)): block((a+b)/2,Y-.018,z,b-a,.02,h,cream,.006)
    block(0,Y-.07,2.47,.66,.1,.2,black,.02); block(0,Y-.125,2.47,.54,.006,.12,emitter('#b9a474',.2),.002)
    for x in(-.39,.39,-.19):
        z0,z1=(.75,2.05) if abs(x)>.3 else (.95,1.25)
        rod([(x,Y,z0),(x,Y-.07,z0+.03),(x,Y-.07,z1-.03),(x,Y,z1)],.014,brass)
    rivet=lathe([(0,.009),(.008,.007),(.012,0)],red,(0,0,-9),10)
    for x in(-1.02,-.385,.385,1.02):
        for z in np.arange(.55,2.3,.085): copy(rivet,(x,Y-.004,z),(math.pi/2,0,0))
    for z in(.5,1.1,1.28):
        for x in np.arange(-.98,1,.09):
            if abs(x)>.36: copy(rivet,(x,Y-.004,z),(math.pi/2,0,0))
    l_=surf('lens',.05,col='#201a10',coat=.6); face=l_.n('LayerWeight',{'Blend':.5},out='Facing')
    reed=l_.n('TexWave',{'Vector':l_.pos(),'Scale':22},out='Fac')
    l_.put(l_.p,'Emission Color',l_.mix(l_.rgb('#fff0cc'),l_.rgb('#c8883c'),l_.span(face,0,.35))); l_.put(l_.p,'Emission Strength',l_.math('MULTIPLY',l_.span(face,0,.45,16,1.6),l_.span(reed,0,1,.45,1),False)); lens=l_.done()
    for x,z,r in((-.7,.82,.085),(.7,.82,.085),(0,2.64,.06)):
        lathe([(r*1.45,0),(r*1.4,.09),(r*1.12,.1),(r,.075)],black,(x,Y,z),28,(math.pi/2,0,0))
        lathe([(r,.075),(r*.82,.1),(r*.45,.118),(0,.124)],lens,(x,Y,z),28,(math.pi/2,0,0))
        for k in(-.45,.45): rod([(x+k*r,Y-.1,z-r*1.05),(x+k*r*.9,Y-.14,z),(x+k*r,Y-.1,z+r*1.05)],.005,black,1)
        lamp('SPOT',(x,Y-.13,z),70 if z<1 else 12,'#ffdca4',.04,(x*.95,10.4,-.4),spot_size=math.radians(62),spot_blend=.8)
    for x in(-.7,.7): lathe([(.035,0),(.035,.02),(.042,.02),(.042,.035),(0,.04)],emitter('#ff2a12',.5),(x,Y,1.02),16,(math.pi/2,0,0))
    block(0,Y-.02,.42,2.2,.18,.17,black,.02)
    for x in(-.82,.82):
        lathe([(.06,0),(.06,.14),(.045,.15),(.045,.22),(.13,.23),(.13,.27),(0,.285)],iron,(x,Y-.08,.4),24,(math.pi/2,0,0))
    block(0,Y-.2,.29,.14,.3,.1,iron,.02)
    for x in(-.42,.36): rod([(x,Y-.09,.36),(x-.02,Y-.2,.2),(x+.08,Y-.22,.1),(x+.17,Y-.14,.2)],.028,cable)
    for x in(-.72,.72):  # wheels and their frames
        for y in(Y+.55,Y+2.3): lathe([(0,0),(.3,0),(.31,.03),(.36,.04),(.36,.09),(0,.1)],iron,(x-.05,y,.23),32,(0,math.pi/2,0))
        block(x*1.22,Y+1.4,.25,.09,2.5,.16,iron,.02)
    block(0,Y+1.5,.28,1.2,2.6,.2,black,.03)
    lamp('AREA',(0,10.45,2.98),34,'#ffd2a0',(1.3,.18),(0,12.7,1.2))   # the mouth's own lamp, on the train's face
    lamp('AREA',(-1.38,11.4,2.0),10,'#ffc890',(.2,.9),(0,13.2,1.3))
    for x in(-1.36,1.36): lamp('AREA',(x,13.6,2.5),34,'#a8bcdc',(.15,1.4),(0,14.6,.6))
    lamp('AREA',(0,10.5,.9),7,'#ffcf98',(1.6,.15),(0,11.8,-.35))
    for x in(-1.25,1.25): lamp('POINT',(x,12.55,.3),9,'#c8b090',.1)
    lamp('AREA',(0,12.05,-.1),5,'#d8b890',(1.7,.1),(0,13.2,.3))
    haze(-1.45,1.45,10.4,12.3,-.3,3.0,.014,anisotropy=.6)
    grime=surf('soiled',.7,col='#2a2118').done()
    for x in(-1.36,1.36):
        lathe([(0,0),(.05,.01),(.065,.04),(.06,.07)],emitter('#ffb866',6),(x*.96,11.15,2.05),20,(0,math.pi/2 if x<0 else -math.pi/2,0))
        lamp('POINT',(x*.88,11.15,2.05),7 if x<0 else 3,'#ffb060',.06)
    # ---- platform: slabs, the edge stone, the strip of studs
    def floormat(i,shift):
        s=surf('floor%d'%i).scanned('terrazzo_tiles',1.5,('#a4a29d','#93928f','#aba8a1')[i],.25,.78,.0015,rough=(.2,.55),shift=shift)
        s.col=s.mix(s.col,s.rgb('#55524b'),s.span(s.noise(.9,8),.35,.7,0,.65))
        s.dirt('#1d160e',blotch=.75,crease=.9,reach=.09)
        # dust drifted along the foot of the wall
        y=s.n('SeparateXYZ',{'Vector':s.pos()},out='Y'); foot=s.math('MULTIPLY',s.span(y,9.2,9.78),s.span(s.noise(6,8),.35,.65))
        s.col=s.mix(s.col,s.rgb('#3a2f22'),foot)
        scuff=s.math('MULTIPLY',s.span(s.noise(3,9,(1,5,1),(2,8,0)),.62,.68),.55); s.col=s.mix(s.col,s.rgb('#16130f'),scuff)
        damp=s.span(s.noise(.75,7,(1,1.6,1),(4.2,1.3,0)),.545,.6); edge=s.span(s.noise(.75,7,(1,1.6,1),(4.2,1.3,0)),.515,.55)
        s.col=s.mix(s.col,s.rgb('#1c1812'),s.math('MULTIPLY',edge,.18)); s.rough=s.math('MULTIPLY',s.rough,s.span(damp,0,1,1,.05)); s.put(s.p,'Specular IOR Level',s.span(damp,0,1,.5,1))
        s.height=[(s.math('MULTIPLY',s.height[0][0],s.span(damp,0,1,1,0)),.0015),(s.noise(1.4,3),.004*.3)]
        return s.done()
    floors=[floormat(i,(i*.37,i*.71,0)) for i in range(3)]
    y=3.0; j=0
    while y<9.7:
        d=min(.62,9.74-y); x=-7+(j%2)*.45+rnd(-.1,.1)
        while x<7:
            block(x+.45,y+d/2,-.06+rnd(-.0022,.0012),.893,d-.007,.12,floors[R.randrange(3)],.005,(rnd(-.003,.003),rnd(-.003,.003),rnd(-.002,.002))); x+=.9
        y+=.62; j+=1
    block(0,6,-.09,15,7,.1,surf('gap',.9,col='#15110c').done(),0)
    x=-7.0
    while x<7:
        block(x+.6,9.87+rnd(-.003,.003),-.07,1.19,.27,.14+rnd(-.002,.002),stonem,.018); x+=1.2
    block(0,10.01,-.3,15,.05,.34,plinth,0)
    yellow=paint('tactile','#bd8f24','#5a5040',.55,(.35,.65),.8)
    pad=block(0,0,-9,.297,.44,.03,yellow,.006)
    stud=lathe([(.026,0),(.023,.006),(.014,.009),(0,.01)],yellow,(0,0,-9),14)
    x=-7.0
    while x<7:
        h=rnd(-.0015,.0015); copy(pad,(x+.15,8.72,-.008+h),(0,0,rnd(-.004,.004)))
        for a in range(5):
            for b in range(8):
                if R.random()>.025: copy(stud,(x+.15+(a-2)*.058,8.72+(b-3.5)*.054,.007+h))
        x+=.3
    grit=[stone(surf('grit%d'%i,.8,col=c).done(),1,.5) for i,c in enumerate(('#5b4c38','#8b8170','#3c332a'))]
    for _ in range(1400):
        y=9.72-abs(R.gauss(0,.22)) if R.random()<.75 else rnd(5.2,9.7); scatter(R.choice(grit),rnd(-6,6),y,.002,rnd(.003,.011))
    paper=surf('paper',.85,col='#9c9584').dirt(blotch=.9).done(); butt=surf('butt',.8,col='#a8784a').done()
    for x,y in((-2.6,7.9),(3.4,8.4),(-4.2,6.3)): block(x,y,.004,.11,.08,.002,paper,0,(rnd(-.03,.03),rnd(-.03,.03),rnd(0,3)))
    for _ in range(16): block(rnd(-4,4),rnd(6,9.6),.006,.035,.009,.009,butt,.003,(0,0,rnd(0,3)))
    # ---- steel columns, riveted
    rv=lathe([(0,.012),(.011,.009),(.016,0)],rivetm,(0,0,-9),12)
    foot=paint('columnfoot','#1c2a24',worn=1.0,rough=(.3,.65),dirt=1.4)
    for side in(-1,1):
        x=side*1.585; y=9.72
        block(x,y,2.1,.026,.13,4.2,steel,.004)
        for dy in(-.075,.075): block(x,y+dy,2.1,.17,.022,4.2,steel,.006)
        for z,w,h in((.03,.27,.06),(.11,.22,.1),(3.33,.24,.05),(3.95,.23,.05),(4.1,.3,.09)): block(x,y,z,w,w*.95,h,foot if z<.2 else steel,.012)
        for z in np.arange(.22,3.25,.105):
            for d in(-.055,.055): copy(rv,(x+d+rnd(-.002,.002),y-.086,z),(math.pi/2,0,0))
        for dx in(-.08,.08):
            for dy in(-.08,.08): copy(rv,(x+dx,y+dy,.16))
    # ---- lamps
    lamp('AREA',(0,7.4,2.9),34,'#ffd9b0',(3.6,.5),(0,9.8,.4))
    o_=surf('opal',.15,col='#2a241c'); face=o_.n('LayerWeight',{'Blend':.45},out='Facing')
    o_.put(o_.p,'Emission Color',o_.mix(o_.rgb('#ffd7a0'),o_.rgb('#b8713a'),face)); o_.put(o_.p,'Emission Strength',o_.math('MULTIPLY',o_.span(face,0,1,1.7,.55),o_.span(o_.noise(11,4),.3,.7,.8,1.1),False)); opal=o_.done()
    for side in(-1,1):
        x=side*1.585
        rod([(x,9.64,2.72),(x,9.5,2.74),(x,9.42,2.82),(x,9.42,2.9),(x,9.42,2.86)],.016,iron)
        rod([(x,9.64,2.5),(x,9.54,2.56),(x,9.47,2.74)],.01,iron)
        globe(x,9.42,2.68,.105,brass,opal,26)
        px=side*3.62
        rod([(px,9.2,4.2),(px,9.2,3.22)],.012,iron); globe(px,9.2,3.0,.16,brass,opal,75)
    lamp('AREA',(-2.4,6.6,4.1),95,'#ffe4c6',(1.3,.5),(-2.6,9.6,1))
    lamp('AREA',(3.1,6.8,4.1),62,'#dfe4ea',(1.3,.5),(3.2,9.8,1))
    lamp('AREA',(0,1.2,3.6),44,'#a9bcd8',(5,1.2),(0,9,.5))
    for x,y in((-2.6,6.0),(2.9,5.6)):  # tubes overhead, out of sight, that the wet floor gives back
        block(x,y,4.12,1.25,.2,.08,iron,.02); block(x,y,4.07,1.15,.09,.03,emitter('#ffe7c4',5),.01)
    # ---- signs: route diagrams in enamel, no words
    enamel=surf('enamel',.14,col='#a39c87',coat=.3).dirt('#4a3318',blotch=.75,streak=.9,crease=.9,reach=.05).done()
    frame=paint('signframe','#14233c',worn=.5,dirt=.7)
    ink=[surf('ink%d'%i,.18,col=c).dirt('#4a3a24',blotch=.6,streak=.5).done() for i,c in enumerate(('#8c261d','#1e4d7c','#256140','#a2761c','#161616'))]
    def sign(cx,side):
        block(cx,9.945,1.93,1.16,.05,.84,frame,.014); block(cx,9.918,1.93,1.07,.012,.75,enamel,.004)
        for sx in(-.55,.55):
            for sz in(-.39,.39): copy(rv,(cx+sx,9.92,1.93+sz),(math.pi/2,0,0))
        def line(pts,i,d=0):
            q=[(cx+x*side,9.909-d,1.93+z) for x,z in pts]; rod(q,.0085,ink[i],2)
            for k,(x,z) in enumerate(pts):
                for t in(0,.5):
                    if k+1<len(pts) or not t:
                        a=pts[k]; b=pts[min(k+1,len(pts)-1)]; px,pz=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t
                        lathe([(.02,0),(.017,.006),(0,.006)],ink[4],(cx+px*side,9.908,1.93+pz),16,(math.pi/2,0,0))
                        lathe([(.011,.007),(0,.008)],enamel,(cx+px*side,9.908,1.93+pz),16,(math.pi/2,0,0))
        line([(-.47,.2),(-.2,.2),(.02,-.02),(.3,-.02),(.45,-.17)],0)
        line([(-.45,-.22),(-.22,-.22),(-.02,-.02),(-.02,.16),(.14,.3),(.44,.3)],1,.004)
        line([(-.47,.04),(-.3,.04),(-.1,-.16),(.22,-.16),(.34,-.04),(.47,-.04)],2,.008)
        line([(-.14,-.31),(.06,-.31),(.3,-.07),(.3,.14),(.46,.17)],3,.012)
        block(cx,9.93,2.47,1.16,.03,.11,frame,.012)
        for k,i in enumerate((0,1,2,3)): lathe([(.028,0),(.024,.008),(0,.009)],ink[i],(cx-.16+k*.107,9.915,2.47),20,(math.pi/2,0,0))
    sign(-2.78,1)
    # a poster case on the other side: old bills, one over another, torn
    block(2.72,9.945,1.99,.98,.05,1.22,frame,.014)
    def bill_(col):
        s=surf('bill',.5,col=col,coat=.6); s.col=s.mix(s.col,s.rgb('#3c3428'),s.span(s.noise(28,7),.4,.75,0,.5)); s.col=s.mix(s.col,s.rgb('#8d8266'),s.span(s.noise(2.6,6),.3,.68,.2,.75))
        s.height+=[(s.noise(9,3,(1,1,.5)),.008),(s.noise(60,3),.0008)]; return s.dirt('#2e2010',blotch=.9,streak=1,crease=.7).done()
    def bill(pts,col,y): prism([(2.72+x+rnd(-.006,.006),1.99+z+rnd(-.006,.006)) for x,z in pts],y,y+.003,bill_(col),0)
    bill([(-.44,-.56),(.44,-.56),(.44,.56),(-.44,.56)],'#b5a582',9.916)
    bill([(-.41,-.1),(.41,-.1),(.41,.52),(-.41,.52)],'#46708a',9.912)
    bill([(.14+.13*math.cos(a),.22+.13*math.sin(a)) for a in np.linspace(0,6.2,30)],'#c4793a',9.908)
    bill([(-.41,-.1),(-.41,.08),(-.22,.25),(-.05,.06),(.08,.13),(.25,-.02),(.41,.09),(.41,-.1)],'#2d4a38',9.904)
    bill([(-.41,-.13),(.41,-.13),(.41,-.1),(-.41,-.1)],'#8c2a1e',9.903)
    bill([(-.41,-.52),(.41,-.52),(.41,-.2),(.2,-.24),(.11,-.17),(-.04,-.3),(-.41,-.2)],'#a3432c',9.9)
    for k,(z,w) in enumerate(((-.32,.56),(-.4,.66),(-.46,.4))): bill([(-.33,z),(-.33+w,z),(-.33+w,z+.022),(-.33,z+.022)],'#ddd0b0',9.896-k*.0005)
    bill([(.12,-.56),(.44,-.56),(.44,-.06),(.33,-.19),(.3,-.33),(.17,-.4)],'#cfc4a8',9.893)
    # ---- benches
    def bench(cx,half):
        for x in(cx-half+.08,cx,cx+half-.08):
            rod([(x,9.32,.0),(x,9.36,.2),(x,9.34,.42),(x,9.7,.43),(x,9.8,.62),(x,9.85,.93)],.022,iron)
            rod([(x,9.8,0),(x,9.72,.22),(x,9.7,.43)],.022,iron)
            if x!=cx: rod([(x,9.36,.42),(x,9.34,.62),(x,9.42,.66),(x,9.76,.6)],.018,iron)
        for yy in(9.355,9.445,9.535,9.625): block(cx+rnd(-.008,.008),yy,.458+rnd(-.003,.003),half*2,.075,.032,wood,.008,(rnd(-.02,.02),0,0))
        for yy,z in((9.745,.62),(9.775,.735),(9.805,.85)): block(cx+rnd(-.008,.008),yy,z,half*2,.028,.085,wood,.008,(-.17,0,0))
    bench(-2.74,.76); bench(3.04,.66)
    news=surf('news',.8,col='#a9a291').dirt('#3a3324',blotch=.8,streak=.3).done()
    for k in range(3): block(-3.02+k*.012,9.46,.48+k*.006,.3-k*.02,.22,.006,news,.001,(0,0,.18+k*.09))
    bucket=paint('bucket','#7a1c12',worn=.9)
    for x in(4.95,5.22): lathe([(0,0),(.09,0),(.12,.26),(.128,.27),(.11,.265),(.085,.02)],bucket,(x,9.84,.62)); rod([(x+.12*math.cos(a),9.84,.88+.1*math.sin(a)) for a in np.linspace(math.pi,2*math.pi,14)],.004,iron,1)
    # ---- a bin, a clock, cables, a junction box
    binm=surf('bin',.45,.55).scanned('dirty_concrete',.5,'#9a9e9a',.1,1.3,.001,rough=(.35,.65)).dirt('#17120c',blotch=.8,streak=.6,low=.7,crease=.8).done()
    lathe([(0,0),(.2,0),(.215,.05),(.2,.08),(.225,.72),(.25,.74),(.25,.79),(.215,.8),(.2,.76),(.19,.5),(0,.5)],binm,(4.3,9.6,0))
    for k in range(20):
        a=k*math.pi/10; rod([(4.3+.212*math.cos(a),9.6+.212*math.sin(a),.09),(4.3+.232*math.cos(a),9.6+.232*math.sin(a),.71)],.008,binm,1)
    face=surf('dial',.3,col='#c2bba2').dirt(blotch=.5,crease=.8).done()
    C=(-4.35,9.9,2.5); r=.3; up=(math.pi/2,0,0)
    lathe([(r+.05,0),(r+.055,.09),(r+.02,.12),(r,.09)],black,C,48,up); lathe([(r,.075),(0,.075)],face,C,48,up)
    for k in range(12):
        a=k*math.pi/6; rod([(C[0]+math.sin(a)*r*.75,C[1]-.078,C[2]+math.cos(a)*r*.75),(C[0]+math.sin(a)*r*.9,C[1]-.078,C[2]+math.cos(a)*r*.9)],.007 if k%3 else .012,ink[4],1)
    for a,l,w,d in((-1.05,.55,.014,.085),(1.0,.8,.009,.09)):
        rod([(C[0],C[1]-d,C[2]),(C[0]+math.sin(a)*r*l,C[1]-d,C[2]+math.cos(a)*r*l)],w,ink[4],1)
    for z,r_ in((3.62,.026),(3.71,.017),(3.79,.017)):
        rod([(x,9.955+rnd(-.006,.006),z+rnd(-.012,.012)) for x in np.arange(-7,7.1,.42)],r_,cable)
        for x in np.arange(-6.6,7,1.25): block(x,9.95,z,.035,.09,r_*2.6,iron,.005)
    for x in(-3.75,3.72):
        rod([(x,9.95,3.62),(x,9.89,3.48),(x,9.89,3.34),(x,9.965,3.18),(x,9.965,2.95)],.017,cable)
        block(x,9.94,2.82,.22,.11,.28,binm,.018)
        for d in(-.08,.08): copy(rv,(x+d,9.884,2.93),(math.pi/2,0,0))
    return dict(bloom=.75,vignette=.3)

PLACES={12:(subway,0.6)}   # build function, exposure

def render(n,out,samples,percent,threads,keep=None):
    global R
    R=random.Random(n*31)
    s=reset(samples,threads); s.render.film_transparent=False; s.render.image_settings.color_mode='RGB'
    build,exposure=PLACES[n]; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=exposure
    c=s.cycles; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=3; c.transparent_max_bounces=6; c.volume_bounces=0; c.sample_clamp_indirect=4; c.blur_glossy=.6
    c.use_adaptive_sampling=True; c.adaptive_threshold=.015
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.025,.035,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=1
    fx=build()
    cam=D.cameras.new('c'); cam.sensor_width=36; cam.lens=36*FOC/2160
    cam.dof.use_dof=True; cam.dof.focus_distance=9.6; cam.dof.aperture_fstop=1.8
    o=link(D.objects.new('c',cam)); o.location=(0,0,EYE); o.rotation_euler=(math.pi/2,0,0); s.camera=o
    s.render.resolution_x=2160; s.render.resolution_y=1200; s.render.resolution_percentage=percent
    png=keep or os.path.join(tempfile.mkdtemp(prefix='real-'),'r.png'); s.render.filepath=png
    bpy.ops.render.render(write_still=True)
    grade(png,f'{out}/room-{n}.webp',**fx)

if __name__=='__main__':
    import argparse, time
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=PLACES); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=2); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or ART; os.makedirs(out,exist_ok=True)
    render(a.id,out,a.samples or (24 if a.preview else 160),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
