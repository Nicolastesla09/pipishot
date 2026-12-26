"""Older places drawn again as photographs: 5, 6, 8, 14, 16, 19, 37, 40. Same command line as realrooms.py:

    REAL_TEX=/path/to/textures python tools/redo1.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as K
import eras1 as A
import eras2 as E
import numpy as np
from mathutils import Vector, Matrix
from eras2 import mat,flat,inst,along,tube,blade,data,leafmat,fog,sky,sun,ground,rock,tufts,lumpy,nz,pick,rnd
bpy,D=K.bpy,K.D
Surface,block,mesh,prism,lathe,lamp,emitter,lin,rod=K.Surface,K.block,K.mesh,K.prism,K.lathe,K.lamp,K.emitter,K.lin,K.rod

# ---------------- kit ----------------
def veil(name,col,strength,nu,nv,at,alpha,grain=None):
    """A sheet of light: at(u,v) gives the point, alpha(u,v) how much of it shows."""
    V=[tuple(at(i/nu,j/nv)) for j in range(nv+1) for i in range(nu+1)]
    s=Surface(name,.9,col='#000000',spec=0); s.put(s.p,'Emission Color',lin(col)); s.put(s.p,'Emission Strength',strength)
    a=s.n('Attribute',out='Fac',attribute_name='a')
    if grain: a=s.math('MULTIPLY',a,s.span(s.noise(grain,6),.32,.68,.3,1.7),False)
    s.put(s.p,'Alpha',a)
    o=mesh(V,[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)],s.done(),True)
    o.data.attributes.new('a','FLOAT','POINT').data.foreach_set('value',np.array([alpha(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)],np.float32))
    o.visible_shadow=False; o.visible_diffuse=False; return o
def aurora(y,z0,h,x0,x1,col,a,seed):
    veil('aur%d'%seed,col,1.0,160,16,
         lambda u,v:(x0+(x1-x0)*u,y+18*nz(u*5,seed),z0+h*v+h*.45*nz(u*2.6,seed+3)),
         lambda u,v:a*max(0,min(1,v*7))*(1-v)**1.6*max(0,.55+1.3*nz(u*34,seed+7,v*.6))*min(1,u*6,(1-u)*6))
def star_field(n,y,x,z0,z1):
    m=emitter('#dfe8ff',1.6); me=rock(m,1,0,1)
    for _ in range(n): inst(me,(rnd(-x,x),y+rnd(-5,5),rnd(z0,z1)),(0,0,0),rnd(.05,.16)*y/300)
def range_(y,x0,x1,zbase,h,depth,m,seed,step=None,sharp=1.0):
    """A mountain range: a ridge line with gullies running down from it."""
    def fz(x,yy):
        v=max(0,1-abs(yy-y)/depth)
        ridge=h*(.55+.6*nz(x*2.2/depth,seed)+.3*nz(x*6/depth,seed+1)+.12*nz(x*17/depth,seed+2))
        gully=abs(nz(x*9/depth,yy*2/depth,seed+4))*h*.22*(1-v)
        return zbase+max(0,ridge)*v**sharp-gully*min(1,v*4)+h*.03*nz(x*30/depth,yy*30/depth)*v
    ground(x0,x1,y-depth,y+depth,step or depth/40,fz,m)
def snowrock(name,rockc,snow,line0,line1,air,y0,y1,most,scale):
    s=Surface(name,.9,col=rockc,spec=.2); s.col=s.mix(s.col,s.rgb('#1c2028'),s.span(s.noise(scale*3,9),.45,.62))
    z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z'); up=s.n('SeparateXYZ',{'Vector':s.n('NewGeometry',out='Normal')},out='Z')
    f=s.math('MULTIPLY',s.span(s.math('ADD',z,s.span(s.noise(scale,8),.3,.7,-(line1-line0),line1-line0),False),line0,line1),s.span(s.math('ADD',up,s.span(s.noise(scale*4,8),.3,.7,-.3,.3),False),.45,.7))
    s.col=s.mix(s.col,s.rgb(snow),f); s.height.append((s.noise(scale*5,9),.5/scale/10)); return fog(s.done(),y0,y1,most,air)
def pine(m,bark,h):
    """A conifer as a mesh of boughs, to be copied."""
    V=[]; F=[]
    for k in range(44):
        t=k/44; z=h*(.12+.88*t); L=h*.26*(1-t)+.06*h*.2
        for j in range(6):
            a=j*1.047+k*.7+rnd(-.2,.2); out=Vector((math.cos(a),math.sin(a),-.15+t*.3))
            blade(V,F,(0,0,z+rnd(-.03,.03)*h),out,(0,0,1),L*rnd(.8,1.15),L*.42,.3,.5,5,.55)
    blade(V,F,(0,0,h*.93),(0,0,1),(1,0,0),h*.09,h*.03,0,.2,4)
    return data(V,F,m)
def soup(m,parts,voxel=.02,smooth=3,relief=0,rsize=.05):
    S=A.Soup(); parts(S); return A.skin(S,m,voxel,smooth,relief,rsize)
def planks(m,x0,x1,y0,y1,z,w=.2,along_y=True,gap=.008,bev=.006):
    """A boarded floor."""
    block((x0+x1)/2,(y0+y1)/2,z-.1,x1-x0+.4,y1-y0,.03,flat('under','#120c08',.9),0)
    if along_y:
        x=x0
        while x<x1:
            y=y0-rnd(0,1.5)
            while y<y1:
                L=rnd(1.6,3.0); a,b=max(y,y0),min(y+L,y1)
                if b-a>.05: block(x+w/2,(a+b)/2,z-.04+rnd(-.003,.002),w-gap,b-a-gap,.08,pick(m),bev,(rnd(-.004,.004),rnd(-.004,.004),0))
                y+=L
            x+=w
    else:
        y=y0
        while y<y1:
            x=x0-rnd(0,1.5)
            while x<x1:
                L=rnd(1.6,3.0); block(x+L/2,y+w/2,z-.04+rnd(-.003,.002),L-gap,w-gap,.08,pick(m),bev); x+=L
            y+=w
def water(name,near,far,y0,y1,rough=.08,waves=((1.6,.018),(7,.003)),spec=.16):
    w=Surface(name,rough,col=near,spec=spec); yy=w.n('SeparateXYZ',{'Vector':w.pos()},out='Y')
    w.col=w.mix(w.rgb(near),w.rgb(far),w.span(yy,y0,y1))
    for s,d in waves: w.height.append((w.noise(s,4,(1,1.7,1)),d))
    return w.done()

# ---------------- place 14, Ice Cave ----------------
def icecave():
    bg=bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value=lin('#5a90b8'); bg.inputs[1].default_value=.8
    def icem(name,deep,pale,glow,rough=.14):
        s=Surface(name,rough,col=deep)
        v=s.noise(1.1,9,(1,1,2.2)); s.col=s.mix(s.rgb(deep),s.rgb(pale),s.span(v,.42,.66))
        crack=s.span(s.n('TexVoronoi',{'Vector':s.pos((1,1,.6)),'Scale':2.3},out='Distance',feature='DISTANCE_TO_EDGE'),0,.025,1,0)
        s.col=s.mix(s.col,s.rgb('#d8f0fa'),s.math('MULTIPLY',crack,s.span(s.noise(1.7,4),.5,.65,0,.6)))
        s.put(s.p,'Emission Color',s.col); s.put(s.p,'Emission Strength',s.math('MULTIPLY',s.span(s.noise(.55,5),.35,.68,0,1),glow,False))
        s.rough=s.span(s.noise(6,6),.35,.7,rough*.5,rough*3); s.height.append((s.noise(3,8),.03)); s.height.append((s.noise(14,4),.006)); return s.done()
    wall=icem('icewall','#1c5a86','#86c4dc',.28); dim=icem('icedeep','#0c3050','#3c86ac',.45)
    AX,AZ,AR,AH=0,1.25,2.05,1.75    # the clear window in the ice
    def sheet(y,x0,x1,z0,z1,m,depth,hole,seed):
        xs=np.arange(x0,x1,.07); zs=np.arange(z0,z1,.07); n=len(xs); V=[]
        for z in zs:
            for x in xs:
                q=math.hypot((x-AX)/AR,(z-AZ)/AH)+.12*nz(x*1.7,z*1.7,seed)
                d=depth*(abs(nz(x*.8,z*.5,seed))*1.6+.4*nz(x*2.6,z*1.7,seed+2)+.12*nz(x*8,z*6,seed+3))
                if hole and q<1.25: d+=max(0,(q-1)/.25)*-0.0+max(0,1-abs(q-1.1)/.15)*.25
                V.append((float(x),y-d,float(z)))
        F=[]
        for j in range(len(zs)-1):
            for i in range(n-1):
                x,z=(xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2
                if hole and math.hypot((x-AX)/AR,(z-AZ)/AH)+.12*nz(x*1.7,z*1.7,seed)<1: continue
                F.append((j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i))
        K.link(D.objects.new('ice',data(V,F,m)))
    sheet(10.3,-7,7,-.2,4.9,wall,.75,True,1)
    sheet(13.4,-5,5,-.2,4.2,dim,.5,False,9)
    # the mammoth, deep in the block
    hair=A.mottled('hair',('#4a2a16','#6e4222','#2c180c'),2.2,.85,.01)
    ivory=flat('ivory','#cbbf9e',.35,var=.3,scale=5)
    A.mammoth(hair,ivory,(-.3,12.1,.22),.66,1,0)
    for x,y,z,p in ((-1.6,11.0,2.9,45),(1.9,11.0,2.0,30),(0,12.7,3.2,35)): lamp('AREA',(x,y,z),p,'#bfe8ff',(1,1),(0,12.2,1.2))
    # the clear face of the block: frost and streaks over him
    def pane(u,v):
        q=2*math.pi*u; r=v
        x=AX+AR*1.08*r*math.cos(q); z=AZ+AH*1.08*r*math.sin(q)
        return (x,10.35+.05*nz(x*2,z*2),max(.0,z))
    veil('frost','#8cd0ea',.55,96,24,pane,lambda u,v:.05+.55*v**5+.16*max(0,nz(v*4*math.cos(6.28*u),v*4*math.sin(6.28*u),3)),2.5)
    gl=Surface('glint',.03,col='#000000'); gl.put(gl.p,'Alpha',gl.math('MULTIPLY',gl.span(gl.noise(1.3,7,(1,1,.35)),.55,.75),.35)); gl.col=gl.rgb('#e0f4ff'); gl.put(gl.p,'Specular IOR Level',1.0)
    mesh([(-2.2,10.28,0),(2.2,10.28,0),(2.2,10.28,3.2),(-2.2,10.28,3.2)],[(0,1,2,3)],gl.done()).visible_shadow=False
    # icicles and ridges at the foot
    clear=Surface('icicle',.06,col='#bfe4f4'); clear.put(clear.p,'Transmission Weight',.75); clear.height.append((clear.noise(30,3),.004)); clear=clear.done()
    def icicle(x,y,z,L,r):
        pts=[]; rad=[]
        for i in range(14):
            t=i/13; pts.append((x+.02*nz(t*5,x),y,z-L*t)); rad.append(max(.003,r*(1-t)**.8*(1+.25*nz(t*11,x*3))))
        tube(pts,rad,clear,3)
    for _ in range(230):
        x=rnd(-6,6); y=rnd(8.6,10); z=rnd(3.9,4.6) if abs(x)<2.2 else rnd(3.3,4.6); icicle(x,y,z,rnd(.15,.9)*(1 if y>9.3 else .6),rnd(.018,.075))
    lumpy(block(0,9.2,4.85,14,2.2,.7,wall,.1),.5,.5,5)
    snow=Surface('snowfloor').scanned('snow_02',1.8,'#b8d4e8',.3,.95,.02,(.55,.9)).done()
    black=Surface('clearice',.05,col='#2c6c8c'); black.col=black.mix(black.col,black.rgb('#7cbcd4'),black.span(black.noise(1.4,8),.45,.65)); black.height.append((black.noise(2,5),.012)); black=black.done()
    def fz(x,y): return .03*nz(x*1.4,y*1.4)+.008*nz(x*7,y*7)+max(0,y-9.6)*.25*abs(nz(x*2,y))
    ground(-8,8,3,10.6,.06,lambda x,y:fz(x,y)-.02+(.035 if nz(x*.55,y*.7,4)>.1 else 0),snow)
    mesh([(-8,3,-.005),(8,3,-.005),(8,10.4,-.005),(-8,10.4,-.005)],[(0,1,2,3)],black)
    lumps=[rock(wall,1,.35,3,.8) for _ in range(6)]
    for _ in range(150):
        x=rnd(-6,6); y=rnd(9.5,10.2); s=rnd(.05,.26)*(1 if abs(x)>1.8 else .45); inst(pick(lumps),(x,y,s*.2),(rnd(0,6),rnd(0,6),rnd(0,6)),s)
    lamp('AREA',(-3.0,6.0,4.3),170,'#d0ecff',(2.5,1.5),(-1,10,.8))
    lamp('AREA',(3.4,7.0,3.4),90,'#a8d8f4',(1.5,1.5),(1.4,10,1))
    return dict(bloom=.45,vignette=.25,limit=188)

# ---------------- place 5, Misty Alpine Peak ----------------
def stag(hide,pale,dark,antler,loc,s):
    def body(S):
        A.ball(S,(.0,0,1.12),(.55,.27,.33),16); A.ball(S,(.38,0,1.18),(.36,.26,.38),14); A.ball(S,(-.42,0,1.15),(.33,.26,.32),14)
        A.tube(S,[(.52,0,1.22),(.74,0,1.55),(.86,0,1.82)],[.24,.14,.1],10)
        A.ball(S,(.93,0,1.88),(.14,.1,.11),10); A.tube(S,[(.93,0,1.88),(1.2,0,1.77)],[.095,.045],10)
        for x,y,k in ((.45,-.15,.1),(.34,.15,-.14),(-.55,-.16,-.1),(-.4,.16,.18)):
            A.tube(S,[(x,y,1.05),(x+k*.3-(.08 if x<0 else 0),y,.58),(x+k*.55,y,.3),(x+k*.7,y,.02)],[.13,.052,.033,.036],8)
        for y in (-.09,.09): A.tube(S,[(.86,y*.7,1.95),(.78,y*2.2,2.08)],[.04,.008],6)
    S=A.Soup(); body(S); o=A.skin(S,hide,.022,3,.02,.05,loc,(0,0,0),s)
    for y in (-1,1):
        T=A.Soup()
        beam_=[(.88,y*.07,1.96),(.76,y*.22,2.22),(.66,y*.38,2.45),(.72,y*.42,2.7),(.86,y*.36,2.88)]
        A.tube(T,beam_,[.033,.028,.024,.018,.006],6)
        for i,d in ((0,(.28,y*.04,.1)),(1,(.24,y*.06,.2)),(2,(.22,y*.02,.24)),(3,(-.2,y*.08,.2))):
            a=Vector(beam_[i]); d=Vector(d); A.tube(T,[a,a+d*.6+Vector((0,0,-.02)),a+d],[.022,.014,.004],6)
        t=T.make([antler]); t.location=loc; t.scale=(s,s,s)
    for c,r,m in (((-.72,0,1.14),(.07,.17,.2),pale),((1.21,0,1.765),(.038,.036,.033),dark),((.99,-.095,1.91),(.022,.014,.02),dark)):
        S=A.Soup(); A.ball(S,c,r,10); t=S.make([m]); t.location=loc; t.scale=(s,s,s)
def alpine():
    sky([(0,'#f0b898'),(.08,'#d8a0a8'),(.2,'#8c86b0'),(.6,'#3c4c80')],'#f8c8b0',.95)
    AIR='#b0a0b4'
    range_(320,-240,240,-6,74,70,snowrock('far','#4a5068','#f4d8d4',24,40,AIR,60,420,.62,.05),3,2.2,1.35)
    range_(150,-130,130,-4,25,34,snowrock('mid','#2c3448','#d8c4cc',16,24,AIR,40,260,.55,.12),11,1.1,1.2)
    needle=fog(leafmat('needle','#1c3420','#3c5838',.2,.7),18,150,.7,AIR); bark=flat('pbark','#2c2018',.9)
    pines=[pine(needle,bark,1.0) for _ in range(5)]
    hill=fog(flat('hill','#2c3420',.95,var=.6,scale=.4,bump=.03),25,110,.7,AIR)
    range_(80,-70,70,-3,7,22,hill,23,.5)
    for _ in range(900):
        x=rnd(-55,55); y=rnd(62,82); h=7*(.55+.6*nz(x*2.2/22,23)+.3*nz(x*6/22,24))*(1-abs(y-80)/22)-3.2
        inst(pick(pines),(x,y,h),(0,0,rnd(0,6)),rnd(1.8,3.6))
    veil('valley','#c8b4c0',.8,60,10,lambda u,v:(-80+160*u,60,-2+6*v),lambda u,v:.6*(1-v)*min(1,v*6+.3),.08)
    meadow=flat('meadow','#4c5024',.95,var=.6,scale=1.5,bump=.03)
    def slope(x,y): return -.25+max(0,y-13)*.085-x*.035*min(1,max(0,y-12)/6)+.12*nz(x*.35,y*.35)+.03*nz(x*2,y*2)
    ground(-22,22,10.4,32,.18,slope,meadow)
    gr=leafmat('agrass','#46561c','#a89040',.35,.6); tf=[tufts(gr,26,.22,.08,.012) for _ in range(5)]
    for _ in range(3200):
        x=rnd(-13,13); y=rnd(11,28); inst(pick(tf),(x,y,slope(x,y)-.02),(0,0,rnd(0,6)),rnd(.6,1.4))
    stone=mat('boulder','rock_surface',1.4,'#8a8a88',.3,.8,.03,(.7,1),blotch=.7,crease=.8)
    for x,y,s in ((-4.6,19,.8),(-3.8,18.4,.4),(5.4,22,1.0),(2.8,14,.3),(-2.4,25,.6)): K.copy(inst(rock(stone,1,.3,4,.8),(x,y,slope(x,y)+s*.2),(0,0,rnd(0,6)),s),(99,99,-9))
    for x,y,s in ((-7,24,4.2),(-5.6,27,3.6),(-8.6,21,3.0),(7,26,4.6),(8.6,23,3.4),(5.8,30,3.8),(-3.4,31,3.2)):
        inst(pick(pines),(x,y,slope(x,y)-.05),(0,0,rnd(0,6)),s)
        tube([(x,y,slope(x,y)-.1),(x,y,slope(x,y)+s*.7)],[s*.03,s*.005],bark,1)
    hide=A.mottled('deer',('#6a4426','#8a5c34','#4a2e1a'),4,.8,.006,60); pale=flat('rump','#d8c4a0',.8); dark=flat('dk','#120c08',.4); antler=flat('antler','#a89070',.6,var=.5,scale=20)
    stag(hide,pale,dark,antler,(-.15,17.5,slope(.2,17.5)-.02),1.05)
    lamp('AREA',(3,14,5),90,'#ffc8a0',(2,2),(0,17.5,1.5))
    # ---- the hut: log wall, a wide window
    logm=[mat('log%d'%i,'rough_wood',1.1,c,.7,b,.02,(.6,.9),(i*.8,i,0),blotch=.6,crease=.9,reach=.1) for i,(c,b) in enumerate((('#a86c40',.8),('#965c34',.75),('#b87c4c',.8)))]
    WX,W0,W1=2.1,.92,3.45
    def logseg(x0,x1,z,r):
        lathe([(0,0),(r*.7,0),(r,.03),(r,x1-x0-.03),(r*.7,x1-x0),(0,x1-x0)],pick(logm),(x0,10.08,z),18,(0,math.pi/2,0))
    z=.12
    while z<4.7:
        r=.125
        if W0-.08<z<W1+.08: logseg(-7,-WX-.08,z,r); logseg(WX+.08,7,z,r)
        else: logseg(-7,7,z,r)
        z+=.232
    frame=mat('frame','rough_wood',.8,'#7a4a2c',.7,.7,.012,(.5,.8),crease=.9,blotch=.5)
    for x in (-WX-.04,-WX/3,WX/3,WX+.04): block(x,9.99,(W0+W1)/2,.14 if abs(x)>1 else .07,.2,W1-W0+.2,frame,.014)
    for z,h,d in ((W0-.04,.14,.34),(W1+.05,.18,.24),(2.75,.06,.1)): block(0,9.98,z,2*WX+.34,d,h,frame,.016)
    pl=[mat('floor%d'%i,'weathered_brown_planks',1.6,c,.6,b,.01,(.4,.75),(i*.7,i*.3,0),blotch=.6,crease=.8) for i,(c,b) in enumerate((('#a88868',1.0),('#907458',.95),('#b89878',.95)))]
    planks(pl,-6.6,6.6,3.4,10.0,0,.22)
    wood=logm[1]; iron=flat('hoop','#1c1c1e',.45,.8,.4,9)
    for x in (-2.95,2.95):
        lathe([(0,0),(.3,0)]+[(.3+.07*math.sin(math.pi*t),t*.86) for t in np.linspace(0,1,14)]+[(.27,.86),(.26,.82),(0,.82)],wood,(x,9.45,0),32)
        for z,r in ((.08,.323),(.27,.366),(.59,.366),(.78,.323)): lathe([(r,z-.022),(r+.012,z),(r,z+.022)],iron,(x,9.45,0),32)
    for x in (-2.75,2.75):
        rod([(x,9.9,3.2),(x,9.6,3.05),(x,9.6,2.85)],.012,iron)
        lathe([(0,0),(.07,0),(.09,.03),(.08,.2),(.05,.24),(0,.27)],emitter('#ffb860',2.5),(x,9.6,2.6),14)
        for a in range(6): rod([(x+.095*math.cos(a*1.047),9.6+.095*math.sin(a*1.047),2.6),(x+.095*math.cos(a*1.047),9.6+.095*math.sin(a*1.047),2.84)],.006,iron)
        lamp('POINT',(x,9.42,2.72),22,'#ffb060',.1)
    sun(2.6,'#ffc0a0',(-.7,.45,-.3),3)
    lamp('AREA',(0,3.0,4.0),240,'#e8c8b8',(6,2.5),(0,10,1.0))
    return dict(bloom=.45,vignette=.2,limit=188,gamma=.82)

# ---------------- place 6, Arctic Ice Chamber ----------------
def penguin(loc,s):
    black=A.mottled('pblack',('#0c0e14','#1c222c'),14,.45,.004,90); white=A.mottled('pwhite',('#e8e4da','#cfcabc'),9,.6,.004,90)
    gold=flat('pgold','#e8a82c',.55,var=.35,scale=12); beakm=flat('pbeak','#141210',.3); orange=flat('porange','#d86820',.4)
    def add(S,m): o=S.make([m]); o.location=loc; o.scale=(s,s,s); return o
    def grown(parts,m):
        S=A.Soup(); parts(S); A.skin(S,m,.014,4,.006,.03,loc,(0,0,0),s)
    def back(S):
        A.ball(S,(0,.03,.45),(.24,.21,.36),16); A.ball(S,(0,.03,.68),(.17,.15,.22),14); A.ball(S,(.03,0,.95),(.125,.12,.12),14); A.tube(S,[(0,.02,.7),(.03,0,.93)],[.13,.11],10)
        A.tube(S,[(0,.1,.2),(-.03,.28,.02)],[.1,.02],8)
    grown(back,black)
    def belly(S): A.ball(S,(0,-.075,.42),(.2,.17,.32),18); A.ball(S,(0,-.065,.66),(.135,.12,.19),14)
    grown(belly,white)
    for sx in (-1,1):
        S=A.Soup(); A.ball(S,(.03+sx*.085,-.07,.9),(.035,.055,.075),12); add(S,gold)
        S=A.Soup(); A.tube(S,[(sx*.19,.0,.72),(sx*.27,-.02,.55),(sx*.29,-.03,.36),(sx*.27,-.02,.22)],[.05,.065,.045,.008],10); o=add(S,black)
        S=A.Soup(); A.ball(S,(.03+sx*.058,-.108,.975),.013,8); add(S,beakm)
        for k in (-.04,0,.04):
            S=A.Soup(); A.tube(S,[(sx*.09,-.04,.06),(sx*.1+k,-.19,.02)],[.035,.012],8); add(S,beakm)
    S=A.Soup(); A.tube(S,[(.05,-.09,.95),(.09,-.19,.93),(.11,-.25,.9)],[.045,.02,.004],10); add(S,beakm)
    S=A.Soup(); A.tube(S,[(.062,-.13,.928),(.095,-.2,.91),(.105,-.23,.897)],[.02,.012,.003],8); add(S,orange)
def chamber():
    sky([(0,'#3c8c98'),(.08,'#245878'),(.3,'#142c58'),(1,'#080c24')],None,1.0)
    for y,z0,h,c,a,sd in ((260,22,58,'#3cf0a0',.75,1),(290,38,62,'#4cb8f0',.55,5),(330,30,90,'#a060e8',.5,9)): aurora(y,z0,h,-130,130,c,a,sd)
    star_field(500,380,200,10,160)
    AIR='#4c88a0'
    range_(220,-150,150,-4,21,40,snowrock('icemt','#2c4868','#b8e0e8',-2,6,AIR,30,300,.5,.08),7,1.4,1.1)
    snow=Surface('snowout').scanned('snow_02',3.0,'#c8e4f0',.2,1.0,.03,(.6,.9)).done()
    ground(-40,40,10.3,60,.35,lambda x,y:-.03+.25*abs(nz(x*.2,y*.2))*min(1,(y-10)/6)+max(0,y-40)*.02,snow)
    drift=rock(snow,1,.25,4,.5)
    for x,y,s in ((-3.6,18,1.6),(4.2,21,2.0),(-1.6,30,2.4),(6,34,3),(-7,28,2.6)): inst(drift,(x,y,0),(0,0,rnd(0,6)),s)
    penguin((.5,13.2,.0),1.12)
    lamp('AREA',(-1.5,11,3),55,'#cff0ff',(1.5,1.5),(.5,13.2,.6))
    def icem(name,col,glow,rough):
        s=Surface(name,rough,col=col); v=s.noise(1.3,9); s.col=s.mix(s.rgb(col),s.rgb('#c8ecf8'),s.span(v,.5,.72))
        s.put(s.p,'Emission Color',s.col); s.put(s.p,'Emission Strength',s.math('MULTIPLY',s.span(s.noise(.9,5),.35,.68,.02,1),glow,False))
        s.height.append((s.noise(9,6),.012)); s.rough=s.span(s.noise(5,6),.35,.7,rough*.6,rough*2.4); return s.done()
    ice=[icem('b%d'%i,c,.2,.14) for i,c in enumerate(('#4c90b4','#60a4c4','#3c7ca4','#74b4cc'))]
    R0,ZS=1.95,1.55
    def cut(x0,x1,z0,z1):
        cz=max(z0,min(ZS,z1))
        if z0<ZS+R0+.2:
            w=R0+.22 if z0<ZS else math.sqrt(max(0,(R0+.22)**2-(z0-ZS)**2))
            if x0<w and x1>-w and w>0: return (-w,w)
    def brick(o): lumpy(o,.03,.2,3)
    z=0; row=0
    while z<4.8:
        h=.42; x=-7-(row%2)*.42
        while x<7:
            x1=x+.86; c=cut(x,x1,z,z+h)
            for a,b in ([(x,x1)] if not c else [(a,b) for a,b in ((x,min(x1,c[0])),(max(x,c[1]),x1)) if b-a>.08]):
                brick(block((a+b)/2,10.1+rnd(-.03,.03),z+h/2,b-a-.02,.5,h-.018,pick(ice),.045))
            x=x1
        z+=h; row+=1
    n=19
    for i in range(n):
        a0=math.pi*i/n+.006; a1=math.pi*(i+1)/n-.006
        brick(prism([(r*math.cos(a),ZS+r*math.sin(a)) for a,r in ((a0,R0),(a0,R0+.4),(a1,R0+.4),(a1,R0))],9.82,10.45,pick(ice),.04))
    for s_ in (-1,1):
        for k in range(4): brick(block(s_*(R0+.2),9.98,.19+k*.39,.42,.6,.375,pick(ice),.045))
    clear=Surface('icicle',.06,col='#c8ecf8'); clear.put(clear.p,'Transmission Weight',.75); clear=clear.done()
    for _ in range(150):
        x=rnd(-6,6); y=rnd(9.55,9.85)
        q=ZS+math.sqrt(max(0,R0**2-x*x)) if abs(x)<R0 else rnd(3.5,4.4)
        L=rnd(.08,.45)
        tube([(x,y,q+.05),(x+rnd(-.01,.01),y,q-L*.5),(x,y,q-L)],[rnd(.018,.045),.014,.002],clear,2)
    # floor: blocks of clear ice, snow swept to the sides
    fl=[icem('f%d'%i,c,.03,.07) for i,c in enumerate(('#6ca4bc','#80b4c8','#5c94b0'))]
    block(0,6.5,-.14,18,8,.1,snow,0)
    y=3.4; j=0
    while y<10.2:
        x=-7+(j%2)*.55
        while x<7: lumpy(block(x+.55,y+.4,-.075+rnd(-.004,.003),1.085,.785,.15,pick(fl),.02),.006,.3,3); x+=1.1
        y+=.8; j+=1
    for _ in range(90):
        x=rnd(1.9,6.5)*pick((-1,1)); y=rnd(7.5,9.9); inst(drift,(x,y,-.03),(0,0,rnd(0,6)),rnd(.08,.34))
    lamp('AREA',(0,3.5,4.4),150,'#d8ecff',(6,2),(0,10,1))
    lamp('AREA',(-3.2,8.0,3.2),45,'#a0e8e0',(1,1),(-2.2,10,1))
    lamp('AREA',(3.2,8.0,3.2),45,'#b8d0ff',(1,1),(2.2,10,1))
    return dict(bloom=.45,vignette=.22,limit=188)

# ---------------- place 8, Gale Rooftop ----------------
def rooftop():
    sky([(0,'#f8b078'),(.06,'#e08c80'),(.16,'#946c94'),(.4,'#4c5080'),(1,'#1c2448')],'#c87c80',1.0)
    AIR='#a47488'
    def facade(name,col,win,cell):
        s=Surface(name,.8,col=col)
        g=s.n('SeparateXYZ',{'Vector':s.pos()},out='X'); z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
        def band(v,p,lo,hi): f=s.n('Math',{0:v,1:p},operation='PINGPONG'); return s.math('MULTIPLY',s.span(f,p*lo,p*lo+.02),s.span(f,p*hi,p*hi+.02,1,0))
        w=s.math('MULTIPLY',band(g,cell,.3,.85),band(z,cell*1.25,.3,.8))
        lit=s.span(s.n('TexWhiteNoise',{'Vector':s.n('Math',{0:s.pos((1/(cell*2),)*3),1:(1,1,1)},operation='FLOOR') if False else s.n('VectorMath',{0:s.pos((1/(cell*2),1/(cell*2),1/(cell*2.5)))},operation='FLOOR')},out='Value'),.62,.64)
        s.col=s.mix(s.col,s.rgb('#1c2030'),w)
        s.put(s.p,'Emission Color',s.rgb(win)); s.put(s.p,'Emission Strength',s.math('MULTIPLY',s.math('MULTIPLY',w,lit),2.2,False)); return fog(s.done(),20,240,.72,AIR)
    fs=[facade('tw%d'%i,c,w,cl) for i,(c,w,cl) in enumerate((('#6c4c50','#ffc878',.9),('#4c4c68','#ffe0a8',.7),('#80605c','#ffb060',1.1),('#383c58','#c8e0ff',.8)))]
    roofm=fog(flat('rm','#2c2830',.9),20,240,.72,AIR)
    for y,n,h0,h1,w0 in ((38,46,-7,1.6,2.2),(62,60,-6,4.0,2.8),(95,70,-4,9,3.6),(150,80,0,20,5)):
        for i in range(n):
            x=-y*.75+1.5*y*(i+rnd(0,.8))/n; h=rnd(h0,h1)+(rnd(0,(h1-h0)*.7) if K.R.random()<.12 else 0); w=rnd(.55,1.25)*w0
            block(x,y+rnd(-6,6),(h-40)/2,w,w*.8,h+40,pick(fs),0)
            block(x+rnd(-.2,.2)*w,y,h+.3,w*.45,w*.4,.6,roofm,0)
            if K.R.random()<.2: rod([(x,y,h),(x,y,h+rnd(2,4))],.05,roofm,1)
    # ---- the roof
    gravel=mat('roofgravel','gravel_floor_02',1.3,'#c0ac98',.4,.95,.035,(.7,1),blotch=.6)
    block(0,6.6,-.12,20,7.4,.2,gravel,0)
    grit=[rock(flat('grit%d'%i,c,.85),1,.4,1,.6) for i,c in enumerate(('#8a7c70','#5c5450','#a89c8c'))]
    for _ in range(3500):
        y=rnd(4.6,9.8); inst(pick(grit),(rnd(-.6,.6)*y,y,-.015),(rnd(0,6),rnd(0,6),rnd(0,6)),rnd(.008,.022))
    brick=mat('parapet','brick_wall_02',1.5,'#c89484',.6,.8,.02,(.6,.9),blotch=.7,streak=.6,low=.7)
    cope=mat('cope','concrete_floor_worn_001',1.0,'#b8aca0',.3,.9,.01,(.6,.9),blotch=.7,crease=.8)
    block(0,10.12,.21,20,.3,.45,brick,.01)
    x=-8
    while x<8: lumpy(block(x+.6,10.08,.49,1.185,.46,.12,cope,.02),.008,.2,3); x+=1.2
    steel=mat('steel','green_metal_rust',1.1,'#8a9498',.3,.85,.006,(.35,.7),blotch=.6,streak=.8,low=.5)
    iron=flat('iron','#20242a',.45,.85,.4,7,.003)
    for x in np.arange(-6.6,6.8,1.1): rod([(x,10.05,.55),(x,10.05,1.0)],.022,iron)
    for z in (.78,1.0): rod([(-7,10.05,z),(7,10.05,z)],.02,iron)
    # ---- the water tank on its legs
    TX,TY,TR,Z0,Z1=.25,12.6,1.15,1.75,3.35
    staves=[mat('stave%d'%i,'weathered_planks',1.2,c,.6,b,.012,(.6,.9),(i*.6,i,0),blotch=.6,streak=.9,crease=.8) for i,(c,b) in enumerate((('#a8765a',.9),('#8c6450',.85),('#b4886a',.85),('#76584c',.9)))]
    for i in range(46):
        a=i*2*math.pi/46; block(TX+TR*math.cos(a),TY+TR*math.sin(a),(Z0+Z1)/2,.05,2*math.pi*TR/46-.012,Z1-Z0+rnd(-.02,.02),pick(staves),.01,(0,0,a))
    for z in (Z0+.12,Z0+.5,Z0+1.0,Z1-.12): lathe([(TR+.028,z-.028),(TR+.045,z),(TR+.028,z+.028)],iron,(TX,TY,0),64)
    lathe([(0,Z0),(TR,Z0)],staves[3],(TX,TY,0),48)
    tin=mat('tin','corrugated_iron_02',1.0,'#a06458',.4,.9,.012,(.35,.65),blotch=.6,streak=.7)
    lathe([(TR+.14,Z1-.02),(TR*.55,Z1+.33),(.1,Z1+.62),(.09,Z1+.72),(0,Z1+.78)],tin,(TX,TY,0),24)
    for i in range(24):
        a=i*math.pi/12; rod([(TX+(TR+.14)*math.cos(a),TY+(TR+.14)*math.sin(a),Z1),(TX+.1*math.cos(a),TY+.1*math.sin(a),Z1+.63)],.012,iron)
    legs=[(TX+sx*.82,TY+sy*.82) for sx in (-1,1) for sy in (-1,1)]
    for x,y in legs: block(x,y,Z0/2-.2,.1,.1,Z0+.4,steel,.008)
    block(TX,TY,Z0-.07,1.9,1.9,.1,steel,.01)
    for y in (TY-.82,TY+.82):
        for s_ in (-1,1): rod([(TX-.82*s_,y,0),(TX+.82*s_,y,Z0-.1)],.016,iron)
    for x in (TX+.5,TX+.72): rod([(x,TY-TR-.06,.0),(x,TY-TR-.06,Z1+.2)],.014,iron)
    for z in np.arange(.25,Z1,.27): rod([(TX+.5,TY-TR-.06,z),(TX+.72,TY-TR-.06,z)],.01,iron)
    block(0,12.6,-.35,5,4.4,.3,gravel,0)
    # ---- ducts, a unit, a vent
    def duct(pts,r):
        tube(pts,[r]*len(pts),steel,6)
        for p,q in zip(pts,pts[1:]):
            a,b=Vector(p),Vector(q); n=int((b-a).length/.45)
            for k in range(n+1):
                c=a.lerp(b,(k+.5)/(n+1)); d=(b-a).normalized()*.02; tube([tuple(c-d),tuple(c+d)],[r*1.07]*2,steel,6)
    duct([(-6,9.55,.3),(-3.4,9.55,.3),(-3.0,9.55,.34),(-2.85,9.55,.55),(-2.85,9.55,1.15),(-2.85,9.3,1.35),(-2.85,9.1,1.35)],.2)
    for x in (2.9,3.95):
        block(x,9.5,.42,.9,.55,.72,steel,.04); lathe([(0,0),(.27,0),(.29,.02),(.27,.03)],iron,(x,9.21,.45),32,(math.pi/2,0,0))
        for r in (.07,.13,.19,.25): rod([(x+r*math.cos(a),9.17,.45+r*math.sin(a)) for a in np.linspace(0,6.29,30)],.006,steel)
        for sx in (-.35,.35): block(x+sx,9.5,.03,.08,.5,.07,iron,.005)
    lathe([(.09,0),(.09,.75),(.2,.8),(.24,.86),(.2,.95),(0,1.0)],steel,(-1.9,9.7,0),24)
    for k in range(10):   # cloud torn by the wind
        y=rnd(16,34); z=rnd(1.0,4.5); x=rnd(-10,10); L=rnd(3,8)
        veil('wisp%d'%k,'#d8b0b4',.8,30,6,lambda u,v,x=x,y=y,z=z,L=L:(x+L*u,y,z+v*.35+u*.5+.12*nz(u*4,y)),lambda u,v:.28*math.sin(math.pi*u)**2*math.sin(math.pi*v)**2,1.6)
    leaf=leafmat('blown','#8a5a20','#c89434',.2,.6); V=[]; F=[]; blade(V,F,(0,0,0),(1,0,0),(0,0,1),.09,.05,.1,.3,5); lf=data(V,F,leaf)
    for _ in range(46): inst(lf,(rnd(-4.5,4.5),rnd(8,11),rnd(.8,4.2)) if K.R.random()<.4 else (rnd(-5,5),rnd(5,9.8),.01),(rnd(0,6),rnd(-.3,.3),rnd(0,6)),rnd(.7,1.2))
    sun(2.6,'#ff9c60',(-.75,.25,-.28),2)
    lamp('AREA',(0,3.0,5.0),140,'#b8b0d8',(6,2),(0,10,1))
    return dict(bloom=.55,vignette=.25,limit=188)

# ---------------- place 16, Ship Deck in a Storm ----------------
def deck():
    sky([(0,'#8ca0a8'),(.08,'#687c8c'),(.25,'#3c4c64'),(1,'#1c2436')],'#8c9cac',1.0)
    AIR='#748894'
    sea=Surface('sea',.14,col='#12343a',spec=.35)
    foamz=sea.n('SeparateXYZ',{'Vector':sea.pos()},out='Z')
    at=sea.n('Attribute',out='Fac',attribute_name='foam'); f=sea.math('MULTIPLY',at,sea.span(sea.noise(2.2,9,rough=.75),.42,.62))
    sea.col=sea.mix(sea.col,sea.rgb('#c4d4d4'),f); sea.rough=sea.math('ADD',sea.rough,sea.math('MULTIPLY',f,.6))
    sea.height.append((sea.noise(1.1,8,(1,1.8,1)),.16)); sea=fog(sea.done(),25,190,.75,AIR)
    def wave(x,y):
        z=0
        for ang,L,h,ph in ((1.9,19,1.0,0),(1.2,9,.45,2),(2.4,5.5,.22,4)):
            p=(x*math.cos(ang)+y*math.sin(ang))*6.283/L+ph+1.6*nz(x*.09,y*.09,ph)
            z+=h*((math.sin(p)+1)/2)**2.3*2
        return z-2.6+.3*nz(x*.35,y*.35)+.08*nz(x*1.4,y*1.4)
    def seamesh(y0,y1,x,step):
        o=ground(-x,x,y0,y1,step,wave,sea)
        fm=np.array([max(0,min(1,(v.co.z+1.3+.5*nz(v.co.x*.5,v.co.y*.5))*1.3)) for v in o.data.vertices],np.float32)
        o.data.attributes.new('foam','FLOAT','POINT').data.foreach_set('value',fm)
    seamesh(10.8,60,45,.28); seamesh(60,260,190,1.6)
    # ---- a lighthouse on its rock, far off, and its beam
    LX,LY=17,150
    rk=fog(flat('crag','#1c2024',.95,var=.5,scale=.3,bump=.3),25,190,.6,AIR)
    for dx,s in ((0,7),(-6,4),(5,3.4)): inst(rock(rk,1,.4,4,.8),(LX+dx,LY,-1.5),(0,0,rnd(0,6)),s)
    white=fog(flat('lhw','#e0dcd0',.7),25,190,.45,AIR); red=fog(flat('lhr','#9c2c24',.7),25,190,.45,AIR)
    z=3.6
    for k in range(5): lathe([(1.7-k*.17,z),(1.7-(k+1)*.17,z+1.9)],red if k%2 else white,(LX,LY,0),24); z+=1.9
    lathe([(1.15,z),(1.15,z+.3),(.7,z+.3)],rk,(LX,LY,0),24); lathe([(.65,z+.3),(.65,z+1.4)],emitter('#ffe8b0',14),(LX,LY,0),16); lathe([(.9,z+1.4),(0,z+2.4)],red,(LX,LY,0),24)
    hz=z+.85
    veil('beamL','#f8ecc0',1.0,60,8,lambda u,v:(LX-46*u,LY-3,hz+(v-.5)*(.6+9*u)+2.5*u),lambda u,v:.6*(1-u)**1.2*math.sin(math.pi*v)**2,.12)
    lamp('POINT',(LX,LY-2,hz),3000,'#ffe8b0',1)
    # ---- deck and bulwark
    pl=[mat('deck%d'%i,'weathered_planks',1.7,c,.45,b,.012,(.12,.45),(i*.9,i*.4,0),blotch=.7,crease=.9,reach=.04) for i,(c,b) in enumerate((('#b08c6c',.85),('#947458',.8),('#c09c7c',.8)))]
    block(0,6.8,-.1,16,7.4,.03,flat('seam','#141210',.3),0)
    planks(pl,-6.8,6.8,3.4,10.2,0,.17,True,.012)
    wood=mat('rail','rough_wood',1.0,'#b08058',.6,.85,.012,(.25,.6),blotch=.6,crease=.8)
    dark=mat('bulwark','weathered_planks',1.4,'#6c6058',.4,.9,.012,(.3,.6),blotch=.7,streak=.8,low=.6)
    for k in range(2): block(0,10.25,.09+k*.19,16,.12,.175,dark,.012)
    block(0,10.2,.44,16,.26,.08,wood,.02)
    for x in np.arange(-6.6,6.8,.55): lathe([(.055,.48),(.042,.53),(.065,.66),(.035,.86),(.05,.93),(.05,.97)],wood,(x,10.22,0),12)
    block(0,10.22,1.02,16,.2,.11,wood,.03)
    for x in np.arange(-5.5,6,2.75): block(x,10.2,.55,.16,.2,1.0,wood,.02)
    # ---- mast, yard, shrouds
    rope=mat('rope','hessian_230',.25,'#a89070',.5,.75,.004,(.7,1),blotch=.5); tar=flat('tar','#1c1814',.55,var=.4)
    mast=mat('mast','rough_wood',.9,'#9a6c48',.6,.8,.015,(.4,.75),blotch=.6,streak=.6)
    MX,MY=.15,11.1
    lathe([(.19,-.2),(.165,3),(.13,6)],mast,(MX,MY,0),28)
    for z in (.5,1.9,3.3): lathe([(.2 if z<1 else .18,z-.04),(.215 if z<1 else .195,z),(.2 if z<1 else .18,z+.04)],tar,(MX,MY,0),28)
    tube([(MX-2.6,MY-.14,3.52),(MX,MY-.2,3.6),(MX+2.6,MY-.14,3.52)],[.045,.09,.045],mast,4)
    tube([(MX-2.3+4.6*i/30,MY-.19,3.5+.07*math.sin(i*1.9)) for i in range(31)],[.09+.025*math.sin(i*2.3) for i in range(31)],mat('canvas','hessian_380',.5,'#c4b8a0',.3,1.2,.006,(.8,1),blotch=.6,streak=.6),5)
    for s_ in (-1,1):
        rod([(MX,MY,3.9),(MX+s_*2.6,MY-.14,3.52)],.012,tar)
        ends=[(MX+s_*x,10.22,1.05) for x in (2.3,2.75,3.2)]
        for e in ends: rod([e,(MX+s_*.14,MY,4.6)],.016,tar)
        for z in np.arange(1.35,4.4,.3):
            t=(z-1.05)/3.55; a=Vector(ends[0]).lerp(Vector((MX+s_*.14,MY,4.6)),t); b=Vector(ends[2]).lerp(Vector((MX+s_*.14,MY,4.6)),t)
            tube([tuple(a),tuple(a.lerp(b,.5)+Vector((0,0,-.03))),tuple(b)],[.008]*3,rope,0)
    def coil(x,y,r):
        pts=[((r-i*.0016)*math.cos(i*.35),(r-i*.0016)*math.sin(i*.35),.028+i*.0009) for i in range(130)]
        rod([(x+a,y+b,c) for a,b,c in pts],.028,rope,2)
    coil(-1.9,9.6,.33); coil(2.2,9.7,.3)
    iron=flat('iron','#22242a',.35,.85,.4,9)
    def barrel(x,y):
        lathe([(0,0),(.26,0)]+[(.26+.065*math.sin(math.pi*t),t*.8) for t in np.linspace(0,1,14)]+[(.23,.8),(.22,.77),(0,.77)],wood,(x,y,0),32)
        for z,r in ((.08,.287),(.25,.325),(.55,.325),(.72,.287)): lathe([(r,z-.022),(r+.012,z),(r,z+.022)],iron,(x,y,0),32)
    barrel(-3.2,9.7); barrel(3.3,9.65); barrel(3.85,9.8)
    ring=flat('buoy','#c8442c',.45,var=.3,scale=9,blotch=.4)
    for k in range(8):
        tube([(2.3+.3*math.cos(a),10.06,.62+.3*math.sin(a)) for a in np.linspace(k*.785,(k+1)*.785,8)],[.075]*8,ring if k%2 else flat('bw','#d8d4c8',.5,var=.3),5)
    lamp_=(MX-.45,MY-.3,2.6)
    rod([(MX,MY,2.95),(lamp_[0],lamp_[1],2.9),(lamp_[0],lamp_[1],2.78)],.014,iron)
    lathe([(0,0),(.08,0),(.11,.04),(.095,.24),(.06,.28),(0,.3)],emitter('#ffb454',4),(lamp_[0],lamp_[1],2.48),16)
    for a in range(6): rod([(lamp_[0]+.115*math.cos(a*1.047),lamp_[1]+.115*math.sin(a*1.047),2.48),(lamp_[0]+.1*math.cos(a*1.047),lamp_[1]+.1*math.sin(a*1.047),2.76)],.007,iron)
    lamp('POINT',(lamp_[0],lamp_[1]-.2,2.6),40,'#ffb060',.1)
    drop=rock(emitter('#d0dce0',.5),1,.2,1)
    for _ in range(1400):
        x=rnd(-7,7); inst(drop,(x,rnd(10.45,11.2),.1+abs(rnd(0,1))**2.2*1.5*max(0,.4+nz(x*.9,2))),(0,0,0),rnd(.004,.014))
    sun(1.4,'#c8d8f0',(-.4,.5,-.55),6)
    lamp('AREA',(0,3.0,5.0),420,'#c0d4e8',(7,2.5),(0,9.5,.3))
    lamp('AREA',(-5,8,3),50,'#ffc890',(1,1),(-2,10,.5))
    return dict(bloom=.55,vignette=.2,limit=188,gamma=.8)

# ---------------- place 19, Moon Base ----------------
def moon():
    bg=bpy.context.scene.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.0012,.0016,.004,1); bg.inputs[1].default_value=1
    star_field(1100,380,220,-5,150)
    craters=[(-3.6,12.5,1.3),(4.6,15,1.8),(.8,25,3.5),(-9,27,4),(11,33,5),(-2,45,7),(16,60,10),(-22,58,9),(3.2,8.7,.35),(-2.9,7.4,.28),(2.1,11,.5)]
    for _ in range(90):
        y=rnd(5,80); craters.append((rnd(-.6,.6)*y,y,rnd(.12,.45)*(1 if y<20 else 2.5)))
    def fz(x,y):
        z=.1*nz(x*.18,y*.18)+.03*nz(x*.9,y*.9)+.008*nz(x*5,y*5)
        for cx,cy,r in craters:
            d=math.hypot(x-cx,y-cy)/r
            if d<1.8: z+=r*.13*(math.exp(-((d-1)/.22)**2)*.8-(max(0,1-d*d))*1.3)
        return z
    def dust(name,size,b):
        s=Surface(name).scanned('moon_dusted_02',size,'#b4b2b0',.1,b,.02,(.85,1)); return s.done()
    near=dust('dust',2.2,1.5); far=dust('dust2',9,1.4)
    ground(-10,10,3,20,.06,fz,near); ground(-90,90,20,140,.6,fz,far)
    range_(150,-140,140,-2,13,35,dust('hills',14,1.3),5,1.4,1.0)
    rocks=[rock(mat('mr%d'%i,'moon_01',1.4,c,.1,1.2,.03,(.85,1)),1,.45,3,.7) for i,c in enumerate(('#b0aeac','#8c8a8a','#c4c2be','#9c9a98'))]
    for _ in range(900):
        y=4.6+rnd(0,1)**1.4*30; x=rnd(-.62,.62)*y; s=rnd(.012,.06) if K.R.random()<.96 else rnd(.1,.3)
        if abs(x)<1.8 and y<10: s=min(s,.04)
        inst(pick(rocks),(x,y,fz(x,y)+s*.2),(rnd(0,6),rnd(0,6),rnd(0,6)),s)
    # ---- the earth
    s=Surface('earth',.7,col='#10408c')
    land=s.span(s.noise(.11,9,rough=.68),.5,.53); c=s.mix(s.rgb('#10408c'),s.mix(s.rgb('#2c6438'),s.rgb('#8c7048'),s.span(s.noise(.23,6),.45,.6)),land)
    cloud=s.span(s.noise(.14,11,(1,1,2.4),(9,0,0),rough=.7),.48,.68); s.col=s.mix(c,s.rgb('#eef2f8'),cloud)
    s.put(s.p,'Emission Color',s.col); s.put(s.p,'Emission Strength',.12); earth=s.done()
    C=Vector((19,150,27.5)); R_=8.5
    e=lathe([(R_*math.sin(a),-R_*math.cos(a)) for a in np.linspace(0,math.pi,60)],earth,tuple(C),96,(.3,.35,0))
    veil('atmo','#4c94f0',1.0,120,6,lambda u,v:(C.x+R_*(.985+.08*v)*math.cos(6.283*u),C.y-.5,C.z+R_*(.985+.08*v)*math.sin(6.283*u)),lambda u,v:.55*(1-v)**2*min(1,v*8+.2)*max(.15,.6-.6*math.cos(6.283*u-.3)))
    # ---- habitat: a pressure dome with its airlock
    skin_=mat('hab','painted_concrete',2.0,'#d8d6d0',.1,1.25,.006,(.4,.65),blotch=.45,streak=.3,low=.5,crease=.7)
    metal=flat('alu','#a0a4a8',.3,.9,.35,6,.002); dk=flat('dk','#14161c',.4)
    win=emitter('#ffd8a0',3.0)
    X,Y,R1=-2.9,18,2.7
    lathe([(R1*math.cos(a),R1*.86*math.sin(a)) for a in np.linspace(0,1.45,24)]+[(0,R1*.86)],skin_,(X,Y,-.05),64)
    for a in (.02,.42,.82,1.18): lathe([(R1*math.cos(a)+.015,R1*.86*math.sin(a)-.035),(R1*math.cos(a)+.05,R1*.86*math.sin(a)),(R1*math.cos(a)+.015,R1*.86*math.sin(a)+.035)],metal,(X,Y,-.05),64)
    for k in range(14):
        b=k*math.pi/7; rod([(X+(R1*math.cos(a)+.012)*math.cos(b),Y+(R1*math.cos(a)+.012)*math.sin(b),R1*.86*math.sin(a)-.05) for a in np.linspace(0,1.45,14)],.022,metal)
    for b in (-2.15,-1.66,-1.17,-.68):
        a=.6; r=R1*math.cos(a)+.01
        o=block(X+r*math.cos(b),Y+r*math.sin(b),R1*.86*math.sin(a),.12,.55,.34,metal,.08,(0,-.55,b))
        block(X+(r+.05)*math.cos(b),Y+(r+.05)*math.sin(b),R1*.86*math.sin(a)+.03,.05,.42,.23,win,.06,(0,-.55,b))
    tube([(X+1.7,Y-1.6,.62),(X+3.1,Y-2.6,.62)],[.72,.72],skin_,8)
    for t in (.05,.5,1.0):
        c=Vector((X+1.7,Y-1.6,.62)).lerp(Vector((X+3.1,Y-2.6,.62)),t); d=Vector((1.4,-1,0)).normalized()*.05; tube([tuple(c-d),tuple(c+d)],[.77,.77],metal,8)
    o=lathe([(0,0),(.5,0),(.52,.05),(.44,.07),(0,.07)],metal,(X+3.13,Y-2.62,.66),40); o.rotation_euler=(math.pi/2,0,.95)
    lamp('POINT',(X+3.5,Y-3.0,1.5),25,'#ffd8a0',.1)
    # ---- the lander
    foil=Surface('foil',.28,1,'#c89430'); foil.col=foil.mix(foil.col,foil.rgb('#7c5418'),foil.span(foil.noise(4,6),.42,.62)); foil.height.append((foil.n('TexVoronoi',{'Vector':foil.pos(),'Scale':7},out='Distance'),.05)); foil=foil.done()
    LX,LY=3.3,16.5
    lathe([(0,.75),(.75,.75),(1.05,1.0),(1.05,1.5),(.8,1.68),(0,1.68)],foil,(LX,LY,0),8,(0,0,.39))
    lathe([(0,1.68),(.72,1.68),(.82,1.9),(.78,2.35),(.45,2.75),(0,2.8)],skin_,(LX,LY,0),10,(0,0,.3))
    for dx,dz in ((-.28,2.2),(.3,2.2)): block(LX+dx,LY-.76,dz,.26,.1,.22,dk,.04,(-.12,0,0))
    lathe([(.3,.75),(.42,.42),(.4,.4),(.27,.7)],dk,(LX,LY,0),24)
    for a in (.78,2.36,3.93,5.5):
        c,s_=math.cos(a),math.sin(a); foot=(LX+1.75*c,LY+1.75*s_,.08)
        rod([(LX+.95*c,LY+.95*s_,1.35),foot],.05,metal); rod([(LX+.8*c,LY+.8*s_,.8),(LX+1.45*c,LY+1.45*s_,.5)],.032,metal)
        lathe([(0,0),(.26,0),(.2,.06),(0,.09)],foil,(foot[0],foot[1],fz(foot[0],foot[1])),20)
    rod([(LX,LY,2.8),(LX+.1,LY,3.45)],.014,metal); o=lathe([(0,0),(.2,.03),(.34,.11),(.32,.12),(.19,.05),(0,.02)],skin_,(LX+.1,LY,3.45),32,(1.1,.3,0))
    # solar panels on a mast
    cell=Surface('cells',.12,.3,'#101c44',coat=.5).done()
    for k in range(2):
        cx=-7.2+k*1.9; rod([(cx,22,0),(cx,22,1.7)],.05,metal)
        block(cx,22,1.9,1.7,.06,1.1,cell,.01,(-.5,0,0))
        for t in np.linspace(-.85,.85,6): rod([(cx+t,21.7,1.42),(cx+t,22.27,2.39)],.008,metal)
    sun(4.6,'#fff4e8',(-.72,.28,-.5),.6)
    lamp('AREA',(3,4,4),90,'#8cacf0',(4,2),(0,12,0))
    lamp('AREA',(-4.6,13.5,2.6),130,'#c8d4f0',(2,1.5),(-2.4,17.5,.8))
    return dict(bloom=.4,vignette=.2,limit=188)

# ---------------- place 37, Tropical Conservatory ----------------
def toucan(loc,s):
    black=A.mottled('tb',('#0a0a0e','#181a22'),20,.45,.004,90); white=flat('tw','#f0e8d0',.6,var=.2,scale=20); red=flat('tr','#b82818',.5,var=.3)
    bill=Surface('bill',.25,col='#e8b020',coat=.3); x=bill.n('SeparateXYZ',{'Vector':bill.n('NewGeometry',out='Position')},out='X')
    bill.col=bill.mix(bill.rgb('#58981c'),bill.rgb('#f0b014'),bill.span(x,loc[0]+.14*s,loc[0]+.3*s)); bill.col=bill.mix(bill.col,bill.rgb('#e85010'),bill.span(x,loc[0]+.33*s,loc[0]+.46*s))
    bill.col=bill.mix(bill.col,bill.rgb('#90200c'),bill.span(x,loc[0]+.46*s,loc[0]+.52*s)); bill=bill.done()
    def grown(parts,m,relief=.008):
        S=A.Soup(); parts(S); A.skin(S,m,.008,3,relief,.02,loc,(0,0,0),s)
    def plain(parts,m):
        S=A.Soup(); parts(S); o=S.make([m]); o.location=loc; o.scale=(s,s,s); o.data.shade_smooth()
    def body(S):
        A.tube(S,[(-.17,0,-.1),(-.08,0,.02),(.0,0,.13),(.05,0,.22),(.08,0,.29)],[.06,.13,.13,.09,.075],14); A.ball(S,(.09,0,.31),(.085,.075,.075),12)
        for y in (-.1,.1): A.tube(S,[(.02,y,.14),(-.1,y*1.1,.02),(-.26,y*.6,-.14)],[.06,.055,.006],10)
        A.tube(S,[(-.15,0,-.09),(-.27,0,-.24),(-.36,0,-.4)],[.055,.045,.016],8)
    grown(body,black,.012)
    grown(lambda S:(A.ball(S,(.11,-.03,.25),(.068,.07,.09),12),),white)
    grown(lambda S:(A.ball(S,(-.12,-.045,-.1),(.05,.05,.05),8),),red)
    plain(lambda S:A.tube(S,[(.14,-.01,.325),(.24,-.012,.34),(.34,-.012,.325),(.44,-.012,.285),(.5,-.012,.24)],[.052,.058,.048,.03,.006],14),bill)
    plain(lambda S:A.tube(S,[(.15,-.01,.285),(.28,-.012,.28),(.4,-.012,.255),(.48,-.012,.225)],[.028,.026,.018,.004],10),flat('lower','#1c3020',.3))
    plain(lambda S:A.ball(S,(.115,-.07,.335),(.022,.012,.022),10),flat('ring','#48a0c8',.4))
    plain(lambda S:A.ball(S,(.118,-.081,.335),.011,8),flat('eye','#050505',.1))
    plain(lambda S:[A.tube(S,[(x,0,.02),(x+.005,-.05,-.085),(x+.02,-.01,-.13)],[.016,.012,.01],8) for x in (-.02,.06)],flat('feet','#586878',.5))
def conservatory():
    sky([(0,'#b8d0b0'),(.15,'#d8e8d8'),(.5,'#a8c8e0'),(1,'#7ca0d0')],'#f0f4ec',1.0)
    AIR='#a8c0a8'
    far=[fog(leafmat('far%d'%i,a,b,.4,.6),12,30,.65,AIR) for i,(a,b) in enumerate((('#244018','#4c7030'),('#355220','#688840')))]
    fs=[E.sprig(far[i%2],34,.5,.2,.5,.4) for i in range(5)]
    for _ in range(500): inst(pick(fs),(rnd(-14,14),rnd(17,22),abs(rnd(0,1))**1.7*4.0),(rnd(-.6,.6),rnd(-.6,.6),rnd(0,6)),rnd(.8,1.6))
    # ---- iron and glass
    iron=flat('paint','#d8dcd0',.4,.2,.25,6,.002,blotch=.6,streak=.7,crease=.8)
    Y=12.6
    for x in np.arange(-7,7.1,.8): rod([(x,Y,.6),(x,Y,3.7)],.026,iron)
    for x in (-4.0,-2.4,2.4,4.0): rod([(x,Y-.05,0),(x,Y-.05,3.7)],.07,iron)
    for z in (1.55,2.65,3.7): rod([(-7,Y,z),(7,Y,z)],.032 if z<3 else .07,iron)
    def arc_(cx,r,z,sq=1,t=.05): rod([(cx+r*math.cos(a),Y,z+r*sq*math.sin(a)) for a in np.linspace(0,math.pi,48)],t,iron)
    arc_(0,2.4,3.7,.75,.075); arc_(0,1.6,3.7,.75,.03)
    for a in np.linspace(.25,2.9,11): rod([(0,Y,3.7),(2.4*math.cos(a),Y,3.7+1.8*math.sin(a))],.022,iron)
    for cx in (-4.8,4.8): arc_(cx,2.4,3.7,.6,.06); arc_(cx,1.5,3.7,.6,.03)
    for x in np.arange(-6.6,7,1.6): rod([(x,Y,3.7),(x*.82,9.4,5.3)],.035,iron)
    glass=Surface('glass',.02,col='#c8e0d8'); glass.put(glass.p,'Alpha',glass.span(glass.noise(1.3,8,(1,1,.4)),.45,.75,.03,.3)); glass=glass.done()
    mesh([(-8,Y+.02,.6),(8,Y+.02,.6),(8,Y+.02,5.6),(-8,Y+.02,5.6)],[(0,1,2,3)],glass).visible_shadow=False
    brick=mat('dwarf','brick_wall_02',1.3,'#c48c74',.6,.85,.02,(.55,.85),blotch=.7,crease=.8,low=.7)
    cope=mat('stone','rock_surface',.9,'#c4bcac',.25,.95,.01,(.5,.8),blotch=.6,crease=.8)
    block(0,Y+.02,.3,16,.24,.6,brick,.01); block(0,Y-.02,.63,16,.34,.08,cope,.02)
    # ---- beds of plants
    soil=flat('soil','#241a10',.95,var=.6,scale=9,bump=.03)
    block(0,11.4,.14,16,2.2,.3,soil,.02)
    block(0,10.22,.22,16,.2,.44,brick,.01)
    x=-8
    while x<8: lumpy(block(x+.45,10.2,.47,.885,.3,.09,cope,.02),.006,.2,3); x+=.9
    lv=[leafmat('l%d'%i,a,b,.35,.3) for i,(a,b) in enumerate((('#163c14','#3c7c24'),('#2c5418','#80ac30'),('#0c3018','#24643c'),('#38600c','#a0b838')))]
    rib=flat('stalk','#4c6420',.6)
    def bigleaf(m,L,w,split=False):
        V=[]; F=[]
        if split:
            for i in range(9):
                t=.06+i*.1
                for s_ in (-1,1): blade(V,F,(L*t,0,-.1*L*t*t),(.55,s_,0),(0,0,1),w*.62*math.sin(math.pi*min(.95,t+.08)),L*.115,.3,.15,6,.55)
            blade(V,F,(L*.82,0,-.07*L),(1,0,-.2),(0,0,1),L*.24,w*.3,.3,.2,6)
        else: blade(V,F,(0,0,0),(1,0,0),(0,0,1),L,w,.25,.3,12,.75)
        return data(V,F,m)
    big=[bigleaf(lv[0],.62,.5,True),bigleaf(lv[2],.55,.44,True),bigleaf(lv[1],.9,.3),bigleaf(lv[0],.75,.26),bigleaf(lv[3],.5,.2)]
    def plant(x,y,z,n,me,L,rise=(.2,1.3)):
        for k in range(n):
            a=rnd(0,6.28); up=rnd(*rise); d=Vector((math.cos(a),math.sin(a)*.6,up)).normalized(); r=rnd(.25,.9)*L
            tip=Vector((x,y,z))+d*r; tube([(x,y,z),tuple(Vector((x,y,z)).lerp(tip,.5)+Vector((0,0,.08))),tuple(tip)],[.016,.011,.007],rib,1)
            inst(me,tip,(rnd(-.5,.5),rnd(-.1,.6),a),rnd(.7,1.15))
    for x in np.arange(-6.6,6.7,.62):
        xx=x+rnd(-.2,.2); h=(1.5 if abs(xx)>2.3 else .7)
        plant(xx,rnd(11.3,12.2),.3,int(rnd(10,16)),pick(big[:4]),h*rnd(.7,1.2))
    for x in np.arange(-6.4,6.5,.34): plant(x+rnd(-.1,.1),rnd(10.5,10.9),.28,9,big[4],.45,(.1,.9))
    bloom=[rock(flat('fl%d'%i,c,.5),1,.3,1) for i,c in enumerate(('#e8487c','#f07820','#d8d048','#b83cc0'))]
    for _ in range(16):
        x=rnd(-6,6); y=rnd(10.35,10.9); z=rnd(.55,.95); m=pick(bloom)
        for k in range(14): inst(m,(x+rnd(-.14,.14),y+rnd(-.08,.08),z+rnd(-.1,.1)),(rnd(0,6),rnd(0,6),0),rnd(.018,.035))
    trunk=mat('ptrunk','palm_tree_bark',.6,'#a89478',.5,.85,.02,(.75,1),crease=.8)
    for x,h in ((-3.5,3.4),(3.7,3.8),(-5.6,2.8),(5.8,3.0)):
        tube([(x,11.9,0),(x+rnd(-.2,.2),11.9,h*.5),(x+rnd(-.2,.2),11.9,h)],[.12,.09,.07],trunk,4)
        for k in range(11):
            a=k*.57+rnd(-.2,.2); out=Vector((math.cos(a),math.sin(a)*.6,0)); b=Vector((x,11.9,h)); L=rnd(1.1,1.6)
            f=lambda t:b+out*(L*t)+Vector((0,0,L*(.9*t-1.0*t*t)))
            tube([tuple(f(t)) for t in np.linspace(0,1,8)],list(np.linspace(.02,.004,8)),rib,1)
            V=[]; F=[]
            for t in np.linspace(.12,.98,20):
                for s_ in (-1,1): blade(V,F,f(t),out.cross(Vector((0,0,1)))*s_+out*.7,(0,0,1),.38*(1-t*.5),.045,.5,.25,5,.6)
            K.link(D.objects.new('pf',data(V,F,pick(lv[:2]))))
    # ---- the toucan on his bough
    bark=mat('bough','bark_brown_02',.4,'#a89070',.6,.85,.015,(.7,1),crease=.8)
    TX,TY,TZ=-.15,10.0,1.72
    tube([(-3.65,11.35,.25),(-3.35,11.1,.95),(-2.7,10.7,1.42),(-2.0,10.4,1.62),(-.8,10.05,1.55),(TX-.05,TY,TZ-.18),(TX+.55,TY,TZ-.2),(TX+1.15,TY,TZ-.02)],[.14,.12,.105,.09,.065,.052,.04,.012],bark,5)
    for a,b in (((-2.0,10.4,1.62),(-2.3,10.3,2.3)),((TX+.75,10.1,TZ-.14),(TX+1.0,10.2,TZ+.3))):
        tube([a,b],[.035,.008],bark,3)
        for _ in range(8): inst(big[4],Vector(b)+Vector((rnd(-.15,.15),rnd(-.1,.1),rnd(-.1,.1))),(rnd(-.6,.6),rnd(-.4,.8),rnd(0,6)),rnd(.4,.7))
    toucan((TX,TY-.05,TZ),1.45)
    for x,y,z in ((-3.2,9.8,4.3),(3.0,9.9,4.5),(-5,10,3.8),(5,9.8,4.0),(1.4,10.6,4.8)):   # creepers hanging
        for _ in range(3):
            xx=x+rnd(-.5,.5); L=rnd(.6,1.6); pts=[(xx+.08*math.sin(i*.8),y,z-L*i/10) for i in range(11)]
            tube(pts,[.008]*11,rib,0)
            for p in pts: inst(big[4],p,(rnd(-.6,.6),rnd(.2,1.2),rnd(0,6)),rnd(.25,.45))
    # ---- wet quarry tiles
    tl=[mat('qt%d'%i,'brown_floor_tiles',1.6,c,.5,b,.006,(.15,.5),(i,i*2,0),blotch=.6,crease=.8) for i,(c,b) in enumerate((('#d09c80',.95),('#c08c70',.9),('#d8ac8c',.9)))]
    block(0,6.5,-.09,18,8,.1,flat('grout','#3c3428',.6),0)
    y=3.4; j=0
    while y<10.1:
        x=-7+(j%2)*.21
        while x<7: block(x+.21,y+.21,-.045+rnd(-.003,.002),.405,.405,.09,pick(tl),.01); x+=.42
        y+=.42; j+=1
    fall=leafmat('fallen','#3c5414','#a89028',.2,.5); fm=bigleaf(fall,.16,.09)
    for _ in range(36):
        x=rnd(-5,5); inst(fm,(x,rnd(5.5,10),.012),(0,0,rnd(0,6)),rnd(.6,1.1))
    sun(3.2,'#fff0d0',(-.5,-.15,-.75),2)
    lamp('AREA',(0,4.0,5.0),120,'#e8f0e0',(7,2.5),(0,11,1))
    lamp('AREA',(-1.6,8.4,2.8),25,'#fff0d8',(.8,.8),(TX,TY,TZ+.1))
    for x in (-4,0,4): lamp('AREA',(x,12.3,4.6),60,'#f0ffe8',(2,.5),(x,11,.5))
    return dict(bloom=.45,vignette=.25,limit=188)

# ---------------- place 40, Bamboo Stilt House ----------------
def stilts():
    sky([(0,'#f4c898'),(.07,'#e8b4a4'),(.2,'#94a8c8'),(.7,'#44689c')],'#fcd8b8',.9)
    AIR='#c0b4b8'
    lag=water('lag','#46c8b4','#106884',11,70)
    mesh([(-500,9.9,-.75),(500,9.9,-.75),(500,600,-.75),(-500,600,-.75)],[(0,1,2,3)],lag)
    bed=flat('seabed','#8ab4a0',.9,var=.5,scale=1.2)
    isl=fog(flat('isle','#24402c',.95,var=.6,scale=.05,bump=.8),40,520,.68,AIR)
    range_(330,30,190,-2,36,40,isl,31,1.8,1.3); range_(400,-200,-70,-2,24,40,isl,47,2.2,1.3)
    needle=leafmat('cl','#2e441c','#6a7c34',.35,.4); rib=flat('rib','#6a6a30',.6); nut=flat('nut','#5a5420',.5)
    trunk=mat('ct','palm_tree_bark',.7,'#9a8a74',.45,.8,.02,(.75,1),crease=.8)
    sand=flat('motu','#e8d4ac',.95,var=.3,scale=.5)
    for cx,cy,w,n in ((-17,60,7,6),(21,80,9,7)):
        inst(rock(sand,1,.2,4),(cx,cy,-1.0),(0,0,0),(w,4,1.0))
        for _ in range(n):
            x=cx+rnd(-w,w)*.7; E.coco((x,cy,-.2),(x+rnd(-1.6,1.6),cy,rnd(3.2,5.5)),(rnd(-.6,.6),0,0),trunk,needle,rib,nut,1.1,11)
    # ---- houses on stilts
    wood=mat('house','weathered_brown_planks',1.3,'#c0966c',.7,.95,.01,(.55,.85),blotch=.6,streak=.7,low=.3)
    post_=mat('post','rough_wood',.9,'#8a6444',.6,.75,.015,(.6,.9),blotch=.7,crease=.8)
    under=mat('under','thatch_roof_angled',1.3,'#8a7048',.7,.6,.03,(.8,1),crease=.6)
    st=[leafmat('th%d'%i,a,b,.1,.7) for i,(a,b) in enumerate((('#6a5432','#c0a468'),('#40301c','#80683c'),('#806c44','#d4bc84')))]
    def house(cx,cy,w,d,floor,rows,per):
        x0,x1=cx-w/2,cx+w/2; eave=floor+1.35; ridge=eave+w*.42
        for x in np.linspace(x0+.12,x1-.12,4):
            for y in (cy-d/2+.12,cy+d/2-.12): rod([(x,y,-1.6),(x+rnd(-.04,.04),y,floor)],.085,post_)
        for x in np.linspace(x0+.12,x1-.55,3): rod([(x,cy-d/2+.12,-.6),(x+w/3-.2,cy-d/2+.12,floor-.1)],.035,post_)
        block(cx,cy,floor,w+.7,d+.9,.12,wood,.02)
        x=x0
        while x<x1-.01:
            hole=(cx-.45<x<cx+.3) or (x0+.35<x<x0+1.0) or (x1-1.05<x<x1-.4)
            for za,zb in (((floor,floor+.35),(floor+1.15,eave)) if hole and not cx-.45<x<cx+.3 else (((floor+1.2,eave),) if hole else ((floor,eave),))):
                block(x+.065,cy-d/2+.3,(za+zb)/2,.122,.05,zb-za,wood,.008)
            x+=.13
        block(cx,cy+.2,(floor+eave)/2,w-.1,.05,eave-floor,flat('in%d'%int(cx*10),'#181008',.9),0)
        for x in (x0,cx-.48,cx+.36,x1): rod([(x,cy-d/2+.27,floor),(x,cy-d/2+.27,eave)],.055,post_)
        for z in (floor+.42,floor+.8):
            rod([(x0-.3,cy-d/2-.4,z),(cx-.55,cy-d/2-.4,z)],.032,post_); rod([(cx+.45,cy-d/2-.4,z),(x1+.3,cy-d/2-.4,z)],.032,post_)
        for x in np.arange(x0-.3,x1+.31,.42):
            if not cx-.6<x<cx+.5: rod([(x,cy-d/2-.4,floor),(x,cy-d/2-.4,floor+.83)],.026,post_)
        front,back=cy-d/2-.45,cy+d/2+.3
        E.thatch((x0-.45,front,eave-.05),(x1+.45,front,eave-.05),(x0+.35,cy,ridge),(x1-.35,cy,ridge),under,st,rows,per)
        E.thatch((x0-.45,back,eave-.05),(x1+.45,back,eave-.05),(x0+.35,cy,ridge),(x1-.35,cy,ridge),under,st,6,per//2)
        for s_,xa,xb in ((-1,x0-.45,x0+.35),(1,x1+.45,x1-.35)): mesh([(xa,front,eave-.07),(xb,cy,ridge-.02),(xa,back,eave-.07)],[(0,1,2)],under)
        tube([(x0+.3,cy,ridge+.05),(cx,cy,ridge+.02),(x1-.3,cy,ridge+.05)],[.09,.09,.09],st[1],3)
        lamp('POINT',(cx,cy-d/2+.05,floor+.9),14,'#ffb870',.1)
    house(-.75,17,3.7,2.8,.1,15,30)
    house(8.4,27,3.4,2.6,.1,10,22)
    house(-11,33,3.4,2.6,.1,9,20)
    # a plank walk out to the near house
    for k in range(24):
        y=10.35+k*.215; block(.85-.03*k*.9+.02*nz(k,1),y,-.14+min(0,0),.9,.2,.05,wood,.008,(0,0,rnd(-.04,.04)))
    for k in range(6):
        for s_ in (-.42,.42): rod([(.85-.108*k+s_,10.6+k*1.0,-1.4),(.85-.108*k+s_,10.6+k*1.0,-.17)],.055,post_)
    # ---- the deck we stand on
    pl=[mat('dk%d'%i,'weathered_brown_planks',1.7,c,.5,b,.01,(.45,.8),(i*.8,i*.3,0),blotch=.6,crease=.8) for i,(c,b) in enumerate((('#d8b490',1.15),('#c4a07c',1.1),('#e4c4a0',1.05)))]
    planks(pl,-6.8,6.8,3.4,10.1,0,.2)
    block(0,10.12,-.12,14,.14,.22,post_,.02)
    cord=flat('cord','#b89868',.85,var=.5,scale=40)
    for x in (-5.4,-4.0,-2.6,2.6,4.0,5.4):
        lathe([(0,-.9),(.095,-.9),(.09,.72),(.06,.76),(0,.77)],post_,(x,10.05,0),18)
        for k in range(5): lathe([(.092,.56+k*.022),(.104,.567+k*.022),(.092,.578+k*.022)],cord,(x,10.05,0),18)
    for x0,x1 in ((-5.4,-4.0),(-4.0,-2.6),(2.6,4.0),(4.0,5.4)):
        tube([(x0+(x1-x0)*t,10.02,.62-.14*math.sin(math.pi*t)) for t in np.linspace(0,1,16)],[.022]*16,cord,3)
    E.coco((-4.9,10.9,-1.0),(-3.3,11.2,4.0),(-.6,0,0),trunk,needle,rib,nut,.95)
    sun(3.4,'#ffc48c',(-.65,.25,-.33),2.5)
    lamp('AREA',(.5,2.5,5.5),140,'#b8c8e8',(7,2.5),(0,11,.5))
    return dict(bloom=.4,vignette=.2,limit=188,gamma=.88)

PLACES={14:(icecave,.1),5:(alpine,.2),6:(chamber,.25),8:(rooftop,.15),16:(deck,.35),19:(moon,0),37:(conservatory,.1),40:(stilts,.15)}
K.PLACES.update(PLACES)

if __name__=='__main__':
    import argparse, time
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=PLACES); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=3); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 40),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
