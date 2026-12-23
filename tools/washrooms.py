"""Render the other men's rooms (art/scenes/wc-3.webp .. wc-13.webp) with Blender (`bpy`) / Cycles.

    python tools/washrooms.py LOOK                      final, written to art/scenes/wc-LOOK.webp
    python tools/washrooms.py LOOK --preview OUTDIR     small and quick, plus a composed view
    python tools/washrooms.py LOOK --compose OUTDIR     full size, plus a composed view

Each sheet is laid out like art/wc-room0.webp (wall, pier, floor, ceil where PICTURES of
src/restroomart.js looks for them) and shot with the camera of tools/restroom.py. The door keeps the
place, size and hinge of DOOR in src/bossroom.js; only its style changes. One process, one look.
"""
import sys, os, math, random, tempfile, shutil
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
_argv=sys.argv; sys.argv=['restroom','.','none']; import restroom; sys.argv=_argv
from restroom import DEPTH, H, SIDE
import scenes as S
from scenes import M, glow, wood, picture, noisy, rgb, lin, mesh, boxes, lathe, cyl, path, disc, ring, poly, lump, soft, lamp, kit_tiles
from blender_kit import reset, box, ball, light, shoot, D, bpy, DIST, EYE
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ART=os.path.join(HERE,'..','art'); OUTDIR=os.path.join(ART,'scenes')
YB=DEPTH; W=9; FRONT=YB-.075  # the door leaf's face
R=random.Random(1)
# The light that settles the fixtures (rendered once, in neutral light) into each room.
TONES={3:'#3a22082e',4:None,5:'#3c0c5c48',6:None,7:'#2838102c',8:'#14280c30',9:'#48200840',10:'#32200a28',11:'#46180430',12:'#0828542c',13:'#44180a34'}

# ---------------- painted surfaces ----------------
def canvas(w,h,c): return Image.new('RGB',(w,h),c)
def grain(im,amt=.2,k=12,seed=2):
    a=np.array(im,float); return a*(1-amt/2+amt*noisy(a.shape[0],a.shape[1],k,seed))[:,:,None]
def marble(base,vein,seed,n=768):
    u=np.linspace(0,1,n); X_,Y=np.meshgrid(u,u)
    t=noisy(n,n,4,seed); s=noisy(n,n,9,seed+1)
    v=np.abs(np.sin((X_*2.2+Y*1.4+t*3.2)*math.pi)); v2=np.abs(np.sin((X_*-1.1+Y*3+s*4)*math.pi))
    a=rgb(base)*(.82+.36*noisy(n,n,6,seed+2))[:,:,None]
    for val,wd,k in((v,.09,.85),(v2,.05,.55)): m=np.clip(1-val/wd,0,1)[:,:,None]*k; a=a*(1-m)+rgb(vein)*m
    return a
def grid(a,nx,ny,joint,px=3):
    """Cut a painted sheet into slabs."""
    h,w=a.shape[:2]
    for i in range(nx): x=i*w//nx; a[:,x:x+px]=rgb(joint)
    for i in range(ny): y=i*h//ny; a[y:y+px]=rgb(joint)
    return a

# ---------------- shared pieces ----------------
def slab(x0,x1,z0,z1,m,y=YB,t=.05):
    """A layer on the back wall whose face stands t/2 proud of y."""
    return box((x0+x1)/2,y,(z0+z1)/2,x1-x0,t,z1-z0,m,0)
def rail(z,m,h=.05,d=.06): box(0,YB-.02-d/2,z,2*W,d,h,m,.012)
def floor(m): box(0,-1.5,-.05,2*W,6,.1,m,0)
def ceil(m): box(0,-2.5,H+.05,2*W,7.2,.1,m,0)
def figure(z,plate,ink,w=.17,h=.22,y=FRONT-.02):
    box(0,y,z,w,.012,h,plate,.01); ball(0,y-.012,z+.065,.022,.008,.022,ink)
    box(0,y-.012,z,.062,.01,.08,ink,.012); [box(.016*k,y-.012,z-.068,.022,.01,.072,ink,.006) for k in(-1,1)]
def lever(m,x=.37,z=1.05):
    box(x,FRONT-.012,z,.05,.022,.22,m,.01); path([(x,FRONT-.02,z+.03),(x,FRONT-.075,z+.03),(x-.13,FRONT-.075,z+.03)],.014,m)
def leaf(m): return box(0,YB-.045,1.06,.92,.06,2.12,m,.006)
def frame(m,d=.1,w=.07):
    for x in(-.46-w/2,.46+w/2): box(x,YB-.02-d/2,(2.12+w)/2,w,d,2.12+w,m,.015)
    box(0,YB-.02-d/2,2.12+w/2,.92,d,w,m,.015)
def panel(x,z,w,h,m,inner=None):
    box(x,FRONT-.008,z,w,.02,h,m,.01); box(x,FRONT-.018,z,w-.09,.016,h-.09,inner or m,.008)
def plinth_door(m): box(0,FRONT-.006,.12,.88,.014,.2,m,.004)
def clock(x,z,rim,face,ink,r=.14):
    disc(x,YB-.085,z,r+.022,.06,rim,48,.012); disc(x,YB-.095,z,r,.02,face,48)
    for i in range(12): a=i*math.pi/6; box(x+r*.82*math.sin(a),YB-.1,z+r*.82*math.cos(a),.012,.006,.012,ink,0)
    cyl((x,YB-.105,z),(x-r*.42,YB-.105,z+r*.4),.008,ink); cyl((x,YB-.105,z),(x+r*.25,YB-.105,z+r*.68),.005,ink)
def strip(x0,x1,z,c,s=6,y=YB-.04,t=.025): box((x0+x1)/2,y,z,x1-x0,.02,t,glow(c,s),.004)
def ceiling_lamps(L,m,y=(.05,-2.4),size=(1.1,.36),s=2.6,rim=None):
    for i in range(-4,4):
        for yy in y:
            x=1.05+2.1*i; box(x,yy,H-.005,size[0],size[1],.03,rim or M('#8a8e94',.3,1),.004); box(x,yy,H-.016,size[0]-.08,size[1]-.07,.03,glow(L,s),0)
def bin_(x,m,lid,r=.15,h=.55):
    lathe([(r*.92,0),(r,.03),(r,h),(r*.95,h+.02)],m,(x,YB-.22,0),32); lathe([(r*1.04,h),(r*1.04,h+.05),(r*.4,h+.1),(0,h+.1)],lid,(x,YB-.22,0),32)
def dispenser(x,z,body,slot,paper=True):
    box(x,YB-.1,z,.28,.16,.32,body,.04); box(x,YB-.19,z-.08,.16,.012,.03,slot,.004)
    if paper: box(x,YB-.17,z-.2,.14,.008,.1,M('#cfd0cc',.9),0)

# ---------------- the looks ----------------
# Each builds the room and returns (pier front, pier side, pier trim, settings).
def hotel():
    wallm=picture(grid(marble('#9a8672','#e0d4c0',11),1,2,'#5a4a38'),'xz',-.6,.1,1.2,2.3,.12,coat=.5)
    brass=M('#c8963c',.2,1); black=picture(marble('#1c2a26','#8a9a80',5),'xz',0,0,1.2,1.2,.08,coat=.6)
    walnut=wood('#2a0e04','#6e3014',.2,'z',.6); walnut2=wood('#3a1606','#8a4420',.2,'z',.6); towel=M('#d0c8b8',.9,sheen=.6)
    box(0,YB+.05,1.4,2*W,.1,2.8,wallm,0); slab(-W,W,0,.22,black,YB-.02); rail(.23,brass,.02)
    rail(2.34,brass,.035); slab(-W,W,2.36,2.8,M('#4a1a22',.75,var=.15,scale=9),YB-.02); rail(2.62,brass,.015)
    for x in(-2.7,-1.5,1.5,2.7): box(x,YB-.012,1.29,.025,.03,2.08,brass,.006)
    frame(brass,.12,.085); leaf(walnut)
    for z,h in((1.62,.76),(.64,.84)): panel(0,z,.68,h,brass if False else walnut,walnut2)
    for z,h in((1.62,.76),(.64,.84)):
        for x in(-.29,.29): box(x,FRONT-.022,z,.008,.008,h-.12,brass,.002)
    figure(1.72,brass,M('#1c1008',.4)); lever(brass)
    for x in(-1.02,1.02):
        box(x,YB-.05,1.62,.1,.05,.3,brass,.015)
        for k in(-1,1):
            path([(x,YB-.08,1.58),(x+.11*k,YB-.16,1.62),(x+.13*k,YB-.16,1.74)],.012,brass)
            lathe([(.042,0),(.07,.13),(.072,.135)],M('#f0d0a0',.6,emit='#ffc880',estr=2.2),(x+.13*k,YB-.16,1.74),24)
            lamp((x+.13*k,YB-.19,1.8),9,'#ffc070',.04)
    clock(0,2.53,brass,M('#e8dcc4',.4),M('#1a1008',.4),.12)
    # a console of rolled towels and an orchid
    box(-1.75,YB-.22,.82,.8,.36,.05,black,.012)
    for x in(-2.1,-1.4): path([(x,YB-.24,.8),(x,YB-.3,.45),(x,YB-.24,.02)],.022,brass)
    for i,(x,z) in enumerate(((-1.99,.905),(-1.85,.905),(-1.92,1.02))): disc(x,YB-.34,z,.065,.24,towel,24,.015); ring(x,YB-.345,z,.035,.006,M('#a89c88',.9))
    lathe([(.06,0),(.09,.09),(.05,.2),(.065,.22)],M('#1c5a50',.1,coat=1),(-1.55,YB-.24,.845),24)
    path([(-1.55,YB-.24,1.05),(-1.56,YB-.24,1.35),(-1.42,YB-.25,1.5)],.006,M('#3a5a28',.6))
    for i in range(6): x,z=-1.57+i*.032,1.36+.14*math.sin(i*.55); ball(x,YB-.26,z,.033,.012,.028,M('#d84890',.5,sheen=.4))
    bin_(1.7,brass,black,.14,.5)
    floor(picture(grid(np.concatenate([np.concatenate([marble('#2a4a40','#90b0a0',21,384),marble('#b0a08a','#ece4d4',31,384)],1),np.concatenate([marble('#b0a08a','#ece4d4',41,384),marble('#2a4a40','#90b0a0',51,384)],1)],0),2,2,'#b08a40',4),'xy',0,0,1.2,1.2,.07,coat=.6))
    ceil(M('#b8a890',.8,var=.05))
    for x in np.arange(-8.4,9,1.2): box(x,-2.5,H-.02,.09,7,.07,M('#e0d0b0',.6),.01)
    for y in np.arange(-5.4,1.2,1.2): box(0,y,H-.025,2*W,.09,.07,M('#e0d0b0',.6),.01)
    ceiling_lamps('#ffdcae',None,(-.0,-2.4),(.5,.5),3,brass)
    face=picture(grid(marble('#2c4c42','#a8c0ac',61),1,2,'#b08a40'),'xz',SIDE,0,1.05,2.4,.1,coat=.6)
    side=picture(grid(marble('#2c4c42','#a8c0ac',62),1,2,'#b08a40'),'yz',0,0,1.0,2.4,.1,coat=.6)
    return face,side,brass,dict(lamp='#ffdcb0',power=40,fill=48)

def stadium():
    white=kit_tiles('sw',lin('#b4b8b6'),lin('#c4c8c4'),lin('#4a4e50'),.3,.1,mortar=.006); red=kit_tiles('sr',lin('#a81420'),lin('#c01c26'),lin('#c8bcb4'),.3,.1,mortar=.006)
    conc=M('#8a8884',.85,var=.14,scale=3,bump=.3); steel=M('#8c949c',.3,.9,bump=.03,scale=80); dark=M('#22262c',.5,.5); redp=M('#b41824',.35,coat=.4)
    box(0,YB+.05,1.1,2*W,.1,2.2,white,0); slab(-W,W,0,1.0,red,YB-.015); rail(1.02,M('#d8d4cc',.3),.045,.03)
    slab(-W,W,2.2,2.8,conc,YB-.02); slab(-W,W,2.24,2.34,redp,YB-.05,.02); slab(-W,W,2.37,2.4,M('#d8d8d4',.5),YB-.05,.02)
    frame(dark,.11,.085); leaf(M('#5c6670',.35,.85,var=.18,scale=2.5))
    for x in(-.4,.4):
        for z in np.arange(.14,2.1,.19): ball(x,FRONT,z,.012,.008,.012,steel)
    box(0,FRONT-.008,.33,.84,.016,.56,steel,.006); box(.3,FRONT-.01,1.1,.14,.016,.42,steel,.006); lever(steel,.33,1.05)
    for z in(1.9,1.86,1.82,1.78): box(0,FRONT-.008,z-.02,.42,.012,.018,dark,.004)
    figure(1.5,redp,M('#e8e8e4',.5))
    # scarf in club colours and pennants
    n=14
    for i in range(n): box(-1.95+i*.085,YB-.06,1.78-.012*math.sin(i*.7),.086,.02,.2,redp if (i//2)%2 else M('#d8d8d4',.85,sheen=.5),.004)
    for i in range(5):
        for x in(-1.99,-.81): box(x+(0 if x<-1 else 0),YB-.065,1.7+i*.04,.07,.012,.012,redp,.002)
    for x,c in((1.35,'#a81420'),(1.75,'#1c3a80'),(2.15,'#0c6a4a')):
        poly([(x-.14,2.02),(x+.14,2.02),(x,1.55)],YB-.07,.015,M(c,.7,sheen=.4)); ball(x,YB-.085,1.88,.05,.01,.05,M('#e0e0dc',.6))
    cyl((1.16,YB-.075,2.03),(2.34,YB-.075,2.03),.012,steel)
    clock(0,2.53,redp,M('#e4e4e0',.4),dark,.13)
    dispenser(-.92,1.36,M('#b8bcc0',.3,.8),redp)
    for i in range(12): a=i*math.pi/6; cyl((-.92+.15*math.cos(a),YB-.24+.15*math.sin(a),.02),(-.92+.17*math.cos(a),YB-.24+.17*math.sin(a),.55),.007,dark,6)
    for z,r in((.02,.15),(.3,.16),(.55,.17)): lathe([(r,z),(r+.012,z+.015),(r,z+.03)],dark,(-.92,YB-.24,0))
    for z,y,r,c in((2.7,YB-.14,.06,'#b41824'),(2.56,YB-.1,.035,'#7a8088')):
        for s in(-1,1): cyl((s*.3,y,z),(s*W,y,z),r,M(c,.3,.6),16)
        for x in np.arange(-6,6.1,1.2):
            if abs(x)>.3: box(x,y+.04,z,.05,.1,2*r+.03,dark,.006)
    floor(M('#6a6c6e',.28,var=.16,scale=2,bump=.08,coat=.3)); box(0,.55,.001,2*W,.09,.004,redp,0); box(0,.4,.001,2*W,.05,.004,M('#d0d0cc',.4),0)
    ceil(conc)
    for y in(-4,-1.6,.6): box(0,y,H-.09,2*W,.22,.2,dark,.01)
    ceiling_lamps('#f0f6ff',None,(.05,-2.6),(1.4,.14),5,dark)
    face=kit_tiles('pf',lin('#a81420'),lin('#c01c26'),lin('#c8bcb4'),.3,.1,mortar=.006); side=kit_tiles('ps',lin('#98101c'),lin('#ac1822'),lin('#c0b4ac'),.3,.1,axis='yz',mortar=.006)
    return face,side,M('#d8d4cc',.3),dict(lamp='#eef4ff',power=48,fill=56)

def club():
    black=kit_tiles('nb',lin('#2a1a44'),lin('#341e50'),lin('#0a0610'),.2,.2,offset=0,rough=.07,coat=1); pink='#ff1ca0'; cyan='#10d8ff'
    chrome=M('#c8ccd8',.08,1); gloss=M('#0c0a12',.06,coat=1)
    box(0,YB+.05,1.4,2*W,.1,2.8,black,0)
    for z,c in((.09,cyan),(2.34,pink)): strip(-W,-.6,z,c,4); strip(.6,W,z,c,4)
    for x,c in((-.6,cyan),(.6,pink),(-2.45,pink),(2.45,cyan)): box(x,YB-.04,1.3,.025,.02,2.3,glow(c,6),.004)
    # hexagons of light at both sides
    for cx,cz,c in((-1.75,1.75,pink),(-1.5,1.3,cyan),(1.55,1.85,cyan),(1.82,1.4,pink)):
        pts=[(cx+.27*math.cos(math.radians(60*i+30)),YB-.05,cz+.27*math.sin(math.radians(60*i+30))) for i in range(7)]
        for a,b in zip(pts,pts[1:]): cyl(a,b,.011,glow(c,4),8)
    frame(chrome,.1,.04); leaf(M('#14101e',.07,.3,coat=1))
    ring(0,FRONT-.02,1.6,.17,.022,chrome); disc(0,FRONT-.012,1.6,.17,.01,M('#2a0a3a',.05,emit='#a020d0',estr=1.4))
    for x in(-.4,.4): box(x,FRONT-.008,1.06,.018,.012,2.0,glow(cyan if x<0 else pink,3.5),.003)
    box(.27,FRONT-.06,1.05,.04,.04,.55,chrome,.012); [box(.27,FRONT-.035,z,.03,.05,.03,chrome,.004) for z in(.82,1.28)]
    figure(1.16,M('#0c0a12',.2),glow(cyan,4),.2,.26)
    # neon over the door: a cocktail
    y=YB-.09
    path([(-.16,y,2.68),(0,y,2.54),(.16,y,2.68),(-.16,y,2.68)],.012,glow(pink,7)); cyl((0,y,2.54),(0,y,2.45),.012,glow(pink,7)); cyl((-.08,y,2.45),(.08,y,2.45),.012,glow(pink,7))
    cyl((.02,y,2.61),(.12,y,2.76),.009,glow(cyan,7)); ball(.13,y,2.76,.022,.022,.022,glow('#a0ff60',6))
    ring(-.95,YB-.07,2.0,.14,.015,glow(cyan,5)); cyl((-.95,YB-.08,2.0),(-.95,YB-.08,2.09),.007,glow(pink,5)); cyl((-.95,YB-.08,2.0),(-.88,YB-.08,1.97),.007,glow(pink,5))
    dispenser(-1.0,1.25,chrome,glow(pink,3),False)
    bin_(1.05,gloss,chrome,.13,.55); ring(1.05,YB-.36,.45,.0,.0,chrome)
    floor(kit_tiles('nf',lin('#0c0818'),lin('#120c20'),lin('#2a1a40'),.6,.6,axis='xy',offset=0,rough=.04,coat=1,mortar=.003))
    ceil(M('#0e0a16',.4))
    for y in(-4.2,-2.4,-.6): box(0,y,H-.01,2*W,.05,.03,glow(pink if y!=-2.4 else cyan,4),.004)
    for x in np.arange(-7.35,8,2.1): box(x,-2.4,H-.012,.05,6,.03,glow('#7030ff',3),.004)
    for x,c in((-2.2,pink),(-.9,cyan),(.9,pink),(2.2,cyan)): light(x,YB-.5,H-.15,.5,.2,14,lin(c),(math.radians(35),0,0))
    face=kit_tiles('pf',lin('#2a1a44'),lin('#341e50'),lin('#6a2a80'),.3,.3,offset=0,rough=.07,coat=1); side=kit_tiles('ps',lin('#221438'),lin('#2a1844'),lin('#6a2a80'),.25,.3,axis='yz',offset=0,rough=.07,coat=1)
    return face,side,glow(cyan,3),dict(lamp='#c8a0ff',power=30,fill=40,bloom=.8,sat=1.1,pierglow=True)

def airport():
    panelm=M('#aab4bc',.3,coat=.4,var=.04,scale=2); oak=wood('#8a5a28','#c89458',.4); blue=M('#0a4a9a',.3,coat=.5); wht=M('#e0e4e8',.5); steel=M('#a8b0b8',.28,.9,bump=.02,scale=90); dark=M('#2a3038',.4)
    box(0,YB+.05,1.4,2*W,.1,2.8,M('#4a525a',.5),0)
    for i in range(-8,9): slab(i*.9-.443,i*.9+.443,.12,2.16,panelm,YB-.012,.03)
    for x in np.arange(-6,6,.085):
        if 1.25<abs(x)<2.35: slab(x,x+.055,.1,2.18,oak,YB-.035,.05)
    slab(-W,W,0,.1,steel,YB-.03); slab(-W,W,2.2,2.56,blue,YB-.04,.03); slab(-W,W,2.56,2.8,panelm,YB-.02)
    def arrow(x,z,d): poly([(x-.1*d,z+.025),(x,z+.025),(x,z+.075),(x+.1*d,z),(x,z-.075),(x,z-.025),(x-.1*d,z-.025)],YB-.07,.008,wht)
    arrow(-.95,2.38,-1); arrow(.95,2.38,1)
    for s in(-1,1):
        x=s*1.42; ball(x,YB-.07,2.47,.035,.006,.035,wht); box(x,YB-.07,2.36,.08,.008,.13,wht,.02); [box(x+k*.02,YB-.07,2.27,.027,.008,.07,wht,.006) for k in(-1,1)]
        for k,w in enumerate((.55,.38)): box(s*(2.05+w/2-.28),YB-.065,2.42-k*.09,w,.008,.04,wht,.004)
    poly([(-.34,2.38),(-.1,2.4),(.05,2.49),(.1,2.49),(.04,2.4),(.22,2.41),(.27,2.47),(.31,2.47),(.29,2.38),(.31,2.3),(.27,2.3),(.22,2.36),(.04,2.36),(.1,2.27),(.05,2.27),(-.1,2.36),(-.34,2.37)],YB-.07,.008,wht)
    frame(steel,.09,.06); leaf(oak); box(0,FRONT-.006,1.45,.92,.012,.26,blue,.003); figure(1.45,blue,wht,.2,.24)
    box(.3,FRONT-.012,1.05,.1,.02,.34,steel,.008); lever(steel,.32); plinth_door(steel)
    # departures screen and a steel column of soap and towels
    box(-.93,YB-.06,1.62,.62,.07,.4,dark,.015); box(-.93,YB-.1,1.62,.57,.008,.35,M('#06182c',.2,emit='#0a2c50',estr=.8),.004)
    for j in range(5):
        for x,w,c in((-1.17,.1,'#60d8ff'),(-1.04,.2,'#e0e8f0'),(-.8,.09,'#70f0a0' if j!=2 else '#ffb040')): box(x+w/2,YB-.11,1.73-j*.055,w*.9,.004,.022,glow(c,1.3),0)
    box(.86,YB-.07,1.15,.26,.1,.7,steel,.02); box(.86,YB-.13,1.33,.18,.012,.035,dark,.004); box(.86,YB-.14,1.27,.13,.008,.09,M('#d8d8d4',.9),0); disc(.86,YB-.14,.98,.085,.02,dark,32,.008)
    bin_(1.92,steel,blue,.14,.58)
    n=512; g=np.zeros((n,n,3))+rgb('#b0aca4'); rs=np.random.RandomState(3)
    im=Image.fromarray(g.astype(np.uint8)); d=ImageDraw.Draw(im)
    for _ in range(2600):
        x,y=rs.randint(0,n,2); r=rs.randint(1,6); d.ellipse([x-r,y-r,x+r,y+r*.8],fill=['#6a6a70','#d8d4c8','#8a7a6a','#5a7a9a','#e8e4da'][rs.randint(5)])
    floor(picture(grid(grain(im,.12),1,1,'#7a766e',2),'xy',0,0,1.2,1.2,.08,coat=.5))
    ceil(M('#c8ccd0',.7))
    for x in np.arange(-8.4,9,.3): box(x,-2.5,H-.02,.03,7,.04,M('#8a9098',.5),0)
    for y in(-3.6,-1.4,.55): box(0,y,H-.045,2*W,.11,.03,glow('#f4faff',3.5),.004)
    face=kit_tiles('pf',lin('#0a4a9a'),lin('#0e54a8'),lin('#c0ccd8'),.525,.7,offset=0,rough=.2); side=kit_tiles('ps',lin('#08408a'),lin('#0a4894'),lin('#b0bcc8'),.5,.7,axis='yz',offset=0,rough=.2)
    return face,side,steel,dict(lamp='#f2f8ff',power=30,fill=38)

def petrol():
    def stained(seed,tile=64,nx=12,ny=14):
        r=random.Random(seed); im=canvas(nx*tile,ny*tile,'#5a5038'); d=ImageDraw.Draw(im)
        for i in range(nx):
            for j in range(ny):
                v=r.randint(-14,12); c=(172+v,162+v,126+v)
                if r.random()<.05: c=(120,100,70)
                d.rectangle([i*tile+2,j*tile+2,i*tile+tile-3,j*tile+tile-3],fill=c)
                if r.random()<.09:
                    x,y=i*tile+r.randint(5,55),j*tile+3; pts=[(x,y)]
                    for k in range(4): x+=r.randint(-14,14); y+=r.randint(8,18); pts.append((x,min(y,j*tile+tile-3)))
                    d.line(pts,fill=(80,66,46),width=2)
                if r.random()<.05: d.polygon([(i*tile+2,j*tile+2),(i*tile+r.randint(20,44),j*tile+2),(i*tile+2,j*tile+r.randint(20,44))],fill=(104,88,66))
        st=Image.new('L',im.size,0); s=ImageDraw.Draw(st)
        for _ in range(26):
            x=r.randint(0,nx*tile); y=r.randint(0,ny*tile//2); L_=r.randint(80,420)
            for k in range(L_): w=max(1,int(5*(1-k/L_))); x+=r.choice((-1,0,0,0,1)); s.ellipse([x-w,y+k-w,x+w,y+k+w],fill=int(170*(1-k/L_)))
        a=np.array(im,float); m=np.array(st.filter(ImageFilter.GaussianBlur(2.5)),float)[:,:,None]/255
        a=a*(1-m)+rgb('#7a3c18')*m
        grime=np.clip((noisy(*a.shape[:2],7,seed)-.48)*3.2,0,1)
        grime=np.maximum(grime,np.clip((np.linspace(0,1,a.shape[0])-.72)*3,0,1)[:,None]*noisy(*a.shape[:2],14,seed+5))[:,:,None]
        return a*(1-grime*.6)+rgb('#3a4020')*grime*.6
    wallm=picture(stained(5),'xz',-1.8,0,1.8,2.1,.22,coat=.3)
    rust=M('#6a3418',.75,.4,var=.6,scale=22,bump=.6); greenp=M('#3e6a52',.55,var=.35,scale=5,bump=.3); steel=M('#8a8c84',.45,.8,var=.3,scale=8); dark=M('#22201a',.6)
    box(0,YB+.05,1.05,2*W,.1,2.1,wallm,0); box(0,YB+.05,2.45,2*W,.1,.7,M('#70846a',.9,var=.35,scale=1.6,bump=.5),0); rail(2.1,rust,.035,.02); rail(.04,dark,.09,.02)
    frame(M('#4a4030',.6,var=.3,scale=10),.09,.075); leaf(greenp)
    for x,z,sx,sz,sd in((-.27,.2,.22,.2,1),(.2,.13,.3,.12,2),(-.34,.55,.08,.3,3),(.36,.34,.09,.16,4),(-.18,1.93,.12,.06,5),(.34,1.85,.07,.2,6),(-.4,1.2,.05,.14,7)): lump(x,FRONT+.008,z,sx/2,.012,sz/2,rust,.8,4,2.5)
    for i in range(16): x,z=R.uniform(-.35,.35),R.uniform(.25,1.3); cyl((x,FRONT-.001,z),(x+R.uniform(-.1,.1),FRONT-.001,z+R.uniform(-.06,.06)),.003,M('#9aa890',.6))
    lever(steel); figure(1.62,M('#c8c0a0',.6,var=.25,scale=12),dark); box(-.02,FRONT-.005,1.02,.4,.008,.14,M('#b8b0a0',.7,var=.3,scale=15),.004)
    for k,(x,w) in enumerate(((-.13,.08),(-.02,.1),(.1,.07))): box(x,FRONT-.012,1.03,w,.004,.035,M('#8a2018',.6),0)
    # pipes, a dented towel box, a calendar, a tyre and a mop
    for x in(-1.6,-1.44): cyl((x,YB-.09,0),(x,YB-.09,2.8),.032,rust if x<-1.5 else steel,16); [disc(x,YB-.11,z,.05,.05,rust,16) for z in(.5,1.4,2.3)]
    path([(-1.44,YB-.09,1.9),(-1.44,YB-.11,2.28),(-1.25,YB-.11,2.38),(2.9,YB-.11,2.38)],.026,rust)
    o=box(-.9,YB-.1,1.34,.28,.15,.36,steel,.03); o.rotation_euler.y=.07; box(-.9,YB-.18,1.22,.14,.01,.03,dark,.004); box(-.88,YB-.19,1.12,.13,.006,.16,M('#c8c4b4',.9),0)
    box(1.05,YB-.04,1.6,.38,.014,.5,M('#d0c8b0',.8),.004); box(1.05,YB-.055,1.73,.34,.008,.19,M('#c84828',.6),0); ball(1.0,YB-.065,1.73,.06,.004,.06,M('#e89040',.6))
    for i in range(7):
        for j in range(4): box(.91+i*.047,YB-.055,1.55-j*.05,.022,.006,.018,dark,0)
    for z in(.11,.31): 
        o=ring(0,0,0,.24,.1,M('#141414',.75,bump=.5,scale=40)); o.rotation_euler.x=math.pi/2; o.location=(1.82,YB-.38,z-.0)
    lathe([(.14,0),(.17,.3),(.18,.32)],M('#b03020',.45,var=.3,scale=10),(1.25,YB-.25,0))
    cyl((1.2,YB-.27,.2),(1.5,YB-.06,1.55),.017,wood('#5a3a1a','#8a6030',.6))
    for i in range(14): path([(1.2,YB-.27,.3),(1.2+R.uniform(-.12,.12),YB-.3+R.uniform(-.08,.05),.38),(1.2+R.uniform(-.2,.2),YB-.36,R.uniform(.22,.36))],.012,M('#9a9484',.95))
    cyl((0,YB-.1,2.62),(0,YB-.1,2.8),.008,dark)
    box(0,YB-.12,2.57,1.1,.09,.07,steel,.01); cyl((-.5,YB-.14,2.52),(.5,YB-.14,2.52),.025,glow('#c8ffc0',6))
    lamp((0,YB-.4,2.45),20,'#c8ffc0',.3)
    def fl():
        n=600; im=canvas(n,n,'#6a6458'); d=ImageDraw.Draw(im)
        for i in range(4):
            for j in range(4): d.rectangle([i*150+3,j*150+3,i*150+147,j*150+147],fill='#8a7e68' if (i+j)%2 else '#54584a')
        a=np.array(im,float); g=np.clip((noisy(n,n,6,9)-.45)*3,0,1)[:,:,None]; return a*(1-.55*g)+rgb('#2a2418')*.55*g
    floor(picture(fl(),'xy',0,0,1.2,1.2,.35,coat=.15))
    ceil(M('#8a8a72',.9,var=.35,scale=1.4,bump=.6))
    for x in np.arange(-8,9,2.1): box(x,-2.5,H-.02,.06,7,.05,rust,.005)
    ceiling_lamps('#d0ffc8',None,(.0,-2.6),(1.2,.12),4,steel)
    face=picture(stained(12,75,28,28)[:,:],'xz',SIDE,0,2.1,2.1,.22,coat=.3); side=picture(stained(13,64,8,22),'yz',0,0,1.2,3.3,.22,coat=.3)
    return face,side,rust,dict(lamp='#ecffe0',power=36,fill=46,sat=1.08)

def victorian():
    green=kit_tiles('vg',lin('#0e5038'),lin('#146848'),lin('#04180e'),.3,.15,mortar=.008,rough=.07,coat=1)
    cream=kit_tiles('vc',lin('#c4b48c'),lin('#d0c098'),lin('#6a5a3a'),.15,.15,offset=0,rough=.1,coat=.8)
    def frieze():
        im=canvas(600,160,'#e0d0a4'); d=ImageDraw.Draw(im)
        d.rectangle([0,0,600,22],fill='#6a2418'); d.rectangle([0,138,600,160],fill='#6a2418')
        for i in range(5):
            x=i*120+60
            for k in range(8):
                a=k*math.pi/4; d.ellipse([x+34*math.cos(a)-17,80+34*math.sin(a)-17,x+34*math.cos(a)+17,80+34*math.sin(a)+17],fill='#146848' if k%2 else '#8a2c20')
            d.ellipse([x-20,60,x+20,100],fill='#c89030'); d.ellipse([x-8,72,x+8,88],fill='#6a2418')
            d.arc([x+30,56,x+90,104],20,160,fill='#146848',width=8)
        return grain(im,.15)
    brass=M('#c89a40',.22,1); mahog=wood('#2c0a04','#6a200c',.2,'z',.6); mahog2=wood('#3c1006','#86301a',.2,'z',.6); iron=M('#1a1c1a',.45,.8)
    box(0,YB+.05,1.4,2*W,.1,2.8,cream,0); slab(-W,W,0,1.38,green,YB-.02)
    slab(-W,W,1.42,1.62,picture(frieze(),'xz',0,1.42,.75,.2,.1,coat=.8),YB-.02); rail(1.41,green,.05,.05); rail(1.64,green,.05,.05); rail(.07,iron,.14,.04)
    rail(2.4,green,.07,.04); slab(-W,W,2.47,2.8,M('#5a1c14',.6,var=.1),YB-.02)
    frame(mahog2,.12,.09); leaf(mahog)
    for z,h in((.45,.5),(1.02,.46)): panel(0,z,.68,h,mahog,mahog2)
    box(0,FRONT-.01,1.68,.66,.016,.62,brass,.008); box(0,FRONT-.022,1.68,.6,.008,.56,M('#c8d8c0',.3,emit='#e8b860',estr=.55),.004)
    for x in(-.15,.15): box(x,FRONT-.03,1.68,.012,.006,.56,brass,0)
    box(0,FRONT-.03,1.68,.6,.006,.012,brass,0)
    figure(1.69,M('#2c0a04',.3),brass,.18,.23,FRONT-.04); lever(brass)
    disc(.37,FRONT-.02,.94,.022,.01,brass,16)
    # station clock on an iron bracket, brass pipes, a soap dish
    x=-1.15; path([(x-.42,YB-.05,2.28),(x-.2,YB-.14,2.3),(x,YB-.14,2.18)],.016,iron); ring(x-.25,YB-.08,2.16,.09,.009,iron)
    clock(x,1.98,iron,M('#e8dcc0',.4),iron,.165); ring(x,YB-.11,1.98,.19,.012,brass)
    for x in(1.08,1.2): path([(x,YB-.07,0),(x,YB-.07,1.9),(x+.12,YB-.07,2.06),(2.9,YB-.07,2.06+(x-1.14)*.8)],.022,brass)
    for x,z in((1.08,.5),(1.2,1.1),(1.14,1.75)): ring(x,YB-.1,z,.045,.01,M('#a02018',.4))
    box(-.82,YB-.09,1.14,.22,.14,.04,brass,.01); soft(-.82,YB-.1,1.19,.12,.08,.05,M('#e0a0a0',.4),.02)
    box(1.75,YB-.07,1.02,.5,.08,.36,mahog,.015); box(1.75,YB-.12,1.02,.42,.01,.28,M('#d8c890',.7),.004)
    for j,w in enumerate((.32,.22,.28)): box(1.75,YB-.13,1.1-j*.075,w,.004,.03,iron,0)
    for x in(-1.75,1.75):
        path([(x,YB-.03,2.14),(x,YB-.2,2.16),(x,YB-.22,2.24)],.012,brass); lathe([(.03,0),(.09,.06),(.085,.13),(.04,.17)],M('#f8e0b0',.3,emit='#ffc468',estr=2.4),(x,YB-.22,2.24),24); lamp((x,YB-.34,2.3),14,'#ffc060',.08)
    bin_(-1.75,iron,brass,.15,.5)
    def encaustic():
        n=480; im=canvas(n,n,'#c8b080'); d=ImageDraw.Draw(im)
        for i in range(4):
            for j in range(4):
                x,y=i*120+60,j*120+60
                d.polygon([(x-25,y-55),(x+25,y-55),(x+55,y-25),(x+55,y+25),(x+25,y+55),(x-25,y+55),(x-55,y+25),(x-55,y-25)],fill='#8a3420' if (i+j)%2 else '#2a5a44')
                d.polygon([(x,y-30),(x+30,y),(x,y+30),(x-30,y)],fill='#d8c494'); d.ellipse([x-10,y-10,x+10,y+10],fill='#1c1c20')
                d.polygon([(x+60,y+32),(x+88,y+60),(x+60,y+88),(x+32,y+60)],fill='#1c2430')
        return grain(im,.18,40)
    floor(picture(encaustic(),'xy',0,0,.9,.9,.12,coat=.5))
    ceil(wood('#3a1c0c','#6a3618',.35,'y'))
    for x in np.arange(-8.4,9,1.05): box(x,-2.5,H-.03,.07,7,.08,iron,.01)
    for y in(-3.8,-1.2,.75): box(0,y,H-.06,2*W,.11,.14,iron,.015)
    ceiling_lamps('#ffd890',None,(-.1,-2.5),(.4,.4),3,brass)
    face=kit_tiles('pf',lin('#0e5038'),lin('#146848'),lin('#04180e'),.3,.15,mortar=.008,rough=.07,coat=1); side=kit_tiles('ps',lin('#0c4430'),lin('#105840'),lin('#04180e'),.25,.15,axis='yz',mortar=.008,rough=.07,coat=1)
    return face,side,M('#c4b48c',.2,coat=.6),dict(lamp='#ffd8a0',power=38,fill=50)

def lodge():
    logs=[wood(a,b,.55,'x',.15) for a,b in(('#5a2c10','#9a5a28'),('#6a3614','#a86830'),('#4a240c','#86481e'))]
    end=wood('#8a5a2c','#c89458',.6,'y'); iron=M('#1c1a18',.45,.85); warm='#ffb050'
    stone=[M(c,.7,var=.35,scale=9,bump=.9) for c in('#6a6660','#7c746a','#58544e','#8a8276')]
    box(0,YB+.08,1.4,2*W,.1,2.8,M('#1c0e06',.9),0)
    for k in range(14):
        z=.44+k*.175
        for x0,x1 in((-W,-.54),(.54,W)) if z<2.2 else ((-W,W),):
            cyl((x0,YB+.03,z),(x1,YB+.03,z),.09,logs[k%3],20)
            for x in(x0,x1):
                if abs(x)<.6: disc(x+(.02 if x>0 else -.08),YB-.02,z,.0,.001,end)
    def stones(x0,x1,z1,y,d):
        z=0; j=0
        while z<z1-.02:
            h=min(.13,z1-z); x=x0-R.uniform(0,.1)
            while x<x1:
                w=R.uniform(.18,.36); a=max(x,x0); b=min(x+w,x1)
                if b-a>.05: box((a+b)/2,y,z+h/2,b-a-.014,d,h-.014,R.choice(stone),.035)
                x+=w
            z+=h
    stones(-W/1.5,-.54,.38,YB-.07,.14); stones(.54,W/1.5,.38,YB-.07,.14)
    planks=[wood(a,b,.45) for a,b in(('#4a2008','#8a461c'),('#5a280c','#9a5424'))]
    frame(logs[2],.16,.1)
    for i in range(6): box(-.383+i*.1533,YB-.045,1.06,.15,.06,2.12,planks[i%2],.01)
    for z in(.38,1.74):
        box(-.1,FRONT-.008,z,.7,.014,.09,iron,.008)
        for x in(-.4,-.22,-.04,.14): ball(x,FRONT-.018,z,.018,.012,.018,iron)
    ring(.32,FRONT-.035,1.05,.07,.013,iron); box(.32,FRONT-.01,1.13,.06,.015,.09,iron,.008)
    figure(1.42,planks[0],M('#e8d0a0',.6),.22,.27)
    # lanterns, antlers, crossed skis, a plaid rug and a pile of firewood
    for x in(-.86,.86):
        path([(x,YB-.06,2.02),(x,YB-.2,2.03),(x,YB-.2,1.94)],.012,iron)
        lathe([(.075,1.62),(.085,1.66),(.02,1.67)],iron,(x,YB-.2,0),6,smooth=False); lathe([(.055,1.67),(.065,1.76),(.055,1.86)],M('#ffd890',.3,emit=warm,estr=3),(x,YB-.2,0),6,smooth=False); lathe([(.08,1.86),(.03,1.93),(0,1.94)],iron,(x,YB-.2,0),6,smooth=False)
        for k in range(4): a=k*math.pi/2+.8; cyl((x+.075*math.cos(a),YB-.2+.075*math.sin(a),1.65),(x+.075*math.cos(a),YB-.2+.075*math.sin(a),1.87),.008,iron,6)
        lamp((x,YB-.33,1.76),22,warm,.05)
    horn=M('#c8b088',.55,var=.3,scale=20)
    disc(0,YB-.09,2.44,.09,.03,logs[2],6,.01); ball(0,YB-.11,2.43,.05,.03,.07,horn)
    for s in(-1,1):
        path([(s*.03,YB-.12,2.46),(s*.24,YB-.14,2.52),(s*.38,YB-.14,2.68)],.022,horn)
        for a,b in(((.13,2.49),(.14,2.64)),((.24,2.52),(.29,2.72)),((.32,2.59),(.46,2.64))): path([(s*a[0],YB-.13,a[1]),(s*b[0],YB-.14,b[1])],.014,horn)
    for s,c in((-1,'#b01c20'),(1,'#1c4a8a')):
        p=[(-1.8-.3*s,YB-.11,.7),(-1.8+.2*s,YB-.11,1.95),(-1.8+.26*s,YB-.11,2.04),(-1.8+.34*s,YB-.11,2.06)]; path(p,.028,M(c,.25,coat=.8))
        cyl((-1.8-.42*s,YB-.09,1.0),(-1.8+.34*s,YB-.09,1.9),.01,M('#a8a8a0',.3,.9))
    n=240; a=np.zeros((n,n,3))+rgb('#8a1c1c')
    for o,w,c,k in((20,60,'#1c3a24',.75),(130,24,'#1c3a24',.75),(176,6,'#e8d8b0',.8),(100,5,'#101010',.8)):
        a[:,o:o+w]=a[:,o:o+w]*(1-k*.7)+rgb(c)*k*.7; a[o:o+w]=a[o:o+w]*(1-k*.7)+rgb(c)*k*.7
    plaid=picture(grain(Image.fromarray(a.astype(np.uint8)),.3,60),'xz',0,0,.34,.34,.95)
    slab(1.2,2.2,.85,2.0,plaid,YB-.085,.03); cyl((1.12,YB-.11,2.02),(2.28,YB-.11,2.02),.024,logs[2])
    for i in range(26): x=1.21+i*.039; cyl((x,YB-.1,.85),(x+R.uniform(-.01,.01),YB-.1,.76),.006,plaid,5)
    for j in range(4):
        for i in range(6-j):
            x=1.38+i*.13+j*.065; z=.07+j*.115
            disc(x,YB-.4,z,.062,.28,logs[(i+j)%3],14); disc(x,YB-.402,z,.05,.004,end,14); ring(x,YB-.404,z,.022,.004,logs[0])
    fl=[]
    for j in range(16):
        x=-9-R.uniform(0,.5); y=-4.6+j*.36
        while x<9:
            w=R.uniform(.3,.7); fl.append((x+w/2,y,-.03+R.uniform(0,.006),w-.02,.34,.06,R.randrange(4))); x+=w
    boxes(fl,stone); box(0,-1.5,-.06,2*W,6,.05,M('#2a241c',.9),0)
    ceil(planks[0])
    for x in np.arange(-8.4,9,1.4): box(x,-2.5,H-.08,.18,7,.18,logs[2],.03)
    for y in(-3.4,.3): box(0,y,H-.14,2*W,.22,.2,logs[0],.03)
    ceiling_lamps('#ffb860',None,(-.6,-2.4),(.3,.3),3,iron)
    def face_build():
        for k in range(16): cyl((SIDE+.01,.05,.44+k*.175),(SIDE+6,.05,.44+k*.175),.075,logs[k%3],20)
        z=0
        for h in(.13,.13,.12):
            x=SIDE
            while x<SIDE+2.1-.01:
                w=.35 if (x-SIDE)<1.7 else .35; box(x+w/2,.0,z+h/2,w-.014,.1,h-.014,stone[int((x-SIDE)/.35+z*9)%4],.03); x+=w
            z+=h
    return M('#2a1608',.9),logs[2],logs[2],dict(lamp='#ffc888',power=34,fill=44,extra=face_build,sidelogs=(logs,stone))

def japan():
    hinoki=[wood(a,b,.4,'z',.2) for a,b in(('#9a6c38','#d8ac72'),('#8a5c2c','#c89a60'),('#a87840','#e0b880'))]
    slate=kit_tiles('jl',lin('#2a3034'),lin('#3a4044'),lin('#101214'),.6,.3,mortar=.006,rough=.35)
    dark=wood('#140a04','#341a0c',.3,'z',.5); paper=M('#e8dcc0',.8,emit='#ffd8a0',estr=.35); red=M('#a81c14',.35,coat=.5)
    box(0,YB+.05,1.4,2*W,.1,2.8,M('#2a1a0c',.8),0)
    x=-6.0; i=0
    while x<6:
        if not -.55<x+.03<.55: box(x+.032,YB-.015,1.65,.062,.05,2.3,hinoki[(i*7)%3],.008)
        else: box(x+.032,YB-.015,2.5,.062,.05,.6,hinoki[(i*7)%3],.008)
        x+=.082; i+=1
    slab(-W,-.54,0,.52,slate,YB-.04); slab(.54,W,0,.52,slate,YB-.04)
    for s in(-1,1): box(s*(W/2+.27),YB-.08,.54,W-.54,.07,.045,dark,.008); box(s*(W/2+.27),YB-.05,2.3,W-.54,.05,.09,dark,.008)
    frame(dark,.11,.085); leaf(dark)
    box(0,FRONT-.004,1.3,.8,.006,1.5,paper,0)
    for x in(-.4,-.2,0,.2,.4): box(x,FRONT-.012,1.3,.022,.014,1.52,dark,.003)
    for z in(.55,.8,1.05,1.3,1.55,1.8,2.05): box(0,FRONT-.012,z,.82,.014,.022,dark,.003)
    box(0,FRONT-.008,.3,.82,.014,.4,hinoki[1],.006); box(.33,FRONT-.022,1.05,.07,.012,.18,dark,.02); disc(.33,FRONT-.035,1.05,.022,.01,M('#c89a40',.2,1),16)
    figure(1.67,M('#1c3058',.7),M('#e8dcc0',.6),.19,.24,FRONT-.035)
    # indigo noren above the door
    ink=M('#14305a',.85,sheen=.5,var=.08,scale=12); cyl((-.62,YB-.17,2.52),(.62,YB-.17,2.52),.018,dark)
    for k in range(3):
        x=-.38+k*.38; o=box(x,YB-.17,2.33,.365,.014,.36,ink,.004)
    ring(0,YB-.185,2.34,.09,.014,paper); ball(0,YB-.185,2.34,.03,.006,.03,paper)
    def lantern(x,z,c,s=1.0,word=True):
        cyl((x,YB-.19,z+.25*s),(x,YB-.19,2.8),.006,dark)
        lathe([(.06,-.22),(.13,-.17),(.165,-.05),(.165,.06),(.13,.17),(.06,.22)],c,(x,YB-.19,z),24,s)
        for zz in(-.22,.22): lathe([(.07,zz),(.07,zz+.035)],dark,(x,YB-.19,z),24,s)
        for k in range(-3,4): zz=k*.052; r=.166*math.sqrt(1-(zz/.3)**2); lathe([(r*s,zz*s),((r+.004)*s,(zz+.004)*s),(r*s,(zz+.008)*s)],M('#a86838',.7),(x,YB-.19,z),24)
        lamp((x,YB-.45,z),13,'#ffb060',.12)
    lantern(-1.0,1.78,M('#f0c890',.8,emit='#ffb860',estr=1.3)); lantern(1.0,1.78,M('#d84028',.7,emit='#e83818',estr=1.2))
    # bamboo, a hanging scroll, a stone basin
    bam=M('#4a7a2a',.3,coat=.5,var=.25,scale=30)
    for x,ht in((1.55,2.1),(1.68,2.5),(1.82,1.8),(1.95,2.3)):
        cyl((x,YB-.15,.1),(x+.03,YB-.15,ht),.026,bam,12)
        for z in np.arange(.4,ht,.33): ring(x+.03*z/ht,YB-.155,z,.0,.0,bam); disc(x+.03*z/ht,YB-.18,z,.03,.05,dark,12)
        for k in range(9):
            z=R.uniform(.9,ht); a=R.uniform(-1,1); o=ball(x+a*.14,YB-.19,z,.085,.008,.018,M('#3a8a28',.5),rot=(0,a*.7,0))
    box(1.75,YB-.17,.09,.62,.24,.18,M('#2a2624',.3,coat=.4),.02)
    for i in range(14): ball(1.5+i*.038,YB-.22+R.uniform(-.04,.04),.19,.03,.03,.022,M('#c8c4bc' if i%3 else '#6a6660',.5))
    box(-1.7,YB-.06,1.5,.42,.012,1.2,M('#8a2a20',.8),.003); box(-1.7,YB-.072,1.52,.34,.008,.94,M('#d8ccb0',.85),0)
    for z,c,rr in((1.75,'#c83020',.085),):
        ball(-1.66,YB-.08,z,rr,.004,rr,M(c,.7))
    path([(-1.83,YB-.082,1.2),(-1.74,YB-.082,1.55),(-1.66,YB-.082,1.34),(-1.57,YB-.082,1.5)],.014,M('#181818',.8))
    for z in(.9,2.12): cyl((-1.93,YB-.07,z),(-1.47,YB-.07,z),.022,dark)
    box(-1.0,YB-.14,.98,.34,.26,.05,hinoki[1],.01); lathe([(.07,0),(.15,.1),(.14,.11),(.11,.09)],M('#2c3438',.2,coat=.7),(-1.0,YB-.17,1.005),24)
    path([(-1.0,YB-.02,1.3),(-1.0,YB-.14,1.3),(-1.0,YB-.16,1.22)],.018,bam)
    for i in range(2): box(-1.15+i*.3,YB-.14,.48,.04,.2,.96,hinoki[1],.008)
    floor(kit_tiles('jf',lin('#20262a'),lin('#2e3438'),lin('#0a0c0e'),.9,.45,axis='xy',rough=.14,mortar=.006))
    for i in range(44): box(-2.2+i*.102,.72,.008,.085,.3,.02,hinoki[i%3],.004)
    ceil(hinoki[1])
    for x in np.arange(-8.4,9,.42): box(x,-2.5,H-.03,.1,7,.07,dark,.008)
    ceiling_lamps('#ffd8a0',None,(-.2,-2.4),(.7,.7),2.2,dark)
    def face_build():
        x=SIDE+.01
        i=0
        while x<SIDE+2.1-.03: box(x+.033,-.012,1.66,.064,.03,2.3,hinoki[i%3],.006); x+=.084; i+=1
    return slate,slate,dark,dict(lamp='#ffd8ac',power=34,fill=46,extra=face_build)

def diner():
    def retro():
        n=400; im=canvas(n,n,'#e8d4a8'); d=ImageDraw.Draw(im)
        for i in range(2):
            for j in range(2):
                x,y=i*200,j*200; sub=canvas(200,200,'#e8d4a8'); s=ImageDraw.Draw(sub)
                for r,c in((196,'#7a3410'),(164,'#d85810'),(128,'#e8d4a8'),(108,'#e89020'),(72,'#7a3410'),(40,'#d85810')): s.ellipse([-r,-r,r,r],fill=c)
                im.paste(sub.rotate(90*((i+j*3)%4)),(x,y))
        return grid(grain(im,.12,20),2,2,'#4a2c18',4)*.62+np.array((170,108,62))*.38
    tile=picture(retro(),'xz',0,.1,.7,.7,.12,coat=.8); cream=kit_tiles('dc',lin('#d0b888'),lin('#dcc494'),lin('#6a4a2a'),.175,.175,offset=0,rough=.12,coat=.7)
    chrome=M('#d8dce4',.1,1); orange=M('#d04e10',.2,coat=.8); brown=M('#4a2008',.3,coat=.5); red=M('#c0161c',.2,coat=.8); teal=M('#1a7a74',.3,coat=.6)
    box(0,YB+.05,1.4,2*W,.1,2.8,cream,0); slab(-W,W,.1,1.5,tile,YB-.02); rail(1.53,chrome,.05,.04); rail(1.62,red,.06,.03); rail(1.69,chrome,.025,.03); rail(.05,brown,.11,.04)
    rail(2.36,chrome,.035); slab(-W,W,2.4,2.8,teal,YB-.02)
    frame(chrome,.1,.075); leaf(orange)
    ring(0,FRONT-.022,1.62,.21,.035,chrome); disc(0,FRONT-.012,1.62,.21,.01,M('#8ab8b8',.05,emit='#ffd8a0',estr=.6))
    for k in(-1,0,1): box(0,FRONT-.006,.9+k*.07,.92,.01,.035,chrome if k==0 else brown,.004)
    figure(1.18,M('#e8d4a8',.4),brown,.18,.23); lever(chrome,.37,1.0); plinth_door(chrome)
    # sunburst clock, jukebox, gumball machine and record sleeves
    x,z=0,2.53
    for i in range(16):
        a=i*math.pi/8; L_=.32 if i%2==0 else .24; cyl((x,YB-.07,z),(x+L_*math.cos(a),YB-.07,z+L_*math.sin(a)*.85),.009,M('#c89a40',.2,1),8); ball(x+L_*math.cos(a),YB-.075,z+L_*math.sin(a)*.85,.022,.012,.022,M('#c89a40',.2,1))
    clock(x,z,M('#c89a40',.2,1),M('#e8d4a8',.4),brown,.11)
    jx=-1.75; y=YB-.24
    poly([(jx-.37,0),(jx+.37,0),(jx+.37,1.0)]+[(jx+.37*math.cos(t),1.0+.37*math.sin(t)) for t in np.linspace(0,math.pi,20)]+[(jx-.37,1.0)],y,.32,wood('#4a1404','#9a3c10',.15,'z',.8),.03)
    for r,c,s in((.32,'#ff5020',2.6),(.25,'#ffc040',2.2),(.18,'#30d0c0',2.0)): ring(jx,y-.02,1.0,r,.024,glow(c,s),0,180); [cyl((jx+k*r,y-.02,.14),(jx+k*r,y-.02,1.0),.024,glow(c,s),10) for k in(-1,1)]
    disc(jx,y-.01,1.0,.13,.01,M('#101014',.15)); disc(jx,y-.02,1.0,.045,.01,red)
    for i in range(7): box(jx-.12+i*.04,y-.015,.5,.018,.03,.3,chrome,.004)
    box(jx,y-.015,.74,.3,.02,.1,glow('#ffe0b0',1.4),.01)
    gx=1.05
    lathe([(.14,0),(.04,.06),(.035,.7),(.09,.74)],red,(gx,YB-.24,0),24); lathe([(.1,.74),(.13,.8),(.1,.84)],red,(gx,YB-.24,0),24)
    for i in range(70):
        a,b=R.uniform(0,6.3),R.uniform(-1,1); r=.12*R.random()**.3; ball(gx+r*math.cos(a)*math.sqrt(1-b*b),YB-.24+r*math.sin(a)*math.sqrt(1-b*b),.97+r*b*.9,.027,.027,.027,M(R.choice(['#e82838','#2878e8','#20b858','#f0f0e8','#f07820']),.15,coat=1))
    ring(gx,YB-.24,.97,.15,.008,chrome); lathe([(.08,1.1),(.09,1.13),(0,1.17)],red,(gx,YB-.24,0),24)
    for i,(x,z,c) in enumerate(((1.42,2.04,'#d04e10'),(1.84,2.1,'#1a7a74'),(2.24,2.02,'#c0161c'))):
        box(x,YB-.06,z,.34,.012,.34,M(c,.5),.004); disc(x,YB-.08,z,.12,.008,M('#101014',.2)); disc(x,YB-.09,z,.04,.006,M('#e8d4a8',.5))
    chk=np.kron([[1,0],[0,1]],np.ones((64,64)))[:,:,None]*(rgb('#c8bca8')-rgb('#1c1418'))+rgb('#1c1418')
    floor(picture(chk,'xy',0,0,.7,.7,.08,coat=.7))
    ceil(M('#c8a878',.6,var=.08))
    for x in np.arange(-8.4,9,.6): box(x,-2.5,H-.015,.025,7,.03,brown,0)
    for y in np.arange(-5.4,1.2,.6): box(0,y,H-.017,2*W,.025,.03,brown,0)
    for i in range(-4,4):
        for yy in(-.1,-2.4):
            x=1.05+2.1*i; lathe([(.3,0),(.26,-.05),(.14,-.13),(0,-.15)],orange,(x,yy,H),24); ball(x,yy,H-.13,.1,.1,.06,glow('#ffd8a0',5))
    face=picture(retro(),'xz',SIDE,0,.7,.7,.12,coat=.8); side=picture(retro(),'yz',0,0,.7,.7,.12,coat=.8)
    return face,side,chrome,dict(lamp='#ffdcb0',power=34,fill=46)

def cruise():
    navy=M('#0c2456',.22,coat=.7); white=M('#c4ccd4',.3,coat=.5); brass=M('#c89c48',.18,1); teak=wood('#5a2c0c','#a06028',.3,'x',.4); red=M('#c81e22',.35,coat=.5); ink=M('#0a1630',.4)
    box(0,YB+.05,1.4,2*W,.1,2.8,M('#3a4450',.6),0)
    for i in range(-12,13):
        slab(i*.6-.294,i*.6+.294,.12,1.0,navy,YB-.012,.035); slab(i*.6-.294,i*.6+.294,1.07,2.36,white,YB-.012,.035)
    slab(-W,W,0,.12,teak,YB-.035); rail(1.035,teak,.07,.06)
    for s in(-1,1):
        cyl((s*.62,YB-.12,.9),(s*W,YB-.12,.9),.028,brass,16)
        for x in np.arange(.8,6,.75): cyl((s*x,YB-.12,.9),(s*x,YB-.02,.93),.013,brass,8)
    slab(-W,W,2.38,2.5,navy,YB-.04,.03); slab(-W,W,2.5,2.8,white,YB-.02); rail(2.37,brass,.02,.035); rail(2.51,brass,.02,.035)
    def sea(seed):
        n=384; a=np.zeros((n,n,3))
        for i in range(3): a[:,:,i]=np.interp(np.linspace(0,1,n),[0,.45,.56,.565,.7,1],[rgb(c)[i] for c in('#2a78d8','#bfe4f8','#d8f0f8','#0a5a92','#0a7ab0','#04406a')])[:,None]
        g=noisy(n,n,10,seed); a[:n//2]+=(np.clip(g[:n//2]-.55,0,1)*420)[:,:,None]
        rs=np.random.RandomState(seed)
        for _ in range(500):
            y=rs.randint(int(n*.58),n); x=rs.randint(0,n-30); w=rs.randint(4,8+(y-n//2)//8); a[y:y+2,x:x+w]+=70
        return a
    for k,x in enumerate((-1.35,1.35)):
        z=1.72; disc(x,YB-.07,z,.28,.02,picture(sea(k+3),'xz',x-.28,z-.28,.56,.56,.1,emit=.95,base=False),48)
        ring(x,YB-.08,z,.3,.05,brass); ring(x,YB-.09,z,.365,.016,brass)
        for i in range(10): a=i*math.pi/5; ball(x+.335*math.cos(a),YB-.11,z+.335*math.sin(a),.018,.014,.018,brass)
    frame(teak,.1,.085); leaf(white)
    for x in(-.455,.455): box(x,FRONT-.004,1.06,.012,.008,2.1,brass,0)
    disc(0,FRONT-.012,1.66,.17,.01,picture(sea(9),'xz',-.17,1.49,.34,.34,.1,emit=.95,base=False),48); ring(0,FRONT-.025,1.66,.19,.035,brass)
    for i in range(8): a=i*math.pi/4+.4; ball(.19*math.cos(a),FRONT-.058,1.66+.19*math.sin(a),.012,.01,.012,brass)
    figure(1.22,navy,M('#e0e0d8',.5),.19,.24); lever(brass,.37,.98); plinth_door(brass)
    # ship's wheel clock, lifebuoys and a towel locker
    z=2.62
    for i in range(8): a=i*math.pi/4; cyl((0,YB-.08,z),(.2*math.cos(a),YB-.08,z+.2*math.sin(a)*.8),.012,teak,8); ball(.2*math.cos(a),YB-.085,z+.16*math.sin(a),.02,.016,.02,teak)
    clock(0,z,brass,M('#e8e4d8',.4),ink,.085)
    for x in(-2.15,2.15):
        ring(x,YB-.11,1.66,.27,.075,red)
        for a in(45,135,225,315): ring(x,YB-.13,1.66,.27,.079,M('#e0e0da',.5),a-13,a+13,10)
        ring(x,YB-.11,1.66,.36,.008,M('#d8d0b0',.8))
    box(-.92,YB-.09,.55,.46,.14,.66,teak,.015); box(-.92,YB-.17,.55,.36,.012,.54,M('#7a4418',.3,coat=.6),.01); ball(-.8,YB-.19,.55,.02,.02,.02,brass)
    for k,c in enumerate(('#d8d8d0','#1c4a8a','#d8d8d0')): soft(-.92,YB-.11,.91+k*.055,.34,.14,.052,M(c,.9,sheen=.5),.022)
    bin_(.92,brass,navy,.13,.5)
    decks=[]
    tm=[wood(a,b,.25,'x',.4) for a,b in(('#6a3810','#a86c30'),('#7a421a','#b87a3c'),('#5a2e0c','#945a26'))]
    for j in range(46):
        y=-4.5+j*.13; x=-9-R.uniform(0,1.5)
        while x<9:
            w=R.uniform(1.2,2.2); decks.append((x+w/2,y,-.02,w-.006,.12,.04,R.randrange(3))); x+=w
    boxes(decks,tm); box(0,-1.5,-.06,2*W,6,.05,M('#140c06',.8),0)
    ceil(white)
    for x in np.arange(-8.4,9,1.05): box(x,-2.5,H-.06,.14,7,.14,white,.03)
    ceiling_lamps('#fff0d8',None,(-.1,-2.4),(.5,.5),2.6,brass)
    face=kit_tiles('pf',lin('#0c2456'),lin('#102a62'),lin('#a88a48'),.35,1.2,offset=0,rough=.2,coat=.7,mortar=.008); side=kit_tiles('ps',lin('#0a1e4a'),lin('#0e2454'),lin('#a88a48'),.33,1.2,axis='yz',offset=0,rough=.2,mortar=.008)
    return face,side,teak,dict(lamp='#fff2e0',power=30,fill=38)

def morocco():
    def zellige(bg,a_,b_,n=384,cells=3):
        im=canvas(n,n,bg); d=ImageDraw.Draw(im); c=n/cells
        def star(x,y,r,col,off=0,k=8,q=.62):
            d.polygon([(x+r*(1 if i%2==0 else q)*math.cos(i*math.pi/k+off),y+r*(1 if i%2==0 else q)*math.sin(i*math.pi/k+off)) for i in range(2*k)],fill=col)
        for i in range(cells+1):
            for j in range(cells+1):
                x,y=i*c,j*c; star(x,y,c*.5,a_); star(x,y,c*.34,'#e0d0a8'); star(x,y,c*.24,b_,math.pi/8); star(x,y,c*.1,'#c89428')
                x,y=x+c/2,y+c/2; star(x,y,c*.29,'#c89428',0,4,.45); star(x,y,c*.14,a_,math.pi/4,4,.5)
        return grain(im,.22,48)
    lower=picture(zellige('#0a5a5e','#10807a','#123a78'),'xz',0,.06,.6,.6,.12,coat=.8)
    clay=M('#a85a48',.8,var=.14,scale=2.4,bump=.35); brass=M('#c8983c',.22,1); cedar=wood('#2a0e06','#6a2c10',.3,'z',.4); plaster=M('#d0bca0',.7,var=.1,scale=30,bump=.4); teal=M('#0c6a68',.3,coat=.6)
    box(0,YB+.05,1.4,2*W,.1,2.8,clay,0); slab(-W,W,0,1.26,lower,YB-.02); rail(1.29,brass,.03,.04); slab(-W,W,1.31,1.38,picture(zellige('#123a78','#c89428','#10807a',128,1),'xz',0,1.31,.14,.14,.12,coat=.8),YB-.025); rail(1.4,teal,.035,.04)
    rail(.04,cedar,.09,.04); rail(2.66,cedar,.07,.05); slab(-W,W,2.7,2.8,teal,YB-.02)
    # horseshoe arch of carved plaster over the door
    def arch(r,m,d,t,cz=2.19):
        ring(0,YB-d,cz,r,t,m,-8,188,60)
        for s in(-1,1): cyl((s*r*.99,YB-d,0),(s*r*.99,YB-d,cz-.09),t,m,20)
    poly([(.54*math.cos(t),2.18+.54*math.sin(t)) for t in np.linspace(0,math.pi,40)],YB-.05,.04,picture(zellige('#0a5a5e','#d0bca0','#8a3424',256,2),'xz',-.3,2.18,.4,.4,.3,bump=.4))
    arch(.56,teal,.08,.028,2.18); arch(.64,plaster,.07,.05,2.18)
    for i in range(21):
        t=math.radians(i*9); ball(.64*math.cos(t),YB-.13,2.18+.64*math.sin(t),.022,.014,.022,teal if i%2 else brass)
    for s in(-1,1): box(s*.64,YB-.09,2.12,.18,.14,.07,plaster,.012); box(s*.64,YB-.09,.06,.17,.15,.12,plaster,.015)
    frame(cedar,.09,.06); leaf(cedar)
    for z in(.5,1.6):
        for x in(-.21,.21):
            for k,(r,m) in enumerate(((.19,brass),(.15,cedar),(.09,teal),(.04,brass))):
                pts=[(x+r*(1 if i%2==0 else .72)*math.cos(i*math.pi/8),z+r*(1 if i%2==0 else .72)*math.sin(i*math.pi/8)) for i in range(16)]
                poly(pts,FRONT-.006*(k+1),.008,m)
    for x in(-.42,.42):
        for z in np.arange(.12,2.1,.18): ball(x,FRONT-.004,z,.015,.012,.015,brass)
    figure(1.05,brass,M('#1c0a04',.4),.18,.23); ring(.32,FRONT-.04,1.05,.06,.012,brass); disc(.32,FRONT-.02,1.12,.025,.012,brass,16)
    # pierced lanterns throwing spots of light, a mirror, urns
    for x,z,c in((-1.12,2.0,'#ffb040'),(1.12,1.92,'#ffa030'),(-2.3,1.8,'#40d8c0'),(2.3,2.05,'#ff7050')):
        cyl((x,YB-.24,z+.2),(x,YB-.24,2.8),.005,brass,6)
        lathe([(0,-.22),(.05,-.17),(.12,-.06),(.13,.03),(.08,.12),(.1,.14),(.04,.2),(0,.25)],brass,(x,YB-.24,z),16,smooth=False)
        for j,(zz,r) in enumerate(((-.12,.092),(-.05,.124),(.03,.133),(.085,.108))):
            for i in range(9):
                a=math.pi+i*math.pi/8+(j%2)*.2; ball(x+r*math.cos(a),YB-.24+r*math.sin(a),z+zz,.015,.015,.019,glow(c,7))
        lamp((x,YB-.4,z),15,c,.02)
    for x in(-1.75,1.75):
        hw,z0,z1=.22,1.55,1.95
        sh=[(x-hw,z0),(x+hw,z0),(x+hw,z1)]+[(x+hw*math.cos(t),z1+hw*1.15*math.sin(t)**.8) for t in np.linspace(.05,math.pi-.05,18)]+[(x-hw,z1)]
        poly(sh,YB-.05,.02,M('#4a6a70',.12,1))
        path([(a,YB-.08,b) for a,b in sh+[sh[0]]],.024,brass)
    jar=[(.09,0),(.19,.1),(.23,.34),(.14,.56),(.07,.66),(.08,.76),(.11,.8),(.08,.81)]
    for x,s,m in((-1.0,.8,teal),(1.05,1.0,M('#8a2c1c',.2,coat=.8)),(1.42,.7,M('#123a78',.2,coat=.8))):
        lathe(jar,m,(x,YB-.3,0),32,s); ring(x,YB-.3,.34*s,.235*s,.0,brass); lathe([(.232,.32),(.238,.345),(.232,.37)],brass,(x,YB-.3,0),32,s)
    box(-1.75,YB-.2,.86,.64,.3,.06,plaster,.015); lathe([(.06,0),(.19,.1),(.18,.12),(.14,.1)],brass,(-1.75,YB-.22,.89),24)
    path([(-1.75,YB-.03,1.2),(-1.75,YB-.16,1.2),(-1.75,YB-.19,1.1)],.018,brass)
    floor(picture(zellige('#c8b090','#8a3c28','#0c5a60'),'xy',0,0,.9,.9,.12,coat=.6))
    ceil(cedar)
    for x in np.arange(-8.4,9,.7): box(x,-2.5,H-.04,.1,7,.09,teal if int(x*10)%2 else cedar,.01)
    for y in(-3.6,-1.2,.7): box(0,y,H-.09,2*W,.16,.14,cedar,.02)
    ceiling_lamps('#ffc880',None,(-.25,-2.4),(.35,.35),3,brass)
    face=picture(zellige('#0a5a5e','#10807a','#123a78'),'xz',SIDE,0,.7,.7,.12,coat=.8); side=picture(zellige('#0a5a5e','#10807a','#123a78'),'yz',0,0,.7,.7,.12,coat=.8)
    return face,side,brass,dict(lamp='#ffcc94',power=30,fill=44)

LOOKS={3:hotel,4:stadium,5:club,6:airport,7:petrol,8:victorian,9:lodge,10:japan,11:diner,12:cruise,13:morocco}

# ---------------- shooting, packing, composing ----------------
def side_wall(face,side,trim,o):
    """The side wall at SIDE; its face repeats every 2.1 m."""
    w=box(SIDE+3,DEPTH/2,H/2,6,DEPTH,H,face,0); w.data.materials.append(side)
    for f in w.data.polygons:
        if abs(f.normal.x)>.5: f.material_index=1
    if 'sidelogs' in o:
        logs,stone=o['sidelogs']
        for k in range(14): cyl((SIDE,0,.44+k*.175),(SIDE,DEPTH,.44+k*.175),.06,logs[k%3],16)
        for j,h in enumerate((.06,.19,.32)):
            for i in range(3): box(SIDE,.17+i*.33+(j%2)*.08,h,.1,.31,.12,stone[(i+j)%4],.03)
    else:
        box(SIDE-.006,DEPTH/2,.05,.02,DEPTH,.1,trim,.004); box(SIDE+3,-.006,.05,6,.02,.1,trim,.004)
    if 'extra' in o: o['extra']()

def build(n,samples):
    global R
    R=random.Random(n*17); S.R=random.Random(n*13); S._M.clear()
    s=reset(samples)
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.look='None'
    c=s.cycles; c.max_bounces=4; c.diffuse_bounces=2; c.glossy_bounces=3; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    s.world.node_tree.nodes['Background'].inputs[1].default_value=.2
    face,side,trim,o=LOOKS[n]()
    col=lin(o['lamp'])
    ceil_l=[light(1.05+2.1*i,.05,H-.2,1.0,.3,o['power'],col) for i in range(-3,3)]
    light(0,-4.2,2.3,7,1.6,o['fill']*1.7,lin('#eef2ff'),(math.radians(64),0,0))
    return face,side,trim,o,ceil_l

def shots(n,out,samples,k):
    face,side,trim,o,ceil_l=build(n,samples)
    for name,a,ppm in(('wall',(-3,3,.17,2.66),300),('floor',(-7.5,7.5,-1.3,.2),150),('ceil',(-7.5,7.5,2.6,5.0),110)):
        shoot(f'{out}/{name}.png',*a,ppm*k)
    # the side wall alone: the room stays for its light and reflections
    for ob in bpy.context.scene.objects: ob.visible_camera=False
    for l in ceil_l[4:]: l.hide_render=True
    before=set(bpy.context.scene.objects)
    side_wall(face,side,trim,o)
    if o.get('pierglow'): box(SIDE+3,-.02,.1,6,.02,.025,glow('#10d8ff',6),.004); box(SIDE+3,-.02,2.34,6,.02,.025,glow('#ff1ca0',6),.004)
    light(SIDE+1,-1.6,2.4,1.6,.6,o['power']*.55,lin(o['lamp']),(math.radians(55),0,0))
    shoot(f'{out}/pier.png',SIDE-.3,SIDE+2.1,0,H,200*k)
    return o

def polish(png,o,bloom=True):
    im=Image.open(png).convert('RGBA'); alpha=im.getchannel('A'); c=im.convert('RGB'); W_,H_=c.size
    a=np.asarray(c,float)/255
    if bloom:
        hi=Image.fromarray((np.clip((a-.75)/.25,0,1)*a*255).astype(np.uint8)).resize((max(1,W_//4),max(1,H_//4)))
        l=0; k=W_/1800
        for r,g in((2,.5),(7,.4),(20,.3)): l=l+g*np.asarray(hi.filter(ImageFilter.GaussianBlur(r*max(k,.3))).resize((W_,H_),Image.BILINEAR),float)/255
        a=1-(1-a)*(1-np.clip(l*o.get('bloom',.35),0,1))
    c=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
    c=ImageEnhance.Color(c).enhance(o.get('sat',1.1))
    c.putalpha(alpha); return c

PLACES={'wall':(0,0,1800,747),'pier':(1804,0,480,560),'floor':(0,751,2250,225),'ceil':(0,980,1650,264)}
def pack(tmp,out,o,k):
    sheet=Image.new('RGBA',(round(2284*k),round(1244*k)))
    for name,(x,y,w,h) in PLACES.items(): sheet.paste(polish(f'{tmp}/{name}.png',o),(round(x*k),round(y*k)))
    raw=os.environ.get('RAW')
    if raw: sheet.save(f'{raw}/wc-{os.path.basename(out)[3:-5]}.png')
    encode(sheet,out)
def encode(sheet,out,limit=100):
    """WebP under `limit` KiB: busy sheets lose a little grain before they lose edges."""
    q=74; soften=0
    while True:
        (sheet.filter(ImageFilter.GaussianBlur(soften)) if soften else sheet).save(out,'WEBP',quality=q,alpha_quality=80,method=6)
        if os.path.getsize(out)<=limit*1024 or q<=40: break
        q-=4
        if q<60 and soften<1: soften+=.35; q=68
    print(out,os.path.getsize(out)//1024,'KiB q',q,'soften',round(soften,2))

def compose(path_,n):
    """The room as the game assembles it, with two urinals, for looking over (300 px to the metre)."""
    sh=Image.open(path_).convert('RGBA'); sh=sh.resize((2284,1244),Image.LANCZOS)
    part=lambda k:(sh.crop((PLACES[k][0],PLACES[k][1],PLACES[k][0]+PLACES[k][2],PLACES[k][1]+PLACES[k][3])))
    W_,G=1800,1000; im=Image.new('RGBA',(W_,1260),(20,24,28,255))
    def put(p,x,y): im.alpha_composite(p,(round(x),round(y))) if x>=0 and y>=0 else im.paste(p,(round(x),round(y)),p)
    c=part('ceil').resize((4500,720)); put(c,(W_-4500)/2,G-5*300)
    f=part('floor').resize((4500,450)); put(f,(W_-4500)/2,G-.2*300)
    put(part('wall'),0,G-2.66*300)
    p=part('pier').resize((720,840))
    for d in(1,-1):
        q=p if d>0 else p.transpose(Image.FLIP_LEFT_RIGHT)
        put(q,W_/2+2.1*300-.3*300 if d>0 else W_/2-2.1*300-2.1*300,G-840)
    fx=Image.open(f'{ART}/wc-fixtures.webp').convert('RGBA').crop((225,0,450,609))
    t=TONES[n]
    if t:
        al=fx.getchannel('A'); v=int(t[7:9],16)/255
        fx=Image.blend(fx.convert('RGB'),Image.new('RGB',fx.size,t[:7]),v).convert('RGBA'); fx.putalpha(al)
    for d in(1,-1):
        q=fx if d>0 else fx.transpose(Image.FLIP_LEFT_RIGHT)
        put(q,W_/2+2.1*300-225 if d>0 else W_/2-2.1*300,G-2*300)
    return im.convert('RGB')

if __name__=='__main__':
    import argparse, time
    ap=argparse.ArgumentParser(); ap.add_argument('look',type=int); ap.add_argument('--preview'); ap.add_argument('--compose'); ap.add_argument('--samples',type=int); a=ap.parse_args()
    t=time.time(); n=a.look; tmp=tempfile.mkdtemp(prefix='wc-'); k=.27 if a.preview else 1
    out=a.preview or OUTDIR; os.makedirs(out,exist_ok=True)
    o=shots(n,tmp,a.samples or (16 if a.preview else 24),k)
    pack(tmp,f'{out}/wc-{n}.webp',o,k)
    view=a.preview or a.compose
    if view: compose(f'{out}/wc-{n}.webp',n).resize((900,630),Image.LANCZOS).save(f'{view}/view-{n}.png')
    print('seconds',round(time.time()-t)); shutil.rmtree(tmp,ignore_errors=True); shutil.rmtree(S.TMP,ignore_errors=True)
