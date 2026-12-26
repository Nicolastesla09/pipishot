"""Places of old times 62-68, built on the kit of realrooms.py and run with the same arguments.

    REAL_TEX=/path/to/textures python tools/eras2.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import sys, os, math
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

# ---------------- place 64, Old Vietnamese Village ----------------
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
def areca(x,y,h,trunkm,shaftm,sprigm,leaflet,lean=0.0,seed=0):
    def at(t): return Vector((x+lean*t*t, y, h*t))
    pts=[]; rad=[]; z=0
    while z<h:
        for dz,k in ((0,1.14),(.02,1.0),(.11,.98)):
            t=(z+dz)/h; pts.append(tuple(at(t))); rad.append(.075*(1-.28*t)*k)
        z+=.13
    tube(pts,rad,trunkm,4)
    top=at(1)
    tube([tuple(top+Vector((0,0,d))) for d in (-.02,.15,.45,.7,.85)],[.058,.068,.052,.028,.01],shaftm,4)
    # a bunch of nuts under the crown
    for k in range(46):
        a=rnd(-2.6,-.4); p=top+Vector((math.cos(a)*rnd(.07,.17),math.sin(a)*rnd(.07,.17),rnd(-.32,-.06)))
        tube([tuple(top+Vector((0,0,.02))),tuple(p)],[.006,.004],trunkm,0); inst(leaflet[1],p,(0,0,0),rnd(.8,1.1))
    base=top+Vector((0,0,.72)); n=10
    for k in range(n):
        a=k*6.283/n+rnd(-.25,.25); up=rnd(.15,1.15) if k%3 else rnd(-.2,.3); L=rnd(1.3,1.75)
        out=Vector((math.cos(a),math.sin(a),0))
        def f(t): return base+out*(L*t*.95)+Vector((0,0,L*(up*t-(.55+up*.55)*t*t)))
        tube([tuple(f(t)) for t in np.linspace(0,1,9)],list(np.linspace(.018,.003,9)),shaftm)
        side=out.cross(Vector((0,0,1)))
        for t in np.linspace(.14,.99,30):
            p=f(t); tg=(f(min(1,t+.03))-f(t-.03)).normalized()
            for s in (-1,1):
                d=side*s*rnd(.6,.9)+tg*rnd(.55,.9)+Vector((0,0,rnd(-.45,.05)))
                inst(leaflet[0],p,along(d,rnd(-.3,.3)),rnd(.75,1.05)*(1-.45*t*t))
def banana(x,y,h,stemm,m):
    tube([(x,y,0),(x+.03,y,h*.55),(x+.05,y,h)],[.09,.065,.03],stemm,3)
    for k in range(7):
        a=k*2.4+rnd(-.3,.3); out=Vector((math.cos(a),math.sin(a)*.7,0)); base=Vector((x+.04,y,h*rnd(.65,1.0)))
        L=rnd(.9,1.35); up=rnd(.35,1.0)
        def f(t): return base+out*(L*t*.8)+Vector((0,0,L*(up*t-.75*t*t)))
        tube([tuple(f(t)) for t in np.linspace(0,1,8)],list(np.linspace(.02,.004,8)),stemm)
        side=out.cross(Vector((0,0,1))).normalized()
        for s in (-1,1):   # the blade torn into strips
            for i in range(11):
                t0=.18+i*.075; t1=t0+.075*rnd(.82,.99); w=.25*math.sin(math.pi*min(.95,(t0-.1)*1.05))
                e=side*s*w+Vector((0,0,-rnd(.02,.14)))+out*.07
                V=[tuple(f(t0)),tuple(f(t1)),tuple(f(t1)+e*.95),tuple(f(t0)+e)]
                mesh(V,[(0,1,2,3)],m,True)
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

def village():
    sky([(0,'#c9a684'),(.06,'#b9a58e'),(.18,'#8398a4'),(.6,'#4f6c86')],'#d6b9a0',.75)
    AIR='#8f9186'
    # ---- earth
    earth=Surface('earth').scanned('brown_mud_dry',2.2,'#c4a47e',.75,.78,.03,(.7,1))
    path=earth.span(earth.noise(.55,7,(1,2.2,1)),.42,.62); earth.col=earth.mix(earth.col,earth.rgb('#8a704c'),earth.math('MULTIPLY',path,.3))
    earth.col=earth.mix(earth.col,earth.rgb('#33301f'),earth.span(earth.noise(.9,8),.45,.66,0,.65))
    y_=earth.n('SeparateXYZ',{'Vector':earth.pos()},out='Y')
    wet=earth.math('MULTIPLY',earth.span(y_,9.0,9.9),earth.span(earth.noise(3,6),.3,.7,.4,1))
    earth.col=earth.mix(earth.col,earth.rgb('#140f09'),wet); earth.rough=earth.math('SUBTRACT',earth.rough,earth.math('MULTIPLY',wet,.55))
    X_=earth.n('SeparateXYZ',{'Vector':earth.pos()},out='X')
    # a trodden way winding to the house, damp hollows
    wind=earth.math('ADD',X_,earth.math('ADD',earth.math('MULTIPLY',y_,.75,False),earth.span(earth.noise(.7,4),.3,.7,-.8,.8),False),False)
    way=earth.span(earth.math('ABSOLUTE',earth.math('SUBTRACT',wind,3.6,False),0,False),.25,.95,1,0)
    way=earth.math('MULTIPLY',way,earth.span(earth.noise(4,6),.3,.62,.4,1))
    earth.col=earth.mix(earth.col,earth.rgb('#9a7e58'),earth.math('MULTIPLY',way,.55))
    moss=earth.span(earth.noise(1.5,9,shift=(3,1,0)),.55,.66); earth.col=earth.mix(earth.col,earth.rgb('#2e3214'),earth.math('MULTIPLY',moss,earth.math('SUBTRACT',.8,way)))
    damp=earth.span(earth.noise(1.1,5,(1,1.7,1),(7,2,0)),.57,.63)
    earth.col=earth.mix(earth.col,earth.rgb('#17100a'),earth.math('MULTIPLY',damp,.6)); earth.rough=earth.math('SUBTRACT',earth.rough,earth.math('MULTIPLY',damp,.6))
    earth=earth.done()
    def shore(x): return 10.15+.28*nz(x*.7,3.1)+.1*nz(x*2.9,1.0)
    def bank(x,y):
        z=.012*nz(x*1.3,y*1.3)+.006*nz(x*6,y*6)
        d=y-(shore(x)-.35)
        if d>0: z-=min(.55,(d/.55)**2*.5)
        return z
    ground(-8,8,3,11.4,.07,bank,earth)
    bed=flat('bed','#171a10',.9); block(0,17,-.75,30,15,.1,bed,0)
    w=Surface('water',.04,col='#0b110b'); w.height.append((w.noise(3.5,3),.006)); w.height.append((w.noise(11,2),.0015)); water=w.done()
    mesh([(-13,9.6,-.16),(13,9.6,-.16),(13,19.5,-.16),(-13,19.5,-.16)],[(0,1,2,3)],water)
    # duckweed in drifts
    weed=[leafmat('duck%d'%i,a,b,.15,.55) for i,(a,b) in enumerate((('#4c6a1e','#90a836'),('#3a581c','#647e30')))]
    def pads(m,n,spread,r):
        V=[]; F=[]
        for _ in range(n):
            x,y=rnd(-spread,spread),rnd(-spread,spread); rr=r*rnd(.6,1.4); k=len(V); z=rnd(0,.004); a0=rnd(0,6)
            V+=[(x+rr*math.cos(a0+i*1.047),y+rr*math.sin(a0+i*1.047),z) for i in range(6)]; F.append(tuple(range(k,k+6)))
        return data(V,F,m)
    drift=[pads(weed[i%2],70,.17,.016) for i in range(6)]; loose=[pads(weed[i%2],14,.2,.017) for i in range(4)]
    for _ in range(5200):
        y=9.9+rnd(0,1)**1.25*9; x=rnd(-.6,.6)*y
        v=nz(x*.42+7,y*.6)+.5*nz(x*1.3,y*1.7)
        if y<shore(x)-.05: continue
        if v>.09 and y>shore(x)+.5: inst(pick(drift),(x,y,-.152+rnd(0,.004)),(0,0,rnd(0,6.3)),rnd(.8,1.25))
        elif v>-.08: inst(pick(loose),(x,y,-.153),(0,0,rnd(0,6.3)))
    # lily pads with upturned rims
    lily=leafmat('lily','#22381a','#4a6228',.12,.3)
    for cx,cy,n in ((.55,11.3,7),(-.9,13.2,9),(2.6,12.2,6)):
        for _ in range(n):
            x,y=cx+rnd(-.5,.5),cy+rnd(-.45,.45); r=rnd(.07,.14); a0=rnd(0,6)
            V=[(x,y,-.145)]+[(x+r*math.cos(a0+t),y+r*math.sin(a0+t),-.14+rnd(-.004,.012)) for t in np.linspace(.25,6.03,16)]
            mesh(V,[(0,i,i+1) for i in range(1,16)],lily,True)
    # ---- bank dressing
    grass=leafmat('grass','#2c3a14','#6a6e2a',.3); dry=leafmat('dry','#4c3a1c','#8a6c34',.2,.7)
    g=[tufts(grass,44,.17) for _ in range(4)]+[tufts(dry,30,.1) for _ in range(2)]
    for _ in range(420):
        x=rnd(-7,7); y=shore(x)-rnd(.2,.62)
        if abs(x)<1.5 and K.R.random()<.75: continue
        inst(pick(g),(x,y,bank(x,y)-.01),(0,0,rnd(0,6)),rnd(.6,1.4))
    for _ in range(260):
        x=rnd(-6,6); y=rnd(5,9.6)
        if abs(x)<2.2: continue
        inst(pick(g),(x,y,-.02),(0,0,rnd(0,6)),rnd(.25,.6))
    peb=[rock(flat('peb%d'%i,c,.85,var=.4,scale=30),1,.3,1,.6) for i,c in enumerate(('#6a5642','#86705a','#443628'))]
    for _ in range(900):
        x=rnd(-6.5,6.5); y=rnd(4.8,9.9); inst(pick(peb),(x,y,bank(x,y)),(0,0,rnd(0,6)),rnd(.005,.018))
    litter=[straws(dry,5,.11,.022,.05) for _ in range(5)]
    for _ in range(330):
        x=rnd(-6.5,6.5); y=rnd(5,10)
        inst(pick(litter),(x,y,bank(x,y)+.004),(0,0,rnd(0,6)),rnd(.6,1.1)*(.6 if abs(x)<1.5 else 1))
    leaf=[straws(leafmat('fall%d'%i,a,b,.1,.55),3,.13,.035,.07,.2) for i,(a,b) in enumerate((('#6a5020','#b08a38'),('#4a2e14','#7a5224'),('#48541c','#8a8a30')))]
    for _ in range(46):
        cx=rnd(-5.5,5.5); cy=rnd(5.2,9.7)
        for _ in range(int(rnd(2,9))):
            x=cx+rnd(-.3,.3); y=cy+rnd(-.25,.25); inst(pick(leaf),(x,y,bank(x,y)+.006),(rnd(-.15,.15),rnd(-.15,.15),rnd(0,6)),rnd(.6,1.0)*(.55 if abs(x)<1.5 else 1))
    for _ in range(34):
        cx=rnd(1.6,5.8)*pick((-1,1)); cy=rnd(5.3,9.6)
        for _ in range(int(rnd(3,8))):
            x=cx+rnd(-.2,.2); y=cy+rnd(-.15,.15); inst(pick(g),(x,y,bank(x,y)-.012),(0,0,rnd(0,6)),rnd(.35,.85))
    # ---- bamboo behind the pond
    culm=flat('culm','#5d6326',.38,var=.55,scale=5); culm2=flat('culm2','#7d7030',.42,var=.5,scale=6)
    bl=[leafmat('bam%d'%i,a,b,.38) for i,(a,b) in enumerate((('#33481a','#6f8a2c'),('#4a5a1e','#97a23c'),('#28401c','#4e6e2c')))]
    for m in (culm,culm2,*bl): fog(m,14,34,.55,AIR)
    spr=[sprig(bl[i%3],15,.21,.034,.11,.3) for i in range(8)]
    farm=fog(flat('farbank','#2c3018',.95),13,30,.6,AIR)
    ground(-16,16,18.6,30,.4,lambda x,y:-.2+min(1.0,(y-18.6)/1.6)*.55+.12*nz(x*.5,y*.5),farm)
    under=[sprig(bl[2],34,.26,.05,.34,.4) for _ in range(4)]
    for _ in range(1300):
        x=rnd(-13,13); y=rnd(18.9,23); inst(pick(under),(x,y,rnd(.05,.55)+(y-18.9)*.08),(rnd(-.4,.4),rnd(-.4,.4),rnd(0,6)),rnd(.6,1.3))
    for x,y,n,h in ((-8.6,21,13,5.6),(-6.0,23.5,11,6.4),(-3.2,20.6,9,4.3),(-.6,24.5,12,5.6),(1.0,21.5,7,3.6),(4.2,20.4,13,5.4),(6.7,22.5,12,6.2),(9.4,20.5,12,5.2),(2.6,27,10,6.0),(-9.5,27,10,7),(10,27,10,7),(-1.9,19.6,12,3.7),(.4,20.2,14,4.6),(2.4,22,12,5.0),(-4.6,19.8,12,3.9),(-7.2,19.5,10,3.8),(7.6,19.4,10,3.6),(.0,28,12,7),(-5,29,12,8),(5.4,28,12,7.5)):
        bamboo_clump(x,y,n,h,culm if K.R.random()<.6 else culm2,None,spr,.55,.17,.042,.22,36)
    # ---- a nearer clump on the right
    nculm=flat('nculm','#6a6a28',.35,var=.5,scale=9)
    nl=[leafmat('near%d'%i,a,b,.4) for i,(a,b) in enumerate((('#2e4616','#72902a'),('#465a1a','#a4aa3c')))]
    ns=[sprig(nl[i%2],14,.2,.032,.09,.35) for i in range(6)]
    bamboo_clump(5.0,11.9,11,4.6,nculm,None,ns,.4,.14,.04,.3,30)
    # leaves hanging into the top left
    for _ in range(46):
        x=rnd(-6.0,-3.7); y=rnd(9.6,10.4); inst(pick(ns),(x,y,rnd(3.75,4.7)-.12*(x+6)),(rnd(-.3,.3),rnd(-.3,.3),rnd(0,6)),rnd(.8,1.2))
    mnd=flat('islet','#2c2a14',.95,var=.5)
    inst(rock(mnd,1,.25,3,.42),(5.0,11.9,-.2),(0,0,0),(.95,.7,.75))
    for _ in range(120):
        a=rnd(0,6.28); q=rnd(.2,1.0)**.6; x=5.0+math.cos(a)*q*.95; y=11.9+math.sin(a)*q*.68
        inst(pick(g[:4]),(x,y,-.17+(1-q*q)*.27),(0,0,rnd(0,6)),rnd(.6,1.5))
    # ---- areca palms
    ptr=flat('palmtrunk','#7a7462',.8,var=.55,scale=14,bump=.004,crease=.8)
    shaft=flat('shaft','#56702a',.45,var=.35,scale=6)
    pm=leafmat('arecaleaf','#34461e','#6e7e3a',.3,.4)
    V=[]; F=[]; blade(V,F,(0,0,0),(1,0,0),(0,0,1),.62,.058,.28,.35,8,.55); leaflet=data(V,F,pm)
    nut=rock(flat('nut','#8a7a24',.45),.028,.04,2,1.25)
    areca(1.5,12.0-0,3.35,ptr,shaft,None,(leaflet,nut),.12)
    areca(2.55,14.4,3.9,ptr,shaft,None,(leaflet,nut),-.2)
    mound=flat('mound','#2c2a14',.95,var=.5)
    for x,y in ((1.5,12.0),(2.55,14.4)):
        inst(rock(mound,1,.25,3,.42),(x,y,-.2),(0,0,0),(.5,.42,.6))
        for _ in range(34): inst(pick(g[:4]),(x+rnd(-.45,.45),y+rnd(-.4,.3),rnd(-.08,.04)),(0,0,rnd(0,6)),rnd(.9,1.6))
    # ---- the house
    before=set(bpy.context.scene.objects)
    land=flat('houseland','#3c2f1c',.95,var=.45,scale=3,bump=.02)
    ground(-9,-1.9,10.2,15,.12,lambda x,y:.02-max(0,(x+2.6))*.5-max(0,(10.6-y))*.35+.015*nz(x*3,y*3),land)
    cob=mat('cob','clay_plaster',1.6,'#c19a6a',.75,.62,.03,(.85,1),blotch=.8,streak=.8,low=1,crease=.8,reach=.2)
    Y=11.7
    def wall(x0,x1,z0,z1,y=Y,t=.2,m=cob): return lumpy(block((x0+x1)/2,y+t/2,(z0+z1)/2,x1-x0,t,z1-z0,m,.04),.035,.35,4)
    wall(-7.6,-4.55,0,2.0); wall(-3.55,-2.35,0,2.0); wall(-4.6,-3.5,1.72,2.0)
    lumpy(block(-2.45,12.5,1.0,.2,1.5,2.0,cob,.04),.035,.35,4)
    dark=flat('dark','#070504',.95); block(-4.05,12.3,.9,1.3,.1,1.9,dark,0)
    wood=mat('oldwood','weathered_planks',1.2,'#6a4a32',.8,.55,.012,(.6,.95),crease=.8,blotch=.6)
    for x in (-4.57,-3.53): block(x,Y-.015,.88,.09,.09,1.76,wood,.015)
    block(-4.05,Y-.02,1.76,1.2,.1,.1,wood,.015); block(-4.05,Y,.035,1.12,.18,.09,wood,.02)
    for k in range(3): block(-4.45+k*.125,11.86+k*.05,.88,.115,.035,1.6,wood,.008,(0,0,.28))
    # window with wooden bars
    block(-5.55,Y-.005,1.15,.8,.03,.62,dark,0)
    for k in range(6): rod([(-5.89+k*.135,Y-.05,.84),(-5.89+k*.135,Y-.05,1.46)],.022,wood)
    for z in (.83,1.47): block(-5.55,Y-.04,z,.9,.08,.07,wood,.012)
    under=mat('thatchunder','thatch_roof_angled',1.3,'#8a6c42',.8,.5,.03,(.8,1),crease=.6)
    st=[]
    for i,(a,b) in enumerate((('#5a4626','#b09050'),('#2e2412','#6c5428'),('#76623a','#c4a868'))):
        st.append(leafmat('straw%d'%i,a,b,.12,.65))
    thatch((-7.9,10.95,1.78),(-1.98,10.95,1.78),(-7.2,12.55,3.35),(-2.75,12.55,3.35),under,st,14,40)
    thatch((-7.9,14.15,1.78),(-1.98,14.15,1.78),(-7.2,12.55,3.35),(-2.75,12.55,3.35),under,st,6,30)
    mesh([(-1.98,10.95,1.76),(-2.75,12.55,3.34),(-1.98,14.15,1.76)],[(0,1,2)],under)
    for k in range(5):
        tube([(-7.3,12.55,3.36+k%2*.03),(-2.7,12.55+rnd(-.05,.05),3.38+rnd(-.02,.05))],[.07,.07],st[k%3],3)
    for x in np.arange(-6.9,-2.8,.6): rod([(x,12.3,3.33),(x+.06,12.55,3.5),(x+.1,12.8,3.33)],.018,wood)
    bpost=flat('dullbam','#8a7038',.5,var=.5,scale=10)
    for x in (-2.25,-4.95):
        tube([(x,11.12,0),(x,11.12,1.88)],[.048,.043],bpost,4)
        for z in (.5,1.05,1.55): tube([(x,11.12,z-.012),(x,11.12,z+.012)],[.055,.055],bpost,4)
    rod([(-7.8,11.1,1.83),(-2.05,11.1,1.83)],.035,bpost)
    # drying basket leaning on the wall, a broom
    wick=flat('wicker','#8a6a34',.65,var=.55,scale=18,bump=.004)
    C=Vector((-2.95,11.55,.43))
    for k in range(1,15):
        r=k*.029; rod([(C.x+r*math.cos(a),C.y-.02*k/14+.1*math.sin(a),C.z+r*math.sin(a)) for a in np.linspace(0,6.29,40)],.012 if k<14 else .024,wick,1)
    for a in np.linspace(0,3.14,12): rod([(C.x-.41*math.cos(a),C.y+.015-.1*math.sin(a),C.z-.41*math.sin(a)),(C.x+.41*math.cos(a),C.y+.015+.1*math.sin(a),C.z+.41*math.sin(a))],.006,wick,1)
    banana(-6.6,10.7,1.5,shaft,leafmat('banana','#2c461a','#6c8a2e',.4,.35))
    banana(-6.3,15.5,2.4,shaft,fog(leafmat('banana2','#2c461a','#6c8a2e',.4,.35),13,30,.6,AIR))
    for o in set(bpy.context.scene.objects)-before: o.location.x+=.45
    # ---- the water jar and its ladle
    gz=Surface('jarglaze',.22,col='#2e180c',coat=.3); gz.col=gz.mix(gz.col,gz.rgb('#6a4420'),gz.span(gz.noise(3,8,(1,1,.3)),.45,.7))
    gz.rough=gz.span(gz.noise(9,5),.35,.7,.14,.45); gz.height.append((gz.noise(16,4),.004)); gz.dirt('#4a3a24',low=1,dust=.5,crease=.7); jar=gz.done()
    J=(-1.28,9.55,0)
    inner=flat('jarin','#0d0907',.6)
    lathe([(0,0),(.2,0),(.27,.08),(.34,.28),(.36,.45),(.33,.62),(.25,.72),(.22,.76),(.265,.79),(.27,.825),(.235,.835),(.21,.81)],jar,J,56)
    lathe([(.21,.81),(.19,.74),(.28,.5),(0,.2)],inner,J,56)
    mesh([(J[0]+.205*math.cos(a),J[1]+.205*math.sin(a),.765) for a in np.linspace(0,6.19,32)],[tuple(range(32))],water)
    for z,r in ((.3,.343),(.63,.33)): lathe([(r-.004,z-.012),(r+.01,z),(r-.004,z+.012)],jar,J,56)
    coco=flat('coco','#4a2e18',.6,var=.6,scale=40,bump=.004)
    cup=lathe([(0,0),(.05,.008),(.085,.035),(.098,.085),(.088,.088),(.075,.045),(0,.016)],coco,(J[0]+.1,J[1]-.14,.835),28,(.12,-.2,0))
    tube([(J[0]+.16,J[1]-.16,.9),(J[0]+.34,J[1]-.22,.96),(J[0]+.47,J[1]-.27,1.0)],[.012,.011,.01],bpost,3)
    for _ in range(46):
        a=rnd(0,6.28); r=rnd(.3,.5); inst(pick(g[:4]),(J[0]+r*math.cos(a),J[1]+r*.6*math.sin(a)+.08,0),(0,0,rnd(0,6)),rnd(.5,.9))
    # ---- light: a low morning sun from the right, the sky's fill
    sun(4.6,'#ffc88a',(-.6,.5,-.36),3)
    lamp('AREA',(.5,2.5,5.5),90,'#9fb8d0',(7,2.5),(0,11,0))
    lamp('AREA',(3,9,4),45,'#ffd8a8',(2,2),(-4,12,.6))
    haze(-16,16,16.0,18.8,-.2,.55,.045,'#d8cfc0',.3)
    lamp('AREA',(-3.6,10.2,1.5),14,'#ffcf98',(1.6,.5),(-4.3,12,.6))
    return dict(bloom=.35,vignette=.3,warm=.008,limit=188)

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
    lamp('SPOT',(SX,10.5,3.35),300,'#dfeaf8',.1,(SX+.75,9.3,0),spot_size=math.radians(20),spot_blend=1)
    beam=haze(0,1,0,1,0,1,.085,'#c0d0e4',.3); vm=beam.data.materials[0]; D.objects.remove(beam)
    top=[(SX-.07,9.9,2.3),(SX+.07,9.9,2.3),(SX+.07,9.9,3.35),(SX-.07,9.9,3.35)]
    bot=[(SX+.25,9.0,0),(SX+1.15,9.0,0),(SX+1.15,9.75,0),(SX+.25,9.75,0)]
    mesh(top+bot,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],vm)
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
    return dict(bloom=.6,vignette=.35,limit=188)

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
    return dict(bloom=.6,vignette=.28,limit=188)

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
    br=[mat('gbrick%d'%i,'concrete_floor_worn_001',.9,c,.15,b,.01,(.7,1),(i*.6,i*.3,i*.8),blotch=.7,streak=.7,low=.9,crease=.8) for i,(c,b) in enumerate((('#8a9096',.6),('#767c82',.58),('#9a9a98',.55),('#687078',.6)))]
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
    pv=[mat('pave%d'%i,'concrete_floor_worn_001',1.7,c,.15,b,.012,(.45,.85),(i,i*1.7,0),blotch=.8,crease=.9,reach=.05) for i,(c,b) in enumerate((('#80858a',.55),('#6c7276',.55),('#8a8884',.52)))]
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
    lamp('AREA',(.8,3.0,4.6),130,'#a8b4d4',(5,2),(0,10,1))
    lamp('AREA',(.2,13.4,3.0),40,'#ffd0a8',(2,1),(.3,11,1))
    return dict(bloom=.45,vignette=.3,limit=188)

PLACES={64:(village,0.5),62:(castle,0.75),63:(townhouse,1.0),65:(courtyard,0.2)}
K.PLACES.update(PLACES)

if __name__=='__main__':
    import argparse, time
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=PLACES); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=2); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 160),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
