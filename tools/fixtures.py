"""Render the arcade fixtures (art/fixtures/<id>-back.webp, <id>-front.webp) with Blender (`bpy`) / Cycles.

    python tools/fixtures.py ID... [--src path/to/fixtures.js]
    python tools/fixtures.py --sheets OUTDIR [--src ...]      proof sheets from what is in art/fixtures

A picture covers the fixture's `sprite` box of src/fixtures.js exactly: column 0 is x0, the last x1;
row 0 is y1, the last the floor. Each layer is modelled from the profile (a rounded solid over the
outline, or a hollow behind the cavity) and then cut to that polygon, so it cannot stray from what the
stream strikes. `back` goes behind the stream, `front` (the body and the near rim) over it.
"""
import sys, os, math, random, json, subprocess, tempfile, shutil, argparse
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import scenes as S
from scenes import M, glow, wood, picture, noisy, rgb, lin, mesh, boxes, cyl, path, ball, lump
from blender_kit import reset, D, bpy, Vector
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART=os.path.join(HERE,'..','art','fixtures'); LONG=420; OVER=2
def load(src):
    js=f"import{{FIXTURES}}from'file://{os.path.abspath(src)}';console.log(JSON.stringify(FIXTURES))"
    return {f['id']:f for f in json.loads(subprocess.check_output(['node','--input-type=module','-e',js]))}
def size(f):
    b=f['sprite']; w,h=b['x1']-b['x0'],b['y1']-b['y0']; k=LONG/max(w,h); return round(w*k),round(h*k)

# How far the lips stand from the mouth line: the near one dips, the far one rises.
DIP=dict(cornucopia=.12,nautilus=.12,trough=.035,waterfall=.05,gramophone=.11,ice=.085,tyre=.065,haybale=.085,gargoyle=.11,well=.06,treetrunk=.09,cauldron=.075,eggurinal=.055,tallurinal=.05,hoodurinal=.055)
def bez(a,c,b,n=24): return [tuple((1-t)**2*a[i]+2*(1-t)*t*c[i]+t*t*b[i] for i in (0,1)) for t in (k/n for k in range(n+1))]
def outlines(f):
    """(front polygon, near lip, back polygon, far lip)."""
    m0,m1=map(tuple,f['mouth']); d=DIP[f['id']]; dx,dy=m1[0]-m0[0],m1[1]-m0[1]; L=math.hypot(dx,dy) or 1
    px,py=-dy/L,dx/L; mx,my=(m0[0]+m1[0])/2,(m0[1]+m1[1])/2
    if px*(f['sump'][0]-mx)+py*(f['sump'][1]-my)<0: px,py=-px,-py
    near_c=(mx+px*d*2,my+py*d*2); far_c=(mx-px*d*2,my-py*d*2); inner=[tuple(q) for q in f['inner']]; outer=[tuple(q) for q in f['outer']]
    if f['id']=='waterfall':  # only the gutter stands in front; the running wall stays in view
        end=inner[3]; near=bez(m0,((m0[0]+end[0])/2,.66),end); front=near+outer[::-1]
        far=[(-.36,.62),(-.33,1.2),m1]; back=far+[end,inner[2],inner[1]]; return front,near,back,far
    if f['id']=='trough':     # a low near wall, so the flat steel back shows above it
        end=(.29,.70); near=bez(m0,(-.12,.64),end); front=near+outer[::-1]
        far=[m1,(.28,1.0),(.25,.77)]+bez((.22,.755),(-.15,.74),m0); back=inner+far; return front,near,back,far
    near=bez(m0,near_c,m1); far=bez(m1,far_c,m0)
    return near+outer[::-1],near,inner+far,far

# ---------------- rounded solids over a polygon ----------------
def soften(pts,r=.04):
    """Round the corners of a closed outline, by about a hundredth at most; the floor stays square."""
    out=[]
    for i,p in enumerate(pts):
        a,b=pts[i-1],pts[(i+1)%len(pts)]; la,lb=math.dist(a,p),math.dist(p,b)
        if p[1]<.02 or la<1e-6 or lb<1e-6: out.append(p); continue
        ka,kb=min(r,la*.45)/la,min(r,lb*.45)/lb
        out+=bez((p[0]+(a[0]-p[0])*ka,p[1]+(a[1]-p[1])*ka),p,(p[0]+(b[0]-p[0])*kb,p[1]+(b[1]-p[1])*kb),6)
    return out

class Field:
    """A height field over a polygon in the (x, up) plane; d(x,z) is how far it swells from the plane."""
    def __init__(s,poly,box,mode,depth,R=.12,step=.0042,noise_=0,seed=1):
        s.x0,s.z0=box['x0']-.03,box['y0']-.03; s.h=step
        nx=int((box['x1']-s.x0+.03)/step)+1; nz=int((box['y1']-s.z0+.03)/step)+1
        xs=s.x0+np.arange(nx)*step; zs=s.z0+np.arange(nz)*step; X,Z=np.meshgrid(xs,zs)
        im=Image.new('L',(nx,nz),0); ImageDraw.Draw(im).polygon([((x-s.x0)/step,(z-s.z0)/step) for x,z in poly],fill=255,outline=255)
        inside=np.array(im)>0; s.live=np.array(im.filter(ImageFilter.MaxFilter(5)))>0
        dist=np.full(X.shape,9.0)
        for (ax,az),(bx,bz) in zip(poly,poly[1:]+poly[:1]):
            vx,vz=bx-ax,bz-az; L2=vx*vx+vz*vz
            if L2<1e-12: continue
            t=np.clip(((X-ax)*vx+(Z-az)*vz)/L2,0,1); dist=np.minimum(dist,np.hypot(X-ax-t*vx,Z-az-t*vz))
        dist[~inside]=0
        edge=np.sqrt(np.clip(1-(1-np.clip(dist/R,0,1))**2,0,1))
        if mode=='round':  # turned on a lathe: every level is an arc from side to side
            d=np.zeros(X.shape)
            for j in range(nz):
                i=0; row=inside[j]
                while i<nx:
                    if row[i]:
                        k=i
                        while k<nx and row[k]: k+=1
                        c=(xs[i]+xs[k-1])/2; w=(xs[k-1]-xs[i])/2+step
                        d[j,i:k]=min(depth,w)*np.sqrt(np.clip(1-((xs[i:k]-c)/w)**2,0,1)); i=k
                    else: i+=1
            for ax in (0,1):  # soften the steps between rows
                d=sum(np.roll(d,k,ax) for k in range(-3,4))/7
            d=d*(.6+.4*edge)
        else: d=depth*edge
        if noise_: d=d+noise_*(noisy(nz,nx,9,seed)-.5)*edge
        s.d=np.where(inside,d,0); s.inside=inside; s.nx,s.nz=nx,nz; s.dist=dist
    def __call__(s,x,z):
        i=min(s.nx-1,max(0,round((x-s.x0)/s.h))); j=min(s.nz-1,max(0,round((z-s.z0)/s.h))); return float(s.d[j,i])
    def has(s,x,z):
        i=round((x-s.x0)/s.h); j=round((z-s.z0)/s.h); return 0<=i<s.nx and 0<=j<s.nz and bool(s.inside[j,i])
    def skin(s,m,sign=-1,shift=0):
        """The surface: sign -1 swells toward the eye, +1 hollows away from it."""
        idx=-np.ones((s.nz,s.nx),int); js,is_=np.nonzero(s.live); idx[js,is_]=np.arange(len(js))
        V=[(s.x0+i*s.h,sign*s.d[j,i]+shift,s.z0+j*s.h) for j,i in zip(js,is_)]
        a,b,c,d=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]; ok=(a>=0)&(b>=0)&(c>=0)&(d>=0)
        F=np.stack([a[ok],b[ok],c[ok],d[ok]],1) if sign<0 else np.stack([d[ok],c[ok],b[ok],a[ok]],1)
        return mesh(V,F.tolist(),m,True)
    def line(s,pts,r,m,lift=.004,sign=-1,step=.012):
        """A cord laid along the surface through pts (x, up)."""
        run=[]
        for a,b in zip(pts,pts[1:]):
            n=max(1,int(math.dist(a,b)/step))
            for k in range(n+1):
                x,z=a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n
                if s.has(x,z): run.append((x,sign*(s(x,z)+lift*(-sign if sign>0 else 1)),z))
                else:
                    if len(run)>1: path(run,r,m)
                    run=[]
        if len(run)>1: path(run,r,m)
    def dot(s,x,z,r,m,squash=.6,sink=0,sign=-1):
        if s.has(x,z): ball(x,sign*(s(x,z)-sink),z,r,r*squash,r,m)
    def points(s,n,rnd,margin=.0):
        js,is_=np.nonzero(s.inside&(s.dist>margin))
        for _ in range(n):
            k=rnd.randrange(len(js)); yield s.x0+is_[k]*s.h+rnd.uniform(-.002,.002), s.z0+js[k]*s.h

def cord(pts,r,m,y=0): path([(x,y,z) for x,z in pts],r,m)
def inset(pts,d,f):
    """Shift a lip into its own shape, toward or away from the sump."""
    (ax,az),(bx,bz)=pts[0],pts[-1]; L=math.hypot(bx-ax,bz-az) or 1; px,pz=-(bz-az)/L,(bx-ax)/L
    if px*(f['sump'][0]-(ax+bx)/2)+pz*(f['sump'][1]-(az+bz)/2)<0: px,pz=-px,-pz
    return [(x+px*d,z+pz*d) for x,z in pts]
def grid_mat(f,base,draw=None,seed=3,speck=.12,k=30,**kw):
    """A material painted in profile coordinates; draw(pen, XY) marks it."""
    b=f['sprite']; w,h=b['x1']-b['x0'],b['y1']-b['y0']; n=500/max(w,h); W,H=round(w*n),round(h*n)
    im=Image.new('RGB',(W,H),base); pen=ImageDraw.Draw(im)
    XY=lambda x,z:((x-b['x0'])*n,(b['y1']-z)*n)
    if draw: draw(pen,XY,n)
    a=np.array(im,float)*(1-speck+2*speck*noisy(H,W,k,seed))[:,:,None]
    return picture(a,'xz',b['x0'],b['y0'],w,h,**kw)
def veins(colors,count,width,seed):
    def draw(pen,XY,n):
        r=random.Random(seed)
        for i in range(count):
            x,z=r.uniform(-.6,.7),r.uniform(0,1.6); a=r.uniform(-.3,1.4); pts=[]
            for k in range(14):
                pts.append(XY(x,z)); a+=r.uniform(-.55,.55); x+=.04*math.cos(a); z+=.04*math.sin(a)
            pen.line(pts,fill=r.choice(colors),width=max(1,int(width*n*r.uniform(.4,1.4))),joint='curve')
    return draw
GOLD=lambda: M('#e8b84a',.22,1)

# ---------------- the fixtures ----------------
# Each builds one layer, 'back' or 'front'. F(...) makes a Field over the layer's polygon (or a part of it).
def porcelain(f,base,draw): return grid_mat(f,base,draw,speck=.05,rough=.07,coat=1)
def cornucopia(f,layer,F,near,far):
    m=porcelain(f,'#eef0ec',veins(['#d8dcd8','#e4e2da'],14,.008,1))
    if layer=='back':
        h=F('pill',.34,.3); h.skin(porcelain(f,'#c6d2d4',None),1)
        for r in(.13,.24,.36,.5):
            h.line([(.34+r*.55*math.cos(t),.74+r*math.sin(t)) for t in np.linspace(.8,5.4,40)],.008,GOLD(),sign=1)
        return
    s=F('pill',.34,.2); s.skin(m); g=GOLD()
    # ridges of the horn, sweeping round toward the tail
    for k,c in enumerate(((.46,.8),(.36,.62),(.2,.47),(.03,.36),(-.02,.22))):
        s.line(bez((c[0]-.34,c[1]+.17),(c[0]+.02,c[1]+.06),(c[0]+.14,c[1]+.42),30),.017,m,.0)
        s.line(bez((c[0]-.35,c[1]+.14),(c[0]+.04,c[1]+.03),(c[0]+.17,c[1]+.41),30),.0065,g,.006)
    for z,r in((.035,.022),(.095,.009),(.13,.006)): s.line([(-.3,z),(.55,z)],r,g)
    for i in range(9): s.dot(-.1+i*.055,.065,.013,g)
def nautilus(f,layer,F,near,far):
    shell=porcelain(f,'#f2e6da',lambda pen,XY,n:[veins(['#d89a86','#e8c0a8','#b87a70'],26,.011,4)(pen,XY,n),
        [pen.line([XY(.3+r*math.cos(t),.78+r*math.sin(t)) for t in np.linspace(a,a+.5,8)],fill='#c2705c',width=int(.03*n)) for a in np.linspace(.9,5.6,11) for r in(.33,.39,.45)]])
    pearl=M('#e8c8d8',.08,.45,coat=1)
    if layer=='back':
        h=F('pill',.34,.3); h.skin(pearl,1)
        h.line([(.2+(.02+a*.03)*math.cos(a),.82+(.02+a*.03)*math.sin(a)) for a in np.arange(0,15,.15)],.012,M('#f6efe6',.1,coat=1),sign=1)
        return
    s=F('pill',.33,.22); s.skin(shell); c=(.16,.86)
    for a in np.linspace(-2.6,1.2,13):
        s.line(bez(c,(c[0]+.36*math.cos(a+.35),c[1]+.36*math.sin(a+.35)),(c[0]+.72*math.cos(a),c[1]+.72*math.sin(a))),.016,shell,.0)
    s.line([(.17+(.03+a*.045)*math.cos(-a),.83+(.03+a*.045)*math.sin(-a)) for a in np.arange(0,8.5,.15)],.011,GOLD(),.008)
    for z,r in((.03,.018),(.1,.008)): s.line([(-.2,z),(.5,z)],r,GOLD())
def trough(f,layer,F,near,far):
    brushed=grid_mat(f,'#aab4bc',lambda pen,XY,n:[pen.line([XY(-.6,z),XY(.5,z)],fill=random.Random(int(z*997)).choice(['#96a0a8','#c4ced4','#a2acb4','#b6c0c6']),width=2) for z in np.arange(0,1.1,.006)],speck=.04,rough=.26,metal=1)
    steel=M('#c8d0d6',.14,1); rivet=M('#e0e6ea',.1,1)
    if layer=='back':
        h=F('slab',.12,.04); h.skin(brushed,1)
        for x in np.arange(-.36,.24,.1): h.dot(x,.715,.01,rivet,sign=1)
        h.line([(-.45,.68),(.28,.68)],.006,M('#4a545c',.4,.8),sign=1)
        ball(f['sump'][0],-.01,.668,.05,.02,.014,M('#1c2226',.3,.9))
        return
    body=[q for q in f['outer']]
    s=F('slab',.2,.05); s.skin(brushed)
    for x in(-.335,.255):
        leg=F('round',.06,.04,poly=[(x-.035,0),(x+.035,0),(x+.035,.6),(x-.035,.6)],build=False); leg.skin(steel,shift=-.16)
        for z in(.03,.56): cyl((x-.04,-.22,z),(x+.04,-.22,z),.012,M('#4a545c',.35,.9))
    s.line(inset(near,.018,f),.018,steel,.006)
    s.line([(-.47,.605),(.4,.605)],.008,steel)
    for x in np.arange(-.42,.3,.095): s.dot(x,.625,.011,rivet)
    for z in np.arange(.66,1.0,.07): s.dot(.355,z,.012,rivet)
def waterfall(f,layer,F,near,far):
    def tile(pen,XY,n):
        for i in range(-4,5):
            for j in range(0,9):
                x,z=i*.2+.06,j*.19+.08; c=random.Random(i*31+j).choice(['#1468b0','#1870ba','#1264a8','#1c78c0'])
                pen.rectangle([*XY(x+.003,z+.187),*XY(x+.197,z+.003)],fill=c)
    glaze=grid_mat(f,'#5aa0d0',tile,speck=.16,k=14,rough=.06,coat=1,bump=.5)
    water=M('#d8f6ff',.05,emit='#8ad8ff',estr=.3,alpha=.35); gold=GOLD()
    if layer=='back':
        h=F('slab',.05,.04); h.skin(glaze,1)
        r=random.Random(5)
        for i in range(34):
            x=r.uniform(-.31,.22); z=r.uniform(.66,1.12); L=r.uniform(.07,.3)
            h.line([(x,z),(x+r.uniform(-.008,.008),min(1.23,z+L))],r.uniform(.0035,.008),water,.01,sign=1)
        h.line([(-.34,1.19),(.25,1.245)],.022,gold,.015,sign=1)
        h.line([(-.33,1.165),(.24,1.215)],.012,water,.02,sign=1)
        return
    s=F('slab',.2,.055); s.skin(glaze)
    s.line(inset(near,.028,f),.02,M('#e8f4f8',.06,coat=1),.006)
    s.line([(-.3,.47),(.43,.47)],.014,gold); s.line([(-.26,.03),(.43,.03)],.022,gold)
    s.line([(.27,.72),(.28,1.25)],.012,gold); s.line([(.33,1.27),(.36,.55)],.008,gold)
    for x in(-.14,.08,.3): 
        for k,rr in enumerate((.055,.032)): s.line([(x+rr*math.cos(t),.25+rr*math.sin(t)) for t in np.linspace(0,6.3,20)],.006,gold)
def gramophone(f,layer,F,near,far):
    brass=grid_mat(f,'#c89438',veins(['#a87828','#dcae50','#8a6a30','#6a7a50'],30,.012,8),speck=.14,rough=.27,metal=1); bright=M('#f4d070',.14,1); dark=M('#6a4a1c',.35,1)
    if layer=='back':
        h=F('pill',.3,.26); h.skin(M('#a87a2c',.22,1),1)
        for k,r in enumerate((.1,.19,.28,.37,.47,.58)):
            h.line([(.34+r*.6*math.cos(t),.7+r*math.sin(t)) for t in np.linspace(.6,4.6,40)],.008,bright if k%2 else dark,sign=1)
        return
    horn_f=F('pill',.3,.16,clip=(.37,9)); horn_f.skin(brass)
    for k in range(2,len(near),3):
        x,z=near[k]; horn_f.line(bez((.13,.55),((.13+x)/2+.14,(.55+z)/2),(x,z),30),.008,bright)
    horn_f.line(inset(near,.03,f),.03,bright,.006); horn_f.line(inset(near,.072,f),.008,dark,.01)
    horn_f.line([(-.04,1.485),(.14,1.3),(.31,1.1),(.44,.9),(.45,.68),(.32,.56)],.02,bright,.008)
    for z in(.4,.47,.53): horn_f.line([(-.1,z),(.45,z)],.016,dark if z==.47 else bright)
    walnut=wood('#2c1204','#7a3c16',.22,'x',.7)
    bx=F('slab',.26,.035,poly=[(-.05,0),(.56,0),(.56,.37),(-.05,.37)],build=False); bx.skin(walnut)
    for z in(.025,.345): bx.line([(-.03,z),(.54,z)],.014,GOLD())
    bx.line([(.02,.07),(.49,.07),(.49,.3),(.02,.3),(.02,.07)],.0055,GOLD())
    for x in(-.005,.515):
        for z in(.07,.3): bx.dot(x,z,.012,bright)
    bx.dot(.255,.185,.075,bright,.35); bx.dot(.255,.185,.052,dark,.7); bx.dot(.255,.185,.022,bright,1.6)
def ice(f,layer,F,near,far):
    def marks(pen,XY,n):
        r=random.Random(6)
        for i in range(60):
            x,z=r.uniform(-.55,.6),r.uniform(0,1)
            pen.line([XY(x,z),XY(x+r.uniform(-.1,.14),z+r.uniform(.02,.16))],fill=r.choice(['#e8fbff','#8ccbe8','#c8ecf8']),width=r.randint(1,4))
    body=grid_mat(f,'#a4d8ee',marks,speck=.3,k=9,rough=.04,coat=1,emit=.1)
    frost=M('#f4fcff',.5,emit='#d0f0ff',estr=.25); bubble=M('#ffffff',.03,emit='#e0f8ff',estr=.55,alpha=.75); r=random.Random(9)
    if layer=='back':
        h=F('pill',.26,.14,noise_=.05); h.skin(grid_mat(f,'#5aa4cc',marks,speck=.3,k=9,rough=.05,coat=1,emit=.08),1)
        for x,z in h.points(36,r,.03): h.dot(x,z,r.uniform(.006,.015),bubble,sign=1)
        return
    s=F('pill',.24,.075,noise_=.07,seed=4); s.skin(body)
    for x,z in s.points(75,r,.04): s.dot(x,z,r.choice((.005,.007,.009,.016))*r.uniform(.7,1.3),bubble,.5)
    s.line(inset(near,.022,f),.019,frost)
    for x,z,L in((-.42,.62,.14),(-.33,.55,.08),(-.2,.55,.17),(-.02,.58,.1),(.14,.6,.13),(.28,.68,.09),(.45,.93,.18)):
        if s.has(x,z-.03): cyl((x,-s(x,z-.04)-.012,z-.02),(x,-s(x,z-.04)-.02,z-.02-L),.006,bubble,6)
    for x,z in s.points(160,r,.0):
        if z<.07: s.dot(x,z,r.uniform(.012,.028),frost)
def tyre(f,layer,F,near,far):
    rubber=M('#1c1e22',.55,var=.35,scale=40,bump=.3); groove=M('#08090a',.8); wall=M('#2c3036',.5)
    if layer=='back':
        h=F('round',.34,.1); h.skin(M('#14161a',.7,var=.4,scale=30,bump=.5),1)
        for z in(.5,.6,.69): h.line([(-.36,z),(.36,z)],.012,wall,sign=1)
        return
    bb=f['sprite']; wu,hu=bb['x1']-bb['x0'],bb['y1']-bb['y0']; W_,H_=round(wu*420),round(hu*420)
    low=np.clip((np.linspace(0,1,H_)-.72)*3,0,1)[:,None]
    patch=np.clip((noisy(H_,W_,7,21)+.16*low+.1*(noisy(H_,W_,40,5)-.5)-.57)*9,0,1)[:,:,None]
    streak=np.clip((noisy(2,W_,30,8)[:1]-.55)*4,0,1)*np.clip(1-(np.linspace(0,1,H_)-.25)*2,0,1)[:,None]
    a=rgb('#2e7282')*(.85+.3*noisy(H_,W_,25,3))[:,:,None]; a=a*(1-streak[:,:,None]*.7)+rgb('#8a3c12')*streak[:,:,None]*.7
    a=a*(1-patch)+rgb('#8a4218')*(.6+.8*noisy(H_,W_,60,4))[:,:,None]*patch
    drum=picture(a,'xz',bb['x0'],bb['y0'],wu,hu,.45,metal=.45,bump=.4)
    d=F('round',.4,.03,poly=[(-.42,0),(.42,0),(.43,.69),(-.43,.69)],build=False); d.skin(drum)
    hoop=M('#8a7668',.35,.9,var=.4,scale=20)
    for z in(.025,.235,.45,.665): d.line([(-.42,z),(.42,z)],.02,hoop,.0)
    for z in(.34,): d.line([(-.1+.08*math.cos(t),z+.05*math.sin(t)) for t in np.linspace(0,6.3,30)],.01,M('#d8b040',.4,.6))
    t=F('round',.5,.09,clip=(.675,9)); t.skin(rubber)
    for k in range(-13,14):
        a=k*.118; x=.595*math.sin(a) if abs(a)<1.57 else .6
        t.line([(x*.985,.735),(x+.026*math.cos(a),.815),(x*.985,.885)],.011,groove,.001,step=.008)
    for z,r_ in((.715,.012),(.905,.012),(.815,.006)): t.line([(-.6,z),(.6,z)],r_,wall,.002)
    t.line(inset(near,.03,f),.022,wall,.008)
def haybale(f,layer,F,near,far):
    r=random.Random(12)
    cols=[M(c,.75) for c in('#f4d060','#d8a838','#b8842a','#ffe08a','#8a6420')]
    def straws(h,n,sign,L,a0,da,mats,margin=.0):
        V=[];Fc=[];I=[]
        for x,z in h.points(n,r,margin):
            a=a0+r.uniform(-da,da); l=r.uniform(*L); dx,dz=math.cos(a)*l/2,math.sin(a)*l/2; w=r.uniform(.0035,.006); n0=len(V)
            y=lambda px,pz:sign*(h(px,pz) if h.has(px,pz) else h(x,z))-.008-r.uniform(0,.012)
            V+=[(x-dx,y(x-dx,z-dz),z-dz),(x+dx,y(x+dx,z+dz),z+dz),(x+dx,y(x+dx,z+dz),z+dz+w),(x-dx,y(x-dx,z-dz),z-dz+w)]
            Fc.append((n0,n0+1,n0+2,n0+3)); I.append(r.choices(range(len(mats)),(4,4,2,2,1))[0])
        o=mesh(V,Fc,None)
        for m in mats: o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index',I)
    if layer=='back':
        h=F('pill',.26,.14); h.skin(M('#7a5418',.95,var=.5,scale=40,bump=1),1); straws(h,800,1,(.03,.12),.3,1.6,cols); return
    s=F('slab',.28,.09,noise_=.05); s.skin(M('#b8862a',.95,var=.45,scale=50,bump=1))
    straws(s,2400,-1,(.04,.15),0,.35,cols); straws(s,250,-1,(.05,.12),1.3,1.2,cols)
    straws(s,30,-1,(.012,.02),0,3,cols)
    twine=M('#a83018',.7,var=.3,scale=60)
    for x in(-.3,.31):
        for k in(0,.016): s.line([(x+k,.005),(x+k+.012,.5),(x+k,1.0)],.009,twine,.018)
    for x,z in inset(near,.02,f):
        for _ in range(5):
            a=r.uniform(-.5,.5); l=r.uniform(.03,.07); y=-s(x,z-.03)-.02
            cyl((x-math.cos(a)*l/2,y,z-math.sin(a)*l/2),(x+math.cos(a)*l/2,y-.01,z+math.sin(a)*l/2),.0035,cols[r.randrange(4)],4)
def gargoyle(f,layer,F,near,far):
    stone=M('#8a877c',.85,var=.45,scale=9,bump=1); light_=M('#a8a498',.85,var=.3,scale=14,bump=1); deep=M('#2a2824',.9)
    moss=[M(c,.95,var=.5,scale=50,bump=1) for c in('#4a7a24','#6a9a30','#35601c')]; r=random.Random(3)
    if layer=='back':
        h=F('pill',.3,.24,noise_=.05); h.skin(M('#4a4640',.95,var=.5,scale=10,bump=1),1)
        for k,rr in enumerate((.12,.24,.36)): h.line([(.4+rr*.5*math.cos(t),.92+rr*math.sin(t)) for t in np.linspace(1.4,4.8,30)],.016,deep,sign=1)
        return
    s=F('pill',.38,.19,noise_=.09,seed=7); s.skin(stone)
    def knob(x,z,rx,rz,m,d=.3):
        if s.has(x,z): lump(x,-s(x,z)+.015,z,rx,rx*d*2,rz,m,.18,3,2)
    knob(.19,1.335,.13,.042,light_); knob(.47,1.31,.12,.042,light_)  # brows
    for x in(.21,.45):
        y=-s(x,1.26)
        ball(x,y-.01,1.255,.058,.03,.036,deep); ball(x,y-.035,1.255,.034,.022,.026,M('#ffb820',.2,emit='#ff9810',estr=1.4)); ball(x,y-.058,1.255,.008,.006,.022,deep)
    knob(.33,1.17,.065,.1,light_,.5); knob(.28,1.1,.05,.042,light_,.5); knob(.39,1.1,.05,.042,light_,.5)
    for x in(.285,.38): s.dot(x,1.085,.017,deep,.8,-.028)
    knob(.53,1.14,.09,.085,light_,.35); knob(.14,1.19,.07,.05,light_,.35)
    for x,z in((.12,1.43),(.54,1.45)):  # horns, within the head
        s.line(bez((x,z-.05),(x+(.02 if x>.3 else -.02),z+.04),(x+(.09 if x>.3 else -.08),z+.06)),.027,light_,.012)
        s.line(bez((x,z-.05),(x+(.02 if x>.3 else -.02),z+.04),(x+(.09 if x>.3 else -.08),z+.06)),.006,deep,.04)
    s.line(inset(near,.033,f),.032,light_,.006)
    lip=inset(near,.065,f)
    for i in(4,8,13,18):
        x,z=lip[i]; y=-s(x,z)-.04
        o=S.lathe([(.022,0),(.014,.035),(0,.07)],M('#e8e0c8',.4),(x,y,z-.015),8); 
    s.line([(-.08,.42),(.25,.5),(.62,.46)],.02,light_); s.line([(-.06,.12),(.66,.12)],.016,deep)
    for x,z in s.points(900,r,.0):
        if z<.16+.05*math.sin(x*23) or (z>1.42 and x>.2) or (.42<x and .72<z<.86): s.dot(x,z,r.uniform(.008,.022),r.choice(moss),.5)
def well(f,layer,F,near,far):
    bricks=[M(c,.85,var=.3,scale=16,bump=.8) for c in('#a84a30','#8c3a26','#b85c3a','#7a3424','#9a5a44')]; mortar=M('#b8ae98',.95,var=.3,scale=40,bump=.8)
    cap=[M(c,.8,var=.35,scale=12,bump=1) for c in('#a8a294','#908a7e','#b8b2a2')]; moss=[M(c,.95,var=.5,scale=50,bump=1) for c in('#4a7a24','#689830')]; r=random.Random(4)
    def wall(h,sign,z0,z1,mats,hh,w,shade=1):
        z=z0; j=0
        while z<z1:
            a=-1.45+(j%2)*.5*w
            while a<1.45:
                t0,t1=max(a,-1.55),min(a+w,1.55)
                for_=[]
                zc=z+hh/2; half=None
                for t in(t0+.016,(t0+t1)/2,t1-.016): for_.append((math.sin(t),zc))
                V=[];n=6
                m=r.choice(mats)
                pts=[(.565*math.sin(t0+.012+(t1-t0-.024)*k/n)+.01) for k in range(n+1)]
                for dz in(.006,hh-.006):
                    for x in pts: V.append((x,sign*(h(x,z+dz) if h.has(x,z+dz) else h(x,z+hh/2))-.016,z+dz))
                mesh(V,[(k,k+1,k+n+2,k+n+1) for k in range(n)],m)
                a+=w
            z+=hh; j+=1
    if layer=='back':
        h=F('round',.4,.03); h.skin(M('#4a2a20',.95,var=.4,scale=20,bump=1),1)
        for j in range(5):
            z=.09+j*.095; h.line([(-.44,z),(.47,z)],.006,mortar,sign=1)
            for i in range(8): x=-.4+i*.115+(j%2)*.057; h.line([(x,z),(x,z+.095)],.006,mortar,sign=1)
        (a,y),(b,_)=f['pool']; cx=(a+b)/2
        ball(cx,.0,y,(b-a)/2+.02,.12,.07,M('#0a5a7a',.03,emit='#0a4a6a',estr=.35,coat=1))
        for k,(dx,rr) in enumerate(((-.1,.12),(.14,.07))): path([(cx+dx+rr*math.cos(t),-.13,y+rr*.22*math.sin(t)) for t in np.linspace(0,6.3,30)],.004,M('#a8e8ff',.1,emit='#80d8ff',estr=.8))
        return
    s=F('round',.5,.035); s.skin(mortar)
    wall(s,-1,.0,.44,bricks,.11,.42)
    a=-1.5
    while a<1.5:
        t0,t1=a,min(1.55,a+.43); xa,xb=(.0+.55*math.sin(t0)+.02,.55*math.sin(t1)+.02)
        top=[near[min(len(near)-1,max(0,round((t/1.55*.5+.5)*(len(near)-1))))] for t in np.linspace(t0,t1,5)]
        zs_=[q[1] for q in top]; y=-max(s((xa+xb)/2,sum(zs_)/5-.06),.08)
        V=[(x,y+d,z-q) for d in(-.03,.06) for q in(.0,.085) for x,z in zip(np.linspace(xa+.006,xb-.006,5),zs_)]
        Fc=[(i,i+5,i+6,i+1) for i in range(4)]+[(i+10,i+11,i+16,i+15) for i in range(4)]+[(i,i+1,i+11,i+10) for i in range(4)]+[(i+5,i+15,i+16,i+6) for i in range(4)]+[(0,10,15,5),(4,9,19,14)]
        o=mesh(V,Fc,r.choice(cap)); m_=o.modifiers.new('b','BEVEL'); m_.width=.016; m_.segments=3; m_.limit_method='ANGLE'
        a+=.43
    for x,z in s.points(260,r,0):
        if z<.05+.04*math.sin(x*19) or (x<-.3 and .15<z<.3 and r.random()<.5): s.dot(x,z,r.uniform(.009,.018),r.choice(moss),.6,-.012)
def treetrunk(f,layer,F,near,far):
    bark=M('#6a4426',.95,var=.55,scale=18,bump=1); ridge=[M(c,.9,var=.4,scale=30,bump=1) for c in('#7a5230','#553418','#8a6238','#442a12')]
    heart=M('#c89458',.7,var=.3,scale=22,bump=.6); deep=M('#1c1008',.95); r=random.Random(8)
    leaves=[M(c,.45,var=.25,scale=20) for c in('#3f8a24','#62a82e','#2e6e1c','#88bc34')]
    if layer=='back':
        h=F('pill',.26,.18,noise_=.04); h.skin(wood('#2a1606','#7a4c22',.75),1)
        for x in np.arange(-.14,.3,.055): h.line([(x+r.uniform(-.02,.02),.55),(x,.95),(x+r.uniform(-.02,.02),1.4)],.006,deep,sign=1)
        for x in np.arange(-.12,.3,.11): h.line([(x+r.uniform(-.02,.02),.7),(x+.02,1.2)],.01,heart,.004,sign=1)
        return
    s=F('round',.42,.05,noise_=.03); s.skin(bark)
    for i in range(30):
        x=-.3+i*.029+r.uniform(-.008,.008); z=r.uniform(-.05,.2)
        while z<1.85:
            L=r.uniform(.15,.55); s.line(bez((x,z),(x+r.uniform(-.045,.045),z+L/2),(x+r.uniform(-.025,.025),z+L),12),r.uniform(.009,.017),r.choice(ridge),-.002); z+=L+r.uniform(.02,.08)
    for dx,zz,rr in((.25,.33,(.085,.06,.035)),):
        for k,m in zip(rr,(heart,ridge[3],deep)): s.line([(dx+k*math.cos(t),zz+k*1.3*math.sin(t)) for t in np.linspace(0,6.3,30)],.013,m,.016)
        s.dot(dx,zz,.034,deep,.4,-.012)
    s.line(inset(near,.03,f),.027,heart,.008); s.line(inset(near,.055,f),.012,ridge[3],.012)
    def leaf(x,z,a,L):
        y=-s(x,z)-.03 if s.has(x,z) else -.06
        o=ball(x,y,z,L,.008,L*.46,r.choice(leaves),rot=(0,-a,0))
        cyl((x-L*math.cos(a),y-.01,z-L*math.sin(a)),(x+L*math.cos(a),y-.01,z+L*math.sin(a)),.0025,leaves[3],4)
    for cx,cz,n in((.37,1.55,16),(.11,1.72,7),(-.12,1.5,9),(.4,1.3,5),(-.24,.07,7),(.47,.08,8)):
        for _ in range(n): leaf(cx+r.uniform(-.07,.07),cz+r.uniform(-.07,.07),r.uniform(-1.2,1.2)+(1.6 if cz>1 else 0),r.uniform(.035,.06))
    for x,z in s.points(220,r,0):
        if z<.1+.03*math.sin(x*31): s.dot(x,z,r.uniform(.008,.016),leaves[2],.5,-.012)
def cauldron(f,layer,F,near,far):
    iron=M('#444b54',.36,.75,var=.3,scale=60,bump=.5); edge=M('#6a727c',.26,.9,var=.2,scale=40); rust=M('#6a3a1c',.6,.5,var=.5,scale=40,bump=.8)
    if layer=='back':
        h=F('round',.45,.04); h.skin(M('#181a1e',.5,.6,var=.4,scale=30,bump=.6),1)
        (a,y),(b,_)=f['pool']; cx=(a+b)/2
        ball(cx,0,y,(b-a)/2+.01,.12,.07,M('#1c5a34',.05,emit='#1a6a3a',estr=.4,coat=1))
        r=random.Random(2)
        for _ in range(16): ball(cx+r.uniform(-.38,.38),-.12,y+r.uniform(-.035,.035),.016,.01,.011,M('#7ad890',.05,emit='#3aa860',estr=.7))
        return
    s=F('round',.5,.06,clip=(.15,9)); s.skin(iron)
    for x in(-.355,.37):
        leg=F('round',.09,.05,poly=[q for q in ([(-.41,0),(-.29,0),(-.2,.17),(-.33,.21)] if x<0 else [(.31,0),(.43,0),(.36,.21),(.21,.17)])],build=False); leg.skin(iron,shift=-.09)
    s.line(inset(near,.034,f),.034,edge,.008)
    s.line([(-.6,.66),(.64,.66)],.018,edge,.002); s.line([(-.6,.625),(.64,.625)],.006,rust,.003)
    s.line([(-.55,.34),(.58,.34)],.012,edge)
    for x in np.arange(-.48,.52,.12): s.dot(x,.66,.017,edge,.7,-.02)
    for x in(-.47,.49):
        s.dot(x,.57,.035,edge); path([(x+.075*math.sin(t),-s(x,.55)-.055,.54-.085*math.cos(t)+.03) for t in np.linspace(-1.5,4.6,40)],.014,iron)
    r=random.Random(5)
    for x,z in s.points(70,r,.04):
        if z<.3: s.dot(x,z,r.uniform(.006,.018),rust,.25)
def _urinal_common(f,layer,F,near,body_col,inside_col,rim_col,trim_col,dark=False):
    cer=M(body_col,.06,0,coat=1.0)
    ins=M(inside_col,.09,0,coat=1.0)
    chrome=M('#d8e0e6',.10,1.0); rimm=M(rim_col,.08,0,coat=1.0); drain=M('#151a20',.25,.85); hole=M('#06080a',.4,.2)
    gasket=M('#262c34' if not dark else '#12161c',.55,.2)
    sx,sy=f['sump']
    if layer=='back':
        h=F('pill',.24,.16); h.skin(ins,1)
        # dark recessed drain grate with concentric strainer ring
        ball(sx,.012,sy+.025,.052,.015,.018,drain)
        ball(sx,.004,sy+.025,.032,.012,.011,hole)
        for k in range(3):
            x=sx-.022+k*.022; h.line([(x,sy+.015),(x,sy+.04)],.003,chrome,sign=1)
        # subtle curved flush spreader nozzle seated near upper back cavity wall
        nz_z=min(sy+.34,max(q[1] for q in f['inner'])-.1)
        nz_x=sx-(.02 if dark else -.01)
        if h.has(nz_x,nz_z):
            ny=h(nz_x,nz_z)
            ball(nz_x,ny-.012,nz_z,.024,.014,.012,chrome)
            ball(nz_x,ny-.020,nz_z-.006,.014,.008,.006,M('#3a4a58',.3,.8))
        return
    s=F('pill',.22,.11); s.skin(cer)
    def smooth_curve(pts, off, lift):
        raw=[-max(.025,s(x,z))-lift for x,z in inset(pts,off,f)]
        sm=[sum(raw[max(0,i-2):i+3])/len(raw[max(0,i-2):i+3]) for i in range(len(raw))]
        return [(x,y,z) for (x,z),y in zip(inset(pts,off,f),sm)]
    # continuous smooth front rim tube (no dropped segments or discrete depth steps)
    path(smooth_curve(near,.016,.005),.016,rimm)
    # clean top chrome flushometer valve + slim vertical inlet pipe seated on top-back
    top=max(q[1] for q in f['outer']); hi=[q[0] for q in f['outer'] if q[1]>.9]
    bx=sum(hi)/max(1,len(hi))
    cyl((bx,-.055,top-.07),(bx,-.055,top-.005),.015,chrome,16)
    ball(bx,-.082,top-.052,.024,.020,.024,chrome)
    cyl((bx,-.055,top-.076),(bx,-.055,top-.066),.024,chrome,16)
    # subtle recessed floor gasket ring inside base width at z=.012
    if f['id']=='tallurinal':
        gx0,gx1=-.23,.22
        # small vertical brushed-chrome infrared flush sensor plate near upper-right face
        px,pz=.14,1.08
        py=-max(.02,s(px,pz))-.006
        boxes([(px,py,pz,.052,.010,.082,0)],[M('#b8c0c8',.22,.95)])
        ball(px,py-.006,pz+.010,.010,.004,.010,M('#10161e',.08,.2,coat=1.0))
        ball(px,py-.006,pz-.016,.004,.003,.004,M('#28e070',.2,emit='#20d060',estr=.5))
    elif f['id']=='hoodurinal':
        gx0,gx1=-.02,.17
        led=M('#42d8f8',.12,.2,emit='#2ad0f5',estr=.75)
        path(smooth_curve(near,.034,.007),.0055,led)
    else:
        gx0,gx1=-.01,.19
    path([(gx0,-max(.02,s(gx0,.012))-.002,.012),(gx1,-max(.02,s(gx1,.012))-.002,.012)],.007,gasket)
def eggurinal(f,layer,F,near,far): _urinal_common(f,layer,F,near,'#f5f9fc','#bfd3df','#ffffff','#b8c6ce',False)
def tallurinal(f,layer,F,near,far): _urinal_common(f,layer,F,near,'#f4f1ea','#cbd4d6','#fbf9f4','#c8d0d6',False)
def hoodurinal(f,layer,F,near,far): _urinal_common(f,layer,F,near,'#2c3340','#5e6e80','#505d70','#9aa8b8',True)
BUILD=dict(cornucopia=cornucopia,nautilus=nautilus,trough=trough,waterfall=waterfall,gramophone=gramophone,ice=ice,tyre=tyre,haybale=haybale,gargoyle=gargoyle,well=well,treetrunk=treetrunk,cauldron=cauldron,eggurinal=eggurinal,tallurinal=tallurinal,hoodurinal=hoodurinal)

# ---------------- rendering ----------------
def sun(rx,ry,strength,col,angle):
    l=D.lights.new('s','SUN'); l.energy=strength; l.color=lin(col); l.angle=math.radians(angle)
    o=D.objects.new('s',l); o.rotation_euler=Vector((rx,ry[0],ry[1])).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o)
def cut(poly,f,W,H):
    b=f['sprite']; k=4
    im=Image.new('L',(W*k,H*k),0)
    ImageDraw.Draw(im).polygon([((x-b['x0'])/(b['x1']-b['x0'])*W*k,(b['y1']-z)/(b['y1']-b['y0'])*H*k) for x,z in poly],fill=255)
    return im.resize((W,H),Image.LANCZOS)
def render(f,layer,samples,tmp):
    S._M.clear(); S.R=random.Random(5)
    s=reset(samples); s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.look='None'; s.cycles.max_bounces=4; s.cycles.transparent_max_bounces=8
    bg=s.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.55,.55,.57,1); bg.inputs[1].default_value=.55
    front,near,back,far=outlines(f)
    if f['id']!='trough': front,back=soften(front),soften(back)
    poly=front if layer=='front' else back
    def F(mode,depth,R=.1,poly=poly,build=True,clip=None,**kw):
        p=poly
        if clip:  # only the part between two heights
            lo,hi=clip; p=[(x,min(hi,max(lo,z))) for x,z in p]
        return Field(p,f['sprite'],mode,depth,R,**kw)
    BUILD[f['id']](f,layer,F,near,far)
    if layer=='back':  # the far lip
        col=dict(cornucopia='#f2f2ee',nautilus='#f6ece2',trough='#d8e0e6',waterfall=None,gramophone='#f4d070',ice='#f0fcff',tyre='#34383e',haybale='#d8a838',gargoyle='#a8a498',well='#a8a294',treetrunk='#c89458',cauldron='#4a5058',eggurinal='#f6f9fa',tallurinal='#f7f4ec',hoodurinal='#586678')[f['id']]
        metal=1 if f['id'] in('trough','gramophone') else (.8 if f['id']=='cauldron' else 0)
        if col:
            m=M(col,.2 if f['id'] not in('gargoyle','well','treetrunk','haybale','tyre') else .8,metal,coat=.5 if f['id'] in('cornucopia','nautilus','eggurinal','tallurinal','hoodurinal') else 0,var=.3 if f['id'] in('gargoyle','well','treetrunk','haybale') else 0,scale=30,bump=.6 if f['id'] in('gargoyle','well','haybale') else 0)
            r=.028 if f['id'] not in('trough','eggurinal','tallurinal','hoodurinal') else .016
            cord(inset(far,r*.9,f),r,m,.0); cord(f['inner'],.016,m,.0)
            if f['id'] in('cornucopia','nautilus','gramophone'): cord(inset(far,.058,f),.006,GOLD(),-.02)
    b=f['sprite']; W,H=size(f); w,h=b['x1']-b['x0'],b['y1']-b['y0']
    cam=D.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=max(w,h)
    o=D.objects.new('c',cam); o.location=((b['x0']+b['x1'])/2,-10,(b['y0']+b['y1'])/2); o.rotation_euler=(math.pi/2,0,0); bpy.context.collection.objects.link(o); s.camera=o
    s.render.resolution_x=W*OVER; s.render.resolution_y=H*OVER
    # key from the upper left, a soft fill, a rim from behind on the right
    sun(.55,(.72,-.62),2.6,'#fff6ec',25); sun(-.6,(.8,-.15),.55,'#e8eeff',40); sun(-.8,(-.45,-.35),2.2,'#f0f4ff',8)
    png=f'{tmp}/{layer}.png'; s.render.filepath=png; bpy.ops.render.render(write_still=True)
    im=Image.open(png).convert('RGBA').resize((W,H),Image.LANCZOS)
    mask=cut(poly,f,W,H)
    a=np.minimum(np.array(im.getchannel('A')),np.array(mask)); im.putalpha(Image.fromarray(a))
    return im
def save(layers,f,limit=28):
    """Both layers under `limit` KiB together; very busy ones lose some grain, never their outline."""
    q=86; soften=0
    while True:
        total=0
        for n,im in layers.items():
            out=im
            if soften: out=im.convert('RGB').filter(ImageFilter.GaussianBlur(soften)).convert('RGBA'); out.putalpha(im.getchannel('A'))
            p=f'{ART}/{f["id"]}-{n}.webp'; out.save(p,'WEBP',quality=q,alpha_quality=85,method=6); total+=os.path.getsize(p)
        if total<=limit*1024 or (q<=50 and soften>=.7): break
        if q>50: q-=6
        else: soften+=.35
    print(f['id'],size(f),round(total/1024,1),'KiB q',q,'soften',round(soften,2))

# ---------------- proof sheets ----------------
ROOM_OF=dict(cornucopia=51,nautilus=44,trough=48,waterfall=53,gramophone=47,ice=54,tyre=52,haybale=49,gargoyle=45,well=43,treetrunk=50,cauldron=46,eggurinal=69,tallurinal=71,hoodurinal=79)
def sheets(fx,out):
    cell=470; a=Image.new('RGB',(cell*4,cell*3),(70,90,80)); pen=ImageDraw.Draw(a)
    rooms=Image.new('RGB',(1600,900),(0,0,0))
    scn=os.path.join(HERE,'..','art','scenes')
    for i,(id,f) in enumerate(fx.items()):
        lay=[Image.open(f'{ART}/{id}-{n}.webp').convert('RGBA') for n in('back','front')]; W,H=lay[0].size; b=f['sprite']
        pic=Image.alpha_composite(*lay)
        k=(cell-30)/LONG; big=pic.resize((round(W*k),round(H*k)),Image.LANCZOS)
        ox,oy=(i%4)*cell+(cell-big.width)//2,(i//4)*cell+cell-10-big.height
        a.paste(big,(ox,oy),big)
        XY=lambda p:(ox+(p[0]-b['x0'])/(b['x1']-b['x0'])*big.width, oy+(b['y1']-p[1])/(b['y1']-b['y0'])*big.height)
        for line,col in((f['outer'],(255,40,200)),(f['inner'],(40,255,255))): pen.line([XY(p) for p in line],fill=col,width=2)
        pen.line([XY(f['mouth'][0]),XY(f['mouth'][1])],fill=(255,255,0),width=1)
        pen.text(((i%4)*cell+8,(i//4)*cell+8),id,fill='white')
        # in a room at game size: about 200 game pixels to the unit on a 400 px tile
        back=f'{scn}/room-{ROOM_OF[id]}.webp'
        if os.path.exists(back):
            r=Image.open(back).convert('RGBA').crop((680,360,1480,1160)).resize((400,400),Image.LANCZOS)
            u=150; wpx,hpx=round((b['x1']-b['x0'])*u),round((b['y1']-b['y0'])*u); foot=322
            sh=Image.new('RGBA',(400,400)); ImageDraw.Draw(sh).ellipse([200-wpx*.55,foot-9,200+wpx*.55,foot+9],fill=(0,0,0,130)); r=Image.alpha_composite(r,sh.filter(ImageFilter.GaussianBlur(4)))
            p=pic.resize((wpx,hpx),Image.LANCZOS); r.alpha_composite(p,(round(200+b['x0']*u),foot-hpx))
            rooms.paste(r.crop((0,60,400,360)).convert('RGB'),((i%4)*400,(i//4)*300))
            ImageDraw.Draw(rooms).text(((i%4)*400+6,(i//4)*300+6),f'{id} / room {ROOM_OF[id]}',fill='white')
    a.save(f'{out}/fixtures-overlay.png'); rooms.save(f'{out}/fixtures-rooms.png')

if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('ids',nargs='*'); ap.add_argument('--src',default=os.path.join(HERE,'..','src','fixtures.js')); ap.add_argument('--samples',type=int,default=24); ap.add_argument('--sheets')
    a=ap.parse_args(); fx=load(a.src); os.makedirs(ART,exist_ok=True)
    if a.sheets: sheets(fx,a.sheets)
    else:
        tmp=tempfile.mkdtemp(prefix='fx-')
        for id in a.ids or list(fx):
            f=fx[id]; save({n:render(f,n,a.samples,tmp) for n in('back','front')},f)
        shutil.rmtree(tmp,ignore_errors=True)
    shutil.rmtree(S.TMP,ignore_errors=True)
