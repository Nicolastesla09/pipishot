"""Everyday office places, 69-78. Same command line as realrooms.py:

    REAL_TEX=/path/to/textures python tools/office.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as K
import eras2 as E
import numpy as np
from mathutils import Vector, Matrix
from eras2 import mat,flat,inst,tube,blade,data,leafmat,sky,sun,lumpy,nz,pick,rnd
bpy,D=K.bpy,K.D
Surface,block,mesh,prism,lathe,lamp,emitter,lin,rod=K.Surface,K.block,K.mesh,K.prism,K.lathe,K.lamp,K.emitter,K.lin,K.rod

# ---------------- kit ----------------
def paint(name,col,rough=.6,coat=0,var=.12,bump=.0008,**d):
    """A painted or moulded surface with a little wear."""
    s=Surface(name,rough,col=col,coat=coat); s.col=s.mix(s.col,s.rgb('#3a342c'),s.span(s.noise(2.5,9),.45,.75,0,var)); s.height.append((s.noise(60,3),bump))
    s.rough=s.span(s.noise(4,8),.35,.7,rough*.75,min(1,rough*1.3))
    d.setdefault('crease',.7); d.setdefault('blotch',.15); s.dirt(**d); return s.done()
def metal(name,col='#a8acb0',rough=.3):
    s=Surface(name,rough,.95,col); s.rough=s.span(s.noise(3,9,(1,1,.2)),.35,.7,rough*.6,rough*1.7); s.dirt(blotch=.2,crease=.6); return s.done()
def glass(name,tint='#d8ecec',a=.08,rough=.02):
    s=Surface(name,rough,col=tint); s.put(s.p,'Alpha',s.span(s.noise(1.4,8,(1,1,.4)),.5,.8,a,a*3)); return s.done()
def box(x,y,z,sx,sy,sz,m,bev=.012,rz=0): return block(x,y,z,sx,sy,sz,m,bev,(0,0,rz))
def on(x0,x1,z0,z1,y,m,bev=.008,d=.04): return block((x0+x1)/2,y,(z0+z1)/2,x1-x0,d,z1-z0,m,bev)
def carpet(c0,c1,size=.6,tex='dirty_carpet'):
    ms=[mat('carpet%d'%i,tex,1.1,c,.15,b,.012,(.85,1),(i*.3,i*.7,0),blotch=.6,crease=.5) for i,(c,b) in enumerate((c0,c1))]
    y=3.2; j=0
    while y<10:
        x=-7+(j%2)*size
        k=j
        while x<7: block(x+size/2,y+size/2,-.03,size-.003,size-.003,.06,ms[k%2],.003); x+=size; k+=1
        y+=size; j+=1
def tiles(c0,c1,size=.6,rough=.9):
    """Carpet tiles light enough for a figure to read against: speckled pile, two shades."""
    ms=[]
    for i,c in enumerate((c0,c1)):
        t=Surface('pile%d'%i,rough,col=c,spec=.15)
        t.col=t.mix(t.col,t.rgb('#4a4844'),t.span(t.noise(90,2),.52,.68,0,.45)); t.col=t.mix(t.col,t.rgb('#5c5448'),t.span(t.noise(1.6,9),.52,.72,0,.4))
        t.height.append((t.noise(120,3),.003)); ms.append(t.done())
    block(0,6.6,-.08,18,8,.1,flat('under','#3c3a38',.9),0)
    y=3.2; j=0
    while y<10:
        x=-7+(j%2)*size; k=j
        while x<7: block(x+size/2,y+size/2,-.03,size-.005,size-.005,.06,ms[k%2],.004); x+=size; k+=1
        y+=size; j+=1
def slabs(ms,w,d,gap=.004,offset=.5,y0=3.2,y1=10,groutcol='#2c2820'):
    block(0,6.6,-.08,18,8,.1,flat('grout',groutcol,.8),0)
    y=y0; j=0
    while y<y1:
        x=-7+(j%2)*w*offset
        while x<7: block(x+w/2,y+d/2,-.04+rnd(-.0012,.001),w-gap,d-gap,.08,pick(ms),.004); x+=w
        y+=d; j+=1
def ceiling(col='#c8c4bc',z=3.3,panels=(),power=45,light='#e8f0ff'):
    """A grid ceiling with lit panels."""
    tile=paint('ceil',col,.9,var=.2,bump=.004,blotch=.5); bar=paint('tbar','#b8b8b4',.4)
    block(0,6.5,z+.08,16,7.2,.1,tile,0)
    for x in np.arange(-6.6,7,1.2): block(x,6.7,z+.025,.028,6.8,.02,bar,.002)
    for y in np.arange(4.0,10.1,1.2): block(0,y,z+.024,16,.028,.02,bar,.002)
    for x,y in panels:
        block(x,y,z+.022,1.1,.55,.015,emitter(light,3.0),0); lamp('AREA',(x,y,z-.02),power,light,(1.1,.55),(x,y,0))
def wall(m,y=10.02,z1=4.8,skirt=None,holes=()):
    xs=sorted(set([-7,7]+[v for h in holes for v in h[:2]])); zs=sorted(set([0,z1]+[v for h in holes for v in h[2:]]))
    for a,b in zip(xs,xs[1:]):
        for c,d in zip(zs,zs[1:]):
            if not any(h[0]<=a and b<=h[1] and h[2]<=c and d<=h[3] for h in holes): mesh([(a,y,c),(b,y,c),(b,y,d),(a,y,d)],[(0,1,2,3)],m)
    if skirt:
        spans=[(-7,7)]
        for h in holes:
            if h[2]<.1: spans=[s for a,b in spans for s in ((a,min(b,h[0])),(max(a,h[1]),b)) if s[1]>s[0]]
        for a,b in spans: block((a+b)/2,y-.015,.06,b-a,.02,.12,skirt,.004)
def cable(pts,m,r=.008):
    out=[]
    for a,b in zip(pts,pts[1:]):
        a,b=Vector(a),Vector(b)
        for k in range(10):
            t=k/10; p=a.lerp(b,t); out.append(tuple(p+Vector((.03*nz(p.x*9,p.y*9,k),.02*nz(p.y*7,p.z*7),0))*math.sin(math.pi*t)))
    out.append(tuple(pts[-1])); rod(out,r,m,1)
def mug(x,y,z,m,s=1.0,turn=0):
    lathe([(0,0),(.036*s,0),(.042*s,.008),(.042*s,.098*s),(.037*s,.1*s),(.035*s,.02),(0,.015)],m,(x,y,z),24)
    rod([(x+math.cos(turn)*(.04+.028*math.sin(a))*s,y+math.sin(turn)*(.04+.028*math.sin(a))*s,z+(.052-.03*math.cos(a))*s) for a in np.linspace(0,math.pi,10)],.007*s,m,2)
NOTES=('#e8d44c','#f0a0a8','#98d488','#88c8e8','#f0b050')
def sticky(x,y,z,s=.09,i=None):
    m=paint('sticky%d'%K.R.randrange(999),NOTES[K.R.randrange(5) if i is None else i],.85,var=.08,crease=0)
    b=rnd(-.12,.12); V=[(x+(u*math.cos(b)-v*math.sin(b))*s/2,y-(.012 if v<0 else 0),z+(u*math.sin(b)+v*math.cos(b))*s/2) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
    mesh(V,[(0,1,2,3)],m)
def sheet(x,y,z,w,h,m,tilt=.04):
    b=rnd(-tilt,tilt); V=[(x+u*w/2*math.cos(b)-v*h/2*math.sin(b),y-rnd(0,.006),z+u*w/2*math.sin(b)+v*h/2*math.cos(b)) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
    mesh(V,[(0,1,2,3)],m)
def stack(x,y,z,n,w,d,m,h=.006,wobble=.05):
    for i in range(n): box(x+rnd(-.008,.008),y+rnd(-.008,.008),z+i*h+h/2,w,d,h*.86,m,.001,rnd(-wobble,wobble))
def plant(x,y,h,z=0,dead=.4,potc='#7a5a48'):
    """A potted plant that nobody waters."""
    pot=paint('pot%d'%K.R.randrange(999),potc,.6,low=.4)
    r=.11+h*.07
    lathe([(0,0),(r*.7,0),(r,r*1.6),(r*1.08,r*1.62),(r*1.08,r*1.75),(r*.9,r*1.75),(r*.88,r*1.5),(0,r*1.5)],pot,(x,y,z),28)
    lv=[leafmat('pl%d'%K.R.randrange(999),a,b,.3,.4) for a,b in (('#243c18','#486c24'),('#7a5c1c','#b08c38'),('#4a3018','#7a5428'))]
    stem=flat('stem','#5a5030',.8)
    for k in range(int(12+h*14)):
        a=rnd(0,6.28); q=k/(12+h*14); deadly=K.R.random()<dead
        base=Vector((x,y,z+r*1.5)); tip=base+Vector((math.cos(a)*r*rnd(.5,2.2),math.sin(a)*r*rnd(.4,1.6),h*rnd(.25,1.0)*(.55 if deadly else 1)))
        tube([tuple(base),tuple(base.lerp(tip,.5)+Vector((0,0,h*.12))),tuple(tip)],[.008,.006,.003],stem,0)
        V=[]; F=[]
        for j in range(3):
            aa=a+(j-1)*.8+rnd(-.3,.3); blade(V,F,tip,(math.cos(aa),math.sin(aa),rnd(-.2,.4)),(0,0,1),rnd(.1,.2)*(.7+h*.4),rnd(.05,.09),rnd(1.2,2.2) if deadly else rnd(.2,.7),.25,6)
        K.link(D.objects.new('lf',data(V,F,lv[1+(k%2)] if deadly else lv[0])))
    for _ in range(4):
        V=[]; F=[]; a=rnd(0,6.28); blade(V,F,(x+math.cos(a)*r*rnd(1.1,1.8),y+math.sin(a)*r*rnd(1.1,1.6),z+.006),(rnd(-1,1),rnd(-1,1),0),(0,0,1),.11,.05,.02,.2,5)
        K.link(D.objects.new('lf',data(V,F,lv[2])))
def chair(x,y,rz,seatm,framem,high=1.0,arms=True,back=True):
    """A swivel chair; at rz=0 its back is away from the camera."""
    before=set(bpy.context.scene.objects)
    for k in range(5):
        a=k*1.2566; rod([(0,0,.11),(.3*math.cos(a),.3*math.sin(a),.07)],.022,framem)
        lathe([(0,-.02),(.032,-.02),(.032,.02),(0,.02)],framem,(.3*math.cos(a),.3*math.sin(a),.034),12,(math.pi/2,0,a))
    rod([(0,0,.1),(0,0,.46)],.03,framem); box(0,0,.44,.2,.2,.05,framem)
    lumpy(box(0,0,.5,.48,.46,.09,seatm,.04),0,.1,0)
    if back: rod([(0,.18,.46),(0,.27,.5),(0,.28,.7)],.022,framem)
    n=9 if back else 0; V=[]
    for j in range(n+1 if back else 0):
        v=j/n; z=.64+v*.55*high; w=.22*(1-.25*v**4)
        for i in range(9):
            u=i/4-1; V.append((u*w,.27+.04*v-.055*u*u+.025*math.sin(math.pi*v),z))
    if back: o=mesh(V,[(j*9+i,j*9+i+1,(j+1)*9+i+1,(j+1)*9+i) for j in range(n) for i in range(8)],seatm,True); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.055; so.offset=0
    if arms:
        for s_ in (-1,1): rod([(s_*.2,.12,.47),(s_*.29,.1,.52),(s_*.29,.08,.67)],.018,framem); box(s_*.29,-.02,.69,.065,.3,.035,framem,.014)
    bpy.context.view_layer.update(); M=Matrix.Translation((x,y,0))@Matrix.Rotation(rz,4,'Z')
    for o in set(bpy.context.scene.objects)-before: o.matrix_world=M@o.matrix_world
def city(y,n,z0,h0,h1,base,air,most,lit=.7,seed=0):
    """Towers beyond a window."""
    def facade(i,col,win):
        s=Surface('tw%d'%i,.5,col=col)
        g=s.n('SeparateXYZ',{'Vector':s.pos()},out='X'); z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
        def band(v,p): f=s.n('Math',{0:v,1:p},operation='PINGPONG'); return s.math('MULTIPLY',s.span(f,p*.3,p*.3+.03),s.span(f,p*.85,p*.85+.03,1,0))
        w=s.math('MULTIPLY',band(g,.8),band(z,1.0))
        on_=s.span(s.n('TexWhiteNoise',{'Vector':s.n('VectorMath',{0:s.pos((1/1.6,1/1.6,1/2.0))},operation='FLOOR')},out='Value'),1-lit,1.02-lit)
        s.col=s.mix(s.col,s.rgb('#283040'),w); s.put(s.p,'Emission Color',s.rgb(win)); s.put(s.p,'Emission Strength',s.math('MULTIPLY',s.math('MULTIPLY',w,on_),1.8,False))
        return E.fog(s.done(),y*.6,y*2.2,most,air)
    fs=[facade(seed*10+i,c,w) for i,(c,w) in enumerate(base)]
    for i in range(n):
        x=-y*.8+1.6*y*(i+rnd(0,.8))/n; h=rnd(h0,h1); w=rnd(2,4.5)*y/60
        block(x,y+rnd(-y*.12,y*.12),(h+z0)/2,w,w,h-z0,pick(fs),0)
def slats(x,y0,y1,z0,z1,n,fill=.45):
    """Out of sight: a blind for the sun to come through."""
    m=flat('blindoff','#202020',.9)
    for k in range(n):
        z=z0+(z1-z0)*(k+.5)/n; o=block(x,(y0+y1)/2,z,.04,y1-y0,(z1-z0)/n*fill,m,0); o.visible_camera=False; o.visible_glossy=False

# ---------------- 69, Pantry ----------------
def pantry():
    sky([(0,'#f0d8b8'),(1,'#a0c0e0')],None,.5)
    wm=paint('wallp','#d8c49c',.75,blotch=.25,streak=.2,low=.3)
    wall(wm,skirt=paint('skirt','#5a4634',.5))
    ceiling('#d0ccc0',3.35,((-1.2,8.2),(2.6,8.2)),25,'#fff4e0')
    ms=[mat('pt%d'%i,'floor_tiles_06',1.3,c,.3,b,.004,(.25,.6),(i*.4,i*.9,0),blotch=.5,crease=.7) for i,(c,b) in enumerate((('#f4e0c0',1.5),('#e8d0ac',1.45)))]
    slabs(ms,.45,.45,.006,0)
    # splash tiles
    tm=[paint('sp%d'%i,c,.15,.3,.1,crease=.9) for i,c in enumerate(('#7cb0a4','#8cbcb0','#70a498'))]
    for j in range(5):
        x=-2.15+(j%2)*.1
        while x<.95: on(x+.003,x+.197,.93+j*.105,.93+j*.105+.099,10.0,pick(tm),.006,.02); x+=.2
    cab=paint('cab','#eee6d4',.35,.3,low=.4,streak=.15); top=mat('top','marble_01',1.4,'#8a7a68',.3,.7,.002,(.2,.4),crease=.6,blotch=.3); hm=metal('handle')
    black=paint('cm','#1c1c20',.22,.5,.1); chrome=metal('chrome','#c8ccd0',.15); paper=paint('paper','#f0ede4',.9,var=.06,crease=0); hm=metal('handle')
    cups=[paint('cup%d'%i,c,.2,.5,.08) for i,c in enumerate(('#f0ece0','#c4483c','#305c8c','#e0a830','#48785c','#f0ece0'))]
    def kitchen():
        X0,X1=-2.2,.98
        box((X0+X1)/2,9.72,.06,X1-X0,.5,.12,paint('kick','#2a241e',.7))
        w=(X1-X0)/5
        for i in range(5):
            cx=X0+w*(i+.5); box(cx,9.7,.47,w-.008,.56,.72,cab,.006)
            box(cx,9.41,.45,w-.03,.02,.66 if i!=2 else .2,cab,.006)
            rod([(cx+w*.3,9.385,.55),(cx+w*.3,9.385,.73)],.011,hm)
            if i==2:
                for z in (.12+.2,.55): box(cx,9.41,z-.02,w-.03,.02,.19,cab,.006); rod([(cx-.1,9.385,z+.03),(cx+.1,9.385,z+.03)],.011,hm)
        box((X0+X1)/2,9.66,.855,X1-X0+.05,.68,.05,top,.008)
        for i in range(4):
            cx=X0+w*(i+.5)
            box(cx,9.85,2.1,w-.008,.34,.72,cab,.008); rod([(cx+w*.36,9.665,1.8),(cx+w*.36,9.665,2.0)],.01,hm)
        # sink and tap
        steel=metal('sink','#b4b8bc',.22); hole=flat('hole','#181a1c',.3,.6)
        box(-.55,9.6,.884,.62,.42,.008,steel,.003); box(-.55,9.58,.889,.5,.32,.004,hole,.01)
        rod([(-.55,9.84,.88),(-.55,9.84,1.12),(-.55,9.78,1.2),(-.55,9.68,1.2),(-.55,9.63,1.15)],.018,steel,3)
        rod([(-.47,9.84,.9),(-.42,9.82,.99)],.012,steel)
        cups=[paint('cup%d'%i,c,.2,.5,.08) for i,c in enumerate(('#f0ece0','#c4483c','#305c8c','#e0a830','#48785c','#f0ece0'))]
        for i,(x,y) in enumerate(((-.66,9.55),(-.52,9.6),(-.43,9.52),(-1.05,9.5),(-1.17,9.66),(-.02,9.45),(.12,9.62))):
            mug(x,y,.88 if i>2 else .84,cups[i%6],rnd(.95,1.15),rnd(0,6))
        for k in range(3): lathe([(0,0),(.1,0),(.12,.014),(.11,.018),(.09,.008),(0,.008)],cups[0],(-1.0,9.72,.882+k*.016),32)
        # coffee machine, kettle, paper roll
        black=paint('cm','#1c1c20',.22,.5,.1); chrome=metal('chrome','#c8ccd0',.15)
        CX=.52
        box(CX,9.75,1.14,.5,.36,.5,black,.04); box(CX,9.56,1.37,.46,.03,.1,chrome,.008); box(CX,9.54,.91,.44,.26,.05,chrome,.006)
        box(CX,9.575,1.12,.22,.02,.24,black,.008)
        for x in (-.05,.05): rod([(CX+x,9.5,1.25),(CX+x,9.5,1.18)],.014,chrome)
        mug(CX,9.5,.935,cups[1],1.0,.3)
        for k,c in enumerate(('#48e060','#f0a030')): box(CX+.14+k*.05,9.555,1.3,.022,.008,.022,emitter(c,3),.003)
        lathe([(0,0),(.085,0),(.1,.04),(.09,.21),(.05,.25),(0,.26)],chrome,(-1.55,9.62,.88),32); rod([(-1.45,9.62,1.08),(-1.38,9.62,1.0),(-1.44,9.62,.92)],.012,black,2)
        lathe([(.018,0),(.062,0),(.062,.25),(.018,.25)],paint('roll','#f4f0e6',.95,crease=.4),(-1.92,9.68,.89),28)
        # fridge with blank notes
        fr=paint('fridge','#dce0e0',.22,.5,.08,streak=.25,low=.3)
        box(1.45,9.68,.99,.8,.62,1.94,fr,.04)
        box(1.45,9.36,1.53,.78,.02,.02,hole,.002)
        for z0,z1 in ((1.62,1.9),(.85,1.4)): rod([(1.13,9.36,z0),(1.11,9.33,z0+.04),(1.11,9.33,z1-.04),(1.13,9.36,z1)],.014,chrome)
        paper=paint('paper','#f0ede4',.9,var=.06,crease=0)
        for x,z,w_,h_ in ((1.4,1.25,.21,.29),(1.66,1.05,.18,.24),(1.55,1.74,.16,.12)):
            sheet(x,9.365,z,w_,h_,paper,.08); lathe([(0,0),(.022,0),(.016,.014),(0,.016)],pick(cups[1:5]),(x,9.357,z+h_/2-.025),12,(math.pi/2,0,0))
        for x,z in ((1.3,1.72),(1.72,1.4),(1.34,.82),(1.68,1.66),(1.72,.7)): sticky(x,9.36,z,.1)
        box(1.45,9.68,2.02,.34,.3,.12,paint('carton','#b08858',.8,var=.3),.008,.2)
    moved(Matrix.Translation((-.22,0,0)),kitchen)
    # water cooler
    body=paint('cooler','#e4e4e0',.3,.3,low=.3)
    box(-2.62,9.62,.5,.36,.36,1.0,body,.03); box(-2.62,9.43,.74,.26,.03,.22,black,.008)
    for x,c in ((-.06,'#3868c0'),(.06,'#c03830')): box(-2.62+x,9.41,.82,.035,.04,.05,paint('tap%s'%c,c,.3),.008)
    wg=Surface('bottle',.04,col='#88c4e8'); wg.put(wg.p,'Transmission Weight',.85); wg=wg.done()
    lathe([(0,1.0),(.05,1.0),(.055,1.08),(.15,1.13),(.16,1.16),(.155,1.25),(.165,1.26),(.155,1.27),(.155,1.4),(.165,1.41),(.155,1.42),(.15,1.55),(0,1.58)],wg,(-2.62,9.62,0),40)
    # clock without numbers, round table at the left
    lathe([(0,0),(.2,0),(.2,.03),(.18,.035),(.17,.02),(0,.02)],black,(1.45,9.99,2.65),40,(math.pi/2,0,0))
    lathe([(0,0),(.17,0)],paper,(1.45,9.964,2.65),40,(math.pi/2,0,0))
    for a,l in ((2.3,.09),(.6,.13)): rod([(1.45,9.95,2.65),(1.45+math.cos(a)*l,9.95,2.65+math.sin(a)*l)],.007,black)
    wood=mat('tbl','wood_table_worn',1.0,'#c09068',.8,.8,.003,(.3,.55),crease=.6,blotch=.4)
    lathe([(0,.72),(.55,.72),(.56,.735),(.55,.75),(0,.75)],wood,(-3.0,8.6,0),48); rod([(-3.0,8.6,0),(-3.0,8.6,.72)],.04,chrome); lathe([(0,0),(.3,0),(.28,.025),(0,.03)],chrome,(-3.0,8.6,0),32)
    mug(-2.82,8.45,.752,cups[2],1.1,2); stack(-3.2,8.6,.75,6,.22,.3,paper)
    chair(-3.3,7.9,.5,paint('seat','#c8682c',.55),chrome,.75,False)
    plant(2.6,9.55,1.0,0,.45)
    plant(.6,9.8,.3,.88,.2,'#b86838')
    box(-1.22,9.99,1.62,.6,.02,.02,hm,.002)
    cable([(.55,9.9,1.0),(.73,9.96,.95),(.77,9.98,1.2),(.77,9.99,1.5)],black)
    box(.77,9.99,1.54,.09,.02,.13,paper,.005)
    # ---- near, at the edges of the middle: the end of a counter, a door frame
    cab2=paint('cab2','#e4dcc8',.35,.3,low=.4); top2=mat('top2','marble_01',1.4,'#a89880',.3,.9,.002,(.2,.4),crease=.6,blotch=.3)
    box(-1.85,7.6,.44,1.0,.6,.88,cab2,.012); box(-1.85,7.6,.905,1.08,.68,.05,top2,.01)
    for x in (-2.1,-1.6): box(x,7.29,.45,.46,.02,.76,cab2,.006); rod([(x+.15,7.27,.55),(x+.15,7.27,.73)],.011,hm)
    lunchbox(-1.52,7.5,.93,'#38845c',.3); mug(-1.8,7.55,.93,cups[3],1.1,1.0)
    stack(-2.1,7.6,.93,4,.22,.3,paper,.004,.4)
    jfr=paint('jamb','#8c6440',.4,.2,low=.4)
    box(1.55,7.9,1.3,.12,.2,2.6,jfr,.012); box(2.14,7.9,2.66,1.3,.2,.12,jfr,.012)
    on(1.61,2.8,0,2.6,7.93,paint('door2','#b89468',.45,.2,low=.4),.006,.04)
    box(3.9,7.95,1.6,2.34,.14,3.2,paint('wallp2','#d0b88c',.75,blotch=.25,low=.3),.008); box(3.9,7.87,.06,2.34,.02,.12,jfr,.004)
    rod([(1.72,7.86,1.05),(1.86,7.86,1.05)],.018,hm); sticky(1.9,7.9,1.5,.14)
    lathe([(0,0),(.13,0),(.16,.34),(.17,.35),(.15,.35),(.13,.02)],paint('bin','#585c60',.45),(1.28,8.3,0),24)
    # morning sun through a blind at the left, out of sight
    slats(-4.6,6.5,11,.4,4.0,11,.4)
    sun(3.2,'#ffd098',(.72,.45,-.45),1.5)
    lamp('AREA',(0,4.0,3.0),110,'#f0e8e8',(6,1.5),(0,9,0))
    return dict(bloom=.4,vignette=.22,limit=188)

# ---------------- depth, scale and clutter ----------------
def moved(M,fn):
    """Run fn and move everything it made by M."""
    before=set(bpy.context.scene.objects); fn(); bpy.context.view_layer.update()
    for o in set(bpy.context.scene.objects)-before: o.matrix_world=M@o.matrix_world
def scaled(p,s,fn):
    p=Vector(p); moved(Matrix.Translation(p)@Matrix.Scale(s,4)@Matrix.Translation(-p),fn)
def onwall(p0,p1,m,z1,build,wally):
    """A wall standing at an angle, from p0 to p1 on the floor; build() draws on it as if it were the far wall at y=wally."""
    dx,dy=p1[0]-p0[0],p1[1]-p0[1]; a=math.atan2(dy,dx)
    mesh([(*p0,0),(*p1,0),(*p1,z1),(*p0,z1)],[(0,1,2,3)],m)
    moved(Matrix.Translation(((p0[0]+p1[0])/2,(p0[1]+p1[1])/2,0))@Matrix.Rotation(a,4,'Z')@Matrix.Translation((0,-wally,0)),build)
def veil(name,col,strength,pts,alpha):
    s=Surface(name,.9,col='#000000',spec=0); s.put(s.p,'Emission Color',lin(col)); s.put(s.p,'Emission Strength',strength); s.put(s.p,'Alpha',alpha)
    o=mesh(pts,[(0,1,2,3)],s.done()); o.visible_shadow=False; o.visible_diffuse=False
def jacket(x,y,top,rz,col,w=.56,drop=.68):
    """A jacket hung over the back of a chair or a hook."""
    m=mat('jk%d'%K.R.randrange(999),'denim_fabric',.4,col,.25,1.1,.004,(.85,1),crease=.8)
    def build():
        for face in (-1,1):
            V=[]; n=14
            for j in range(n+1):
                v=j/n; z=-drop*v*(1 if face<0 else .75); ww=w/2*(.62+.38*min(1,v*5))*(1+.06*v)
                for i in range(13):
                    u=i/6-1; V.append((u*ww,face*(.05+.015*v)+.035*nz(u*3,v*1.5,face)*min(1,v*3),z+.04*(1-u*u)*(1-v)-.02*abs(u)*v+(.035*nz(u*5,2) if j==n else 0)))
            mesh(V,[(j*13+i,j*13+i+1,(j+1)*13+i+1,(j+1)*13+i) for j in range(n) for i in range(12)],m,True)
        for s_ in (-1,1):
            tube([(s_*w*.36,0,-.01),(s_*w*.54,-.02,-.16),(s_*w*.6,-.04,-.42),(s_*w*.55,-.06,-.7)],[.07,.062,.05,.036],m,4)
        tube([(-.1,-.04,.03),(0,-.08,-.06),(.1,-.04,.03)],[.022,.018,.022],m,3)
    moved(Matrix.Translation((x,y,top))@Matrix.Rotation(rz,4,'Z'),build)
def umbrella(x,y,lean,col):
    m=paint('umb%d'%K.R.randrange(999),col,.45,.2); h=flat('handle',  '#3a2414',.35)
    def build():
        lathe([(0,.04),(.018,.12),(.07,.55),(.055,.62),(.012,.68),(0,.7)],m,(0,0,0),10)
        rod([(0,0,0),(0,0,.86)],.008,flat('um','#202024',.3,.8))
        rod([(0,0,.82),(0,0,.9),(.025,0,.94),(.06,0,.925),(.07,0,.89)],.016,h,3)
    moved(Matrix.Translation((x,y,0))@Matrix.Rotation(lean,4,'Y'),build)
def lunchbox(x,y,z,col,rz=.3):
    box(x,y,z+.04,.22,.15,.08,paint('lb',col,.3,.3),.025,rz); box(x,y,z+.092,.23,.16,.022,paint('lbl','#d8dcd8',.25,.4),.01,rz)
    box(x,y-.083,z+.075,.04,.012,.04,flat('lbc','#303438',.4),.004,rz)
def stain(x,y,z,r):
    s=Surface('stain%d'%int(x*7),.9,col='#6a4418'); s.put(s.p,'Alpha',s.span(s.noise(5,6),.3,.7,.25,.85))
    mesh([(x+r*math.cos(a)*(1+.35*nz(a*2,x)),y+r*.7*math.sin(a)*(1+.35*nz(a*2,y)),z) for a in np.linspace(0,6.283,24)[:-1]],[tuple(range(23))],s.done())

# ---------------- 70, Copier Corner ----------------
def copier():
    wm=paint('wallp','#b4bcc0',.75,blotch=.3,streak=.3,low=.4)
    DX0,DX1,DZ=.95,2.55,2.6
    wall(wm,skirt=paint('skirt','#70747a',.5),holes=((DX0,DX1,0,DZ),))
    ceiling('#c4c8cc',3.2,(),0); stain(-1.9,8.4,3.178,.42); stain(1.0,9.3,3.178,.2)
    tiles('#808890','#747c86',.55)
    hm=metal('rail'); white=paint('white','#e8e8e4',.3,.3,.1,low=.3); black=paint('black','#1c1e22',.3,.3); dg=paint('dgrey','#54585e',.45); paper=paint('paper','#eeece4',.9,var=.08,crease=.3)
    # ---- the doorway, and the corridor behind it
    fr=paint('frame','#5c6068',.35,.3,low=.4)
    for x in (DX0,DX1): box(x,9.99,DZ/2,.1,.16,DZ,fr,.01)
    box((DX0+DX1)/2,9.99,DZ+.04,DX1-DX0+.14,.16,.1,fr,.01)
    cw=paint('corr','#d8c8a4',.7,blotch=.3,low=.4)
    mesh([(DX0-.5,10,0),(DX0-.5,15,0),(DX0-.5,15,3),(DX0-.5,10,3)],[(0,1,2,3)],cw)
    mesh([(DX1+.9,10,0),(DX1+.9,15,0),(DX1+.9,15,3),(DX1+.9,10,3)],[(0,1,2,3)],cw)
    mesh([(DX0-.5,15,0),(DX1+.9,15,0),(DX1+.9,15,3),(DX0-.5,15,3)],[(0,1,2,3)],cw)
    mesh([(DX0-.5,10,2.95),(DX1+.9,10,2.95),(DX1+.9,15,2.95),(DX0-.5,15,2.95)],[(0,1,2,3)],cw)
    box(2.0,12.5,-.05,3.4,5.2,.1,paint('cfloor','#8c8478',.3),0)
    box(2.25,14.96,1.05,.95,.04,2.1,paint('cdoor','#8a5c38',.4,.3),.008); box(2.25,14.93,1.5,.3,.02,.6,emitter('#ffe4b0',1.3),.004); rod([(1.88,14.9,1.0),(2.0,14.9,1.0)],.016,hm)
    lamp('AREA',(1.9,12.2,2.9),60,'#ffd9a0',(.9,.9),(1.9,12.4,0)); box(1.9,12.2,2.93,.9,.5,.02,emitter('#ffe8c0',2.5),0)
    plant(1.35,13.6,.9,0,.8)
    # ---- tube fittings, one tube of them dead
    for x,dead in ((-2.0,False),(1.7,True)):
        box(x,8.6,3.14,1.5,.24,.07,white)
        for k,d in enumerate((-.06,.06)): rod([(x-.68,8.6+d,3.085),(x+.68,8.6+d,3.085)],.022,paint('deadtube','#787c78',.2) if dead and k==0 else emitter('#dcecff',5),3)
        lamp('AREA',(x,8.6,3.02),50 if dead else 95,'#d4e8ff',(1.4,.3),(x,9.0,0))
    # ---- the copier, big
    X,Y=-.45,9.2
    def machine():
        box(X,Y,.33,.98,.66,.5,white,.03); box(X,Y,.74,1.04,.7,.3,white,.035); box(X,Y,1.06,1.0,.68,.1,dg,.02)
        for x in (-.42,.42):
            for y in (-.26,.26): lathe([(0,-.025),(.04,-.025),(.04,.025),(0,.025)],black,(X+x,Y+y,.04),16,(0,math.pi/2,0))
        for z in (.18,.4): box(X,Y-.34,z,.9,.02,.19,white,.01); box(X,Y-.355,z+.05,.3,.015,.035,dg,.008)
        box(X,Y-.36,.76,.96,.02,.03,black,.003); box(X+.18,Y-.35,.66,.55,.05,.1,black,.01); stack(X+.18,Y-.33,.72,5,.32,.2,paper,.005,.15)
        box(X,Y,1.12,.8,.52,.012,black,.004); box(X-.18,Y,1.132,.07,.5,.014,emitter('#c8fff0',14),.003)
        block(X,Y+.27,1.34,.92,.05,.66,dg,.02,(-.62,0,0)); block(X,Y+.23,1.33,.82,.02,.56,white,.006,(-.62,0,0))
        box(X+.42,Y-.33,1.04,.3,.1,.13,black,.02); box(X+.42,Y-.385,1.05,.19,.006,.08,emitter('#4890e0',2.0),.002)
        for k,c in enumerate(('#48e060','#f0c030','#e04030')): box(X+.56,Y-.385,1.08-k*.035,.02,.006,.02,emitter(c,3),.002)
        sticky(X-.3,Y-.365,.87,.1,0); sticky(X+.34,Y-.365,.55,.09,1)
        mug(X+.3,Y+.02,1.11,paint('halfcup','#c4483c',.2,.5),1.0,2.6)
    scaled((X,Y,0),1.42,machine)
    lamp('AREA',(X-.23,Y,1.55),12,'#b0ffe8',(.12,.6),(X-.23,Y,3.0))
    # its cable, taped to the floor
    cable([(X+.5,Y+.4,.4),(X+.75,Y+.2,.012),(.6,8.55,.012),(1.6,8.7,.012),(2.4,9.3,.012),(2.9,9.95,.012),(2.9,9.98,.35)],black,.013)
    tape=paint('duct','#8c9098',.35,.2)
    for x,y,a in ((.62,8.56,.5),(1.2,8.62,1.7),(2.1,9.1,2.3)): box(x,y,.026,.09,.24,.004,tape,.001,a)
    # ---- shredder, over full
    S=-2.0; strip=[paint('strip%d'%i,c,.9,crease=.3) for i,c in enumerate(('#f0eee6','#d8d4c8','#f0e8b0'))]
    def shred(x,y,z,up=0):
        a=rnd(0,6.28); L=rnd(.06,.2); pts=[Vector((x,y,z))]
        for k in range(5): a+=rnd(-.6,.6); pts.append(pts[-1]+Vector((math.cos(a)*L/5,math.sin(a)*L/5,rnd(-.3,.3)*L/5*up)))
        side=Vector((-math.sin(a),math.cos(a),0))*.004
        mesh([tuple(p+side*s) for p in pts for s in (-1,1)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(5)],pick(strip))
    def shredder():
        box(S,9.1,.34,.46,.4,.66,dg,.04); box(S,9.1,.76,.5,.44,.18,black,.04); box(S,9.1,.855,.3,.03,.008,flat('slot','#050505',.6),.002)
        box(S,8.88,.36,.3,.02,.4,glass('win','#b0c0c8',.25),.01)
        for _ in range(260): shred(S+rnd(-.14,.14),9.1+rnd(-.08,.08),.86+abs(rnd(0,.12))*(1-abs(rnd(-.8,.8))),1.6)
        for _ in range(40): shred(S+rnd(-.1,.1),8.87,rnd(.18,.54),1)
    scaled((S,9.1,0),1.25,shredder)
    for _ in range(420): shred(S+rnd(-.6,.6)*rnd(.2,1),8.75+rnd(-.4,.25),.004+rnd(0,.02))
    # ---- cartons of paper: white ones with lids, brown ones, knocked about
    kraft=paint('kraft','#bc8c58',.85,var=.3,blotch=.35,low=.3); wcard=paint('wcard','#e4e0d4',.6,var=.2,low=.4); band=paint('band','#3c6cb0',.5); tp=paint('ptape','#a87c44',.2,.4)
    def carton(x,y,z,rz,white_=False,w=.46,d=.34,h=.3,lid=True):
        m=wcard if white_ else kraft
        lumpy(box(x,y,z+h/2,w,d,h,m,.02,rz),.014,.12,3)
        if white_:
            box(x,y,z+h-.03,w+.024,d+.024,.07,wcard,.012,rz+rnd(-.03,.03))
            box(x,y,z+h*.42,w+.004,d+.004,.07,band,.004,rz)
        else: box(x,y,z+h+.001,.08,d+.006,.004,tp,.001,rz); box(x,y,z+h-.06,.084,d+.01,.1,tp,.001,rz)
    for x,y,z,rz,wh in ((.62,9.55,0,.08,True),(1.1,9.5,0,-.14,False),(.65,9.55,.3,-.06,False),(1.07,9.52,.3,.16,True),(.8,9.53,.6,.24,True),(.3,8.95,0,.5,False),(3.25,9.45,0,-.2,True),(3.2,9.5,.3,.12,False)):
        carton(x,y,z,rz,wh)
    stack(.82,9.45,.905,14,.3,.21,paper,.006,.12)
    # ---- cork board
    cork=mat('cork','dirty_concrete',.35,'#c8884c',.2,1.5,.006,(.85,1),blotch=.5); frm=mat('frm','wood_table_worn',.8,'#8a5c3a',.8,.8,.002,(.35,.6))
    on(-2.55,-1.15,1.5,2.55,9.99,cork,.004,.02)
    for a,b,c,d in ((-2.59,-1.11,1.46,1.51),(-2.59,-1.11,2.54,2.59),(-2.59,-2.54,1.46,2.59),(-1.16,-1.11,1.46,2.59)): on(a,b,c,d,9.975,frm,.008)
    pins=[paint('pin%d'%i,c,.25) for i,c in enumerate(('#c83028','#2868b0','#e8b828'))]
    for x,z,w,h in ((-2.3,2.27,.3,.4),(-1.92,2.32,.28,.2),(-1.47,2.22,.3,.42),(-1.97,1.93,.24,.32),(-2.31,1.78,.28,.2),(-1.5,1.76,.3,.2)):
        sheet(x,9.972,z,w,h,paper,.1); lathe([(0,0),(.016,.004),(.008,.02),(0,.024)],pick(pins),(x,9.962,z+h/2-.025),10,(math.pi/2,0,0))
    for x,z in ((-2.2,2.03),(-1.75,1.7),(-1.27,2.4),(-1.87,2.48)): sticky(x,9.955,z,.11)
    # ---- shelf of binders past the door
    shelf=paint('shelf','#c8c8c4',.4)
    for z in (1.75,2.35):
        box(3.55,9.82,z,1.5,.32,.035,shelf,.006); x=2.86
        while x<4.2:
            w=rnd(.06,.1); h=rnd(.3,.34)
            if K.R.random()<.8: box(x+w/2,9.8,z+.02+h/2,w-.012,.27,h,paint('bd%d'%int(x*99+z*7),pick(('#40689c','#a8443c','#587c60','#484c58','#c8b898')),.45),.006); box(x+w/2,9.66,z+.14,w*.6,.004,.07,paper,.001)
            x+=w
    for x,y in ((.0,8.6),(-1.4,8.9),(1.9,9.5)): inst(E.rock(paper,1,.35,1),(x,y,.035),(rnd(0,6),rnd(0,6),0),.05)
    for _ in range(5): sheet_floor(rnd(-2.0,1.8),rnd(8.3,9.0),paper)
    # ---- near: a partition and a chair with a jacket on the left, a pillar on the right
    felt=mat('felt','denim_fabric',.5,'#90acc0',.25,2.0,.004,(.85,1),crease=.8,blotch=.5)
    box(-4.35,8.1,.84,2.0,.07,1.5,felt,.02); box(-4.35,8.1,1.61,2.04,.09,.05,hm,.012)
    for x in (-5.2,-3.4): box(x,8.1,.05,.08,.55,.06,black,.01)
    for x,z in ((-3.75,1.3),(-3.52,1.05)): sticky(x,8.055,z,.12)
    chair(-3.05,7.5,-.35,paint('seat','#5478a0',.6),black,.9,False)
    jacket(-2.96,7.79,1.2,-.35,'#c8a070')
    conc=mat('pillar','brushed_concrete',1.2,'#d8d4cc',.3,1.9,.01,(.6,.9),blotch=.6,streak=.5,low=.6)
    box(3.95,8.0,1.6,.8,.6,3.2,conc,.02)
    red=paint('ext','#c02c24',.25,.5); lathe([(0,0),(.08,0),(.085,.02),(.085,.4),(.05,.47),(.025,.5),(0,.5)],red,(3.72,7.62,.62),24); box(3.72,7.62,1.16,.05,.05,.09,black,.008); rod([(3.72,7.62,1.19),(3.6,7.62,1.14),(3.62,7.6,.85)],.014,black,3)
    umbrella(3.42,7.75,.14,'#28584c')
    lamp('AREA',(0,5.0,3.0),130,'#d0dcea',(6,1.5),(0,8.0,0))
    lamp('AREA',(-4.0,6.0,2.6),50,'#c8d8f0',(1.5,1),(-3.6,8.0,.8))
    lamp('AREA',(4.4,5.8,2.6),45,'#ffe0c0',(1,1),(3.6,8.0,1.0))
    lamp('AREA',(0,8.0,3.0),50,'#d4e8ff',(5,1),(0,8.2,0))
    E.beam(((1.05,.0+2.55),(2.45,2.55)),((.3,.02),(1.9,.02)),9.9,'#ffd9a0',.5,.16)
    return dict(bloom=.45,vignette=.22,limit=188,gamma=1.14)
def sheet_floor(x,y,m):
    a=rnd(0,6.28); mesh([(x+math.cos(a+t)*.18,y+math.sin(a+t)*.18,.003+rnd(0,.004)) for t in (.62,2.52,3.76,5.66)],[(0,1,2,3)],m)

# ---------------- 78, The Boss's Office ----------------
def highchair(x,y,rz,leather,framem):
    """The big leather chair: a high back with stitched channels and a headrest."""
    chair(x,y,rz,leather,framem,1,True,False)
    stitch=flat('stitch','#2c1408',.6)
    def build():
        def pt(u,v,face):
            w=.33*(1-.22*v**6)*(.92+.08*math.sin(math.pi*v*1.4))
            puff=.045*abs(math.sin((u*.5+.5)*math.pi*4))**.45*min(1,(1-abs(u))*5)*min(1,v*8,(1-v)*8)
            return (u*w,.3+.09*v-.07*u*u+face*(.035+puff)*(1-.3*abs(u)**6),.58+v*1.02)
        for face in (-1,1):
            V=[pt(i/32-1,j/40,face) for j in range(41) for i in range(65)]
            mesh(V,[(j*65+i,j*65+i+1,(j+1)*65+i+1,(j+1)*65+i) for j in range(40) for i in range(64)],leather,True)
            for u in (-.5,0,.5): rod([pt(u,j/20,face*.92) for j in range(1,20)],.004,stitch,1)
            rod([pt(i/12-1,.76,face*1.5) for i in range(1,24)],.005,stitch,1)
        for u in (-1,1): tube([pt(u,j/20,0) for j in range(21)],[.042]*21,leather,4)
        tube([pt(i/10-1,1,0) for i in range(21)],[.045]*21,leather,4)
        tube([pt(i/10-1,0,0) for i in range(21)],[.04]*21,leather,3)
        rod([(0,.2,.46),(0,.34,.55),(0,.34,.75)],.035,framem)
    moved(Matrix.Translation((x,y,0))@Matrix.Rotation(rz,4,'Z'),build)
def boss():
    sky([(0,'#e8c090'),(.2,'#c8a8a0'),(1,'#607098')],None,.8)
    panel=[mat('pan%d'%i,'wood_table_worn',1.6,c,.9,b,.002,(.16,.3),(i*.7,0,i*.3),blotch=.25,crease=.7) for i,(c,b) in enumerate((('#d89c64',2.3),('#c88c58',2.2),('#e4ac74',2.3)))]
    x=-7.0
    while x<7:
        m=pick(panel)
        for a,b in ((x,min(x+.6,-1.0)),(max(x,1.04),x+.6)):
            if b-a>.03: on(a+.004,b-.004,0,4.6,10.03,m,.01)
            if b-a>.3: on(a+.07,b-.07,1.15,2.9,10.0,pick(panel),.022,.025)
        on(x,x+.6,0,.95,10.035,panel[1],.006); on(x,x+.6,3.06,4.6,10.035,panel[1],.006)
        x+=.6
    trim=mat('trim','wood_table_worn',.9,'#7a4c2c',.9,.9,.001,(.15,.3))
    on(-7,7,.98,1.08,9.99,trim,.012,.06); on(-7,7,0,.14,9.99,trim,.008,.06); on(-7,7,3.02,3.14,9.99,trim,.012,.06)
    ceiling('#c8bca8',3.35,(),0); stain(2.0,8.8,3.328,.38)
    pl=[mat('par%d'%i,'wood_table_worn',1.4,c,.85,b,.002,(.14,.28),(i*.8,i*.3,0),blotch=.25,crease=.7) for i,(c,b) in enumerate((('#e8b880',2.4),('#d8a46c',2.2),('#f4c890',2.4)))]
    y=3.3; j=0
    while y<10:
        x=-7+(j%3)*.3
        while x<7: block(x+.45,y+.075,-.03,.894,.146,.06,pick(pl),.003); x+=.9
        y+=.15; j+=1
    rug=mat('rug','velour_velvet',1.2,'#cc6c5c',.25,2.4,.008,(.85,1),blotch=.5); edge=mat('rugedge','velour_velvet',.6,'#c8a060',.25,1.5,.006,(.85,1))
    box(-.3,8.75,.004,3.5,2.1,.008,edge,.003); box(-.3,8.75,.008,3.2,1.8,.008,rug,.003)
    # ---- the window: a bright evening behind blinds
    on(-.95,1.0,1.0,2.98,10.4,emitter('#ffd8a8',1.1),0)
    sl=paint('slat','#e4d8c0',.45,var=.2,crease=.4)
    for k in range(19): block(.025,10.05,1.12+k*.097,1.86,.07,.008,sl,.002,(.62+(.5 if k in (8,) else 0),(.04 if k==5 else 0),0))
    for x in (-.55,.6): rod([(x,10.0,1.0),(x,10.0,2.98)],.006,sl)
    for a,b,c,d in ((-1.04,-.9,.98,3.02),(.95,1.09,.98,3.02),(-1.04,1.09,2.94,3.06),(-1.04,1.09,.96,1.08)): on(a,b,c,d,9.97,trim,.014,.09)
    black=paint('black','#202024',.3,.3); brass=metal('brass','#d8ac60',.22); paper=paint('paper','#eeeae0',.9,crease=.3)
    leather=mat('leather','fabric_leather_02',.6,'#8c4428',.3,1.2,.006,(.22,.42),crease=.8)
    desk=mat('desk','wood_table_worn',1.3,'#8c4c28',.9,.9,.002,(.08,.24),blotch=.25,crease=.8)
    DX,DY=-.3,8.9
    highchair(DX+.25,DY+.62,math.pi+.28,leather,black)
    def deskset():
        box(DX,DY,.77,1.8,.82,.07,desk,.018)
        for s_ in (-.61,.61):
            box(DX+s_,DY+.02,.37,.52,.72,.74,desk,.012)
            for z in (.17,.4,.62): box(DX+s_,DY-.345,z,.45,.012,.18,desk,.01); rod([(DX+s_-.07,DY-.362,z+.02),(DX+s_+.07,DY-.362,z+.02)],.01,brass)
        box(DX,DY+.24,.42,.75,.04,.6,desk,.008); box(DX,DY-.04,.808,.8,.5,.006,leather,.002)
        stack(DX-.64,DY-.02,.805,16,.24,.32,paper,.006,.25); stack(DX+.62,DY+.08,.805,5,.24,.32,paper,.006,.5)
        mug(DX+.42,DY-.22,.81,paint('bossmug','#2c6048',.2,.5),1.15,.5)
        lunchbox(DX+.12,DY-.18,.81,'#b83c30',-.2)
        for k in range(3): rod([(DX-.3+k*.05,DY-.2,.818),(DX-.18+k*.07,DY-.28+k*.02,.818)],.006,(black,brass,paint('redpen','#b02820',.3))[k],2)
        L=DX-.42
        lathe([(0,0),(.11,0),(.1,.02),(.02,.035),(0,.035)],brass,(L,DY+.2,.805),24); rod([(L,DY+.2,.83),(L,DY+.2,1.1),(L,DY+.12,1.16)],.012,brass)
        rod([(L-.14,DY+.1,1.16),(L+.14,DY+.1,1.16)],.055,paint('shade','#287050',.12,.6),4); box(L,DY+.09,1.105,.24,.06,.006,emitter('#ffd890',9),.002)
    scaled((DX,DY,0),1.18,deskset)
    lamp('AREA',(DX-.46,DY+.05,1.18),14,'#ffc878',(.3,.12),(DX-.46,DY-.1,.6))
    def tank(x,y,z,w,d,h,frame):
        for sx in (-1,1):
            for sy in (-1,1): rod([(x+sx*w/2,y+sy*d/2,z),(x+sx*w/2,y+sy*d/2,z+h)],.014,frame)
        for zz in (z,z+h):
            for sy in (-1,1): rod([(x-w/2,y+sy*d/2,zz),(x+w/2,y+sy*d/2,zz)],.018,frame)
            for sx in (-1,1): rod([(x+sx*w/2,y-d/2,zz),(x+sx*w/2,y+d/2,zz)],.018,frame)
        mesh([(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y-d/2,z+h),(x-w/2,y-d/2,z+h)],[(0,1,2,3)],glass('tg%d'%int(x*9),'#d0f0f0',.04)).visible_shadow=False
    # ---- aquarium
    AX,AY=-2.0,9.45
    def aquarium():
        box(AX,AY,.4,1.05,.5,.8,desk,.012)
        for x in (-.26,.26): box(AX+x,AY-.26,.4,.48,.012,.68,desk,.01); rod([(AX+x*.15,AY-.275,.4),(AX+x*.15,AY-.275,.55)],.009,brass)
        aq=Surface('aqwater',.9,col='#104850'); zz=aq.n('SeparateXYZ',{'Vector':aq.pos()},out='Z'); aq.put(aq.p,'Emission Color',aq.mix(aq.rgb('#0c4050'),aq.rgb('#68d8e0'),aq.span(zz,.85,1.55))); aq.put(aq.p,'Emission Strength',aq.span(aq.noise(5,5),.3,.7,.5,1.1))
        on(AX-.49,AX+.49,.84,1.46,AY+.2,aq.done(),0,.01)
        tank(AX,AY,.81,1.0,.42,.68,black); box(AX,AY,1.54,1.04,.46,.09,black,.02)
        for _ in range(240): inst(E.rock(flat('agr%d'%K.R.randrange(3),pick(('#c0a078','#806850','#d8c8a8')),.8),1,.3,1),(AX+rnd(-.47,.47),AY+rnd(-.18,.14),.83+rnd(0,.02)),(0,0,0),rnd(.012,.025))
        wl=leafmat('aweed','#1c5820','#58a030',.4,.4)
        for x in (-.38,-.26,.3,.4):
            V=[]; F=[]
            for k in range(9): blade(V,F,(AX+x+rnd(-.04,.04),AY+.08,.84),(rnd(-.25,.25),rnd(-.2,.1),1),(0,1,0),rnd(.18,.4),.025,rnd(-.1,.2),.2,7,1.0)
            K.link(D.objects.new('w',data(V,F,wl)))
        fish=[paint('fish%d'%i,c,.25,.4,crease=0) for i,c in enumerate(('#f08020','#e8c030','#e84828'))]
        for i,(x,z,s_) in enumerate(((-.18,1.22,1),(.1,1.05,-1),(.22,1.3,1),(-.05,.98,1))):
            lathe([(0,-.072),(.022,-.054),(.036,0),(.024,.042),(.008,.066),(0,.072)],fish[i%3],(AX+x,AY-.1,z),12,(0,s_*math.pi/2,0))
            prism([(AX+x-s_*.06,z),(AX+x-s_*.12,z+.042),(AX+x-s_*.1,z),(AX+x-s_*.12,z-.042)],AY-.102,AY-.098,fish[i%3],.001)
    scaled((AX,AY,0),1.12,aquarium)
    lamp('AREA',(AX,AY-.05,1.6),14,'#a0f0ff',(.9,.3),(AX,AY-.05,.8))
    # ---- the terrarium, warm from inside, the branch empty
    TX,TY=1.3,8.85
    def terrarium():
        box(TX,TY,.34,1.0,.52,.68,desk,.012); box(TX,TY-.27,.34,.9,.012,.56,desk,.01)
        for x in (-.04,.04): rod([(TX+x,TY-.29,.35),(TX+x,TY-.29,.5)],.009,brass)
        tb=Surface('tback',.9,col='#201408'); zz=tb.n('SeparateXYZ',{'Vector':tb.pos()},out='Z'); xx=tb.n('SeparateXYZ',{'Vector':tb.pos()},out='X')
        tb.put(tb.p,'Emission Color',tb.mix(tb.rgb('#8c4c1c'),tb.rgb('#ffc868'),tb.span(zz,.75,1.55))); tb.put(tb.p,'Emission Strength',tb.span(tb.noise(3,6),.35,.65,.35,1.0))
        on(TX-.47,TX+.47,.72,1.54,TY+.23,tb.done(),0,.01)
        box(TX,TY,.7,.98,.46,.05,black,.01)
        for _ in range(420): inst(E.rock(flat('bark%d'%K.R.randrange(3),pick(('#b47c48','#8a5c34','#d8a868')),.9),1,.4,1),(TX+rnd(-.45,.45),TY+rnd(-.2,.18),.735+rnd(0,.025)),(rnd(0,3),rnd(0,3),rnd(0,6)),(rnd(.015,.035),rnd(.01,.02),.008))
        br=mat('branch','bark_brown_02',.25,'#6c4c34',.6,.8,.008,(.6,.9))
        tube([(TX-.44,TY+.06,.74),(TX-.22,TY,.98),(TX+.05,TY-.02,1.08),(TX+.28,TY,1.22),(TX+.46,TY+.06,1.36)],[.055,.05,.042,.03,.018],br,5)
        tube([(TX+.05,TY-.02,1.08),(TX+.02,TY-.05,1.26),(TX-.16,TY-.02,1.38)],[.028,.02,.01],br,3)
        inst(E.rock(mat('trock','rock_surface',.4,'#706860',.4,.8,.01,(.6,.9)),1,.4,3,.6),(TX+.24,TY-.05,.77),(0,0,1),(.19,.13,.14))
        leaf=leafmat('tleaf','#28501c','#649038',.4,.35); V=[]; F=[]
        for k in range(26): blade(V,F,(TX-.34+rnd(-.05,.05),TY+.05,.74),(rnd(-1,1),rnd(-1,.6),rnd(.5,1.6)),(0,0,1),rnd(.12,.24),.05,rnd(.3,1),.2,6)
        K.link(D.objects.new('tl',data(V,F,leaf)))
        tank(TX,TY,.72,.96,.44,.86,black); box(TX,TY,1.6,.99,.47,.045,black,.012)
        lathe([(.035,.17),(.055,.12),(.12,.0),(.11,-.005)],metal('hood','#a0a4a8',.3),(TX-.14,TY-.05,1.66),24)
        lathe([(0,.005),(.055,.01),(.05,.045),(0,.055)],emitter('#ff9430',16),(TX-.14,TY-.05,1.64),14)
    scaled((TX,TY,0),1.2,terrarium)
    lamp('AREA',(TX,TY-.05,1.86),22,'#ffa850',(.9,.3),(TX,TY,.9))
    cable([(TX,TY+.1,2.02),(TX+.4,9.8,1.8),(TX+.75,9.97,.8),(TX+.8,9.8,.02)],black)
    # ---- the putter against the desk, balls, a shoe-worn case
    chrome=metal('chrome','#c8ccd0',.15)
    rod([(.86,8.05,.04),(.82,8.45,.86)],.012,chrome,3); rod([(.823,8.4,.76),(.818,8.48,.92)],.02,black,3); box(.83,8.02,.03,.14,.055,.05,chrome,.016,.25)
    ball=paint('golfball','#f0f0ea',.3,.4,crease=.2)
    for x,y in ((1.05,7.95),(1.2,8.1),(.55,7.8)): inst(E.rock(ball,1,0,3),(x,y,.024),(0,0,0),.024)
    for x,z,w,h,c in ((-2.45,2.3,.55,.7,'#7898b0'),(-1.6,2.38,.45,.55,'#c88860'),(1.75,2.4,.75,.52,'#88a878')):
        on(x-w/2,x+w/2,z-h/2,z+h/2,9.96,brass,.012,.04); on(x-w/2+.045,x+w/2-.045,z-h/2+.045,z+h/2-.045,9.93,paint('art%d'%int(x*9),c,.5,var=.7),.002,.01)
    for x,on_ in ((-1.15,True),(1.22,False)):
        lathe([(0,0),(.06,0),(.06,.02),(0,.03)],brass,(x,9.95,2.05),16,(math.pi/2,0,0)); rod([(x,9.93,2.05),(x,9.85,2.1),(x,9.85,2.16)],.012,brass,3)
        lathe([(.11,0),(.07,.16)],paint('shd%d'%on_,'#f0d8a8',.8),(x,9.85,2.14),24)
        if on_: lamp('POINT',(x,9.82,2.2),18,'#ffc070',.05)
    # ---- near: a coat stand on the left, a bookcase on the right
    wood=mat('stand','wood_table_worn',.6,'#6c3c20',.9,.8,.002,(.15,.3))
    CX,CY=-3.15,7.8
    lathe([(0,0),(.24,0),(.2,.04),(.04,.1),(.028,.5),(.03,1.78),(.05,1.82),(0,1.86)],wood,(CX,CY,0),16)
    for a in (0,1.57,3.14,4.71): rod([(CX,CY,1.68),(CX+.14*math.cos(a),CY+.14*math.sin(a),1.72),(CX+.17*math.cos(a),CY+.17*math.sin(a),1.79)],.014,wood,3)
    jacket(CX+.02,CY-.12,1.68,.2,'#a08868',.6,.9)
    umbrella(CX+.34,CY-.1,-.16,'#30343c')
    BX,BY=3.95,8.1
    box(BX,BY+.2,1.3,1.3,.04,2.6,desk,.008)
    for x in (-.65,.65): box(BX+x,BY,1.3,.05,.4,2.6,desk,.01)
    for z in (.08,.68,1.28,1.88,2.6):
        box(BX,BY,z,1.3,.4,.045,desk,.008)
        if z<2.4:
            x=BX-.6
            while x<BX+.55:
                w=rnd(.05,.1); h=rnd(.34,.48)
                if K.R.random()<.82: box(x+w/2,BY,z+.025+h/2,w-.008,.26,h,paint('bk%d%d'%(int(x*31),int(z*7)),pick(('#8c3428','#2c4c70','#3c6448','#c8ac78','#584058')),.4),.008,0); box(x+w/2,BY-.132,z+h*.75,w*.8,.004,.025,brass,.001)
                x+=w
    lathe([(0,0),(.08,0),(.07,.04),(.02,.07),(.02,.14),(.09,.24),(.1,.32),(.085,.32),(0,.25)],brass,(3.5,7.95,2.62),24)
    # late sun in stripes, through a blind out of sight
    slats(-4.6,5.5,11,.2,4.2,20,.5)
    sun(3.0,'#ffc078',(.78,.42,-.36),.8)
    lamp('AREA',(.02,9.95,2.0),26,'#ffd4a0',(1.7,1.8),(.02,7,.6))
    lamp('AREA',(0,5.0,3.2),260,'#e0d4e0',(6,1.5),(0,8.4,.2))
    lamp('AREA',(-4.2,6.0,2.6),40,'#c8d0f0',(1.2,1),(-3.2,7.8,1))
    lamp('AREA',(4.4,6.0,2.6),40,'#ffd8b0',(1.2,1),(3.9,8.1,1.2))
    lamp('AREA',(0,8.0,3.25),60,'#ffe4c0',(5,1.2),(0,9.0,0))
    E.beam(((-.9,2.9),(.9,2.9)),((-2.4,.05),(-.3,.05)),9.7,'#ffc888',.5,.14)
    return dict(bloom=.45,vignette=.18,limit=188,gamma=.76)

# ---------------- 71, Meeting Room ----------------
def skyline(y,n,h0,h1,air,most,seed,lit):
    """A far town at dusk: dull towers, few windows lit, warm and cool."""
    def facade(i,col,win,px,pz,k):
        s=Surface('sk%d'%(seed*10+i),.6,col=col)
        g=s.n('SeparateXYZ',{'Vector':s.pos()},out='X'); z=s.n('SeparateXYZ',{'Vector':s.pos()},out='Z')
        def band(v,p): f=s.n('Math',{0:v,1:p},operation='PINGPONG'); return s.math('MULTIPLY',s.span(f,p*.4,p*.4+.05),s.span(f,p*.8,p*.8+.05,1,0))
        w=s.math('MULTIPLY',band(g,px),band(z,pz))
        def noise_(sc): return s.n('TexWhiteNoise',{'Vector':s.n('VectorMath',{0:s.pos(sc,(i*.37,0,0))},operation='FLOOR')},out='Value')
        on_=s.math('MULTIPLY',s.span(noise_((1/(px*2),1/40,1/(pz*2))),1-lit,1.01-lit),s.span(noise_((1/14,1/40,1/9)),.3,.8,.15,1.2),False)
        s.col=s.mix(s.col,s.rgb('#283448'),w); s.put(s.p,'Emission Color',s.rgb(win)); s.put(s.p,'Emission Strength',s.math('MULTIPLY',s.math('MULTIPLY',w,on_),k,False))
        return E.fog(s.done(),y*.5,y*2.6,most,air)
    fs=[facade(i,c,w,px,pz,k) for i,(c,w,px,pz,k) in enumerate((('#3c3450','#ffb860',.9,1.4,1.8),('#2c3454','#c8e4ff',1.3,1.1,1.3),('#54404c','#ffd8a0',.7,1.6,1.5),('#343c58','#fff0d0',1.6,1.2,1.0)))]
    for i in range(n):
        x=-y*.55+1.1*y*(i+rnd(0,.9))/n; h=rnd(h0,h1)+(rnd(5,(h1-h0)) if K.R.random()<.12 else 0); w=rnd(.022,.05)*y; m=pick(fs)
        block(x,y+rnd(-y*.1,y*.1),(h-90)/2,w,w*.6,h+90,m,0)
        if K.R.random()<.5: block(x+rnd(-.2,.2)*w,y,h+w*.12,w*.55,w*.4,w*.3,m,0)
def meeting():
    def soft(*a): bpy.context.scene.camera.data.dof.aperture_fstop=.75
    bpy.app.handlers.render_pre.append(soft)
    sky([(0,'#f0a878'),(.04,'#c87c88'),(.12,'#706088'),(.4,'#303c6c'),(1,'#141c40')],'#a86c80',1.0)
    skyline(190,34,-16,6,'#8c6484',.55,3,.2)
    skyline(330,48,-18,20,'#9c7090',.8,4,.16)
    skyline(110,14,-30,-8,'#705878',.35,5,.22)
    fr=paint('mull','#3c424a',.35,.3); gl=glass('wg','#b0d0e0',.035)
    for x in (-3.0,-2.0,-1.0,0): box(x,10.05,1.6,.07,.12,3.2,fr,.006)
    for z,h in ((.06,.14),(2.62,.05),(3.14,.16)): box(-1.5,10.05,z,3.1,.12,h,fr,.006)
    mesh([(-3.1,10.08,0),(.05,10.08,0),(.05,10.08,3.2),(-3.1,10.08,3.2)],[(0,1,2,3)],gl).visible_shadow=False
    for x0,x1,z0 in ((-2.6,-1.9,2.3),(-.84,-.12,2.34)): veil('refl%d'%int(x0*9),'#ffe4c0',.7,[(x0,10.02,z0),(x1,10.02,z0),(x1+.05,10.02,z0+.17),(x0+.05,10.02,z0+.17)],.3)
    veil('reflf','#a8a0c0',.5,[(-3,10.02,.14),(-.02,10.02,.14),(-.02,10.02,.8),(-3,10.02,.8)],.14)
    ceiling('#bcb8b8',3.18,(),0); stain(2.2,8.9,3.158,.4)
    for x,y,on_ in ((-2.2,8.3,True),(1.4,8.3,False),(.2,6.8,True)):
        box(x,y,3.2,1.1,.55,.015,emitter('#ffe8cc',3.0) if on_ else paint('deadpanel','#8c8c88',.3),0)
        if on_: lamp('AREA',(x,y,3.16),45,'#ffe8cc',(1.1,.55),(x,y,0))
    tiles('#948c90','#887e86',.6)
    black=paint('black','#202024',.35,.3); chrome=metal('chrome','#c0c4c8',.18); white=paint('wb','#eef0ee',.12,.6,.06,crease=.3); paper=paint('paper','#eeece4',.9,crease=.3)
    seat=mat('seatf','denim_fabric',.4,'#587488',.25,1.4,.004,(.85,1),crease=.7)
    side=paint('sidew','#c8bcac',.7,blotch=.3,low=.4,streak=.2)
    inks=[paint('ink%d'%i,c,.4,crease=0,blotch=0) for i,c in enumerate(('#18203c','#b02820','#186838'))]
    # ---- whiteboard on the left wall
    def board():
        WZ=1.72
        box(0,9.95,WZ,1.7,.035,1.08,chrome,.012); box(0,9.925,WZ,1.63,.012,1.01,white,.004)
        def draw(pts,m): rod([(u*1.12+rnd(-.008,.008),9.912,WZ+v*1.12+rnd(-.008,.008)) for u,v in pts],.008,m,1)
        for u,v,w,h,c in ((-.48,.22,.3,.17,0),(.05,.26,.26,.15,0),(-.22,-.12,.34,.18,2),(.45,-.02,.24,.3,1),(-.52,-.26,.22,.14,0)):
            draw([(u-w/2,v-h/2),(u+w/2,v-h/2),(u+w/2,v+h/2),(u-w/2,v+h/2),(u-w/2,v-h/2+.02)],inks[c])
            for k in range(2): draw([(u-w*.3+t*w*.6/6,v+.025-k*.05+.012*(t%2)) for t in range(7-k*2)],inks[c])
        for a,b,c in (((-.32,.23),(-.1,.26),1),((.05,.17),(-.15,-.02),0),((.18,.2),(.38,.14),1),((-.05,-.13),(.31,-.08),1),((-.42,.12),(-.5,-.17),0)):
            a,b=Vector((*a,0)),Vector((*b,0)); d=(b-a).normalized(); n=Vector((-d.y,d.x,0))
            draw([a.xy,a.lerp(b,.5).xy+n.xy*.02,b.xy],inks[c]); draw([(b-d*.05+n*.03).xy,b.xy,(b-d*.05-n*.03).xy],inks[c])
        draw([(.45+.2*math.cos(t)*(1+.1*math.sin(t*3)),-.02+.24*math.sin(t)) for t in np.linspace(0,6.8,30)],inks[1])
        box(0,9.89,WZ-.57,1.2,.09,.022,chrome,.006)
        for i in range(3): rod([(-.3+i*.17,9.87,WZ-.545),(-.19+i*.17,9.87,WZ-.545)],.012,inks[i],3)
        box(0,9.985,.06,2.2,.02,.12,fr,.004)
    onwall((-4.7,8.35),(-3.0,10.07),side,3.2,board,9.97)
    # ---- the screen and its falling line, on the right wall
    def screen():
        SZ=1.78
        box(0,9.93,SZ,1.6,.07,.96,black,.02); box(0,9.89,SZ,1.52,.006,.88,emitter('#e8ecf4',.6),0)
        ink=emitter('#384050',.4); red=emitter('#e02818',1.5); bar=emitter('#5890d0',.7)
        for k,h in enumerate((.58,.52,.55,.4,.36,.22,.12)): box(-.55+k*.18,9.884,SZ-.34+h/2,.1,.003,h,bar,0)
        for k in range(4): box(0,9.883,SZ-.34+k*.2,1.3,.002,.004,emitter('#9098a8',.4),0)
        rod([(u,9.876,SZ+v) for u,v in ((-.62,.27),(-.42,.31),(-.24,.2),(-.08,.24),(.12,.04),(.28,.08),(.45,-.16),(.6,-.3))],.016,red,2)
        prism([(.68,SZ-.37),(.53,SZ-.3),(.64,SZ-.21)],9.872,9.882,red,0)
        box(-.69,9.884,SZ,.006,.004,.72,ink,0); box(0,9.884,SZ-.34,1.38,.004,.006,ink,0)
        cable([(.3,9.93,SZ-.48),(.34,9.94,.6),(.3,9.95,.15)],black,.01)
        box(0,9.985,.06,3.6,.02,.12,fr,.004)
        sticky(.95,9.955,1.4,.12)
    onwall((0,10.07),(3.3,8.4),side,3.2,lambda:moved(Matrix.Translation((-.95,0,0)),screen),9.97)
    lamp('AREA',(1.9,9.2,1.8),9,'#d0dcff',(1.2,.8),(1.0,7,.6))
    # ---- the table, its chairs every which way
    wood=mat('mt','wood_table_worn',1.5,'#c49470',.8,.95,.002,(.1,.28),blotch=.3,crease=.7)
    TX,TY=-1.45,9.05
    def table():
        lumpy(box(TX,TY,.74,2.7,.95,.06,wood,.025),0,.1,0)
        for x in (TX-1.05,TX+1.05): box(x,TY,.36,.08,.55,.7,chrome,.012); box(x,TY,.015,.35,.75,.03,chrome,.008)
        for x,y,rz in ((TX-.65,TY-.15,.2),(TX+.3,TY+.15,-.4),(TX+.95,TY-.2,.6)):
            box(x,y,.778,.34,.23,.014,black,.004,rz); block(x,y+.13,.892,.34,.012,.23,black,.004,(-.22,0,rz*.4)); block(x,y+.122,.892,.31,.003,.2,emitter('#88b8f0',1.3),0,(-.22,0,rz*.4))
        for x,y in ((-1.1,.05),(-.2,-.15),(.6,.3),(1.2,.1)): mug(TX+x,TY+y,.772,paint('cp%d'%int(x*9),pick(('#f0ece0','#b84438','#30608c')),.2,.4),1.05,rnd(0,6))
        lunchbox(TX-.2,TY-.28,.772,'#38845c',.4)
        stack(TX+.05,TY+.2,.775,6,.21,.3,paper,.004,.35)
        lathe([(0,0),(.11,0),(.065,.028),(0,.038)],black,(TX+.35,TY-.2,.772),24)
    scaled((TX,TY,0),1.08,table)
    chair(TX-.95,9.75,.25,seat,black,1.1); chair(TX+.05,9.7,-.4,seat,black,1.1); chair(TX+1.0,9.75,.1,seat,black,1.1)
    chair(TX-1.45,8.35,math.pi*.8,seat,black,1.1)
    cable([(TX+.35,TY-.2,.8),(TX+.6,TY+.2,.79),(TX+.7,TY+.55,.77),(TX+.8,TY+.65,.015),(.2,9.6,.012),(1.2,9.7,.012)],black)
    box(-.3,9.63,.02,.1,.2,.004,paint('duct','#8c9098',.35,.2),.001,1.2)
    for _ in range(8): sheet_floor(rnd(-2.6,.2),rnd(8.3,9.5),paper)
    # ---- near: chair backs, a jacket on one, a partition edge
    chair(-3.25,6.9,-.5,seat,black,1.15); jacket(-3.12,7.2,1.33,-.5,'#b08858')
    chair(3.2,7.0,.6,seat,black,1.15)
    plant(3.3,8.15,1.25,0,.45,'#c8c4bc')
    umbrella(-3.95,8.3,.12,'#883038')
    sun(.8,'#ff9868',(.55,-.6,-.35),3)
    lamp('AREA',(0,4.8,3.0),110,'#d8d0e8',(6,1.5),(0,8.6,0))
    return dict(bloom=.5,vignette=.14,limit=188,gamma=.82)

# ---------------- 73, Fire Stairs ----------------
def concrete(name,tex,size,c,bright,**d):
    d.setdefault('blotch',.5); d.setdefault('streak',.4); d.setdefault('low',.4); d.setdefault('crease',.8)
    return mat(name,tex,size,c,.2,bright,.008,(.55,.9),**d)
def stairs():
    wm=concrete('cwall','brushed_concrete',2.4,'#c0bcb0',1.7)
    WX0,WX1,WZ0,WZ1=.18,.46,.95,2.7
    wall(wm,holes=((WX0,WX1,WZ0,WZ1),))
    ceiling_=concrete('csoff','brushed_concrete',2.0,'#a8a49c',1.3)
    block(0,6.5,3.45,16,7.2,.2,ceiling_,.02)
    for y in (7.6,9.4): box(0,y,3.25,16,.35,.22,ceiling_,.02)
    fl=[concrete('cfl%d'%i,'concrete_floor_worn_001',2.0,c,b,streak=0,low=0) for i,(c,b) in enumerate((('#b0aca4',1.5),('#a4a098',1.45)))]
    slabs(fl,1.5,1.5,.008,0)
    # the slit: daylight
    on(WX0-.1,WX1+.1,WZ0-.1,WZ1+.1,10.35,emitter('#e8f4ff',2.2),0)
    rv=concrete('reveal','brushed_concrete',1.0,'#d0ccc0',1.8,streak=0,low=0)
    for x in (WX0,WX1): box(x,10.14,(WZ0+WZ1)/2,.05,.26,WZ1-WZ0,rv,.006)
    box((WX0+WX1)/2,10.02,WZ0-.035,WX1-WX0+.3,.42,.07,rv,.012)
    box((WX0+WX1)/2,10.14,WZ1,WX1-WX0,.26,.05,rv,.006)
    lamp('AREA',(.32,9.75,1.9),25,'#e8f4ff',(.3,1.6),(.32,7,.6))
    E.beam(((WX0,WZ1),(WX1,WZ1)),((-.5,.02),(.5,.02)),9.6,'#e0ecff',.45,.18)
    # the tin and its ends
    tin=metal('tin','#b0a890',.3); TX,TY,TZ=.3,9.86,WZ0
    lathe([(0,0),(.062,0),(.062,.11),(.056,.11),(.056,.008),(0,.008)],tin,(TX,TY,TZ),24)
    lathe([(.0625,.02),(.063,.05),(.0625,.085)],paint('label','#b8442c',.5,var=.4),(TX,TY,TZ),24)
    butt=paint('butt','#f0ead8',.8); tip=paint('tip','#c88c40',.8)
    for k in range(11):
        a=rnd(0,6.28); r=rnd(0,.04); p=Vector((TX+r*math.cos(a),TY+r*math.sin(a),TZ+.08)); d=Vector((rnd(-.5,.5),rnd(-.5,.5),1)).normalized()*rnd(.04,.08)
        rod([p,p+d*.65],.007,butt,2); rod([p+d*.65,p+d],.0075,tip,2)
    for x in (.14,.46,.5): rod([(x,9.83,WZ0+.008),(x+rnd(-.05,.05),9.85,WZ0+.008)],.007,butt,2)
    # ---- the flight going up to the right, against the wall
    st=concrete('cstep','concrete_floor_worn_001',1.2,'#c4c0b6',1.7,streak=0,low=0)
    nose=paint('nose','#c8a02c',.5,var=.5,blotch=.5)
    X0,RUN,RISE=.3,.25,.175
    for i in range(13):
        x=X0+i*RUN; box(x+RUN/2,9.55,(i+1)*RISE-.045,RUN+.02,.9,.09,st,.01); box(x+.025,9.1,(i+1)*RISE+.002,.05,.012+.0,.012,nose,.002)
        box(x+.025,9.55,(i+1)*RISE+.001,.05,.9,.008,nose,.002)
    prism([(X0,0),(X0+13*RUN,13*RISE-.09),(X0+13*RUN,13*RISE-.4),(X0+.5,0)],9.12,9.98,wm,.008)
    steel=metal('rail','#8c9094',.3); red=paint('red','#b83428',.35,.3,low=.3)
    for i in (0,3,6,9,12):
        x=X0+i*RUN+.13; rod([(x,9.12,(i+1)*RISE),(x,9.12,(i+1)*RISE+.92)],.022,steel)
    rod([(X0+.0,9.12,.95),(X0+.13,9.12,RISE+.92),(X0+12*RUN+.13,9.12,13*RISE+.92)],.032,red,3)
    # ---- the fire door and the green light
    door=paint('fdoor','#7c8c94',.45,.2,low=.4,streak=.3); fr=paint('fframe','#4c5258',.4)
    box(-.75,9.98,1.06,1.0,.06,2.12,door,.012)
    for x in (-1.29,-.21): box(x,9.96,1.1,.08,.12,2.2,fr,.008)
    box(-.75,9.96,2.21,1.16,.12,.08,fr,.008)
    on(-.9,-.6,1.45,1.95,9.94,glass('dg','#a8c8c0',.5),.006,.01); on(-.93,-.57,1.42,1.98,9.95,fr,.006,.01)
    rod([(-1.15,9.9,1.02),(-.36,9.9,1.02)],.025,steel); 
    for x in (-1.12,-.39): rod([(x,9.96,1.02),(x,9.9,1.02)],.016,steel)
    box(-.75,9.9,2.42,.36,.09,.15,paint('elamp','#d8dcd8',.3),.02); box(-.75,9.85,2.42,.3,.02,.1,emitter('#40ff90',5),.01)
    lamp('AREA',(-.75,9.7,2.35),22,'#40ff90',(.3,.1),(-.75,8.6,0))
    # pipes on the back wall
    for z,r,m in ((2.68,.06,red),(2.84,.035,steel)):
        rod([(-7,9.9,z),(.0,9.9,z)],r,m,4)
        for x in np.arange(-6.5,0,.9): box(x,9.95,z,.04,.1,r*2.4,fr,.004)
    # ---- near, at the edges of the middle: a riser of pipes, and the wall of the flight below
    for x,y,r,m in ((-1.38,7.8,.085,red),(-1.56,7.95,.05,steel),(-1.22,7.95,.035,paint('pgrey','#a8aca8',.45))):
        rod([(x,y,0),(x,y,3.4)],r,m,5)
        for z in (.5,1.9,3.0): lathe([(r,0),(r+.02,0),(r+.02,.07),(r,.07)],fr,(x,y,z),24)
    lathe([(0,0),(.04,0),(.04,.05),(0,.06)],steel,(-1.38,7.68,1.25),16,(math.pi/2,0,0))
    for k in range(6): rod([(-1.38,7.68,1.25),(-1.38+.13*math.cos(k*1.047),7.68,1.25+.13*math.sin(k*1.047))],.01,red)
    rod([(-1.38+.13*math.cos(a),7.68,1.25+.13*math.sin(a)) for a in np.linspace(0,6.3,30)],.016,red)
    par=concrete('par','brushed_concrete',1.5,'#d0ccc2',1.8)
    lumpy(box(1.55,7.75,.46,.6,.18,.92,par,.02),.006,.3,3); box(1.55,7.75,.945,.66,.26,.05,st,.01)
    rod([(1.22,7.62,1.06),(1.26,7.62,1.1),(1.95,7.62,1.1)],.028,red,3); rod([(1.34,7.62,.97),(1.34,7.62,1.1)],.016,steel)
    for x,y in ((-.2,8.4),(.9,8.7),(.55,8.3),(-.55,9.2)): rod([(x,y,.008),(x+rnd(-.05,.05),y+rnd(-.05,.05),.008)],.008,butt,2)
    paper=paint('paper','#d8d4c8',.9)
    inst(E.rock(paper,1,.35,1),(-.4,8.9,.035),(1,2,3),.05)
    lamp('AREA',(-.5,7.6,3.1),85,'#dce4e0',(2.5,1),(0,9.6,.5))
    lamp('AREA',(0,4.5,3.0),60,'#c8d4dc',(6,1.5),(0,9,0))
    return dict(bloom=.5,vignette=.18,limit=188,gamma=.74)

# ---------------- 75, Basement Car Park ----------------
def car(x,y,rz,col,sc=1.0):
    """A saloon of no make, long unwashed; at rz=0 it is seen side on."""
    body=paint('car%d'%K.R.randrange(999),col,.28,.6,.45,blotch=.5,low=.6,streak=.3)
    win=Surface('cwin%d'%K.R.randrange(999),.08,col='#141c24',spec=.6).done()
    black=paint('tyre','#141416',.8); hub=metal('hub','#a0a4a8',.35); trim=paint('ctrim','#202226',.5)
    def build():
        lumpy(prism([(-2.1,.36),(-2.16,.72),(-1.9,.92),(-1.2,.98),(1.0,.96),(1.95,.82),(2.15,.6),(2.14,.38),(1.8,.26),(-1.75,.26)],-.88,.88,body,.11,True),.004,.3,2)
        prism([(-1.35,.95),(-.78,1.45),(-.45,1.52),(.4,1.5),(.7,1.44),(1.35,.94)],-.74,.74,body,.08,True)
        for s_ in (-1,1):
            for pts in (((-1.14,1.0),(-.72,1.38),(-.1,1.42),(-.1,1.0)),((.0,1.0),(.0,1.42),(.58,1.38),(1.08,.99))):
                prism(list(pts),s_*.742,s_*.752,win,.001)
            for wx in (-1.38,1.38):
                lathe([(0,-.12),(.27,-.12),(.34,-.08),(.34,.08),(.27,.12),(0,.12)],black,(wx,s_*.8,.34),32,(math.pi/2,0,0))
                lathe([(0,-.128),(.19,-.128),(.19,.128),(0,.128)],hub,(wx,s_*.8,.34),24,(math.pi/2,0,0))
            box(-.85,s_*.93,1.02,.16,.14,.11,body,.04)
        # screens front and rear, lamps, plate with nothing on it
        for a,b in (((-1.3,1.0),(-.82,1.42)),((1.29,.99),(.76,1.4))):
            d=.012 if a[0]>0 else -.012
            mesh([(a[0]+d,-.66,a[1]),(a[0]+d,.66,a[1]),(b[0]+d,.64,b[1]),(b[0]+d,-.64,b[1])],[(0,1,2,3)],win)
        for s_ in (-1,1):
            box(-2.15,s_*.64,.7,.04,.3,.11,emitter('#b01408',1.2),.015); box(2.14,s_*.62,.63,.04,.3,.1,paint('hl','#d8e0e0',.1,.8),.02)
        box(-2.17,0,.66,.015,.48,.13,paint('plate','#d8d8d0',.5,var=.3),.004); box(-2.14,0,.42,.08,1.66,.2,trim,.05); box(2.14,0,.4,.08,1.66,.2,trim,.05)
    moved(Matrix.Translation((x,y,0))@Matrix.Rotation(rz,4,'Z')@Matrix.Scale(sc,4),build)
def carpark():
    wm=concrete('pw','brushed_concrete',2.6,'#a8a8a4',1.6)
    wall(wm,13.6)
    for x0,x1,z0,z1,c in ((-7,7,0,.9,'#4c6c84'),(-7,7,.9,1.02,'#d8b02c')): on(x0,x1,z0,z1,13.57,paint('band%s'%c,c,.6,var=.5,low=.5),.002,.02)
    ce=concrete('pc','brushed_concrete',2.0,'#90908c',1.3,low=0)
    block(0,9,3.3,18,10,.2,ce,.02)
    for y in (8.0,10.6,13.0): box(0,y,3.05,18,.35,.3,ce,.02)
    fl=concrete('pf','concrete_floor_worn_001',2.6,'#98989c',1.45,streak=0,low=0)
    block(0,8.5,-.1,18,12,.2,fl,0)
    line=paint('line','#d8d4c0',.5,var=.6,blotch=.6)
    for x in (-2.35,-.02,2.3): box(x,10.9,.002,.09,4.4,.004,line,0)
    w=Surface('puddle',.015,.75,'#8c98a8'); w.height.append((w.noise(3,2),.0015)); w=w.done()
    mesh([(.15+(.75+.6*nz(a*2,1)+.25*nz(a*7,2))*math.cos(a),8.35+(.5+.4*nz(a*3,4))*math.sin(a),.004) for a in np.linspace(0,6.283,40)[:-1]],[tuple(range(39))],w)
    car(-1.05,11.6,math.pi/2+.14,'#8c3430',.95); car(1.25,11.7,math.pi/2-.08,'#8c98a0',.95)
    # ---- pillars, near, with their painted feet
    pil=concrete('pil','brushed_concrete',1.3,'#c8c4bc',1.8)
    yl=paint('yel','#e0b020',.5,var=.45,blotch=.5); bk=paint('blk','#1c1c1e',.6,var=.3)
    for s_ in (-1,1):
        x=s_*1.55; box(x,7.8,1.6,.46,.46,3.2,pil,.025)
        for k in range(8):
            z=.06+k*.15; box(x,7.8,z+.0,.475,.475,.15,yl if k%2 else bk,.004)
    for x in (-4.2,4.2): box(x,11.5,1.6,.5,.5,3.2,pil,.025)
    # sodium lamps and a blue way out
    for x,y in ((-1.0,9.3),(1.2,12.3),(-3.2,12.3),(3.4,9.3)):
        box(x,y,2.86,.9,.16,.08,paint('lfit','#c8c8c0',.4),.015); box(x,y,2.81,.82,.1,.03,emitter('#ffa030',7),.008)
        lamp('AREA',(x,y,2.76),75,'#ffa838',(.9,.3),(x,y,0))
    box(.1,13.5,2.2,.5,.06,.2,emitter('#3080ff',3),.01)
    lamp('AREA',(.1,13.2,2.3),60,'#4890ff',(1.5,.5),(.1,9,0))
    steel=metal('duct','#90989c',.4)
    rod([(-7,9.4,2.78),(7,9.4,2.78)],.11,steel,5); rod([(-7,8.7,2.95),(7,8.7,2.95)],.045,paint('spr','#b83428',.4),4)
    for x in (-2.4,-.3,1.8): lathe([(.11,0),(.125,0),(.125,.06),(.11,.06)],steel,(x,9.4,2.78),24,(0,math.pi/2,0))
    cone=paint('cone','#e0641c',.5,var=.3,low=.4)
    box(1.62,9.0,.02,.3,.3,.04,bk,.008); lathe([(.11,0),(.03,.46),(0,.47)],cone,(1.62,9.0,.04),20); lathe([(.075,.17),(.06,.27)],line,(1.62,9.0,.04),20)
    lamp('AREA',(0,4.5,2.9),120,'#90a8d8',(6,1.5),(0,9.5,0))
    lamp('AREA',(0,7.5,2.7),45,'#ffc070',(2,1),(0,10,0))
    return dict(bloom=.6,vignette=.14,limit=188,gamma=.68)

# ---------------- 72, Open-Plan Desks ----------------
def desks():
    sky([(0,'#584878'),(.06,'#34305c'),(.25,'#1c2048'),(1,'#080c20')],None,1.0)
    skyline(190,40,-16,8,'#3c3464',.45,3,.3); skyline(320,54,-18,22,'#40386c',.7,4,.22); skyline(110,16,-30,-8,'#302850',.3,5,.3)
    fr=paint('mull','#343a46',.35,.3)
    for x in np.arange(-5.9,6,1.45): box(x,10.05,1.6,.06,.1,3.2,fr,.006)
    for z,h in ((.3,.6),(2.66,.05),(3.14,.16)): box(0,10.05,z,14,.12,h,fr,.006)
    mesh([(-7,10.08,.6),(7,10.08,.6),(7,10.08,3.2),(-7,10.08,3.2)],[(0,1,2,3)],glass('wg','#a0b8d8',.03)).visible_shadow=False
    ceiling('#90949c',3.18,(),0)
    for x,y in ((-1.8,8.2),(1.8,8.2),(0,9.4),(-3.6,9.4)): box(x,y,3.2,1.1,.55,.015,paint('offpanel','#787c84',.25),0)
    tiles('#8c909c','#80848f',.6)
    black=paint('black','#202024',.35,.3); chrome=metal('chrome','#b8bcc0',.2); paper=paint('paper','#dcdad4',.9,crease=.3)
    top=paint('dtop','#c8c0b0',.3,.2,crease=.6); seat=paint('seat','#44607c',.7,var=.3)
    def monitor(x,y,c,power,rz=0):
        def build():
            box(0,0,.77,.2,.16,.015,black,.004); rod([(0,.03,.77),(0,.03,.95)],.018,black)
            box(0,.02,1.09,.56,.04,.34,black,.012)
            box(0,-.006,1.09,.52,.006,.3,emitter(c,power) if power else Surface('doff%d'%K.R.randrange(999),.08,col='#0c1016').done(),0)
        moved(Matrix.Translation((x,y,0))@Matrix.Rotation(rz,4,'Z'),build)
        if power: lamp('AREA',(x,y-.08,1.09),6,c,(.5,.3),(x,y-2,.7))
    for i,x in enumerate((-2.7,-1.15,.4,1.95)):
        box(x,9.25,.735,1.5,.75,.04,top,.008)
        for s_ in (-.68,.68): box(x+s_,9.25,.36,.04,.66,.72,chrome,.006)
        box(x,9.62,.45,1.34,.03,.5,paint('modesty','#586478',.6),.006)
        box(x-.05,9.02,.765,.42,.15,.018,black,.004); mug(x+.45,9.05,.755,paint('dm%d'%i,pick(('#c4483c','#e8e4d8','#3c7c58')),.25,.4),1.0,rnd(0,6))
        stack(x-.5,9.35,.755,int(rnd(3,12)),.22,.3,paper,.005,.3)
        sticky(x+rnd(-.2,.2),8.868,.7,.085)
    scaled((-.95,9.42,.75),1.25,lambda:(monitor(-1.2,9.42,'#40c8c0',2.6,.08),monitor(-.66,9.4,'#40c8c0',1.9,-.25))); scaled((.45,9.42,.75),1.25,lambda:monitor(.45,9.42,'#f0b050',2.4,-.06))
    for x in (-2.9,-2.35,1.55,2.3): monitor(x,9.42,'#000000',0,rnd(-.15,.15))
    lathe([(0,0),(.09,0),(.02,.025),(0,.025)],black,(.98,9.3,.755),20); rod([(.98,9.3,.77),(1.04,9.3,1.08),(.92,9.22,1.18)],.01,black)
    lathe([(.09,0),(.03,.09),(0,.095)],paint('dlamp','#c8442c',.3,.4),(.9,9.2,1.1),24,(0,.5,0)); lamp('POINT',(.89,9.18,1.1),9,'#ffc070',.04)
    chair(-.95,8.75,.35,seat,black,1.0); chair(.35,8.65,-.6,seat,black,1.0); chair(1.9,8.8,.2,seat,black,1.0)
    # a box from a late dinner
    box(.0,9.12,.775,.32,.32,.04,paint('pizza','#c8a070',.8,var=.3),.004,.2)
    for x,y,z in ((-1.55,9.0,.0),(1.3,9.1,.0)):
        box(x,y+.45,.28,.2,.42,.46,black,.02); box(x,y+.235,.42,.02,.006,.02,emitter('#40ff80',4),0)
    cable([(-1.55,9.5,.3),(-.9,9.2,.012),(.1,9.0,.012),(1.0,9.3,.012),(1.3,9.55,.25)],black,.01)
    # ---- near: partitions at the edges of the middle, a jacket
    felt=paint('felt','#5c6878',.95,var=.3,bump=.004)
    for s_ in (-1,1):
        x=s_*1.62; box(x,7.75,.55,.56,.06,1.0,felt,.015); box(x,7.75,1.07,.59,.08,.035,chrome,.01); box(x,7.75,.03,.08,.45,.05,black,.008)
    for x,z in ((-1.45,.85),(1.45,.9),(1.6,.68)): sticky(x,7.715,z,.1)
    chair(-1.25,7.6,-.5,seat,black,.9); jacket(-1.16,7.85,1.14,-.5,'#a86c58',.46,.55)
    plant(1.45,7.55,.7,0,.6,'#a8a4a0')
    bin_=metal('bin','#80848c',.45); lathe([(0,0),(.11,0),(.14,.3),(.15,.31),(.13,.31),(.11,.02)],bin_,(1.05,8.0,0),24)
    for x,y in ((1.05,8.0),(.9,8.3),(-.3,8.2)): inst(E.rock(paper,1,.35,1),(x,y,.3 if x>1 else .04),(rnd(0,6),rnd(0,6),0),.045)
    lamp('AREA',(0,6.0,3.1),120,'#8ca8e8',(5,1.5),(0,8.8,0))
    lamp('AREA',(0,3.5,3.0),50,'#a8b8e0',(6,1.5),(0,8,0))
    return dict(bloom=.55,vignette=.14,limit=188,gamma=.68)

# ---------------- 74, Lift Lobby ----------------
def lifts():
    def stone(name,c,b,rough,size=1.8,shift=(0,0,0)):
        return mat(name,'marble_01',size,c,.45,b,.002,rough,shift,blotch=.2,crease=.6)
    st=[stone('ls%d'%i,c,b,(.18,.32),shift=(i*.9,0,i*.5)) for i,(c,b) in enumerate((('#c8b498',1.25),('#c0aa8c',1.2),('#d0bc9c',1.3)))]
    DX=(-.72,.72); DW,DH=1.02,2.25
    block(0,10.12,1.8,14,.1,3.6,flat('mortar','#584c40',.8),0)
    x=-6.6
    while x<6.6:
        z=0
        for h in (.95,.95,.95,.95):
            x0,x1=x,x+1.2
            parts=[(x0,x1)]
            if z<DH:
                for c in DX:
                    parts=[p for a,b in parts for p in ((a,min(b,c-DW/2-.06)),(max(a,c+DW/2+.06),b)) if p[1]-p[0]>.04]
            for a,b in parts: on(a+.004,b-.004,z+.004,z+h-.004,10.04,pick(st),.005,.05)
            z+=h
        x+=1.2
    for c in DX:
        if DH<2.85: on(c-DW/2-.06,c+DW/2+.06,DH+.08,2.846,10.04,st[1],.005,.05)
    steel=Surface('lsteel',.28,.9,'#c4c8cc'); steel.rough=steel.span(steel.noise(2,8,(8,8,.15)),.35,.7,.2,.4); steel.dirt(blotch=.2,crease=.6,low=.3); steel=steel.done()
    frm=metal('lframe','#8c8478',.22); black=paint('black','#181614',.4)
    for i,c in enumerate(DX):
        for x in (c-DW/2-.035,c+DW/2+.035): box(x,9.97,DH/2,.075,.14,DH,frm,.008)
        box(c,9.97,DH+.045,DW+.145,.14,.09,frm,.008)
        box(c,9.99,-.0,DW,.12,.04,frm,.004)
        if i==0:
            for s_ in (-1,1): box(c+s_*DW/4,10.02,DH/2,DW/2-.006,.04,DH,steel,.004)
        else:
            # one a hand open, the car's light inside
            box(c-DW/4-.03,10.02,DH/2,DW/2-.06,.04,DH,steel,.004); box(c+DW/4+.055,10.02,DH/2,DW/2-.11,.04,DH,steel,.004)
            on(c-.07,c+.12,0,DH,10.09,emitter('#fff0d0',2.6),0,.01)
            lamp('AREA',(c+.02,9.9,1.2),22,'#fff0d0',(.12,2.0),(c,8,0))
        # pointers over each door
        box(c,9.99,2.55,.36,.03,.14,black,.01)
        for s_,lit in ((-1,i==0),(1,i==1)):
            prism([(c+s_*.08-.045,2.55-s_*.03),(c+s_*.08+.045,2.55-s_*.03),(c+s_*.08,2.55+s_*.04)],9.965,9.972,emitter('#ffb030',4) if lit else paint('arrow','#4c3c28',.5),0)
    box(0,9.99,1.15,.14,.03,.34,frm,.01)
    for z,c in ((1.22,'#ffb030'),(1.08,'#e8e4d8')): lathe([(0,0),(.026,0),(.022,.012),(0,.014)],emitter(c,3 if z>1.1 else .4),(0,9.97,z),20,(math.pi/2,0,0))
    fl=[stone('lf%d'%i,c,b,(.05,.14),1.6,(i,i*.6,0)) for i,(c,b) in enumerate((('#c0ac90',1.2),('#8c7864',1.15)))]
    block(0,6.6,-.09,18,8,.1,flat('lgrout','#3c342c',.5),0)
    y=3.2; j=0
    while y<10:
        x=-7.2+0; k=j
        while x<7: block(x+.4,y+.4,-.04,.796,.796,.08,fl[k%2],.003); x+=.8; k+=1
        y+=.8; j+=1
    ce=paint('lceil','#c8bca8',.8,var=.15)
    block(0,6.5,3.3,16,7.2,.1,ce,0); box(0,9.85,3.12,14,.4,.26,ce,.02)
    for x in (-1.45,0,1.45):
        lathe([(.09,0),(.11,-.012),(.075,-.015)],frm,(x,9.35,3.25),24); lathe([(0,0),(.075,0)],emitter('#ffd8a0',9),(x,9.35,3.245),24)
        lamp('SPOT',(x,9.45,3.2),110,'#ffcc88',.08,(x,10,1.2),spot_size=math.radians(85),spot_blend=.8)
    # ---- the worn sofa and the plant at the edges of the middle
    lt=mat('sofa','fabric_leather_02',.7,'#a85c3c',.3,1.35,.008,(.3,.55),blotch=.7,crease=.9)
    SX,SY=-1.95,8.0
    def sofa():
        lumpy(box(SX,SY,.26,1.45,.72,.24,lt,.09),.012,.2,3)
        for s_ in (-.31,.31): lumpy(box(SX+s_,SY-.04,.44,.6,.66,.16,lt,.075),.02,.18,3); lumpy(block(SX+s_,SY+.3,.74,.6,.2,.52,lt,.09,(-.16,0,0)),.02,.18,3)
        for s_ in (-.69,.69): lumpy(box(SX+s_,SY,.45,.18,.74,.44,lt,.085),.01,.2,3)
        for s_ in (-.62,.62):
            for d in (-.28,.28): rod([(SX+s_,SY+d,0),(SX+s_,SY+d,.15)],.025,black)
    sofa()
    sheet_floor(-1.0,7.9,paint('mag','#c85040',.5,var=.4))
    plant(1.55,7.85,1.15,0,.4,'#3c3834')
    plant(2.6,9.4,.8,0,.7,'#8a8078')
    box(1.05,9.6,.3,.22,.22,.6,frm,.02); lathe([(0,0),(.12,0),(.13,.03),(.1,.04),(0,.035)],steel,(1.05,9.6,.6),24)
    umbrella(1.33,9.86,-.1,'#285078')
    mat_=paint('doormat','#4c4038',.95,var=.5,bump=.005); box(.72,9.25,.006,1.2,.7,.012,mat_,.004)
    lamp('AREA',(0,4.5,3.1),90,'#f0e0d0',(5,1.5),(0,9,0))
    return dict(bloom=.55,vignette=.16,limit=188,gamma=.75)

# ---------------- 76, Canteen ----------------
def canteen():
    sky([(0,'#b8d4ec'),(.12,'#78ace8'),(1,'#3870c8')],'#ffffff',.8)
    skyline(160,30,-10,6,'#8ca8c8',.6,7,.02)
    wm=paint('cw','#d8c890',.6,var=.15,low=.3)
    wall(wm,skirt=paint('skirt','#7c6850',.5),holes=((-6.2,6.2,1.55,3.0),))
    fr=paint('wfr','#e8e4d8',.4)
    for x in np.arange(-6.2,6.3,1.24): box(x,10.0,2.28,.07,.12,1.45,fr,.006)
    for z in (1.55,2.55,3.0): box(0,10.0,z,12.5,.14,.07,fr,.006)
    ceiling('#d8d4c8',3.25,(),0)
    for x in (-1.6,1.6): box(x,8.8,3.26,1.1,.55,.015,emitter('#fff4e0',2.0),0)
    tm=[paint('ct%d'%i,c,.14,.3,.12,crease=.8) for i,c in enumerate(('#e8e0cc','#d0743c','#e0d8c0'))]
    j=0
    for z in np.arange(.14,1.5,.155):
        x=-6.0+(j%2)*.15; k=0
        while x<6: on(x+.003,x+.297,z+.003,z+.152,9.99,tm[1] if j==6 else tm[2*((k+j)%5==0)],.006,.02); x+=.3; k+=1
        j+=1
    fl=[paint('cf%d'%i,c,.12,.4,.3,blotch=.4) for i,c in enumerate(('#c4bca8','#8c9c94'))]
    block(0,6.6,-.09,18,8,.1,flat('cgrout','#4c463c',.5),0)
    y=3.2; j=0
    while y<10:
        x=-7.2; k=j
        while x<7: block(x+.2,y+.2,-.04,.394,.394,.08,fl[k%2],.004); x+=.4; k+=1
        y+=.4; j+=1
    # ---- the serving counter
    steel=metal('csteel','#c0c4c8',.24); front=paint('cfront','#3c7c70',.3,.4,low=.4); black=paint('black','#202022',.4)
    Y=9.3
    box(0,Y,.46,2.7,.66,.8,front,.02); box(0,Y,.05,2.6,.56,.1,black,.01); box(0,Y,.885,2.82,.76,.05,steel,.01)
    for z in (.74,.79): rod([(-1.38,8.84,z),(1.38,8.84,z)],.016,steel)
    for x in (-1.2,0,1.2): rod([(x,8.84,.79),(x,8.96,.79)],.012,steel)
    for x,c,lv in ((-.98,'#c86420',1),(-.48,'#e8c860',1),(.02,'#4c7c2c',1),(.52,'#a43820',1),(1.02,'#e8dcc0',1)):
        box(x,Y-.02,.915,.42,.5,.02,black,.004)
        for sx in (-.205,.205): box(x+sx,Y-.02,.945,.022,.52,.05,steel,.004)
        for sy in (-.27,.23): box(x,Y+sy,.945,.43,.022,.05,steel,.004)
        food=paint('food%d'%int(x*9),c,.5,var=.5,crease=.5); fm=E.rock(food,1,.45,2)
        for _ in range(40): inst(fm,(x+rnd(-.15,.15),Y+rnd(-.22,.18),.93+rnd(0,.035)),(rnd(0,6),rnd(0,6),rnd(0,6)),rnd(.03,.065))
    for x in (-1.32,1.32): rod([(x,Y+.12,.9),(x,Y+.12,1.42),(x,Y-.22,1.42)],.018,steel)
    box(0,Y-.06,1.435,2.72,.4,.015,glass('sneeze','#d0f0f0',.14),.004)
    for x in (-.7,.55):
        box(x,Y+.02,1.39,.6,.14,.06,steel,.015); box(x,Y+.02,1.355,.5,.08,.012,emitter('#ffb860',6),.003); lamp('AREA',(x,Y,1.34),7,'#ffb860',(.5,.1),(x,Y,.9))
    for i,x in enumerate((-.75,.1,.85)):
        E.beam(((x-.08,1.75),(x+.14,1.75)),((x-.05,.95),(x+.05,.95)),Y-.1+i*.03,'#ffffff',.55,.3)
    pot=lathe([(0,0),(.17,0),(.19,.03),(.19,.34),(.2,.35),(.17,.36),(0,.37)],steel,(-1.15,9.82,.92),32)
    for k in range(8): box(1.2,9.05,.92+k*.022,.34,.26,.016,paint('tray%d'%(k%2),('#c8442c','#3868a0')[k%2],.3,.4),.008,rnd(-.04,.04))
    # menu board with no words
    on(-.75,.75,1.72,2.36,9.9,black,.012,.05)
    for k,c in enumerate(('#e8c048','#d8d8d0','#e87048','#98c870')):
        rod([(-.62,9.86,2.24-k*.14),(-.62+rnd(.5,.8),9.86,2.24-k*.14)],.012,paint('chalk%d'%k,c,.8,crease=0))
        lathe([(0,0),(.035,0)],paint('dot%d'%k,c,.8,crease=0),(.55,9.87,2.24-k*.14),16,(math.pi/2,0,0))
    # ---- long tables running towards us at the edges of the middle
    wood=mat('ctable','wood_table_worn',1.3,'#d8a878',.8,1.1,.002,(.2,.4),blotch=.3,crease=.7)
    cup=paint('ccup','#e8e4dc',.2,.4)
    for s_ in (-1,1):
        x=s_*1.72
        box(x,7.6,.74,.78,2.2,.05,wood,.012)
        for y in (6.7,8.5): rod([(x,y,0),(x,y,.72)],.035,steel); box(x,y,.015,.55,.08,.03,steel,.008)
        bx=x+s_*.62; box(bx,7.6,.44,.3,2.0,.05,wood,.012)
        for y in (6.8,8.4): rod([(bx,y,0),(bx,y,.42)],.028,steel)
        for y in (7.1,8.2):
            box(x-s_*.08,y,.78,.42,.32,.018,paint('ctr%d%d'%(s_,int(y)),pick(('#c8442c','#3868a0','#48845c')),.35,.3),.01,rnd(-.2,.2))
            lathe([(0,0),(.09,0),(.13,.015),(.12,.018),(.085,.008),(0,.008)],cup,(x-s_*.12,y,.79),28); mug(x+s_*.06,y-.06,.79,cup,.9,rnd(0,6))
    plant(2.3,9.4,1.1,0,.2,'#b86838'); plant(-2.3,9.5,.8,0,.5,'#8a8a86')
    sun(2.4,'#fff0d8',(.35,-.7,-.55),2)
    lamp('AREA',(0,4.5,3.0),60,'#e8f0ff',(6,1.5),(0,9,0))
    return dict(bloom=.45,vignette=.2,limit=188,gamma=.95)

# ---------------- 77, Server Room ----------------
def servers():
    wm=paint('sw','#8c98a8',.7,var=.2)
    wall(wm)
    block(0,6.5,3.4,16,7.2,.1,paint('sceil','#8890a0',.9),0)
    tm=[paint('rf%d'%i,c,.3,.2,.2,blotch=.3) for i,c in enumerate(('#a8b0bc','#9ca4b0'))]
    block(0,6.6,-.42,18,8,.1,flat('void','#242830',.9),0)
    HOLE=(-.3,8.5)
    y=3.1; j=0
    while y<10:
        x=-7.2; 
        while x<7:
            cx,cy=x+.3,y+.3
            if not (abs(cx-HOLE[0])<.31 and abs(cy-HOLE[1])<.31):
                block(cx,cy,-.03,.592,.592,.06,pick(tm),.004)
            x+=.6
        y+=.6; j+=1
    HX,HY=HOLE; HX=-.3; HY=8.6
    cols=[paint('cab%d'%i,c,.35,.3,var=.1) for i,c in enumerate(('#2878d0','#e0a820','#c83428','#38a058','#c8ccd0'))]
    for k in range(16):
        pts=[(HX-.34+rnd(0,.1),HY+rnd(-.25,.25),-.2),(HX+rnd(-.2,.2),HY+rnd(-.2,.2),rnd(-.25,-.04)),(HX+.34-rnd(0,.1),HY+rnd(-.25,.25),-.2)]
        cable(pts,pick(cols),.014)
    # the tile lifted out, leaning on its suction handle
    black=paint('black','#202228',.4,.3); chrome=metal('chrome','#c0c4cc',.2)
    block(.42,8.75,.27,.07,.59,.59,tm[0],.006,(0,.36,0))
    lathe([(0,0),(.05,0),(.04,.03),(0,.03)],black,(.36,8.6,.34),20,(0,-1.2,0))
    frame=paint('rframe','#343a44',.35,.4); face=paint('rface','#1c2028',.3,.5)
    def rack(x,y,open_=False,leds=True):
        W,H=.62,2.2
        box(x,y+.3,H/2+.05,W,.06,H,frame,.01)
        for s_ in (-1,1): box(x+s_*(W/2-.02),y,H/2+.05,.04,.62,H,frame,.01)
        for z in (.08,H+.06): box(x,y,z,W,.62,.08,frame,.012)
        box(x,y+.1,H/2+.05,W-.08,.3,H-.1,face,0)
        z=.18
        while z<H-.1:
            u=pick((1,1,2,3))*.075
            if z+u>H: break
            box(x,y-.14,z+u/2,W-.1,.22,u-.012,pick((face,black,frame,face)) if u<.2 else black,.005)
            rod([(x-W/2+.08,y-.262,z+u/2),(x-W/2+.08+.14,y-.262,z+u/2)],.006,chrome,1)
            if leds:
                for k in range(int(rnd(2,9))):
                    c=pick(('#40ff70','#40ff70','#40a8ff','#40a8ff','#ffb030','#ff4030') )
                    box(x-.02+k*.032,y-.255,z+u*rnd(.3,.7),.014,.006,.012,emitter(c,rnd(3,8)),0)
            z+=u
        if open_:
            for k in range(22):
                z0=rnd(.4,1.9); z1=z0+rnd(-.5,.3); xa=x+rnd(-.2,.26); 
                cable([(xa,y-.26,z0),(xa+rnd(-.06,.14),y-.36,(z0+z1)/2-.12),(x+.27,y-.27,max(.1,z1))],pick(cols),.009)
        else:
            mesh([(x-W/2+.02,y-.31,.1),(x+W/2-.02,y-.31,.1),(x+W/2-.02,y-.31,H),(x-W/2+.02,y-.31,H)],[(0,1,2,3)],glass('mesh%d'%int(x*9+99),'#8ca0c0',.1,.08)).visible_shadow=False
            box(x+W/2-.07,y-.325,1.15,.02,.02,.14,chrome,.004)
    for i in range(-6,7):
        x=i*.64
        rack(x,9.62,open_=(i==1))
    box(1.07,9.0,1.12,.04,.6,2.16,glass('odoor','#8ca0c0',.2,.08),.004,.2)
    # ladders of cable overhead
    for y in (8.3,9.2):
        for dy in (-.16,.16): rod([(-7,y+dy,2.72),(7,y+dy,2.72)],.018,chrome)
        for x in np.arange(-6.8,7,.3): rod([(x,y-.16,2.72),(x,y+.16,2.72)],.01,chrome)
        for k in range(6): rod([(x,y-.12+k*.048,2.75+.02*nz(x*2,k,y)) for x in np.arange(-7,7.1,.35)],.015,pick(cols),2)
    for x in (-.6,-.45,.9): cable([(x,9.2,2.72),(x+.05,9.3,2.5),(x+.1,9.4,2.3)],pick(cols),.011)
    # ---- near racks at the edges of the middle, a trolley, a forgotten coffee
    for s_ in (-1,1):
        def near(): rack(s_*1.66,7.7)
        moved(Matrix.Translation((s_*1.66,7.7,0))@Matrix.Rotation(-s_*.35,4,'Z')@Matrix.Scale(1.04,4)@Matrix.Translation((-s_*1.66,-7.7,0)),near)
    for z in (.3,.72): box(1.05,8.5,z,.5,.36,.025,chrome,.006)
    for x in (.82,1.28):
        for y in (8.34,8.66): rod([(x,y,.06),(x,y,.86)],.012,chrome); lathe([(0,-.015),(.03,-.015),(.03,.015),(0,.015)],black,(x,y,.03),12,(math.pi/2,0,0))
    box(1.05,8.5,.745,.34,.24,.014,black,.004); block(1.05,8.63,.86,.34,.012,.22,black,.004,(-.22,0,0)); block(1.05,8.622,.86,.31,.003,.19,emitter('#60d0a0',1.6),0,(-.22,0,0))
    mug(.88,8.42,.733,paint('scup','#d8a030',.25,.4),1.0,3)
    for x in (-1.6,0,1.6):
        box(x,8.75,3.32,.2,1.4,.04,emitter('#c8e0ff',3),0); lamp('AREA',(x,8.6,3.28),45,'#c0d8ff',(.3,1.4),(x,9.0,0))
    lamp('AREA',(0,8.9,.1),6,'#60a0ff',(1.6,.3),(0,6,0))
    lamp('AREA',(0,4.5,3.1),120,'#8cb0e8',(5,1.5),(0,9,0))
    return dict(bloom=.65,vignette=.18,limit=188,gamma=.88)

PLACES={73:(stairs,.35),75:(carpark,.35),72:(desks,.3),74:(lifts,.2),76:(canteen,-.1),77:(servers,.35),69:(pantry,.25),70:(copier,.35),78:(boss,.35),71:(meeting,.35)}
def timed(f):
    def g():
        import time
        t=time.time(); r=f(); print('scene built in',round(time.time()-t),'s',flush=True); return r
    return g
K.PLACES.update({k:(timed(f),e) for k,(f,e) in PLACES.items()})

if __name__=='__main__':
    import argparse, time
    p=argparse.ArgumentParser(); p.add_argument('id',type=int,choices=PLACES); p.add_argument('--preview'); p.add_argument('--samples',type=int); p.add_argument('--size',type=int)
    p.add_argument('--threads',type=int,default=3); p.add_argument('--png',help='keep the raw render here'); a=p.parse_args()
    t=time.time(); out=a.preview or K.ART; os.makedirs(out,exist_ok=True)
    K.render(a.id,out,a.samples or (24 if a.preview else 40),a.size or (30 if a.preview else 100),a.threads,a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds',round(time.time()-t))
