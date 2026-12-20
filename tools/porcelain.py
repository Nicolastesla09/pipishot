"""Render the porcelain fixture with Blender 4.3 / Cycles.
Run from the project root using blender -b -t 2 -P tools/porcelain.py
"""
import bpy, math, os
from mathutils import Vector
from math import cos, sin, pi
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - High Contrast'
scene.world = bpy.data.worlds.new('Bathroom')
scene.world.color=(0.047,0.104,0.13)

def material(name, color, rough=.2, metal=0, coat=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Coat Weight'].default_value=coat
    shader.inputs['Coat Roughness'].default_value=.12
    return m
porcelain=material('Glazed ceramic',(.89,.93,.965),.18,0,.47)
seat=material('Seat',(.945,.945,.91),.235,0,.25)
chrome=material('Brushed steel',(.71,.72,.72),.155,.98)
water=material('Water',(.017,.435,.57),.108,.09,.63)
seal=material('Rubber',(.068,.081,.087),.41)
plaster=material('Wall',(.037,.18,.15),.33)
stone=material('Floor',(.33,.29,.21),.36)

def finish(obj,mat):
    obj.data.materials.append(mat)
    for f in obj.data.polygons:f.use_smooth=True
    return obj

def cube(name, at, dims, bevel, mat=porcelain):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bev=obj.modifiers.new('Radius','BEVEL')
        bev.width=bevel
        bev.segments=9
    obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return finish(obj,mat)

def disk(name,at,r,h,mat=chrome,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=80,radius=r,depth=h,location=at,rotation=rot)
    obj=bpy.context.object
    obj.name=name
    bev=obj.modifiers.new('Rounded','BEVEL')
    bev.width=min(h/3,r/5)
    bev.segments=4
    obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return finish(obj,mat)

def loft(name,profile,mat=porcelain,closed=False):
    vertices=[]
    faces=[]
    count=96
    for j,row in enumerate(profile):
        cx,rx,ry,z,*power=row
        def curve(v): return math.copysign(abs(v)**(power[0] if power else 1),v)
        for i in range(count):
            a=i*2*pi/count
            vertices.append((cx+rx*curve(cos(a)),ry*curve(sin(a)),z))
            if j or closed:
                n=(j-1)%len(profile)
                k=(i+1)%count
                faces.append((n*count+i,n*count+k,j*count+k,j*count+i))
    if not closed:
        faces.append(tuple(reversed(range(count))))
        faces.append(tuple(range(count*(len(profile)-1),count*len(profile))))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    sub=obj.modifiers.new('Smooth','SUBSURF')
    sub.levels=1
    sub.render_levels=2
    return finish(obj,mat)

# Pedestal, foot, shell, and neck
loft('Floor joint',[(.336,.511,.324,.003,.72),(.336,.51,.325,.012,.72)],seal)
loft('Pedestal',[(.333,.475,.302,.006,.72),(.333,.52,.329,.008,.72),
    (.333,.52,.33,.036,.72),(.335,.515,.329,.078,.72),
    (.343,.467,.307,.115,.74),(.36,.40,.256,.223,.74),(.38,.36,.248,.336,.74),
    (.34,.423,.283,.438,.8),(.33,.448,.312,.496),(.33,.304,.224,.612)])
loft('Bowl',[(.235,.066,.088,.275),(.213,.27,.25,.314),
    (.145,.422,.326,.405),(.116,.559,.382,.468),(.102,.664,.428,.55),
    (.138,.754,.455,.67),(.155,.776,.465,.719),(.155,.776,.465,.77),
    (.155,.774,.463,.79),(.155,.742,.44,.80),
    (.006,.55,.398,.80),(.007,.501,.348,.789),(.005,.49,.344,.766),
    (.011,.48,.325,.647),(.051,.363,.268,.514),(.105,.25,.213,.432),(.133,.073,.084,.429)])
cube('Cistern support',(.715,0,.706),(.54,.732,.175),.061)
loft('Water',[(0,.485,.328,.693),(0,.501,.349,.758),(0,.497,.342,.769),(0,.237,.162,.769)],water)
for side in [-1,1]:
    disk('Foot bolt',(.646,side*.27,.102),.031,.04,chrome,(pi*.5,0,0))
    disk('Hinge',(.426,side*.23,.849),.036,.105,chrome,(pi*.5,0,0))
    cube('Hinge block',(.442,side*.23,.817),(.126,.132,.045),.015,chrome)
    for x in [-.335,.29]:
        cube('Seat bumper',(x,side*.321,.808),(.057,.036,.022),.008,seat)
loft('Seat ring',[(-.02,.554,.428,.818),(-.02,.592,.455,.821),(-.02,.593,.456,.849),
    (-.02,.568,.452,.872),(-.02,.513,.403,.874),(-.02,.471,.35,.86),
    (-.02,.463,.349,.825),(-.02,.505,.39,.816)],seat,True)
lid=loft('Raised lid',[(0,.444,.382,-.032),(0,.492,.445,-.027),
    (0,.49,.447,.005),(0,.451,.398,.065),(0,.142,.134,.072)],seat)
lid.rotation_euler[1]=-pi/2-.124
lid.location=(.521,0,1.295)
for side in [-1,1]:
    cube('Lid stop',(.497,side*.224,1.42),(.026,.047,.104),.012,seat).rotation_euler[1]=.125

cube('Cistern',(.797,0,1.199),(.404,.885,.806),.094)
cube('Cistern joint',(.797,0,1.592),(.397,.866,.018),.008,seal)
cube('Cistern top',(.797,0,1.632),(.445,.899,.075),.032)
disk('Flush',(.8,0,1.674),.093,.015)
disk('Flush inner',(.8,0,1.682),.076,.011)
disk('Lever mount',(.755,-.443,1.454),.042,.032,chrome,(pi*.5,0,0))
cube('Lever',(.804,-.479,1.454),(.148,.042,.048),.019,chrome)
# Off-camera surfaces cast shadows and return colored bounce and specular highlights.
for obj in [cube('Teal', (0,1.2,2),(11,.15,8),0,plaster),
            cube('Floor',(0,0,-.052),(18,16,.1),0,stone),
            cube('Teal bounce',(4,0,3),(.1,7,6),0,plaster)]:
    obj.visible_camera=False

def light(name,loc,target,energy,color,size,height):
    bpy.ops.object.light_add(type='AREA',location=loc)
    obj=bpy.context.object
    obj.name=name
    obj.data.energy=energy
    obj.data.color=color
    obj.data.shape='RECTANGLE'
    obj.data.size=size
    obj.data.size_y=height
    obj.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light('Window',(-3,0,3.05), (0,0,.74), 390, (1,.857,.638),1.85,2.8)
light('Window strip',(-3,-1.37,3.05),(0,0,.74),145,(1,.905,.773),.46,2.8)
light('Sky',(0,-3.6,3.4),(.2,0,1.28),84,(.58,.829,1),4.4,2.46)
light('Backlight',(2.4,.83,2.5),(.16,0,.725),93,(.64,1,.94),.4,2.3)
light('Warm rim',(1.85,-1.93,1.9),(.2,0,1.0),18,(1,.76,.47),.47,1.74)
bpy.ops.object.camera_add(location=(-2.73,-9,3.74))
camera=bpy.context.object
scene.camera=camera
camera.data.type='ORTHO'
camera.data.ortho_scale=2.16
camera.rotation_euler=(Vector((.18,0,.86))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=os.path.abspath('art/porcelain.png')
bpy.ops.render.render(write_still=True)
