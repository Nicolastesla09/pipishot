"""Small modelling helpers shared by the Blender scripts in this folder."""
import bpy, bmesh, math, random
from mathutils import Vector, noise
D=bpy.data
def reset(samples=48,threads=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True
    s.cycles.max_bounces=6; s.render.threads_mode='FIXED'; s.render.threads=threads
    s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    s.world=D.worlds.new('w'); s.world.use_nodes=True; bg=s.world.node_tree.nodes.get('Background')
    if bg: bg.inputs[0].default_value=(.55,.65,.75,1); bg.inputs[1].default_value=.25
    return s
def mat(name,col,rough=.5,metal=0,coat=0,sss=0,sheen=0,noise_amt=0,scale=20,bump=0):
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']
    def put(k,v):
        if k in p.inputs: p.inputs[k].default_value=v
    put('Base Color',(*col,1)); put('Roughness',rough); put('Metallic',metal); put('Coat Weight',coat); put('Subsurface Weight',sss); put('Subsurface Scale',.03); put('Sheen Weight',sheen)
    if noise_amt or bump:
        t=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6
        nt.links.new(t.outputs['Object'],n.inputs['Vector'])
        if noise_amt:
            r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
            r.color_ramp.elements[0].color=(*[c*(1-noise_amt) for c in col],1); r.color_ramp.elements[1].color=(*[min(1,c*(1+noise_amt)) for c in col],1)
            nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],p.inputs['Base Color'])
        if bump:
            b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.01
            nt.links.new(n.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],p.inputs['Normal'])
    return m
def tiles(name,c1,c2,grout,w,h,axis='xz',rough=.18,mortar=.004,offset=.5,coat=.6,spread=0):
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; L=nt.links.new
    g=nt.nodes.new('ShaderNodeNewGeometry'); s=nt.nodes.new('ShaderNodeSeparateXYZ'); c=nt.nodes.new('ShaderNodeCombineXYZ'); L(g.outputs['Position'],s.inputs[0])
    for i,a in enumerate(axis): L(s.outputs['xyz'.index(a)],c.inputs[i])
    b=nt.nodes.new('ShaderNodeTexBrick'); L(c.outputs[0],b.inputs['Vector']); b.offset=offset
    for k,v in {'Color1':(*c1,1),'Color2':(*c2,1),'Mortar':(*grout,1),'Scale':1,'Mortar Size':mortar,'Mortar Smooth':.3,'Brick Width':w,'Row Height':h}.items(): b.inputs[k].default_value=v
    n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=3; n.inputs['Detail'].default_value=8; L(g.outputs['Position'],n.inputs['Vector'])
    mx=nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.35; L(b.outputs['Color'],mx.inputs[1]); L(n.outputs[0],mx.inputs[2]); L(mx.outputs[0],p.inputs['Base Color'])
    bp=nt.nodes.new('ShaderNodeBump'); bp.invert=True; bp.inputs['Strength'].default_value=.6; bp.inputs['Distance'].default_value=.004; L(b.outputs['Fac'],bp.inputs['Height']); L(bp.outputs[0],p.inputs['Normal'])
    p.inputs['Roughness'].default_value=rough; p.inputs['Coat Weight'].default_value=coat; return m
def add(o,m,smooth=True,parent=None):
    if m: o.data.materials.append(m)
    if smooth and o.type=='MESH':
        for f in o.data.polygons: f.use_smooth=True
    if parent: o.parent=parent
    return o
def box(x,y,z,sx,sy,sz,m,bev=.005,parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3
    return add(o,m,False,parent)
def ball(x,y,z,rx,ry,rz,m,parent=None,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=(x,y,z),rotation=rot); o=bpy.context.object; o.scale=(rx,ry,rz); return add(o,m,True,parent)
def tube(pts,radii,m,parent=None,res=10):
    cu=D.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=8; cu.resolution_u=res; cu.use_fill_caps=True
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for p,q,r in zip(s.bezier_points,pts,radii): p.co=q; p.radius=r; p.handle_left_type=p.handle_right_type='AUTO'
    o=D.objects.new('t',cu); bpy.context.collection.objects.link(o); cu.materials.append(m)
    if parent:o.parent=parent
    return o
def loft(rings,m,parent=None,sub=1,close=True):
    bm=bmesh.new(); R=[[bm.verts.new(v) for v in r] for r in rings]; n=len(rings[0])
    for a,b in zip(R,R[1:]):
        for i in range(n if close else n-1): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if close: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=D.meshes.new('l'); bm.to_mesh(me); o=D.objects.new('l',me); bpy.context.collection.objects.link(o)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return add(o,m,True,parent)
def ell(cx,cy,z,rx,ry,n=28,p=2): 
    f=lambda v:math.copysign(abs(v)**(2/p),v)
    return [(cx+rx*f(math.cos(2*math.pi*i/n)),cy+ry*f(math.sin(2*math.pi*i/n)),z) for i in range(n)]
def light(x,y,z,sx,sy,power,col=(1,.93,.82),rot=(0,0,0)):
    l=D.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col
    o=D.objects.new('a',l); o.location=(x,y,z); o.rotation_euler=rot; bpy.context.collection.objects.link(o); return o
def empty(x=0,y=0,z=0,s=1,rz=0,parent=None):
    o=D.objects.new('e',None); o.location=(x,y,z); o.scale=(s,s,s); o.rotation_euler=(0,0,rz); bpy.context.collection.objects.link(o); o.parent=parent; return o
# The camera of src/restroomart.js: level, EYE metres up and DIST metres in front of the plane y = 0,
# so everything on that plane is drawn to one scale. A window is given in metres on that plane.
DIST=7.6; EYE=1.5
def shoot(path,x0,x1,z0,z1,ppm):
    s=bpy.context.scene; w=x1-x0; h=z1-z0; s.render.resolution_x=round(w*ppm); s.render.resolution_y=round(h*ppm)
    c=D.cameras.new('c'); o=D.objects.new('c',c); o.location=(0,-DIST,EYE); o.rotation_euler=(math.pi/2,0,0); bpy.context.collection.objects.link(o)
    big=max(w,h); c.sensor_fit='AUTO'; c.sensor_width=36; c.lens=36*DIST/big; c.shift_x=(x0+x1)/2/big; c.shift_y=((z0+z1)/2-EYE)/big
    s.camera=o; s.render.filepath=path; bpy.ops.render.render(write_still=True); D.objects.remove(o)
def fuse(objs,m,parent=None,voxel=.004,smooth=10):
    """Melt overlapping lumps into one skin without creases."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=voxel; r.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.iterations=smooth; q.factor=.5
    return add(o,m,True,parent)
