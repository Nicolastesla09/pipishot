"""Render the office cast (bosses and colleagues) from MakeHuman data with Blender (the `bpy` package) / Cycles.

    python tools/people.py D OUT BOSS sheet|stills|turn|walk|talk|stare|nod|eureka|crest|urinal|smirk|armpit [first last]

D is MakeHuman's `data` folder, from the Ubuntu package makehuman-data 1.1.1. It is only read, and
none of it is copied into the repository. MakeHuman's LICENSE.md releases the bundled assets as CC0
(section C) and claims nothing over renderings made from them (section D); the headers inside this
older package still carry the earlier AGPL3 text.
BOSS: 0 bald and stocky, 1 short with hair, 2 tall with very curly hair and a smile his eyes do not share, 3 bald with a long white
beard and shorts, 4 the chatty colleague, 5 the caretaker, 6 Mr. Idead, 7 the IT man, 8 to 10 three
untidy programmers, 11 the sleep leader, 12 the manager with a heart, 13 the older colleague in the red T-shirt,
14 the ideas man. All are made-up adults. 4 to 6 also have nod; 6 also has eureka and crest; 2, 4
and 6 have urinal; 4 and 6 have smirk; 7 to 10 have stare; 8 to 10 have armpit.
`sheet` also gives 11 an `awake` frame, 12 and 13 `thumb` and 14 `idea`.
`sheet` writes man-<n>.webp and man-<n>.json (name, x, y, w, h and the floor anchor ax, ay of each
picture, 232 px per metre) into OUT, for art/scenes; FRAMES=dir keeps the single frames between runs.
The other actions write transparent PNGs at 300 px per metre. Environment: SCALE=2 (2x), PPM, SPP, THREADS,
GLOW=1 (person 2's eyes lit dimly, for dark scenes; files get -glow).
"""
import sys, os, json, math, random, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_kit import *
from mathutils.bvhtree import BVHTree
from mathutils import geometry

DATA = OUT = None

def rgb(*c):  # sRGB 0..255 to linear
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in c)

# ------------------------------------------------------------------ the cast
BOSSES = [
    dict(name='bald', top=1.325, years=56, mix=dict(caucasian=1), weight=.75, muscle=.1, height=-.6, head=1.15,
         detail={'armslegs/upperlegs-height-decr': .8, 'armslegs/lowerlegs-height-decr': .7, 'torso/torso-scale-horiz-incr': .35, 'stomach/stomach-pregnant-incr': .5, 'nose/nose-volume-incr': .7, 'nose/nose-scale-horiz-incr': .25,
                 'head/head-round': .5, 'head/head-fat-incr': .35, 'chin/chin-width-incr': .4, 'neck/neck-double-incr': .5,
                 'neck/neck-scale-horiz-incr': .4, 'eyes/l-eye-bag-incr': .5, 'eyes/r-eye-bag-incr': .5},
         skin='middleage_lightskinned_male_diffuse.png', skin2=('old_lightskinned_male_diffuse.png', .55), stubble=.3, tint=(.98, .95, .94), bald=True, hair=None,
         brows='eyebrow001', browcol=(92, 72, 58), eyes='brown', suit=(38, 52, 92), tie=((138, 18, 28), (222, 112, 108)), card=True),
    dict(name='short', top=1.32, years=49, mix=dict(asian=1), weight=.3, muscle=.25, height=-.4, head=1.13,
         detail={'armslegs/upperlegs-height-decr': .4, 'armslegs/lowerlegs-height-decr': .3, 'stomach/stomach-pregnant-incr': .2, 'nose/nose-volume-incr': .55, 'nose/nose-scale-horiz-incr': .3,
                 'head/head-square': .55, 'chin/chin-width-incr': .7, 'chin/chin-bones-incr': .4, 'chin/chin-height-incr': .25, 'neck/neck-scale-horiz-incr': .6, 'eyes/l-eye-bag-incr': .4, 'eyes/r-eye-bag-incr': .4},
         skin='middleage_lightskinned_male_diffuse.png', skin2=('old_lightskinned_male_diffuse.png', .4), tint=(.95, .88, .75), bald=False, hair='short04', haircol=(24, 20, 19), smile=.2, stubble=.28,
         brows='eyebrow001', browcol=(28, 22, 20), eyes='brown', suit=(58, 60, 66), tie=((32, 62, 130), (44, 82, 158)), card=False),
    dict(name='tall', top=1.64, years=46, mix=dict(asian=1), weight=-.75, muscle=-.05, height=.5, head=1.10,
         detail={'head/head-square': .3, 'chin/chin-width-incr': .2, 'chin/chin-prominent-incr': .25, 'nose/nose-volume-incr': .25, 'neck/neck-scale-horiz-incr': .15,
                 'cheek/l-cheek-volume-decr': .2, 'cheek/r-cheek-volume-decr': .2, 'hip/hip-scale-horiz-decr': .35, 'eyes/l-eye-bag-incr': .45, 'eyes/r-eye-bag-incr': .45,
                 'torso/torso-muscle-pectoral-decr': 1.0, 'eyes/l-eye-scale-decr': .25, 'eyes/r-eye-scale-decr': .25,
                 'mouth/mouth-scale-depth-incr': .45, 'mouth/mouth-upperlip-volume-incr': .65, 'mouth/mouth-lowerlip-volume-incr': .70,
                 'mouth/mouth-scale-horiz-decr': .22, 'mouth/mouth-trans-forward': .12},
         skin='middleage_lightskinned_male_diffuse.png', skin2=('middleage_darkskinned_male_diffuse.png', .58), tint=(.94, .87, .82), bald=False, hair='afro01', haircol=(30, 21, 17), smile=0, stubble=0,
         face=dict(lid=-.02, doubt=0, brow=.06, jaw=0, ee=0, units={'mouth-protusion': .52, 'mouth-pursing': .30}),
         brows='eyebrow001', browcol=(24, 18, 15), eyes='brown', bat=True, teeth=(212, 178, 98), stains=True, outfit='tee', cloth='male_casualsuit06', shoes=None, sole=.028,
         crocs=((228, 232, 238), (28, 102, 206)), suit=(66, 92, 128), tee=(232, 230, 224), card=False),
    dict(name='beard', top=1.39, years=69, mix=dict(caucasian=1), weight=-.15, muscle=.1, height=-.35, head=1.13,
         detail={'stomach/stomach-pregnant-incr': .3, 'armslegs/upperlegs-height-decr': .3, 'nose/nose-volume-incr': .55, 'nose/nose-hump-incr': .4,
                 'head/head-oval': .4, 'cheek/l-cheek-bones-incr': .5, 'cheek/r-cheek-bones-incr': .5, 'eyes/l-eye-bag-incr': .6, 'eyes/r-eye-bag-incr': .6},
         skin='old_lightskinned_male_diffuse.png', tint=(.91, .81, .73), bald=True, hair=None, smile=.35, stubble=0, face=dict(lid=.02, doubt=.05, brow=.2),
         brows='eyebrow001', browcol=(214, 210, 202), eyes='bluegreen', outfit='holiday', cloth='male_casualsuit04', shoes=None),
    dict(name='colleague', top=1.52, years=31, mix=dict(caucasian=1), weight=-.15, muscle=.2, height=0, head=1.11,
         detail={'head/head-square': .3, 'chin/chin-width-incr': .35, 'nose/nose-volume-incr': .2, 'neck/neck-scale-horiz-incr': .3},
         skin='young_lightskinned_male_diffuse.png', tint=(.97, .93, .90), bald=False, hair='short02', haircol=(78, 48, 28), comb='messy', smile=.8, stubble=.5,
         face=dict(doubt=0, brow=.25), brows='eyebrow001', browcol=(66, 42, 28), eyes='brownlight', outfit='chinos', cloth='male_casualsuit03', hands=True, card=True),
    dict(name='caretaker', top=1.45, years=62, mix=dict(caucasian=1), weight=.45, muscle=.55, height=-.3, head=1.12,
         detail={'head/head-square': .5, 'nose/nose-volume-incr': .6, 'chin/chin-width-incr': .5, 'neck/neck-scale-horiz-incr': .6, 'eyes/l-eye-bag-incr': .6, 'eyes/r-eye-bag-incr': .6, 'stomach/stomach-pregnant-incr': .25},
         skin='old_lightskinned_male_diffuse.png', tint=(.93, .83, .73), bald=False, hair='short02', haircol=(150, 146, 140), comb='crop', smile=.4, stubble=.35,
         face=dict(doubt=.05), brows='eyebrow001', browcol=(150, 144, 136), eyes='grey', outfit='overalls', cloth='male_worksuit01', hands=True),
    dict(name='idead', top=1.55, years=45, mix=dict(caucasian=.6, asian=.4), weight=-1.0, muscle=-.7, height=.1, head=1.09,
         detail={'head/head-oval': .5, 'cheek/l-cheek-volume-decr': .5, 'cheek/r-cheek-volume-decr': .5, 'nose/nose-point-up': .5,
                 'mouth/mouth-scale-horiz-incr': .5, 'eyes/l-eye-scale-incr': .4, 'eyes/r-eye-scale-incr': .4},
         skin='middleage_lightskinned_male_diffuse.png', tint=(.99, .93, .87), bald=False, hair='short04', haircol=(30, 22, 18), comb='back', smile=1.25, stubble=.18,
         face=dict(lid=-.28, brow=.55, doubt=0, jaw=0, ee=0, units={'mouth-corner-puller': .9, 'mouth-upward-retraction': .25, 'mouth-part-later': .7}), teeth=(226, 214, 184), brows='eyebrow001', browcol=(34, 24, 20), eyes='brown', outfit='chinos', cloth='male_casualsuit03', shoes=None, hands=True,
         shirt=(207, 201, 216), stripes=(122, 112, 148), fine=True, legs=(32, 30, 32), suit=(32, 30, 32), fade=.1, tucked=True, roll=(200, 196, 208),
         watch=True, slides=(38, 78, 48), sole=.03, glasses='rect'),
    dict(name='itman', top=1.58, years=44, mix=dict(caucasian=.5, asian=.5), weight=-.45, muscle=-.35, height=.1, head=1.10,
         detail={'head/head-oval': .45, 'eyes/l-eye-bag-incr': .15, 'eyes/r-eye-bag-incr': .15, 'nose/nose-volume-incr': .15, 'cheek/l-cheek-volume-decr': .15, 'cheek/r-cheek-volume-decr': .15},
         skin='middleage_lightskinned_male_diffuse.png', tint=(.97, .91, .86), bald=False, hair='short02', haircol=(14, 12, 12), streak=(188, 192, 196), grey_ratio=.40,
         comb='thin', thin_hair=True, smile=1.15, shoes='shoes02', stubble=.08,
         face=dict(lid=-.04, doubt=0, brow=.28, units={'mouth-corner-puller': .95, 'mouth-upward-retraction': .22, 'mouth-part-later': .45}), teeth=(234, 228, 214),
         brows='eyebrow001', browcol=(52, 48, 46), eyes='brown', outfit='tee', cloth='male_casualsuit06',
         tee=(236, 235, 230), collar=(36, 98, 198), legs=(198, 180, 146), suit=(198, 180, 146),
         pockets='R', arms=True, stoop=.15, rings=0, glasses='rect'),
    # the three from the server corner: untidy, not unkind
    dict(name='smell1', top=1.50, years=33, mix=dict(caucasian=1), weight=1.0, muscle=-.3, height=-.1, head=1.10,
         detail={'stomach/stomach-pregnant-incr': .7, 'head/head-round': .6, 'head/head-fat-incr': .5, 'neck/neck-double-incr': .7, 'torso/torso-scale-horiz-incr': .4},
         skin='young_lightskinned_male_diffuse.png', tint=(.97, .92, .88), bald=False, hair='short02', haircol=(70, 46, 28), comb='back', smile=.3, stubble=.45,
         brows='eyebrow001', browcol=(66, 44, 28), eyes='brown', outfit='cargo', cloth='male_casualsuit06', shoes=None, tee=(122, 128, 100), legs=(112, 100, 70),
         hands=True, sweat=True, stains_cloth=True),
    dict(name='smell2', top=1.60, years=27, mix=dict(caucasian=.5, asian=.5), weight=-.8, muscle=-.6, height=.6, head=1.10,
         detail={'head/head-oval': .7, 'chin/chin-prominent-decr': .5, 'nose/nose-volume-incr': .3},
         skin='young_lightskinned_male_diffuse.png', tint=(.95, .93, .90), bald=False, hair='short02', haircol=(38, 28, 22), comb='shag', smile=0, stubble=.25,
         face=dict(jaw=.55, lid=.2, doubt=0), teeth=(200, 172, 96), stains=True, brows='eyebrow001', browcol=(36, 28, 22), eyes='brownlight', outfit='hoodie', cloth='male_casualsuit02',
         top_col=(76, 92, 64), hands=True, sweat=True, stoop=.4, shoes='shoes02'),
    dict(name='smell3', top=1.40, years=40, mix=dict(caucasian=1), weight=.25, muscle=-.3, height=-.5, head=1.14,
         detail={'head/head-round': .4, 'nose/nose-volume-incr': .7, 'armslegs/upperlegs-height-decr': .4, 'stomach/stomach-pregnant-incr': .3, 'eyes/l-eye-bag-incr': .6, 'eyes/r-eye-bag-incr': .6},
         skin='middleage_lightskinned_male_diffuse.png', tint=(.97, .91, .87), bald=True, hair=None, haircol=(86, 66, 48), smile=.1, stubble=.75,
         brows='eyebrow001', browcol=(70, 52, 38), eyes='grey', outfit='checked', cloth='male_casualsuit03', shoes=None, legs=(84, 80, 76),
         hands=True, sweat=True),
    # 11-14, who joined later. The sleep leader does everything asleep: his base face is shut eyes and a slack mouth.
    dict(name='sleepy', top=1.50, years=42, mix=dict(caucasian=.5, asian=.5), weight=.2, muscle=-.2, height=-.1, head=1.12,
         detail={'stomach/stomach-pregnant-incr': .3, 'head/head-oval': .3, 'nose/nose-volume-incr': .35, 'cheek/l-cheek-volume-incr': .2, 'cheek/r-cheek-volume-incr': .2,
                 'eyes/l-eye-bag-incr': 1.0, 'eyes/r-eye-bag-incr': 1.0},
         skin='middleage_lightskinned_male_diffuse.png', tint=(.95, .91, .89), bald=False, hair='short02', haircol=(20, 17, 16), comb='messy', bedhead=True, smile=-.1, stubble=.4, rings=.65,
         face=dict(blink=.94, jaw=.2, brow=.15, doubt=0), brows='eyebrow001', browcol=(26, 20, 18), eyes='brown', outfit='chinos', cloth='male_casualsuit03',
         shirt=(172, 188, 210), legs=(40, 48, 72), suit=(40, 48, 72), long_sleeves=True, rumpled=True, hands=True, nod=.25, stoop=.35),
    dict(name='kind', top=1.56, years=48, mix=dict(caucasian=.6, asian=.4), weight=.15, muscle=.15, height=.05, head=1.11,
         detail={'head/head-square': .25, 'chin/chin-width-incr': .3, 'nose/nose-volume-incr': .25, 'neck/neck-scale-horiz-incr': .3, 'eyes/l-eye-bag-incr': .25, 'eyes/r-eye-bag-incr': .25},
         skin='middleage_lightskinned_male_diffuse.png', skin2=('old_lightskinned_male_diffuse.png', .3), tint=(.98, .91, .85), bald=False, hair='short04', haircol=(104, 98, 92), comb='part', smile=.9, stubble=.12,
         face=dict(lid=.05, brow=.3, doubt=0, units={'mouth-corner-puller': .9, 'mouth-elevation': .15}), brows='eyebrow001', browcol=(78, 68, 60), eyes='brown',
         suit=(92, 76, 58), tie=((20, 104, 108), (58, 146, 146)), hands=True),
    dict(name='elder', top=1.46, years=58, mix=dict(asian=.6, caucasian=.4), weight=.15, muscle=.15, height=-.25, head=1.13,
         detail={'head/head-square': .3, 'nose/nose-volume-incr': .45, 'chin/chin-width-incr': .3, 'neck/neck-scale-horiz-incr': .3, 'stomach/stomach-pregnant-incr': .15,
                 'eyes/l-eye-bag-incr': .5, 'eyes/r-eye-bag-incr': .5},
         skin='middleage_lightskinned_male_diffuse.png', skin2=('old_lightskinned_male_diffuse.png', .7), tint=(.92, .84, .77), bald=False, hair='short02', haircol=(44, 36, 32), streak=(168, 164, 158),
         comb='back', smile=.75, stubble=.2, face=dict(lid=.1, brow=.25, doubt=0, units={'mouth-corner-puller': .75}), brows='eyebrow001', browcol=(70, 62, 56), eyes='brown',
         outfit='tee', cloth='male_casualsuit06', shoes='shoes02', tee=(196, 30, 34), suit=(66, 92, 128), hands=True, stoop=.6, hunch=1.0),
    dict(name='ideas', top=1.72, years=29, mix=dict(caucasian=.8, asian=.2), weight=-.95, muscle=-.6, height=.8, head=1.08,
         detail={'head/head-oval': .7, 'nose/nose-volume-incr': .2, 'nose/nose-point-up': .3, 'cheek/l-cheek-volume-decr': .3, 'cheek/r-cheek-volume-decr': .3,
                 'eyes/l-eye-scale-incr': .35, 'eyes/r-eye-scale-incr': .35},
         skin='young_lightskinned_male_diffuse.png', tint=(.97, .92, .88), bald=False, hair='short02', haircol=(96, 62, 36), comb='messy', smile=1.0, stubble=.12,
         face=dict(lid=-.2, brow=.5, doubt=0, units={'mouth-corner-puller': .8, 'mouth-part-later': .6}), teeth=(226, 216, 190), brows='eyebrow001', browcol=(76, 50, 32), eyes='brownlight',
         outfit='chinos', cloth='male_casualsuit03', shoes='shoes02', shirt=(228, 230, 234), stripes=(96, 132, 186), legs=(58, 84, 128), suit=(58, 84, 128), long_sleeves=True, hands=True, glasses=True),
    # 15, a senior manager in every way but one: a king cobra's head on a man's shoulders
    dict(name='snake', top=1.56, years=50, mix=dict(caucasian=1), weight=-.3, muscle=0, height=.1, head=1.08,
         detail={'torso/torso-scale-horiz-incr': .2, 'neck/neck-scale-horiz-decr': .3},
         skin='middleage_lightskinned_male_diffuse.png', tint=(.95, .88, .80), bald=True, hair=None, smile=0, stubble=0, cobra=True,
         brows='eyebrow001', browcol=(60, 50, 40), eyes='brown', suit=(24, 66, 46), tie=((150, 112, 30), (232, 196, 90)), hands=True),
]
WINDOW = [(-.42, .42, -.02, 1.42), (-.42, .42, -.02, 1.42), (-.50, .50, -.02, 1.88), (-.42, .42, -.02, 1.46),
          (-.50, .50, -.02, 1.64), (-.55, .55, -.02, 1.57), (-.52, .52, -.02, 1.72), (-.46, .46, -.02, 1.67),
          (-.55, .55, -.02, 1.72), (-.48, .48, -.02, 1.80), (-.48, .48, -.02, 1.62),
          (-.48, .48, -.02, 1.70), (-.52, .52, -.02, 1.76), (-.48, .48, -.02, 1.66), (-.52, .52, -.02, 1.96),
          (-.52, .52, -.02, 1.80)]

# ------------------------------------------------------------------ MakeHuman data
def npz(path):
    return np.load(path, allow_pickle=False)

class Base:
    def __init__(self):
        z = npz(f'{DATA}/3dobjs/base.npz')
        self.co = z['coord'].astype(float)
        self.fv, self.uv, self.fuv, group = z['fvert'].astype(int), z['texco'].astype(float), z['fuvs'].astype(int), z['group']
        s = z['fgstr'].tobytes(); ix = list(z['fgidx']) + [len(s)]
        names = [s[ix[i]:ix[i + 1]].decode() for i in range(len(ix) - 1)]
        self.body = group == names.index('body')
        self.targets = npz(f'{DATA}/targets.npz')

    def delta(self, name):
        i = self.targets[f'targets/{name}.index'].astype(int)
        v = self.targets[f'targets/{name}.vector'].astype(float) * 1e-3
        d = np.zeros_like(self.co); d[i] = v
        return d

    def morph(self, b):
        co = self.co.copy(); have = {k[8:-6] for k in self.targets.files if k.endswith('.index')}
        old = min(1, max(0, (b['years'] - 25) / 65.0))
        ages = {'young': 1 - old, 'old': old}
        tri = lambda v, lo, mid, hi: {lo: max(0, -v), mid: 1 - abs(v), hi: max(0, v)}
        muscle = tri(b['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle')
        weight = tri(b['weight'], 'minweight', 'averageweight', 'maxweight')
        def add_(name, w):
            if w > 1e-4 and name in have: co[:] += w * self.delta(name)
        for a, wa in ages.items():
            for e, we in b['mix'].items(): add_(f'macrodetails/{e}-male-{a}', wa * we)
            for m, wm in muscle.items():
                for g, wg in weight.items():
                    w = wa * wm * wg
                    add_(f'macrodetails/universal-male-{a}-{m}-{g}', w)
                    h = b['height']
                    add_(f'macrodetails/height/male-{a}-{m}-{g}-{"maxheight" if h > 0 else "minheight"}', w * abs(h))
        for name, w in b['detail'].items():
            if f'{name}' not in have: raise KeyError(name)
            add_(name, w)
        return co

def read_mhclo(path):
    refs, weights, offs, scale, hidden = [], [], [], {}, set()
    mode = None
    for line in open(path):
        t = line.split()
        if not t or t[0] == '#': continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'): scale[t[0][0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif t[0] == 'verts': mode = 'v'
        elif t[0] == 'delete_verts': mode = 'd'
        elif mode == 'v' and t[0].lstrip('-').isdigit():
            if len(t) == 1: refs.append([int(t[0])] * 3); weights.append([1, 0, 0]); offs.append([0, 0, 0])
            else: refs.append([int(x) for x in t[:3]]); weights.append([float(x) for x in t[3:6]]); offs.append([float(x) for x in t[6:9]])
        elif mode == 'd' and (t[0].isdigit()):
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': hidden.update(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else: hidden.add(int(t[i])); i += 1
    return np.array(refs), np.array(weights), np.array(offs), scale, hidden

class Proxy:
    def __init__(self, kind, name):
        p = f'{DATA}/{kind}/{name}/{name}'
        self.refs, self.w, self.off, self.scale, self.hidden = read_mhclo(p + '.mhclo')
        z = npz(p + '.npz')
        self.fv, self.uv, self.fuv = z['fvert'].astype(int), z['texco'].astype(float), z['fuvs'].astype(int)
        self.dir = f'{DATA}/{kind}/{name}'

    def fit(self, co):
        s = np.ones(3)
        for k, ax in (('x', 0), ('y', 1), ('z', 2)):
            if k in self.scale:
                a, b, den = self.scale[k]; s[ax] = abs(co[a, ax] - co[b, ax]) / den
        return (co[self.refs] * self.w[:, :, None]).sum(1) + self.off * s

    def bind(self, W):
        w = np.clip(self.w, 0, None); w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
        out = sum(W[self.refs[:, i]] * w[:, i:i + 1].astype(np.float32) for i in range(3))
        return out / np.maximum(out.sum(1, keepdims=True), 1e-6)

def swap(v):  # MakeHuman (Y up, facing +Z) to Blender (Z up, facing -Y)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)

# ------------------------------------------------------------------ skeleton
def rot(axis, a):
    return np.array(Matrix.Rotation(a, 3, axis))
from mathutils import Matrix
rx = lambda a: rot('X', a)
ry = lambda a: rot('Y', a)
rz = lambda a: rot('Z', a)

class Rig:
    def __init__(self, co, nbase):
        sk = json.load(open(f'{DATA}/rigs/default.mhskel'))
        wj = json.load(open(f'{DATA}/rigs/default_weights.mhw'))['weights']
        joint = {k: co[v].mean(0) for k, v in sk['joints'].items()}
        order, seen_ = [], set()
        def visit(n):
            if n in seen_: return
            p = sk['bones'][n].get('parent')
            if p: visit(p)
            seen_.add(n); order.append(n)
        for n in sk['bones']: visit(n)
        self.names = order; self.ix = {n: i for i, n in enumerate(order)}
        self.parent = [self.ix.get(sk['bones'][n].get('parent'), -1) for n in order]
        self.head = np.array([joint[sk['bones'][n]['head']] for n in order])
        self.tail = np.array([joint[sk['bones'][n]['tail']] for n in order])
        W = np.zeros((nbase, len(order)), np.float32)
        for n, l in wj.items():
            if n in self.ix:
                for v, w in l: W[v, self.ix[n]] += w
        tot = W.sum(1); have = np.where(tot > 1e-4)[0]; lack = np.where(tot <= 1e-4)[0]
        W[have] /= tot[have, None]
        from mathutils.kdtree import KDTree
        kd = KDTree(len(have))
        for i, v in enumerate(have): kd.insert(co[v], i)
        kd.balance()
        for v in lack: W[v] = W[have[kd.find(co[v])[1]]]
        self.W = W

    def tree(self, name):
        out = {self.ix[name]}
        for i, p in enumerate(self.parent):
            if p in out: out.add(i)
        return sorted(out)

    def pose(self, local=None, world=None, move=(0, 0, 0)):
        """local: rotation about the bone's head, in rest axes; world: the bone's absolute rotation."""
        local, world = local or {}, world or {}
        n = len(self.names); R = np.zeros((n, 3, 3)); T = np.zeros((n, 3))
        for i, name in enumerate(self.names):
            p = self.parent[i]
            Rp, Tp = (R[p], T[p]) if p >= 0 else (np.eye(3), np.array(move, float))
            h = self.head[i]
            Rl = Rp.T @ world[name] if name in world else local.get(name, np.eye(3))
            R[i] = Rp @ Rl; T[i] = Rp @ (h - Rl @ h) + Tp
        return R, T

    def at(self, pose, name):
        R, T = pose; i = self.ix[name]; return R[i] @ self.head[i] + T[i]

def skin_pts(v, W, pose):
    R, T = pose; out = np.zeros_like(v)
    for b in np.where(W.any(0))[0]:
        sel = W[:, b] > 0
        out[sel] += W[sel, b:b + 1] * (v[sel] @ R[b].T + T[b])
    return out

def unit(v): return v / (np.linalg.norm(v) or 1)

def frame(axis, pole):
    a = unit(axis); b = unit(pole - a * np.dot(pole, a)); return np.stack([a, b, np.cross(a, b)], 1)

def two_bone(root, goal, l1, l2, pole):
    d = goal - root; L = min(np.linalg.norm(d), (l1 + l2) * .9995); a = unit(d)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(l1 * l1 - x * x, 0))
    mid = root + a * x + unit(pole - a * np.dot(pole, a)) * h
    return mid, root + a * L

# ------------------------------------------------------------------ materials
def srgb_tex(path, data=False):
    im = D.images.load(path, check_existing=True)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im

def tex_mat(name, image, rough=.6, alpha=False, sss=0, sheen=0, bump=0, scale=400, spec=.5, normal=None, tint=None, coat=0):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links.new
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = srgb_tex(image)
    col = t.outputs['Color']
    if tint:
        mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L(col, mx.inputs[1])
        mx.inputs[2].default_value = (*tint, 1); col = mx.outputs[0]
    L(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = spec
    p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Coat Weight'].default_value = coat
    if alpha: L(t.outputs['Alpha'], p.inputs['Alpha'])
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Scale'].default_value = .006
        p.inputs['Subsurface Radius'].default_value = (1.0, .45, .22)
    nrm = None
    if normal:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = srgb_tex(normal, True); nm = nt.nodes.new('ShaderNodeNormalMap'); L(n.outputs[0], nm.inputs['Color']); nrm = nm.outputs[0]
    if bump:
        g = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3
        L(g.outputs['UV'], n.inputs['Vector'])
        b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .0015
        L(n.outputs[0], b.inputs['Height'])
        if nrm: L(nrm, b.inputs['Normal'])
        nrm = b.outputs[0]
    if nrm: L(nrm, p.inputs['Normal'])
    return m

TIE = [(330, 190), (358, 196), (368, 232), (374, 315), (330, 400), (290, 480), (240, 552), (166, 622), (170, 540), (190, 395), (245, 285), (208, 290), (270, 228)]
# (in quarters of a thousandth of the picture, from x .32 and y .03)

def suit_texture(b, path):
    """Recolour the suit's picture: cloth, tie (with its stripes) and leave the shirt white."""
    im = np.array(Image.open(path).convert('RGB'), float); h, w = im.shape[:2]
    lum = im @ [.299, .587, .114]; out = im.copy()
    k = np.clip(lum, 34, 64)[..., None] / 37.0
    cloth = np.clip(np.array(b['suit'], float) * k, 0, 255)
    soft = np.clip((125 - lum) / 45, 0, 1)[..., None]  # cloth below, shirt above
    out = im * (1 - soft) + cloth * soft
    # the tie's place in this garment's picture
    poly = Image.new('L', (w, h)); ImageDraw.Draw(poly).polygon([((.32 + x / 4000) * w, (.03 + y / 4000) * h) for x, y in TIE], fill=255)
    at = np.array(poly) > 0
    cols = b['tie']
    mixk = np.clip((lum - 75) / 110, 0, 1)[..., None]
    tie = np.array(cols[0], float) * (1 - mixk) + np.array(cols[1], float) * mixk
    if b['name'] == 'tall':  # a small spotted pattern
        yy, xx = np.mgrid[0:h, 0:w]; spot = ((xx % 14 - 7) ** 2 + ((yy + 7 * ((xx // 14) % 2)) % 14 - 7) ** 2) < 9
        tie = np.where(spot[..., None], np.array(cols[0], float), np.array(cols[1], float))
    out[at] = tie[at]
    p = f'{OUT}/tex/suit-{b["name"]}.png'; save(Image.fromarray(out.clip(0, 255).astype(np.uint8)), p); return p

def tinted_alpha(src, col, path, gain=1.0):
    """A hair or brow picture repainted in one colour, keeping its strands and alpha."""
    im = np.array(Image.open(src).convert('RGBA'), float)
    lum = im[..., :3] @ [.299, .587, .114]; a = im[..., 3]
    mean = (lum * a).sum() / max(a.sum(), 1)
    k = np.clip(.45 + .55 * lum / max(mean, 1), .3, 2.2)[..., None]
    im[..., :3] = np.clip(np.array(col, float) * k, 0, 255); im[..., 3] = np.clip(a * gain, 0, 255)
    save(Image.fromarray(im.astype(np.uint8), 'RGBA'), path); return path

def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f'{path}.{os.getpid()}.png'; im.save(tmp); os.replace(tmp, path)

def skin_texture(b):
    src = f'{DATA}/skins/textures/{b["skin"]}'
    im = np.array(Image.open(src).convert('RGB'), float)
    if 'skin2' in b:
        other = np.array(Image.open(f'{DATA}/skins/textures/{b["skin2"][0]}').convert('RGB').resize(im.shape[1::-1]), float)
        im += (other - im) * b['skin2'][1]
    im *= np.array(b['tint'])
    p = f'{OUT}/tex/skin-{b["name"]}.png'; save(Image.fromarray(im.clip(0, 255).astype(np.uint8)), p); return p

# ------------------------------------------------------------------ building a figure
def mesh(name, v, fv, uv, fuv, m, sub=1, parent=None, keep=None):
    faces, uvs = [], []
    for i, f in enumerate(fv):
        if keep is not None and not keep[i]: continue
        ids = list(f); t = list(fuv[i])
        if ids[3] == ids[0]: ids, t = ids[:3], t[:3]
        faces.append(ids); uvs.extend(t)
    used = sorted({x for f in faces for x in f}); re = {o: n for n, o in enumerate(used)}
    me = D.meshes.new(name); me.from_pydata([tuple(v[i]) for i in used], [], [[re[x] for x in f] for f in faces]); me.update()
    lay = me.uv_layers.new(name='uv'); lay.data.foreach_set('uv', np.array([uv[t] for t in uvs], np.float32).ravel())
    o = D.objects.new(name, me); bpy.context.collection.objects.link(o); add(o, m, True, parent)
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    return o

class Person:
    def __init__(self, n):
        self.b = b = BOSSES[n]; self.base = base = Base()
        raw = base.morph(b)
        self.rest_raw = raw
        self.rig = Rig(swap(raw), len(raw))
        self.proxies = dict(suit=Proxy('clothes', b.get('cloth', 'male_elegantsuit01')),
                            eyes=Proxy('eyes', 'high-poly'), brows=Proxy('eyebrows', b['brows']),
                            lashes=Proxy('eyelashes', 'eyelashes01'), teeth=Proxy('teeth', 'teeth_base'), tongue=Proxy('tongue', 'tongue01'))
        if b.get('shoes', 'shoes03'): self.proxies['shoes'] = Proxy('clothes', b.get('shoes', 'shoes03'))
        if b['hair']: self.proxies['hair'] = Proxy('hair', b['hair'])
        self.pw = {k: p.bind(self.rig.W) for k, p in self.proxies.items()}
        rig = self.rig
        # head a little larger, about the top of the neck
        self.headbones = rig.tree('neck02')
        hw = rig.W[:, rig.tree('head')].sum(1) + .5 * rig.W[:, rig.ix['neck03']] + .25 * rig.W[:, rig.ix['neck02']]
        self.hw = np.clip(hw, 0, 1)
        self.pivot = rig.head[rig.ix['head']].copy()
        rig.head = self.bigger(rig.head, np.isin(np.arange(len(rig.names)), rig.tree('head')).astype(float))
        rig.tail = self.bigger(rig.tail, np.isin(np.arange(len(rig.names)), rig.tree('head')).astype(float))
        # scale to the wanted height, soles on z = 0
        body = self.bigger(swap(raw), self.hw)
        bv = np.unique(base.fv[base.body])
        if 'shoes' in self.proxies:
            self.floor = swap(self.proxies['shoes'].fit(raw))[:, 2].min()
            self.s = b['top'] / (body[bv, 2].max() - self.floor)
        else:  # bare feet on a sole
            low = body[bv, 2].min(); sole = b.get('sole', SOLE)
            self.s = (b['top'] - sole) / (body[bv, 2].max() - low); self.floor = low - sole / self.s
        rig.head = self.place(rig.head); rig.tail = self.place(rig.tail)

    def bigger(self, v, w):
        k = (self.b['head'] - 1) * w[:, None]
        return v + (v - self.pivot) * k

    def place(self, v):
        return (v - np.array([0, 0, self.floor])) * self.s

    # the face: moves the base mesh before anything is fitted to it, so lashes, brows and teeth follow
    def face(self, f):
        base = self.base; raw = self.rest_raw.copy()
        def t(name, w):
            if w: raw[:] += w * base.delta(name)
        jaw = f.get('jaw', 0); oh = f.get('oh', 0); ee = f.get('ee', 0)
        t('mouth/mouth-angles-up', f.get('smile', self.b.get('smile', .5)) + .25 * ee)
        t('mouth/mouth-scale-horiz-decr', .9 * oh); t('mouth/mouth-scale-horiz-incr', .8 * ee)
        t('mouth/mouth-scale-depth-incr', .7 * oh)
        t('mouth/mouth-upperlip-ext-up', .4 * ee); t('mouth/mouth-lowerlip-ext-down', .4 * ee)
        for name, w in f.get('units', {}).items():  # the package's expression units, Asian set
            t(f'expression/units/asian/{name}', w)
        smirk = f.get('smirk', 0)
        if smirk:  # one corner up, its cheek after it
            raw += base.delta('mouth/mouth-angles-up') * np.clip(.2 + raw[:, 0] / .3, 0, 1)[:, None] * 1.6 * smirk
            raw += base.delta('mouth/mouth-dimples-out') * np.clip(raw[:, 0] / .2, 0, 1)[:, None] * smirk
        brow = base.delta('eyebrows/eyebrows-trans-up')
        side = np.where(raw[:, 0] > 0, 1.0, .35)[:, None]  # one brow higher: a doubtful look
        raw += brow * (f.get('brow', 0) + f.get('doubt', .25) * side)
        rig = self.rig
        sw = swap(raw)
        lid, blink = f.get('lid', -.06), f.get('blink', 0)
        for s_ in ('L', 'R'):
            eye = sw[self.proxies['eyes'].refs[:, 0]]
            eye = swap(self.proxies['eyes'].fit(raw)); half = eye[eye[:, 0] > 0 if s_ == 'L' else eye[:, 0] < 0]
            c = half.mean(0)
            for bone, ang in ((f'orbicularis03.{s_}', (lid + blink * (1 - lid)) * .55), (f'orbicularis04.{s_}', -.10 * blink)):
                w = rig.W[:, rig.ix[bone]]; sel = w > 0
                turned = (sw[sel] - c) @ rx(ang).T + c
                sw[sel] += w[sel, None] * (turned - sw[sel])
        if jaw:
            i = rig.ix['jaw']; bones = rig.tree('jaw'); w = np.clip(rig.W[:, bones].sum(1), 0, 1); sel = w > 0
            h = self.unplace(rig.head[i])
            turned = (sw[sel] - h) @ rx(.22 * jaw).T + h
            sw[sel] += w[sel, None] * (turned - sw[sel])
        back = np.stack([sw[:, 0], sw[:, 2], -sw[:, 1]], -1)
        return back

    def unplace(self, p):
        """A placed joint back to unscaled, small-headed mesh space."""
        q = p / self.s + np.array([0, 0, self.floor]); k = self.b['head']
        return self.pivot + (q - self.pivot) / k

    def stubble(self):
        """How much beard shadow each base vertex carries."""
        co = self.rest_raw; mouth = co[self.proxies['teeth'].refs[:, 0]].mean(0)
        jaw = self.rig.W[:, self.rig.tree('head')].sum(1) > .3
        y = co[:, 1] - mouth[1]; x = np.abs(co[:, 0])
        ramp = lambda v: np.clip(v, 0, 1)
        m = ramp((.28 - y) / .12) * ramp((y + .75) / .2) * ramp((co[:, 2] - mouth[2] + .75) / .3) * ramp((.72 - x) / .2)
        lips = (np.abs(y - .02) < .13) & (x < .27) & (co[:, 2] > mouth[2] - .1)
        m[lips] = 0; return m * jaw

    def meshes(self, face):
        """All parts, fitted to the face asked for, in figure space but not yet posed."""
        raw = self.face(face)
        out = dict(body=self.place(self.bigger(swap(raw), self.hw)))
        for k, p in self.proxies.items():
            w = self.pw[k]
            hw = np.clip(w[:, self.rig.tree('head')].sum(1) + .5 * w[:, self.rig.ix['neck03']] + .25 * w[:, self.rig.ix['neck02']], 0, 1)
            if k in ('eyes', 'brows', 'lashes', 'teeth', 'tongue', 'hair'): hw = np.ones(len(w))
            out[k] = self.place(self.bigger(swap(p.fit(raw)), hw))
        if self.b.get('teeth'): out['teeth'] = out['teeth'] + np.array([0, -.001, 0])
        return out

# ------------------------------------------------------------------ posing
def arms_one(P, local, world, pose0, s_, goal, pole):
    rig = P.rig; k = 1 if s_ == 'L' else -1
    a, e, w = (rig.head[rig.ix[f'{n}.{s_}']] for n in ('upperarm01', 'lowerarm01', 'wrist'))
    sh = rig.at(pose0, f'upperarm01.{s_}')
    mid, end = two_bone(sh, goal, np.linalg.norm(e - a), np.linalg.norm(w - e), pole)
    back = np.array([0, 1.0, 0])
    world[f'upperarm01.{s_}'] = frame(mid - sh, pole) @ frame(e - a, back).T
    world[f'lowerarm01.{s_}'] = frame(end - mid, pole + np.array([k * .2, 0, 0])) @ frame(w - e, back).T

def stand_pose(P, st):
    """st: walk phase or None, plus yaws of head and chest. Returns (pose, info)."""
    rig = P.rig; H = P.b['top']
    local, world = {}, {}
    hip = {s_: rig.head[rig.ix[f'upperleg01.{s_}']] for s_ in 'LR'}
    kne = {s_: rig.head[rig.ix[f'lowerleg01.{s_}']] for s_ in 'LR'}
    ank = {s_: rig.head[rig.ix[f'foot.{s_}']] for s_ in 'LR'}
    l1 = np.linalg.norm(kne['L'] - hip['L']); l2 = np.linalg.norm(ank['L'] - kne['L'])
    phase = st.get('phase')
    feet, move = {}, np.array([0.0, 0, 0])
    spread = {s_: ank[s_][0] * .85 for s_ in 'LR'}
    if phase is None:
        for s_ in 'LR': feet[s_] = (np.array([spread[s_], ank[s_][1], ank[s_][2]]), 0.0)
        move[2] = -.006 * H
        for s_, up in zip('LR', st.get('steps', (0, 0))): feet[s_][0][2] += up * H
    else:
        stride = stride_of(P); DUTY = .6
        heel = np.array([0, .045 * H, -ank['L'][2]])  # from the ankle: behind and below
        ball = np.array([0, -.085 * H, -ank['L'][2]])
        def stance_foot(t):
            flat = np.array([0, hip['L'][1] + .062 * H - stride * DUTY / 2 + stride * t, ank['L'][2]])
            if t < .1: pitch, piv = -math.radians(16) * (1 - t / .1), heel
            elif t > .38: pitch, piv = math.radians(34) * ((t - .38) / (DUTY - .38)) ** 1.5, ball
            else: pitch, piv = 0.0, heel
            return flat + piv - rx(pitch) @ piv, pitch
        for s_, off in (('L', 0.0), ('R', .5)):
            t = (phase + off) % 1
            if t < DUTY: a, pitch = stance_foot(t)
            else:
                u = (t - DUTY) / (1 - DUTY); a0, p0 = stance_foot(DUTY - 1e-6); a1, p1 = stance_foot(0)
                v = stride * (1 - DUTY)  # keep the ground's speed at both ends
                h00, h10, h01, h11 = 2*u**3 - 3*u*u + 1, u**3 - 2*u*u + u, -2*u**3 + 3*u*u, u**3 - u*u
                a = h00 * a0 + h01 * a1 + (h10 + h11) * np.array([0, v, 0])
                a[2] += .022 * H * math.sin(math.pi * u) ** 1.2 * (1 - .35 * u)
                pitch = p0 + (p1 - p0) * (u * u * (3 - 2 * u))
            a = a.copy(); a[0] = spread[s_]
            feet[s_] = (a, pitch)
        # hips as high as the planted legs allow, with a soft knee
        hz = []
        for s_, off in (('L', 0.0), ('R', .5)):
            t = (phase + off) % 1
            if t < .5:
                flex = math.radians(6 + 12 * math.sin(math.pi * min(t / .3, 1)) ** 2)
                L = math.sqrt(l1*l1 + l2*l2 + 2*l1*l2*math.cos(flex))
                a = feet[s_][0]; dx = np.hypot(a[0] - hip[s_][0], a[1] - hip[s_][1])
                hz.append(a[2] + math.sqrt(max(L*L - dx*dx, 0)) - hip[s_][2])
        move[2] = min(min(hz), -.006 * H)  # the top of the bob shaved off, so the head rides level
        move[0] = .012 * H * math.sin(2 * math.pi * (phase - .05))
    yaw = 0 if phase is None else math.radians(5) * math.cos(2 * math.pi * phase)
    lean = 0 if phase is None else math.radians(3)
    local['root'] = rz(-yaw)
    local['spine04'] = rz(yaw) @ rx(lean * .5); local['spine02'] = rz(yaw * 1.7)
    chest = st.get('chest', 0); head = st.get('head', 0)
    if chest: local['spine01'] = rz(chest)
    for n, f in (('neck01', .25), ('neck02', .25), ('neck03', .2), ('head', .3)): local[n] = rz((head - (0 if phase is None else yaw * 1.7)) * f) @ rx((st.get('nod', 0) + P.b.get('nod', 0) - lean * .5) * f)
    # the eyes go a little further than the head
    for s_ in 'LR': local[f'eye.{s_}'] = rz(st.get('eyes', 0) + st.get('face', {}).get('look', 0))
    slump = st.get('slump', 0) + P.b.get('stoop', 0); breathe = st.get('breathe', 0)
    if slump or breathe:
        local['spine02'] = rz(yaw * 1.7) @ rx(.13 * slump - .022 * breathe)
        local['shoulder01.L'] = ry((.2 * slump) - .03 * breathe); local['shoulder01.R'] = ry(-(.2 * slump) + .03 * breathe)
        local['neck02'] = local['neck02'] @ rx(.07 * slump); local['head'] = local['head'] @ rx(-.02 * slump + .14 * st.get('slump', 0))
    if P.b.get('hunch'):  # a rounded upper back, the head carried forward with its chin up
        h = P.b['hunch']
        local['spine03'] = rx(.13 * h); local['spine02'] = local['spine02'] @ rx(.11 * h)
        local['neck01'] = local['neck01'] @ rx(.04 * h); local['head'] = local['head'] @ rx(-.24 * h)
    pose0 = rig.pose(local, world, move)
    info = dict(feet=feet, move=move)
    for s_ in 'LR':
        k = 1 if s_ == 'L' else -1
        h = rig.at(pose0, f'upperleg01.{s_}'); a, pitch = feet[s_]
        mid, end = two_bone(h, a, l1, l2, np.array([0, -1.0, 0]))
        fwd = np.array([0, -1.0, 0])
        Rt = frame(mid - h, fwd) @ frame(kne[s_] - hip[s_], fwd).T
        Rs = frame(end - mid, fwd) @ frame(ank[s_] - kne[s_], fwd).T
        world[f'upperleg01.{s_}'] = Rt; world[f'lowerleg01.{s_}'] = Rs
        world[f'foot.{s_}'] = rx(pitch) @ rz(k * .10)
        if phase is not None and pitch > 0: local[f'toe1-1.{s_}'] = local[f'toe2-1.{s_}'] = local[f'toe3-1.{s_}'] = local[f'toe4-1.{s_}'] = local[f'toe5-1.{s_}'] = rx(-pitch * .8)
        info[s_] = dict(hip=h, knee=mid, ankle=end,
                        knee_deg=math.degrees(math.acos(np.clip(np.dot(unit(mid - h), unit(end - mid)), -1, 1))),
                        hip_deg=math.degrees(math.atan2(-(mid - h)[1], -(mid - h)[2])))
    return local, world, move, pose0, info

def stride_of(P):
    i = P.rig.ix
    leg = P.rig.head[i['upperleg01.L']][2]
    return .9 * leg  # metres travelled per cycle of two steps

# ------------------------------------------------------------------ dressing and drawing
def bvh(v, faces):
    return BVHTree.FromPolygons([tuple(p) for p in v], [list(f) for f in faces])

def hit(tree, origin, direction):
    r = tree.ray_cast(Vector(origin), Vector(direction))
    return None if r[0] is None else np.array(r[0])

def components(n, fv):
    p = list(range(n))
    def find(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in fv:
        for a in q[1:]: p[find(a)] = find(q[0])
    return np.array([find(i) for i in range(n)])

def arm_param(rig, v, s_, a, b_):
    """How far along the bone from joint a to joint b each point lies."""
    p, q = rig.head[rig.ix[f'{a}.{s_}']], rig.head[rig.ix[f'{b_}.{s_}']]
    return (v - p) @ (q - p) / np.dot(q - p, q - p), q - p

def side_weights(rig, root, s_):
    return rig.W[:, rig.tree(f'{root}.{s_}')].sum(1)

def cut_clothes(P, M, legs):
    """Shorten the garment in the rest pose. Returns faces kept, body verts to show again, info."""
    b, rig = P.b, P.rig; suit = P.proxies['suit']; v = M['suit']; body = M['body']; H = b['top']
    keep = np.ones(len(suit.fv), bool); show = np.zeros(len(body), bool); extra = {}
    outfit = b.get('outfit', 'suit')
    def hem_at(z):
        nonlocal keep
        low = legs & (v[:, 2] < z)
        keep &= ~low[suit.fv].all(1); v[low, 2] = z
    knee = rig.head[rig.ix['lowerleg01.L']][2]
    if outfit == 'cargo':
        extra['hem'] = knee - .012 * H; hem_at(extra['hem']); show |= body[:, 2] < extra['hem'] + .05
        for s_ in 'LR':
            t, _ = arm_param(rig, body, s_, 'upperarm01', 'lowerarm01')
            show |= ((side_weights(rig, 'upperarm01', s_) > .5) & (t > .45)) | (side_weights(rig, 'lowerarm01', s_) > .3)
    if outfit == 'holiday':
        extra['hem'] = knee - .012 * H; hem_at(extra['hem']); show |= body[:, 2] < extra['hem'] + .05
        for s_ in 'LR':
            t, _ = arm_param(rig, body, s_, 'upperarm01', 'lowerarm01')
            show |= (side_weights(rig, 'upperarm01', s_) > .5) & (t > .6)
    if outfit == 'tee':  # short sleeves show the arms; the tee is tucked in under a belt
        for s_ in 'LR':
            t, _ = arm_param(rig, body, s_, 'upperarm01', 'lowerarm01')
            show |= ((side_weights(rig, 'upperarm01', s_) > .5) & (t > .45)) | (side_weights(rig, 'lowerarm01', s_) > .3)
    if outfit == 'tee' or b.get('tucked'):
        extra['belt'] = v[legs, 2].max() - .03
        tuck = ~legs & (v[:, 2] < extra['belt'])
        keep &= ~tuck[suit.fv].all(1); v[tuck, 2] = extra['belt'] - .004
    if b.get('tucked'):  # a shirt: the trousers stop at the belt, so nothing of them stands over it
        v[legs, 2] = np.minimum(v[legs, 2], extra['belt'] + .008)
    if outfit == 'chinos' and not b.get('long_sleeves'):
        cw = P.pw['suit']
        for s_ in 'LR':
            w = cw[:, rig.tree(f'lowerarm01.{s_}')].sum(1)
            t, axis = arm_param(rig, v, s_, 'lowerarm01', 'wrist')
            over = (w > .5) & (t > .22)
            keep &= ~over[suit.fv].all(1)
            v[over] -= (t[over] - .22)[:, None] * axis
            tb, _ = arm_param(rig, body, s_, 'lowerarm01', 'wrist')
            show |= (side_weights(rig, 'lowerarm01', s_) > .5) & (tb > .12)
    return keep, show, extra

def close_front(P, rest, posed):
    """Button the shirt: the two front edges of this garment lap loosely enough for a side view to see in
    between, so each pair of facing points below the collar is made one."""
    count = {}
    for f in P.proxies['suit'].fv:
        for a, b_ in zip(f, np.roll(f, -1)):
            if a != b_: e = (min(a, b_), max(a, b_)); count[e] = count.get(e, 0) + 1
    edge = np.unique([i for e, n in count.items() if n == 1 for i in e])
    neck = P.rig.head[P.rig.ix['neck01']]; x, y, z = rest[edge].T
    front = (np.abs(x - .004) < .024) & (y < neck[1]) & (z < neck[2] - .09)
    one, other = edge[front & (x > .004)], edge[front & (x <= .004)]
    for i in one:
        j = other[np.argmin(np.linalg.norm(rest[other] - rest[i], axis=1))]
        if abs(rest[j, 2] - rest[i, 2]) < .012: posed[i] = posed[j] = (posed[i] + posed[j]) / 2

def hand_axes(rig, s_):
    w = rig.head[rig.ix[f'wrist.{s_}']]
    f2, f3, f5 = (rig.head[rig.ix[f'finger{i}-1.{s_}']] for i in (2, 3, 5))
    n = unit(np.cross(f2 - w, f5 - w))
    if np.dot(rig.tail[rig.ix[f'finger1-3.{s_}']] - w, n) < 0: n = -n
    return unit(f3 - w), n

def free_arm(P, local, world, pose0, s_, spec, anchor, turn_):
    """Put a hand where the pose asks, turned and curled as asked."""
    rig = P.rig; H = P.b['top']
    goal = anchor + turn_ @ (np.array(spec['at']) * H)
    arms_one(P, local, world, pose0, s_, goal, turn_ @ np.array(spec['pole'], float))
    fdir, palm = hand_axes(rig, s_)
    want = frame(turn_ @ unit(np.array(spec['fingers'], float)), turn_ @ np.array(spec['palm'], float))
    Rw = want @ frame(fdir, palm).T
    Rl = world[f'lowerarm01.{s_}']
    u = unit(Rl @ (rig.head[rig.ix[f'wrist.{s_}']] - rig.head[rig.ix[f'lowerarm01.{s_}']]))
    q = Matrix((Rw @ Rl.T).tolist()).to_quaternion()
    a = 2 * math.atan2(float(np.dot((q.x, q.y, q.z), u)), q.w); a = (a + math.pi) % (2 * math.pi) - math.pi
    world[f'lowerarm02.{s_}'] = rot(Vector(u), a * .6) @ Rl
    world[f'wrist.{s_}'] = Rw
    for i, deg in enumerate(spec['curl'], 1):
        for j in (1, 2, 3):
            name = f'finger{i}-{j}.{s_}'; k = rig.ix[name]
            d = unit(rig.tail[k] - rig.head[k]); axis = unit(np.cross(d, palm))
            local[name] = rot(Vector(axis), math.radians(deg * (.6 if j == 1 else 1.0) * (.5 if i == 1 else 1.0)))
    if 'thumb' in spec:  # the thumb stood straight up (its own rest pose leans along the palm)
        k = rig.ix[f'finger1-1.{s_}']
        now = Rw @ unit(rig.tail[rig.ix[f'finger1-3.{s_}']] - rig.head[k])
        turn = np.array(Vector(now).rotation_difference(Vector(turn_ @ unit(np.array(spec['thumb'], float)))).to_matrix())
        world[f'finger1-1.{s_}'] = turn @ Rw
        for j in (2, 3): local[f'finger1-{j}.{s_}'] = np.eye(3)

def smooth_shoulders(P, v, suit, pose):
    """Skinning pinches the top of each sleeve: relax the cloth there."""
    f = suit.fv; e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); e = np.concatenate([e, e[:, ::-1]])
    e = e[e[:, 0] != e[:, 1]]; n = np.bincount(e[:, 0], minlength=len(v))
    w = np.zeros(len(v))
    for s_ in 'LR':
        d = np.linalg.norm(v - P.rig.at(pose, f'upperarm01.{s_}'), axis=1)
        w = np.maximum(w, np.clip(1.6 - d / (.075 * P.b['top'] / 1.32), 0, 1))
    sel = (w > 0) & (n > 0)
    for _ in range(12):
        acc = np.zeros_like(v); np.add.at(acc, e[:, 0], v[e[:, 1]])
        v[sel] += (acc[sel] / n[sel, None] - v[sel]) * (.55 * w[sel])[:, None]
        acc = np.zeros_like(v); np.add.at(acc, e[:, 0], v[e[:, 1]])
        v[sel] -= (acc[sel] / n[sel, None] - v[sel]) * (.57 * w[sel])[:, None]  # keeps the volume

# ------------------------------------------------------------------ the cobra
def scale_mat(name, back, back2, belly, glow=0.0):
    """Overlapping scales laid out along the body (attribute `skin`: length, way round, belly)."""
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links.new
    def node(kind, **props):
        n = nt.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(n, k, v)
        return n
    a = node('Attribute', attribute_name='skin')
    sep = node('SeparateXYZ'); L(a.outputs['Vector'], sep.inputs[0])
    def mth(op, x, y=0.0):
        n = node('Math', operation=op)
        for i, v in enumerate((x, y)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L(v, n.inputs[i])
        return n.outputs[0]
    def span(v, lo, hi, c=0.0, d=1.0):
        n = node('MapRange', interpolation_type='SMOOTHSTEP'); L(v, n.inputs[0])
        for i, x in zip((1, 2, 3, 4), (lo, hi, c, d)): n.inputs[i].default_value = x
        return n.outputs[0]
    def mix(f, x, y):
        n = node('MixRGB')
        for i, v in enumerate((f, x, y)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            elif isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
            else: L(v, n.inputs[i])
        return n.outputs[0]
    cc = node('CombineXYZ'); L(mth('MULTIPLY', sep.outputs['X'], 105), cc.inputs[0]); L(mth('MULTIPLY', sep.outputs['Y'], 150), cc.inputs[1])
    edge = node('TexVoronoi', feature='DISTANCE_TO_EDGE'); L(cc.outputs[0], edge.inputs['Vector']); edge.inputs['Scale'].default_value = 1; edge.inputs['Randomness'].default_value = .45
    cell = node('TexVoronoi'); L(cc.outputs[0], cell.inputs['Vector']); cell.inputs['Scale'].default_value = 1; cell.inputs['Randomness'].default_value = .45
    tone = node('SeparateColor'); L(cell.outputs['Color'], tone.inputs[0])
    big = node('TexNoise'); big.inputs['Scale'].default_value = 16
    col = mix(span(tone.outputs[0], .2, .8), back, back2)
    col = mix(span(big.outputs[0], .45, .62, 0, .6), col, tuple(x * .35 for x in back))
    col = mix(span(edge.outputs['Distance'], 0, .12, 1, 0), col, (.008, .006, .003))
    plate = mth('PINGPONG', mth('MULTIPLY', sep.outputs['X'], 75), 1.0)
    front = mix(span(plate, 0, .16, 1, 0), belly, tuple(x * .25 for x in belly))
    col = mix(sep.outputs['Z'], col, front)
    L(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .3; p.inputs['Coat Weight'].default_value = .2
    bump = node('Bump'); bump.inputs['Strength'].default_value = .8; bump.inputs['Distance'].default_value = .0022
    L(mth('MINIMUM', edge.outputs['Distance'], .35), bump.inputs['Height']); L(bump.outputs[0], p.inputs['Normal'])
    return m


def spline(pts, t):
    """Catmull-Rom through pts, t in 0..1."""
    n = len(pts) - 1; i = min(n - 1, int(t * n)); u = t * n - i
    p0, p1, p2, p3 = (pts[max(0, min(n, i + k))] for k in (-1, 0, 1, 2))
    return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)


def tubeskin(name, centres, sides, fronts, wide, deep, m, parent, arc0=0.0, half=0, mouth=None, belly=True):
    """Rings of `wide` x `deep` along a line. half: 0 whole, 1 the upper jaw, -1 the lower, its flat side `mouth`."""
    N, M = len(centres), 56
    V, A, F, mi = [], [], [], []
    arc = arc0
    for i in range(N):
        if i: arc += np.linalg.norm(centres[i] - centres[i - 1])
        for j in range(M):
            th = 2 * math.pi * j / M
            c, sn = math.cos(th), math.sin(th)
            d = deep[i] * sn
            if half and sn * half < 0: d = 0
            V.append(centres[i] + sides[i] * wide[i] * c + fronts[i] * d)
            off = math.remainder(th - math.pi / 2, 2 * math.pi)   # from the front
            b = max(0.0, min(1.0, (1.05 - abs(off)) / .25)) if belly else 0.0
            A.append((arc, off * (wide[i] + deep[i]) / 2, b))
    for i in range(N - 1):
        for j in range(M):
            jj = (j + 1) % M
            F.append((i * M + j, i * M + jj, (i + 1) * M + jj, (i + 1) * M + j))
            mi.append(1 if half and math.sin(2 * math.pi * (j + .5) / M) * half < 0 else 0)
    F.append(tuple(range(M))[::-1]); mi.append(0); F.append(tuple(range((N - 1) * M, N * M))); mi.append(0)
    me = D.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); me.update()
    me.materials.append(m)
    if mouth: me.materials.append(mouth); me.polygons.foreach_set('material_index', mi)
    me.attributes.new('skin', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(A, np.float32).ravel())
    for f in me.polygons: f.use_smooth = True
    o = D.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = parent
    sm = o.modifiers.new('s', 'SUBSURF'); sm.levels = sm.render_levels = 1
    return o


def curve_(pts, radii, m, parent, res=4):
    cu = D.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, (q, r) in enumerate(zip(pts, radii)): sp.points[i].co = (*q, 1); sp.points[i].radius = r
    o = D.objects.new('c', cu); cu.materials.append(m); bpy.context.collection.objects.link(o); o.parent = parent
    return o


class Cobra:
    def __init__(s, parent):
        s.parent = parent
        s.skin = scale_mat('scales', rgb(74, 66, 30), rgb(122, 104, 48), rgb(208, 182, 116))
        s.mouth = mat('gum', rgb(120, 46, 52), .25, coat=.4)
        s.black = mat('slit', (.002, .002, .002), .05, coat=.5)
        s.amber = mat('amber', rgb(236, 150, 12), .06, coat=1)
        q = s.amber.node_tree.nodes['Principled BSDF']
        q.inputs['Emission Color'].default_value = (*rgb(200, 110, 0), 1); q.inputs['Emission Strength'].default_value = .5
        s.tongue = mat('forked', rgb(62, 18, 30), .2, coat=.5)
        s.fang = mat('fang', rgb(228, 218, 184), .18, coat=.4)
        s.glint = mat('glint', (1, 1, 1), .2)
        g = s.glint.node_tree.nodes['Principled BSDF']; g.inputs['Emission Color'].default_value = (1, 1, 1, 1); g.inputs['Emission Strength'].default_value = 1.5

    def neck(s, path, wide, deep, ups, n=60):
        """A thick neck along `path`; `ups` is the direction its belly faces at each path point."""
        ts = np.linspace(0, 1, n)
        cs = [spline(path, t) for t in ts]
        fr, sd = [], []
        for i, t in enumerate(ts):
            d = unit(cs[min(i + 1, n - 1)] - cs[max(i - 1, 0)])
            u = spline(ups, t); u = unit(u - d * np.dot(u, d))
            fr.append(u); sd.append(unit(np.cross(d, u)))
        at = np.linspace(0, 1, len(wide))
        tubeskin('neck', cs, sd, fr, np.interp(ts, at, wide), np.interp(ts, at, deep), s.skin, s.parent)

    def head(s, o, R, k=1.0, gape=0.0, tongue=0.0):
        """o: the back of the skull; R's columns are its side, the way it looks reversed, and up."""
        side, fwd, up = R[:, 0], -R[:, 1], R[:, 2]
        def at(x, y, z, rot_=None): return o + (side * x + fwd * y + up * z) * k
        ys = [-.025, 0, .03, .062, .092, .116, .134, .146]
        wide = [.03, .052, .066, .064, .050, .038, .026, .008]
        top = [.026, .040, .045, .040, .033, .027, .019, .006]
        low = [.024, .030, .033, .030, .025, .020, .014, .005]
        n = 30; yy = np.linspace(ys[0], ys[-1], n)
        W_ = np.interp(yy, ys, wide) * k
        tubeskin('upper', [at(0, y, 0) for y in yy], [side] * n, [up] * n, W_, np.interp(yy, ys, top) * k, s.skin, s.parent, .5, 1, s.mouth, False)
        hy = .012; a = .72 * gape
        jf = fwd * math.cos(a) - up * math.sin(a); ju = up * math.cos(a) + fwd * math.sin(a)
        jaw = lambda x, y, z: at(0, hy, -.006) + (side * x + jf * (y - hy) + ju * z) * k
        yj = np.linspace(-.02, .136, n)
        tubeskin('lower', [jaw(0, y, 0) for y in yj], [side] * n, [ju] * n, np.interp(yj, ys, wide) * k * .9, np.interp(yj, ys, low) * k, s.skin, s.parent, .5, -1, s.mouth, False)
        if gape > .15:  # the throat
            for i in range(2):
                curve_([at(0, .0, -.004 - .018 * i * gape), at(0, .045, -.008 - .03 * i * gape)], [.026 * k, .012 * k], s.mouth, s.parent)
            for x in (-.024, .024):
                curve_([at(x, .122, 0), at(x, .128, -.018), at(x * .9, .122, -.036)], [.0055 * k, .0034 * k, .0004], s.fang, s.parent)
        for sg in (-1, 1):
            c = at(sg * .047, .074, .020)
            look = unit(side * sg + fwd * .75 + up * .12)
            u = unit(up - look * np.dot(up, look)); v = np.cross(look, u)
            def disc(centre, rx_, ry_, rz_, m):
                bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
                B = np.stack([v * rx_, u * ry_, look * rz_], 1) * k
                for q in bm.verts: q.co = Vector(centre + B @ np.array(q.co))
                me = D.meshes.new('e'); bm.to_mesh(me); bm.free(); me.materials.append(m); me.shade_smooth()
                ob = D.objects.new('e', me); bpy.context.collection.objects.link(ob); ob.parent = s.parent
            disc(c, .0155, .0145, .0115, s.amber)
            disc(c + look * .0103 * k, .0028, .0115, .0022, s.black)
            disc(c + (look * .0122 + u * .005 + v * .004 * sg) * k, .0022, .0022, .001, s.glint)
            # a heavy scale over the eye: the frown
            curve_([at(sg * .040, .040, .041), at(sg * .057, .072, .038), at(sg * .043, .102, .026)], [.004 * k, .0085 * k, .004 * k], s.skin, s.parent)
            disc_c = at(sg * .013, .136, .010)
            curve_([disc_c, disc_c + fwd * .006 * k], [.0034 * k, .002 * k], s.black, s.parent, 2)
        if tongue:
            base_ = at(0, .12, -.010 - .02 * gape)
            tip = base_ + (fwd * .085 - up * .028) * k * tongue
            mid = base_ + (fwd * .048 - up * .002) * k * tongue
            curve_([base_, mid, tip], [.0058 * k, .0048 * k, .004 * k], s.tongue, s.parent)
            for sg in (-1, 1):
                curve_([tip, tip + (fwd * .024 + side * sg * .012 - up * .008) * k, tip + (fwd * .046 + side * sg * .028 - up * .006) * k], [.004 * k, .0025 * k, .0004], s.tongue, s.parent)


def cobra_on(P, st, pose, parent):
    """The neck, hood and head on his collar; `st`: hood, gape, tongue (0..1) and the usual head turn and nod."""
    rig = P.rig; R, _ = pose
    low = rig.at(pose, 'neck01'); Rb = R[rig.ix['spine01']]; Rh = R[rig.ix['head']]
    face = st.get('face', {}); hood = st.get('hood', 0); gape = st.get('gape', min(.4, .4 * face.get('jaw', 0))); tongue = st.get('tongue', 0)
    qb = Matrix(Rb.tolist()).to_quaternion(); qh = Matrix(Rh.tolist()).to_quaternion()
    mixR = lambda t: np.array(qb.slerp(qh, t).to_matrix())
    local = [(0, .012, -.075), (0, .014, .0), (0, .012, .075), (0, .004, .14), (0, -.012, .185), (0, -.04, .205)]
    twist = [0, .1, .35, .65, .9, 1]
    base_ = low.copy()
    path = [base_ + mixR(t) @ np.array(q) for q, t in zip(local, twist)]
    ups = [mixR(t) @ np.array((0, -1.0, .15 * t)) for t in twist]
    c = Cobra(parent)
    wide = [.056, .056 + .04 * hood, .088 + .102 * hood, .100 + .098 * hood, .082 + .070 * hood, .056 + .012 * hood, .044, .040]
    deep = [.052, .052, .050 - .012 * hood, .048 - .016 * hood, .044 - .012 * hood, .040, .038, .034]
    c.neck(path, wide, deep, ups)
    head_R = Rh
    c.head(path[-1] + Rh @ np.array((0, .012, .006)), head_R, 1.12, gape, tongue)


def peek(path, ppm=420):
    """The head on its long neck, come in from the left edge of the screen."""
    reset(int(os.environ.get('SPP', 48)), int(os.environ.get('THREADS', 1))); studio()
    parent = empty(0, 0, 0, 1, 0)
    c = Cobra(parent)
    pts = [np.array(p, float) for p in ((-.95, 0, 1.0), (-.70, -.03, .93), (-.45, .02, .97), (-.20, -.01, 1.05), (.02, -.05, 1.04), (.14, -.10, 1.02))]
    ups = [np.array(u, float) for u in ((0, -.45, -1), (0, -.55, -1), (0, -.65, -1), (0, -.75, -1), (.1, -.9, -.8), (.15, -1, -.6))]
    c.neck(pts, [.068, .068, .064, .058, .048, .042], [.064, .064, .060, .054, .044, .036], ups, 90)
    # looking right and a little out of the picture
    fwd = unit(np.array((.82, -.57, -.04))); side = unit(np.cross(fwd, (0, 0, 1))); up = np.cross(side, fwd)
    c.head(pts[-1] + np.array((.005, -.004, .002)), np.stack([side, -fwd, up], 1), 1.45, .12, 1.0)
    shoot(path, -.90, .52, .72, 1.22, ppm)


def build(P, st, parent):
    b, rig = P.b, P.rig
    face = {**b.get('face', {}), **st.get('face', {})}
    M = P.meshes(face)
    local, world, move, pose0, info = stand_pose(P, st)
    base = P.base; pr = P.proxies; H = b['top']; outfit = b.get('outfit', 'suit')
    suit = pr['suit']; comp = components(len(M['suit']), suit.fv)
    ids, counts = np.unique(comp, return_counts=True)
    low = min(ids[counts > 300], key=lambda i: M['suit'][comp == i, 2].min())
    trousers = comp == low; jacket = ~trousers
    kept, show, extra = cut_clothes(P, M, trousers)
    tf = suit.fv[trousers[suit.fv[:, 0]] & kept]
    # where the wrists go: into the trouser pockets, found on the legs as posed
    posed_suit = skin_pts(M['suit'], P.pw['suit'], pose0)
    tree = bvh(posed_suit, tf)
    pocket_sides = '' if st.get('urinal') else b.get('pockets', '' if b.get('hands') else 'LR')
    goals, poles, pockets = {}, {}, {}
    for s_ in pocket_sides:
        k = 1 if s_ == 'L' else -1
        h = info[s_]['hip']
        z = h[2] + (.012 if outfit != 'hoodie' else .075) * H
        d = unit(np.array([k * .80, -.60, 0]))
        c = np.array([rig.at(pose0, 'root')[0] + k * .02, h[1], z])
        q = hit(bvh(posed_suit, suit.fv) if outfit == 'hoodie' else tree, c + d * .2, -d)
        if q is None: q = c + d * .14 * H / 1.3
        goals[s_] = q - d * .012 * H + np.array([0, .004, 0])
        poles[s_] = np.array([k * 1.0, .42, 0])
        pockets[s_] = (q, d, c)
    anchor = rig.at(pose0, 'spine01'); turn_ = pose0[0][rig.ix['spine01']]
    held = arm_specs(P, st) if b.get('hands') or b.get('arms') or st.get('urinal') else {}
    for s_ in pocket_sides: arms_one(P, local, world, pose0, s_, goals[s_], poles[s_])
    for s_, spec in held.items(): free_arm(P, local, world, pose0, s_, spec, anchor, turn_)
    pose = rig.pose(local, world, move)
    V = {'body': skin_pts(M['body'], rig.W, pose)}
    for k in pr: V[k] = skin_pts(M[k], P.pw[k], pose)

    # ---- trousers: bulge over the hand
    tv = V['suit']
    for s_ in pocket_sides:
        q, d, c = pockets[s_]
        hand = q + np.array([0, -.005, -.045 * H])
        dist = np.linalg.norm(tv - hand, axis=1)
        sel = (trousers if outfit != 'hoodie' else jacket) & (dist < .11)
        tv[sel] += d * (.012 * np.exp(-(dist[sel] / .045) ** 2))[:, None]
    # ---- jacket: hem swept back and up out of the wrist's way
    armw = P.pw['suit'][:, [i for s_ in 'LR' for i in rig.tree(f'upperarm01.{s_}')]].sum(1)
    for s_ in pocket_sides if outfit not in ('hoodie', 'tee') else '':
        q, d, c = pockets[s_]
        ang = np.arctan2(tv[:, 1] - c[1], tv[:, 0] - c[0])
        a0 = math.atan2(d[1], d[0])
        da = np.angle(np.exp(1j * (ang - a0)))
        arch = np.clip(1 - (da / .72) ** 2, 0, 1) ** .7
        lift = q[2] + .012 * H
        side = tv[:, 0] * (1 if s_ == 'L' else -1) > 0
        sel = jacket & (armw < .25) & side & (arch > 0)
        under = jacket & (armw < .25) & side & (arch > .5)
        if not sel.any() or not under.any(): continue
        hem = tv[under, 2].min()
        if hem >= lift: continue
        top = lift + .13 * H
        z = tv[sel, 2]
        new = np.where(z < top, lift + (z - hem) * (top - lift) / (top - hem), z)
        gain = np.clip(new - z, 0, None) * arch[sel]
        tv[sel, 2] = z + gain
        tv[sel] += d * (.004 * np.clip(gain / .05, 0, 1))[:, None]

    smooth_shoulders(P, tv, suit, pose)
    legs = bvh(tv, tf)
    mid = rig.at(pose0, 'root')
    for i in np.where(jacket & (armw < .25) & (tv[:, 2] < mid[2] + .12 * H))[0]:
        near = legs.find_nearest(Vector(tv[i]), .04)
        if near[0] is None: continue
        near = np.array(near[0]); out = unit(np.array([tv[i][0] - mid[0], tv[i][1] - mid[1], 0]))
        if np.dot(tv[i] - near, out) < .007: tv[i] = near + out * .007
    if outfit == 'suit':  # the back of the hem lies against the seat
        for i in np.where(jacket & (armw < .25) & (tv[:, 2] < mid[2] + .1 * H) & (tv[:, 1] > mid[1] + .01))[0]:
            near = legs.find_nearest(Vector(tv[i]), .15)
            if near[0] is None: continue
            near = np.array(near[0]); out = unit(np.array([tv[i][0] - mid[0], tv[i][1] - mid[1], 0]))
            k = min(1.0, (tv[i][1] - mid[1] - .01) / .05)
            if np.dot(tv[i] - near, out) > .005: tv[i] += (near + out * .006 - tv[i]) * k
        rear = np.where(jacket & (armw < .25) & (tv[:, 1] > mid[1] + .02) & (tv[:, 2] < mid[2] + .08 * H))[0]
        if len(rear):  # and its edge turns in under the seat
            low = tv[rear, 2].min(); t = np.clip(1 - (tv[rear, 2] - low) / (.07 * H), 0, 1)
            tv[rear, 1] -= .016 * t * np.clip((tv[rear, 1] - mid[1] - .02) / .06, 0, 1)
    if outfit == 'tee':  # hangs a little off the chest, the muscles under it smoothed away
        sel = jacket & (tv[:, 2] > mid[2] + .02); nb = [set() for _ in tv]
        for f in suit.fv:
            for i, v_ in enumerate(f): nb[v_].add(f[i - 1]); nb[f[i - 1]].add(v_)
        idx = np.where(sel & (armw < .5))[0]
        for _ in range(14):
            avg = np.array([tv[list(nb[i])].mean(0) for i in idx]); tv[idx] += .55 * (avg - tv[idx])
        for i in idx: tv[i] += unit(np.array([tv[i][0] - mid[0], tv[i][1] - mid[1], 0])) * .009
    if b['name'] == 'smell2':  # two sizes too big
        for i in np.where(jacket)[0]: tv[i] += unit(np.array([tv[i][0] - mid[0], tv[i][1] - mid[1], 0])) * .016
    if b.get('tucked'):  # the shirt goes in at the waist and blouses a little above the belt
        waist = extra['belt'] + mid[2] - rig.head[rig.ix['root']][2]
        for i in np.where(jacket & (armw < .5) & (tv[:, 2] < waist + .09))[0]:
            flat = np.array([tv[i][0] - mid[0], tv[i][1] - mid[1], 0]); r = np.linalg.norm(flat); out = flat / r
            q = hit(legs, np.array([mid[0], mid[1], waist - .006]) + out * .6, -out)
            if q is None: continue
            u = np.clip((tv[i][2] - waist - .014) / .076, 0, 1) * (1 - armw[i]); inner = float(np.dot(q - mid, out)) + .002
            if r > inner: tv[i] -= out * (r - inner) * (1 - u)
    if b.get('tucked'): close_front(P, M['suit'], tv)
    mats = materials(P, jacket, trousers)
    hide_v = set(suit.hidden) | (set(pr['shoes'].hidden) if 'shoes' in pr else set())
    drop = np.zeros(len(base.co), bool); drop[list(hide_v)] = True
    drop &= ~show
    if b.get('tucked'):  # no shoulder through the shirt
        for s_ in 'LR':
            t, _ = arm_param(rig, M['body'], s_, 'upperarm01', 'lowerarm01')
            drop |= (side_weights(rig, 'clavicle', s_) > .3) & (t < .75)
    for s_ in pocket_sides:
        hand = side_weights(rig, 'wrist', s_)
        drop |= hand > .2
        if outfit in ('suit', 'hoodie'): drop |= side_weights(rig, 'upperarm01', s_) > .6
    if b.get('cobra'): drop |= rig.W[:, rig.tree('head')].sum(1) + rig.W[:, rig.ix['neck03']] + rig.W[:, rig.ix['neck02']] > .35
    if b.get('crocs'):
        for s_, k_ in (('L', 1), ('R', -1)):
            ank = rig.head[rig.ix[f'foot.{s_}']]
            ft = M['body'][(M['body'][:, 2] < ank[2] * .9) & (M['body'][:, 0] * k_ > 0)]
            if len(ft):
                toe_y, heel_y = ft[:, 1].min(), ft[:, 1].max()
                drop |= (M['body'][:, 2] < ank[2] * .85) & (M['body'][:, 0] * k_ > 0) & (M['body'][:, 1] < toe_y + (heel_y - toe_y) * .48)
    keep = base.body & ~drop[base.fv].all(1)
    for s_ in pocket_sides: keep &= ~(side_weights(rig, 'wrist', s_)[base.fv] > .2).any(1)
    body_v = V['body']
    if b['name'] in ('beard', 'smell3'): body_v = sock_feet(P, M['body'], body_v)
    skin_o = mesh('body', body_v, base.fv, base.uv, base.fuv, mats['skin'], 0, parent, keep)
    used = np.array(sorted({int(x) for f in base.fv[keep] for x in f}))
    paint_body(P, skin_o, M['body'], used)
    sm = skin_o.modifiers.new('s', 'SUBSURF'); sm.levels = sm.render_levels = 2
    mesh('suit', tv, suit.fv, suit.uv, suit.fuv, mats['suit'], 1, parent, kept)
    for k in ('shoes', 'eyes', 'brows', 'lashes', 'teeth', 'tongue', 'hair'):
        if k not in pr or (b.get('cobra') and k != 'shoes'): continue
        if k == 'hair' and (b['name'] == 'tall' or b.get('thin_hair')): continue
        if k in ('teeth', 'tongue') and b['name'] == 'tall' and face.get('jaw', 0) < .05: continue
        p = pr[k]; only = enamel(p) if k == 'teeth' else None
        mesh(k, V[k], p.fv, p.uv, p.fuv, mats[k], 1 if k in ('shoes', 'teeth', 'tongue') else 0, parent, only)
    if b['name'] == 'tall': curls(P, V['hair'], pr['hair'], rig, pose, parent)
    comb = 'part' if b['name'] == 'short' else b.get('comb')
    if comb: combed(P, V['hair'], pr['hair'], rig, pose, parent, comb, V['body'])
    if b.get('cobra'): cobra_on(P, st, pose, parent)
    else: catchlights(P, V['eyes'], parent)
    trim(P, V, tv, suit, jacket, trousers, pockets if outfit != 'hoodie' else {}, parent, pose)
    if 'belt' in extra: belt(P, tv, suit, trousers[suit.fv[:, 0]] if b.get('tucked') else kept, jacket, armw, extra['belt'], pose0, parent)
    extras(P, st, M, V, tv, jacket, trousers, kept, used, pose, parent, extra)
    if b.get('glasses'): glasses(P, V, pose, parent, 'rect' if b['glasses'] == 'rect' else 'round')
    return info

def uvmask(proxy, faces, size):
    w, h = size; im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
    for f in np.where(faces)[0]:
        d.polygon([(proxy.uv[t][0] * w, (1 - proxy.uv[t][1]) * h) for t in proxy.fuv[f]], fill=255, outline=255)
    return np.array(im.filter(ImageFilter.MaxFilter(7))) > 0

def repaint(im, out, mask, col, keep=.5):
    lum = im @ [.299, .587, .114]
    k = np.clip(1 - keep + keep * lum / max(lum[mask].mean(), 1), .35, 1.7)
    out[mask] = np.clip(np.array(col, float) * k[mask][:, None], 0, 255)

def print_shirt(size):
    """A loud holiday print: big flowers and leaves on turquoise."""
    w, h = size; im = Image.new('RGB', (w, h), (8, 128, 140)); d = ImageDraw.Draw(im); rnd = random.Random(21)
    def petal(x, y, r, a, col):
        c, s_ = math.cos(a), math.sin(a)
        d.polygon([(x + c * r * u - s_ * r * v, y + s_ * r * u + c * r * v) for u, v in
                   [(0, 0), (.35, .32), (.7, .42), (1, .25), (1.08, 0), (1, -.25), (.7, -.42), (.35, -.32)]], fill=col)
    step = w // 14
    for j in range(15):
        for i in range(15):
            x = i * step + (j % 2) * step // 2 + rnd.randint(-20, 20); y = j * step + rnd.randint(-20, 20)
            for k in range(3): petal(x, y, step * .62, rnd.random() * 6.28, rnd.choice([(20, 84, 52), (70, 140, 60)]))
            if (i + j) % 2 == 0:
                col = rnd.choice([(240, 110, 40), (250, 196, 50), (236, 234, 220), (214, 46, 70)]); a0 = rnd.random() * 6.28
                for k in range(5): petal(x, y, step * .42, a0 + k * 1.2566, col)
                d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(120, 30, 30))
    return np.array(im, float)

def sweat(P, out, food=False):
    """Damp dark patches under the arms, and for one of them the story of his lunches."""
    suit = P.proxies['suit']; h, w = out.shape[:2]
    v = P.place(swap(suit.fit(P.rest_raw))); c = v[suit.fv].mean(1); H = P.b['top']
    mask = np.zeros(len(suit.fv), bool)
    for s_ in 'LR':
        a = P.rig.head[P.rig.ix[f'upperarm01.{s_}']] + np.array([0, 0, -.06 * H])
        mask |= np.linalg.norm((c - a) * (1, .8, .75), axis=1) < .062 * H
    k = np.array(Image.fromarray((uvmask(suit, mask, (w, h)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w // 130)), float) / 255
    out = out * (1 - .42 * k[..., None])
    if food:
        front = np.where((np.abs(c[:, 0]) < .12) & (c[:, 1] < -.04) & (c[:, 2] < .66 * H) & (c[:, 2] > .46 * H))[0]
        rnd = random.Random(41); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
        for f in rnd.sample(list(front), min(9, len(front))):
            u = suit.uv[suit.fuv[f]].mean(0); x, y = u[0] * w, (1 - u[1]) * h; r = rnd.uniform(.004, .012) * w
            d.ellipse([x - r, y - r, x + r, y + r * rnd.uniform(.8, 1.8)], fill=190)
        m = np.array(im.filter(ImageFilter.GaussianBlur(3)), float)[..., None] / 255
        out = out * (1 - m) + np.array((104, 70, 38)) * m
    return out

def fine_shirt(P, im, out, upper):
    """Close, thin stripes that run down the body and along the arms, a chest pocket on his left and buttons.

    The garment's own picture is striped, so each cut piece of it says which way the stripes run."""
    b = P.b; suit = P.proxies['suit']; h, w = out.shape[:2]; lum = im @ [.299, .587, .114]
    faces = np.where(upper[suit.fv[:, 0]])[0]; comp = components(len(suit.uv), suit.fuv[faces])[suit.fuv[faces][:, 0]]
    shirt, ink = np.array(b['shirt'], float), np.array(b['stripes'], float)
    yy, xx = np.mgrid[0:h, 0:w]
    gx, gy = np.abs(np.diff(lum, axis=1, append=0)), np.abs(np.diff(lum, axis=0, append=0))
    for c in np.unique(comp):
        sel = np.zeros(len(suit.fv), bool); sel[faces[comp == c]] = True
        mask = uvmask(suit, sel, (w, h)); core = np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(13))) > 0
        uv = suit.uv[suit.fuv[sel]].reshape(-1, 2); long_, short_ = sorted(np.ptp(uv, axis=0), reverse=True)
        out[mask] = shirt
        if short_ < .2 * long_: continue  # the collar stays plain
        axis = xx if gx[core].mean() > gy[core].mean() else yy
        out[mask & (axis % 18 < 7)] = shirt * .38 + ink * .62
    # pocket and buttons, placed by where they sit on the body
    v = P.place(swap(suit.fit(P.rest_raw))); H = b['top']
    def texel(x, z):  # the front of the shirt at x, z
        ids = suit.fv[faces]; cen = v[ids].mean(1)
        near = np.hypot(cen[:, 0] - x, cen[:, 2] - z) + (cen[:, 1] > np.median(cen[:, 1])) * 9
        f = faces[int(np.argmin(near))]; uv = suit.uv[suit.fuv[f]].mean(0)
        span = np.linalg.norm(np.ptp(suit.uv[suit.fuv[f]], axis=0)) * w / max(np.linalg.norm(np.ptp(v[suit.fv[f]][:, [0, 2]], axis=0)), 1e-4)
        return uv[0] * w, (1 - uv[1]) * h, span  # span: texels per metre
    pic = Image.fromarray(out.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(pic)
    x, y, k = texel(.075, .70 * H); a, c_ = .042 * k, .048 * k
    d.line([(x - a, y - c_), (x - a, y + c_ * .7), (x, y + c_), (x + a, y + c_ * .7), (x + a, y - c_), (x - a, y - c_)], fill=(122, 114, 142), width=7)
    for z in np.linspace(.75, .60, 4):
        x, y, k = texel(0, z * H); r = .006 * k
        d.ellipse([x - r, y - r, x + r, y + r], fill=(112, 106, 128))
    out[:] = np.array(pic, float)

def cloth_texture(P, upper, legs):
    b = P.b; suit = P.proxies['suit']; outfit = b.get('outfit', 'suit')
    src = [f for f in sorted(os.listdir(suit.dir)) if f.endswith('diffuse.png')][0]
    if outfit == 'suit': return suit_texture(b, f'{suit.dir}/{src}')
    im = np.array(Image.open(f'{suit.dir}/{src}').convert('RGB'), float); h, w = im.shape[:2]; out = im.copy()
    up = uvmask(suit, upper[suit.fv[:, 0]], (w, h)); lg = uvmask(suit, legs[suit.fv[:, 0]], (w, h))
    if outfit == 'holiday':
        art = print_shirt((w, h)); out[up] = art[up]; repaint(im, out, lg, (176, 152, 112), .18)
    if outfit == 'tee':  # a plain tee with soft shading; jeans stay as they were unless `legs` repaints them
        lum = np.array(Image.fromarray((im @ [.299, .587, .114]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), float)
        out[up] = np.clip(np.array(b['tee'], float) * np.clip(lum[up] / lum[up].mean(), .85, 1.1)[:, None], 0, 255)
        if 'legs' in b: repaint(im, out, lg, b['legs'], .22)
        else: out[lg] = im[lg] * .86
        if 'collar' in b:
            neck_v = set(neck_loop(P, P.place(swap(suit.fit(P.rest_raw))), upper))
            edge_f = np.array([any(int(v_) in neck_v for v_ in f) and upper[f[0]] for f in suit.fv])
            out[uvmask(suit, edge_f, (w, h))] = np.array(b['collar'], float)
    if outfit == 'cargo':
        lum = np.array(Image.fromarray((im @ [.299, .587, .114]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), float)
        out[up] = np.clip(np.array(b['tee'], float) * np.clip(lum[up] / lum[up].mean(), .85, 1.1)[:, None], 0, 255)
        repaint(im, out, lg, b['legs'], .2)
    if outfit == 'checked':
        repaint(im, out, up, (150, 82, 70), .2); repaint(im, out, lg, b['legs'], .25)
        yy, xx = np.mgrid[0:h, 0:w]
        for step, col, k in ((44, (52, 62, 92), .55), (44, (206, 190, 160), .4)):
            off = 0 if col[0] < 100 else step // 2
            for axis in (xx, yy): sel = up & ((axis + off) % step < 12); out[sel] = out[sel] * (1 - k) + np.array(col) * k
    if outfit == 'chinos':
        repaint(im, out, up, b.get('shirt', (168, 198, 232)), .12); repaint(im, out, lg, b.get('legs', (172, 146, 106)), b.get('fade', .22))
        if b.get('fine'): fine_shirt(P, im, out, upper)
        elif 'stripes' in b:  # thin pale stripes
            sel = up & (np.mgrid[0:h, 0:w][1] % 26 < 7); out[sel] = out[sel] * .45 + np.array(b['stripes'], float) * .55
        if b.get('rumpled'):  # creased, slept in
            rnd = np.random.default_rng(5)
            crease = Image.fromarray(rnd.integers(0, 256, (h // 24, w // 48), np.uint8).astype(np.uint8)).resize((w, h), Image.BICUBIC)
            out[up] *= np.clip(1 + (np.array(crease, float)[up] - 128) / 128 * .16, .8, 1.14)[:, None]
    if outfit == 'overalls':
        repaint(im, out, up, (74, 74, 78), .25); repaint(im, out, lg, (88, 108, 128), .5)
    if outfit == 'hoodie':  # black top, a faded grey T-shirt where the striped one showed, dark jeans
        lum = np.array(Image.fromarray((im @ [.299, .587, .114]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), float)
        out[up] = np.clip(np.array(b.get('top_col', (27, 27, 31)), float) * np.clip(lum[up] / lum[up].mean(), .85, 1.15)[:, None], 0, 255)
        repaint(im, out, lg, (36, 44, 62), .5)
    if b.get('sweat'): out = sweat(P, out, b.get('stains_cloth'))
    p = f'{OUT}/tex/cloth-{b["name"]}.png'; save(Image.fromarray(out.clip(0, 255).astype(np.uint8)), p); return p

def teeth_material(b):
    """The package's tooth picture, stained for those who have earned it."""
    im = np.array(Image.open(f'{DATA}/teeth/materials/teeth.png').convert('RGB'), float)
    enamel = (im[..., 0] - im[..., 1] < 28)[..., None]
    col = np.array(b.get('teeth', (226, 214, 190)), float)
    lum = (im @ [.299, .587, .114])[..., None]
    ivory = col * np.clip(.55 + .45 * lum / 170, .5, 1.12)
    if b.get('stains'):
        rnd = random.Random(31); h, w = lum.shape[:2]; spots = Image.new('L', (w, h)); d = ImageDraw.Draw(spots)
        for _ in range(170):
            x, y, r = rnd.randrange(w), rnd.randrange(h), rnd.randint(5, 17); d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.randint(90, 190))
        k = np.array(spots.filter(ImageFilter.GaussianBlur(6)), float)[..., None] / 255
        ivory = ivory * (1 - k) + np.array((122, 84, 40)) * k
    gum = im * np.array((.62, .55, .55))
    im = np.where(enamel, np.clip(ivory, 0, 255), gum if 'teeth' in b else im)
    p = f'{OUT}/tex/teeth-{b["name"]}.png'; save(Image.fromarray(im.astype(np.uint8)), p)
    m = tex_mat('teeth', p, rough=.22, spec=.5)
    q = m.node_tree.nodes['Principled BSDF']  # the mouth is a cave: a little light of their own
    t = q.inputs['Base Color'].links[0].from_socket; m.node_tree.links.new(t, q.inputs['Emission Color']); q.inputs['Emission Strength'].default_value = .09
    return m

def enamel(proxy):
    """The tooth faces alone: gums drawn back this far would show through the thin lip."""
    im = np.array(Image.open(f'{DATA}/teeth/materials/teeth.png').convert('RGB'), float); h, w = im.shape[:2]
    uv = proxy.uv[proxy.fuv].mean(1)
    c = im[((1 - uv[:, 1]) * (h - 1)).astype(int), (uv[:, 0] * (w - 1)).astype(int)]
    return c[:, 0] - c[:, 1] < 28

def eye_material(b):
    src = f'{DATA}/eyes/materials/{b["eyes"]}_eye.png'
    if not b.get('bat'): return tex_mat('eyes', src, rough=.06, alpha=True, spec=.5, coat=.15)
    im = np.array(Image.open(src).convert('RGBA'), float); h, w = im.shape[:2]; glow = np.zeros((h, w), float)
    yy, xx = np.mgrid[0:h, 0:w] / w
    for cx, cy in ((493 / 700, 208 / 700), (203 / 700, 497 / 700)):
        d = np.hypot(xx - cx, yy - cy) * 700
        white = im[(d > 86) & (d < 100), :3].mean(0)
        k = np.clip((86 - d) / 5, 0, 1)[..., None]; im[..., :3] += (white - im[..., :3]) * k
        k = np.clip((54 - d) / 3, 0, 1)[..., None]; im[..., :3] += (np.array((16, 9, 9)) - im[..., :3]) * k
        k = np.clip((22 - d) / 3, 0, 1)[..., None]; im[..., :3] *= 1 - .8 * k
        glow = np.maximum(glow, np.clip(1 - np.abs(d - 30) / 30, 0, 1))
    p = f'{OUT}/tex/eye-{b["name"]}.png'; save(Image.fromarray(im.astype(np.uint8), 'RGBA'), p)
    m = tex_mat('eyes', p, rough=.03, alpha=True, spec=.22, coat=.06)
    if os.environ.get('GLOW'):  # for dark scenes: a dim light from inside
        q = f'{OUT}/tex/eye-{b["name"]}-glow.png'; save(Image.fromarray((glow * 255).astype(np.uint8)), q)
        nt = m.node_tree; pr_ = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = srgb_tex(q, True)
        mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[1]); mx.inputs[2].default_value = (.55, .2, .12, 1)
        nt.links.new(mx.outputs[0], pr_.inputs['Emission Color']); pr_.inputs['Emission Strength'].default_value = .35
    return m

def materials(P, upper, legs):
    b = P.b; pr = P.proxies; t = f'{OUT}/tex'
    m = {}
    m['skin'] = tex_mat('skin', skin_texture(b), rough=.46, sss=1, bump=.45, scale=900, spec=.42)
    nt = m['skin'].node_tree; pr_ = nt.nodes['Principled BSDF']; L = nt.links.new
    col = pr_.inputs['Base Color'].links[0].from_socket
    def attr(name, out='Fac'):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs[out]
    def mix(fac, a, b_, kind='MIX'):
        mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = kind; L(fac, mx.inputs[0]); L(a, mx.inputs[1])
        if isinstance(b_, tuple): mx.inputs[2].default_value = (*b_, 1)
        else: L(b_, mx.inputs[2])
        return mx.outputs[0]
    def math_(op, a, b_, c=None):
        k = nt.nodes.new('ShaderNodeMath'); k.operation = op
        for i, v in enumerate((a, b_, c)):
            if v is None: continue
            if isinstance(v, float): k.inputs[i].default_value = v
            else: L(v, k.inputs[i])
        return k.outputs[0]
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 420; L(tc.outputs['Object'], n.inputs['Vector'])
    col = mix(math_('MULTIPLY', attr('stubble'), math_('MULTIPLY_ADD', n.outputs[0], 3.0, -.7)), col, (.22, .2, .2), 'MULTIPLY')
    col = mix(attr('rings'), col, (.42, .3, .36), 'MULTIPLY')
    col = mix(attr('scalp'), col, attr('scalpcol', 'Color'))
    col = mix(attr('sock'), col, attr('sockcol', 'Color'))
    L(col, pr_.inputs['Base Color'])
    L(math_('MULTIPLY_ADD', attr('scalp'), -.13, .46), pr_.inputs['Roughness'])
    suit = pr['suit']; nm = [f for f in os.listdir(suit.dir) if f.endswith('normal.png')]
    m['suit'] = tex_mat('suit', cloth_texture(P, upper, legs), rough=.82, sheen=.12, bump=.5, scale=700, spec=.25, normal=f'{suit.dir}/{nm[0]}' if nm else None)
    if 'shoes' in pr:
        name_ = b.get('shoes', 'shoes03'); sh = f'{pr["shoes"].dir}/{name_}'; nrm = sh + '_normal.png'
        m['shoes'] = tex_mat('shoes', sh + '_diffuse.png', rough=.28 if name_ == 'shoes03' else .7, normal=nrm if os.path.exists(nrm) else None, coat=.3 if name_ == 'shoes03' else 0)
    m['eyes'] = eye_material(b)
    bp = pr['brows']; name = b['brows']
    m['brows'] = tex_mat('brows', tinted_alpha(f'{bp.dir}/{name}.png', b['browcol'], f'{t}/brow-{b["name"]}.png', 1.15), rough=.8, alpha=True, spec=.15)
    m['lashes'] = tex_mat('lashes', tinted_alpha(f'{pr["lashes"].dir}/eyelashes01.png', (24, 16, 14), f'{t}/lash-{b["name"]}.png'), rough=.7, alpha=True, spec=.1)
    m['teeth'] = teeth_material(b)
    m['tongue'] = mat('tongue', rgb(78, 36, 36), .6)
    if b['hair'] and b['name'] != 'tall' and not b.get('thin_hair'):
        src = [f for f in os.listdir(pr['hair'].dir) if f.endswith('diffuse.png')][0]
        m['hair'] = tex_mat('hair', tinted_alpha(f'{pr["hair"].dir}/{src}', b['haircol'], f'{t}/hair-{b["name"]}.png', .9), rough=.6, alpha=True, spec=.12)
    return m

def catchlights(P, ev, parent):
    cold = (.72, .86, 1) if P.b.get('bat') else (1, 1, 1); size = .045 if P.b.get('bat') else .065
    glint = mat('glint', (1, 1, 1), .2); q = glint.node_tree.nodes['Principled BSDF']
    q.inputs['Emission Color'].default_value = (*cold, 1); q.inputs['Emission Strength'].default_value = 1.6
    idx = np.arange(len(ev))
    comp = components(len(ev), P.proxies['eyes'].fv)
    rest_x = P.proxies['eyes'].fit(P.rest_raw)[:, 0]
    th = parent.rotation_euler[2]
    toward = rz(-th) @ unit(np.array([-.35, -1, 0]))
    for side in (rest_x > 0, rest_x < 0):
        pts = ev[side]; c = (pts.min(0) + pts.max(0)) / 2; r = (pts.max(0) - pts.min(0))[[0, 2]].mean() / 2
        fwd = unit(np.array([0, -1.0, 0]) @ parent_head.T)
        if np.dot(toward, fwd) < .1: continue
        d = unit(fwd + toward * .3 + np.array([0, 0, .03]))
        p = c + d * r * 1.06
        ball(*p, r * size, r * size, r * size, glint, parent)

def glasses(P, V, pose, parent, shape='round'):
    """Wire spectacles, round or thin rounded rectangles: two rims, a bridge and the arms back to the ears, carried by the head."""
    R = pose[0][P.rig.ix['head']]
    fwd = R @ np.array([0, -1.0, 0]); side = R @ np.array([1.0, 0, 0]); up = R @ np.array([0, 0, 1.0])
    k = P.b['head'] / 1.08; wire = (.0025 if P.b['name'] == 'itman' else .0019 if shape == 'rect' else .0025) * k
    metal = mat('frame', rgb(42, 40, 44), .3, .7)
    ev = V['eyes']; rest_x = P.proxies['eyes'].fit(P.rest_raw)[:, 0]
    eyes = [(1 if side_[0] else -1, (ev[sel].min(0) + ev[sel].max(0)) / 2, np.ptp(ev[sel] @ fwd) / 2) for sel, side_ in ((rest_x > 0, (True,)), (rest_x < 0, (False,)))]
    mid = (eyes[0][1] + eyes[1][1]) / 2
    apart = abs(float(np.dot(eyes[0][1] - eyes[1][1], side)))
    rr = min(.030 * k, apart / 2 - .003)
    body = V['body']; near = (np.abs((body - mid) @ up) < .012) & (np.abs((body - mid) @ fwd + .05) < .05)
    half = float(np.percentile(np.abs((body[near] - mid) @ side), 97)) if near.any() else apart * 1.2
    half = min(half, apart * 1.35)
    rims = []
    wide = rr * (.78 if P.b['name'] == 'itman' else .92) if shape == 'rect' else rr  # half the width of a rim
    for sg, c, r in eyes:
        o = c + fwd * (r + .010) - up * .003 + (side * sg * .0028 if P.b['name'] == 'itman' else 0); rims.append((sg, o))
        if shape == 'rect':  # wider than high, with soft corners
            sq = lambda v: math.copysign(abs(v) ** .5, v)
            rim = [o + side * sq(math.cos(a)) * wide + up * sq(math.sin(a)) * rr * .68 for a in np.linspace(0, 2 * math.pi, 25)[:-1]]
        else: rim = [o + side * math.cos(a) * rr + up * math.sin(a) * rr for a in np.linspace(0, 2 * math.pi, 17)[:-1]]
        t = tube([tuple(q) for q in rim], [wire] * len(rim), metal, parent)
        t.data.splines[0].use_cyclic_u = True
        a = o + side * sg * wide + up * rr * .25
        b_ = mid + side * sg * (half + .006) - fwd * .012 + up * .006
        c_ = mid + side * sg * (half + .008) - fwd * .085 + up * .004
        d_ = mid + side * sg * (half + .001) - fwd * .112 - up * .020
        tube([tuple(q) for q in (a, a * .5 + b_ * .5 + side * sg * .004, b_, c_, d_)], [wire * .9] * 5, metal, parent)
    (s0, o0), (s1, o1) = rims
    p0 = o0 - side * s0 * wide + up * rr * .3; p1 = o1 - side * s1 * wide + up * rr * .3
    tube([tuple(p0), tuple((p0 + p1) / 2 + up * .006 + fwd * .003), tuple(p1)], [wire] * 3, metal, parent)

def belt(P, tv, suit, kept, jacket, armw, z, pose0, parent):
    """A leather band and buckle where the tee goes into the jeans."""
    tree = bvh(tv, suit.fv[kept & (armw[suit.fv[:, 0]] < .25)]); slim = P.b.get('tucked'); half = .013 if slim else .017; c = P.rig.at(pose0, 'root')
    zz = z + (c[2] - P.rig.head[P.rig.ix['root']][2])
    leather = mat('belt', rgb(62, 40, 26), .4, coat=.3); metal = mat('buckle', (.55, .52, .45), .3, 1)
    pts, faces = [], []
    for i in range(72):
        a = i / 72 * 2 * math.pi; d = np.array([math.sin(a), -math.cos(a), 0])
        hits = [hit(tree, np.array([c[0], c[1], zz + dz]) + d * .6, -d) for dz in (-.02, 0, .02)]
        r = max([float(np.dot(q - c, d)) for q in hits if q is not None] or [.1]) + (.003 if slim else .0115)
        pts += [(c[0] + d[0] * r, c[1] + d[1] * r, zz + dz) for dz in (-half, half)]
        j = 2 * i; k = 2 * ((i + 1) % 72); faces.append([j, k, k + 1, j + 1])
    me = D.meshes.new('belt'); me.from_pydata(pts, [], faces); me.update()
    o = D.objects.new('belt', me); bpy.context.collection.objects.link(o); add(o, leather, True, parent)
    front = np.array(pts[0]) + np.array([0, -.004, half])
    box(*front, .02, .004, .015, metal, .003, parent)

def trim(P, V, tv, suit, jacket, trousers, pockets, parent, pose):
    """Pocket mouths, buttons and, for the bald one, the lanyard and card."""
    b = P.b; H = b['top']
    jt = bvh(tv, suit.fv[jacket[suit.fv[:, 0]]]); tt = bvh(tv, suit.fv[trousers[suit.fv[:, 0]]])
    cloth = b.get('suit', (176, 152, 112))
    dark = mat('slit', rgb(*[c * .45 for c in cloth]), .9)
    welt = mat('welt', rgb(*[min(255, c * 1.15) for c in cloth]), .85)
    for s_ in pockets:
        k = 1 if s_ == 'L' else -1
        q, d, c = pockets[s_]; a0 = math.atan2(d[1], d[0])
        pts = []
        for i in range(9):
            u = i / 8
            a = a0 - k * (.36 - .34 * u); z = q[2] + (.03 - .06 * u) * H
            dd = np.array([math.cos(a), math.sin(a), 0]); o = np.array([c[0], c[1], z])
            p = hit(tt, o + dd * .6, -dd)
            if p is not None: pts.append(p + dd * .0012)
        if len(pts) > 2:
            tube([tuple(p) for p in pts], [.0026 * (.4 + .6 * math.sin(math.pi * (i + .5) / len(pts))) for i in range(len(pts))], dark, parent)
            tube([tuple(p + np.array([k * .001, -.003, 0])) for p in pts], [.0016] * len(pts), welt, parent)
    if not b.get('card'): return
    head = P.rig
    chest = P.rig.at(pose, 'spine02'); neck = P.rig.at(pose, 'neck01')
    blue = mat('strap', rgb(30, 92, 200), .5); white = mat('card', rgb(226, 232, 240), .3, coat=.5); ink = mat('cardink', rgb(70, 80, 100), .5)
    face_ = mat('photo', rgb(176, 128, 100), .5); metal = mat('clip', (.6, .62, .65), .25, 1)
    def front(x, z):
        p = hit(jt, (x, -1.5, z), (0, 1, 0))
        return None if p is None else p + np.array([0, -.009, 0])
    end = np.array([neck[0] - .014 * H, neck[2] - .25 * H])  # a little to the side he shows walking
    for k in (-1, 1):
        start = np.array([neck[0] + k * .052 * H, neck[2] - .005 * H])
        pts = []
        for i in range(11):
            u = i / 10
            xz = start * (1 - u) + end * u + np.array([k * .012 * H * math.sin(math.pi * u), 0])
            p = front(*xz)
            if p is not None: pts.append(p)
        if len(pts) > 2:
            pts.insert(0, pts[0] + np.array([-k * .012, .05, .022]))
            loft([[tuple(p + np.array([-.0055, 0, 0])), tuple(p + np.array([.0055, 0, 0]))] for p in pts], blue, parent, sub=0, close=False)
            tube([tuple(p) for p in pts], [.0045] * len(pts), blue, parent)  # a cord, so it shows edge-on too
    cx, cz = end[0], end[1] - .045
    def lie(z):  # where the card touches the jacket at this height
        ys = [front(cx + dx, z) for dx in (-.02, 0, .02)]
        return min(q[1] for q in ys if q is not None)
    high, low = lie(cz + .028), lie(cz - .028)  # it rests on the belly, tilted with it
    tag = bpy.data.objects.new('tag', None); bpy.context.collection.objects.link(tag); tag.parent = parent
    tag.location = (cx, (high + low) / 2 - .004, cz); tag.rotation_euler.x = math.asin(max(-.6, min(.6, (low - high) / .056)))
    box(0, 0, 0, .052, .011, .072, white, .003, tag); box(0, -.0063, .025, .046, .001, .012, blue, 0, tag)
    box(-.010, -.0063, -.003, .019, .001, .024, face_, 0, tag)
    for j in range(3): box(.012, -.0063, .006 - .009 * j, .018, .001, .003, ink, 0, tag)
    box(-.002, -.0063, -.025, .034, .001, .004, ink, 0, tag)
    box(0, 0, .041, .012, .006, .012, metal, .001, tag)

def cap_triangles(hv, proxy):
    tris, areas = [], []
    for f in proxy.fv:
        for a, b_, c in ((f[0], f[1], f[2]), (f[0], f[2], f[3])):
            ar = np.linalg.norm(np.cross(hv[b_] - hv[a], hv[c] - hv[a])) / 2
            if ar > 1e-9: tris.append((a, b_, c)); areas.append(ar)
    return tris, np.cumsum(areas)

def sample(hv, tris, cum, rnd):
    t = tris[int(np.searchsorted(cum, rnd.random() * cum[-1]))]
    u, v = rnd.random(), rnd.random()
    if u + v > 1: u, v = 1 - u, 1 - v
    return hv[t[0]] * (1 - u - v) + hv[t[1]] * u + hv[t[2]] * v

def strands_object(name, strands, width, col, parent, rough=.42, spec=.3):
    n = len(strands[0])
    cu = D.hair_curves.new(name); cu.add_curves([n] * len(strands))
    cu.attributes['position'].data.foreach_set('vector', np.array(strands, np.float32).ravel())
    rad = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')
    rad.data.foreach_set('value', np.tile(np.linspace(1, .45, n) * width, len(strands)).astype(np.float32))
    m = D.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = spec
    cu.materials.append(m)
    o = D.objects.new(name, cu); bpy.context.collection.objects.link(o); o.parent = parent
    return o

def combed(P, hv, proxy, rig, pose, parent, style='part', body_v=None):
    """Short strands on the head: parted, slicked back, messy, shaggy, thin or cropped."""
    rnd = random.Random(11); R, T = pose; i = rig.ix['head']
    side = R[i] @ np.array([1.0, 0, 0]); back = R[i] @ np.array([0, 1.0, 0]); up = R[i] @ np.array([0, 0, 1.0])
    tris, cum = cap_triangles(hv, proxy)
    if style == 'thin' and body_v is not None:
        head_v = rig.W[:, rig.tree('head')].sum(1) > .5
        scalp_f = P.base.fv[P.base.body & head_v[P.base.fv].all(1)]
        tree = bvh(body_v, scalp_f)
    else:
        tree = bvh(hv, tris)
    centre = (hv.min(0) + hv.max(0)) / 2 - up * .02
    part = np.dot(centre, side) + .034
    strands = []
    for _ in range(7500 if style == 'thin' else 5000 if style == 'crop' else 9000):
        p = sample(hv, tris, cum, rnd)
        off = np.dot(p, side) - part
        if style == 'part' and abs(off) < .0035: continue
        n0 = unit(p - centre); h = float(np.dot(n0, up)); f = -float(np.dot(n0, back))
        if (f > -.25 and h < .05) or h < -.55: continue  # off the cheeks and ears
        if style == 'thin':
            if f > .32 and h < .38: continue  # slightly receding temples/hairline
            if (f > .16 and rnd.random() < .38) or (h > .72 and rnd.random() < .28): continue  # visibly thinning top
            if body_v is not None:
                p = np.array(tree.find_nearest(Vector(p))[0])
        top = max(0.0, h)
        flow = unit((1 if off > 0 else -1) * side * (1.0 if top > .55 else .2) + back * .7 - up * (.25 if top > .55 else .8))
        pts = [p]; lift = rnd.uniform(.0008, .0045) + (.007 if off < 0 else .003) * top
        step = rnd.uniform(.0045, .007); q = p
        if style == 'back': flow = unit(back + up * .1 - side * .15 * np.sign(np.dot(p - centre, side))); lift += .006 * top * max(0.0, f)
        if style == 'thin':
            flow = unit(back * .72 + side * (1 if off > 0 else -1) * .38 - up * (1 - top) * .68)
            step = rnd.uniform(.0036, .0054); lift = rnd.uniform(.0012, .0038) * (.6 + .5 * top)
        if style == 'crop': flow = unit(back * -.3 - up + side * .2); step *= .35; lift *= .7
        if style in ('messy', 'shag'):
            swirl = math.sin(np.dot(p, side) * 190 + np.dot(p, back) * 140)
            flow = unit(-back * .5 * top + side * swirl * .9 - up * (1 - top) * .8 + np.array([rnd.uniform(-.3, .3) for _ in range(3)]))
            lift = rnd.uniform(.002, .016) * (.4 + top); step *= .85
        if style == 'shag' and h < .5 and f < .35:  # hanging over the ears
            hang = unit(-up + back * .15 + side * np.sign(np.dot(p - centre, side)) * .15); L_ = rnd.uniform(.035, .06)
            strands.append([p + unit(p - centre) * .012 * math.sin(math.pi * min(1, j / 8)) + hang * L_ * j / 7 for j in range(8)])
            continue
        for s in range(1, 8):
            q = q + flow * step
            near = tree.find_nearest(Vector(q))[0]
            q = np.array(near)
            n = unit(q - centre)
            pts.append(q + n * lift * math.sin(math.pi * min(1, s / 6)) ** .5 + np.array([rnd.uniform(-1, 1) for _ in range(3)]) * .0005)
        strands.append(pts)
    if style == 'back' and P.b['name'] in ('idead', 'smell1'):  # the cowlick that will not lie down
        front = hv[np.argmax(hv @ (up * .8 - back * .6))]
        for _ in range(260):
            r0 = front + side * rnd.uniform(-.008, .014) + back * rnd.uniform(0, .02) - up * .004
            h_ = rnd.uniform(.03, .048); bend = rnd.uniform(.6, 1.0)
            strands.append([r0 + up * h_ * math.sin(q_ * 2.0) - back * h_ * bend * q_ * q_ + side * .012 * q_ * q_ for q_ in (j / 7 for j in range(8))])
    if P.b.get('bedhead'):  # slept on: tufts standing out where the pillow left them
        for dx, dy, lean in ((-.045, .02, -.9), (.012, .055, .5), (.05, -.01, 1.0), (-.01, -.035, -.3)):
            aim_ = unit(up + side * dx * 12 - back * dy * 6)
            root = tree.ray_cast(Vector(centre + aim_ * .4), Vector(-aim_))[0]
            if root is None: continue
            root = np.array(root)
            for _ in range(130):
                r0 = root + side * rnd.uniform(-.012, .012) + back * rnd.uniform(-.012, .012) - up * .005
                h_ = rnd.uniform(.028, .05)
                strands.append([r0 + aim_ * h_ * t + side * lean * .03 * t * t - up * .012 * t * t * t for t in (j / 7 for j in range(8))])
    w_strand = .00058 if style == 'thin' else .00042
    if 'streak' in P.b:  # going grey in streaks, or heavily salt-and-pepper when grey_ratio is set
        if 'grey_ratio' in P.b:
            ratio = P.b['grey_ratio']
            grey = [rnd.random() < ratio + (.08 if float(np.dot(unit(q[0] - centre), up)) < .35 and -float(np.dot(unit(q[0] - centre), back)) < .25 else 0) for q in strands]
            strands_object('streak', [q for q, g in zip(strands, grey) if g], .00048 if style == 'thin' else w_strand + .00004, rgb(*P.b['streak']), parent, .36, .35)
        else:
            grey = [math.sin(np.dot(q[0], side) * 330) + rnd.uniform(-.9, .9) > .55 for q in strands]
            strands_object('streak', [q for q, g in zip(strands, grey) if g], .00046, rgb(*P.b['streak']), parent, .36, .35)
        strands = [q for q, g in zip(strands, grey) if not g]
    strands_object('combed', strands, w_strand, rgb(*P.b['haircol']), parent, .36, .35)

def curls(P, hv, proxy, rig, pose, parent):
    """Ringlets grown out of the head, so the outline is made of curls, not a ball."""
    rnd = random.Random(7)
    R, T = pose; i = rig.ix['head']
    centre = R[i] @ (rig.head[i] + np.array([0, .005, .075 * P.b['top'] / 1.6])) + T[i]
    fwd = R[i] @ np.array([0, -1.0, 0]); up = R[i] @ np.array([0, 0, 1.0])
    tris, cum = cap_triangles(hv, proxy)
    where = lambda p: (float(np.dot(unit(p - centre), up)), float(np.dot(unit(p - centre), fwd)))
    face_ = lambda h, f, edge=0: (f > .45 and h < .25 + edge) or (f > .2 and h < -.1)
    roots = []; seen_ = set(); tries = 0
    while len(roots) < 1100 and tries < 80000:
        tries += 1; p = sample(hv, tris, cum, rnd); key = tuple((p // .0085).astype(int))
        if key in seen_: continue
        seen_.add(key); roots.append(p)
    strands = []
    for p in roots:
        n = unit(p - centre); h, f = where(p)
        if face_(h, f, rnd.uniform(-.04, .1)): continue
        top = max(0, h); edge = f > .4 and h < .62
        length = (.020 + .050 * top + .016 * rnd.random()) * (.5 if edge else 1)
        d = unit(n + up * .35 * top + np.array([rnd.uniform(-.35, .35) for _ in range(3)]))
        e1 = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])); e2 = np.cross(d, e1)
        cr = rnd.uniform(.005, .009); pitch = rnd.uniform(.013, .022); hand = rnd.choice((-1, 1)); ph = rnd.random() * 6.28
        for j in range(8):
            off = np.array([rnd.uniform(-1, 1) for _ in range(3)]) * .0022
            ph_ = ph + rnd.uniform(-.35, .35); cr_ = cr * rnd.uniform(.85, 1.15); ln = length * rnd.uniform(.7, 1.15); pt = pitch * rnd.uniform(.85, 1.2)
            pts = []
            for s_ in range(28):
                q = s_ / 27; a_ = ph_ + hand * q * ln / pt * 2 * math.pi
                grow = min(1, q * 3)
                pts.append(p - n * .008 + d * (ln * q) + (e1 * math.cos(a_) + e2 * math.sin(a_)) * cr_ * grow + off * (.4 + q))
            strands.append(pts)
    # short soft hairs feather the hairline
    for _ in range(2600):
        p = sample(hv, tris, cum, rnd); h, f = where(p)
        if not (f > .4 and .18 + rnd.random() * .07 < h < .42): continue
        n = unit(p - centre); d = unit(up * .7 + n * .5 + np.array([rnd.uniform(-.5, .5) for _ in range(3)])); L_ = rnd.uniform(.006, .018)
        e1 = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]))
        strands.append([p - n * .004 + d * L_ * q + e1 * .0022 * math.sin(q * 9) for q in (j / 27 for j in range(28))])
    o = strands_object('curls', strands, .00042, rgb(*P.b['haircol']), parent, .45, .25)
    rad = o.data.attributes['radius']; rad.data.foreach_set('value', np.tile(np.linspace(1, .2, 28) * .0006, len(strands)).astype(np.float32))
    # the cap under the curls hides the scalp; it stops well behind the forehead
    keep = np.array([not face_(*where(hv[f_].mean(0)), edge=.2) for f_ in proxy.fv])
    cap = tex_mat('cap', tinted_alpha(f'{proxy.dir}/afro_diffuse.png', P.b['haircol'], f'{OUT}/tex/hair-tall.png', 1.1), rough=.65, alpha=True, spec=.08)
    mesh('cap', hv, proxy.fv, proxy.uv, proxy.fuv, cap, 0, parent, keep)

# ------------------------------------------------------------------ poses of free hands
REST_HANG = dict(at=(.175, .0, -.36), fingers=(-.05, -.2, -1), palm=(-1, 0, 0), pole=(.5, 1, 0), curl=(20, 18, 25, 30, 35))

def mirror(spec):
    flip = lambda v: (-v[0], v[1], v[2])
    return {k: (flip(v) if k in ('at', 'fingers', 'palm', 'pole') else v) for k, v in spec.items()}

def blend(a, b_, k):
    return {n: tuple(np.array(a[n], float) * (1 - k) + np.array(b_[n], float) * k) for n in a}

IDEA = dict(at=(-.19, -.10, .03), fingers=(0, -.05, 1), palm=(.25, -1, 0), pole=(-1, .3, -.6), curl=(70, 0, 95, 100, 100))
EUREKA = dict(at=(-.18, -.11, .17), fingers=(.05, -.1, 1), palm=(.25, -1, 0), pole=(-1, .2, -.3), curl=(70, -5, 95, 100, 100))
CREST = dict(at=(-.17, -.03, -.33), fingers=(.1, -.3, -1), palm=(1, 0, 0), pole=(-.4, 1, 0), curl=(30, 25, 55, 65, 70))
NOTE = dict(at=(.085, -.135, -.075), fingers=(-1, -.1, .25), palm=(0, 1, 0), pole=(1, .1, -.7), curl=(20, 25, 35, 40, 45))
MUG = dict(at=(-.085, -.165, -.075), fingers=(.55, -.83, 0), palm=(.83, .55, 0), pole=(-.8, .3, -.6), curl=(35, 45, 55, 62, 68))
CHAT = dict(at=(.17, -.14, -.14), fingers=(.15, -.95, .25), palm=(-.6, -.1, .8), pole=(.8, .5, -.5), curl=(5, 10, 18, 25, 30))
THUMB = dict(at=(-.235, -.14, .005), fingers=(.15, -1, 0), palm=(1, .15, 0), pole=(-1, .3, -.9), curl=(0, 100, 105, 105, 105), thumb=(-.1, -.15, 1))
MOP = dict(at=(-.19, -.11, -.09), fingers=(.45, -.9, 0), palm=(.9, .45, 0), pole=(-.8, .4, -.5), curl=(40, 65, 72, 78, 82))
# a laptop clamped under the arm: elbow close, forearm along its underside
LAPTOP = dict(at=(.125, -.115, -.235), fingers=(-.25, -.95, -.1), palm=(-.45, 0, .9), pole=(.45, 1, .1), curl=(25, 30, 40, 48, 55))

CLASP = dict(at=(.05, -.15, -.30), fingers=(-.62, -.55, -.55), palm=(-.55, .83, 0), pole=(1, .35, -.2), curl=(25, 30, 45, 55, 60))

CHIN = dict(at=(.015, -.135, .035), fingers=(-.2, .1, 1), palm=(-.3, 1, .2), pole=(.5, -.5, -1), curl=(15, 20, 60, 75, 80))
SCRATCH = dict(at=(-.10, .03, .285), fingers=(.8, .3, .3), palm=(.2, -.1, -1), pole=(-1, -.3, .5), curl=(10, 30, 50, 55, 60))
CAN = dict(at=(-.11, -.14, -.13), fingers=(.5, -.86, 0), palm=(.86, .5, 0), pole=(-.8, .3, -.6), curl=(35, 45, 55, 62, 68))
PEN = dict(at=(-.09, -.15, -.13), fingers=(.6, -.7, .3), palm=(.6, .7, .2), pole=(-.8, .4, -.5), curl=(40, 45, 70, 80, 85))

def arm_specs(P, st):
    specs = arm_poses(P, st)
    if P.b.get('hunch'):  # the arm frame leans with the back: low hands come forward again, out of the belly
        specs = {s_: dict(a, at=tuple(np.array(a['at']) + (0, -.1 if st.get('urinal') else -.06, 0))) if a['at'][2] < -.2 else a for s_, a in specs.items()}
    return specs

def arm_poses(P, st):
    name = P.b['name']; ph = st.get('phase'); g = st.get('g', 0)
    if st.get('urinal'): return dict(L=CLASP, R=mirror(dict(CLASP, at=(.042, -.14, -.305))))
    swing = 0 if ph is None else .085 * math.cos(2 * math.pi * ph)
    def hang(left):
        a = dict(REST_HANG); x, y, z = a['at']; a['at'] = (x, y + (swing if left else -swing), z + abs(swing) * .25)
        return a if left else mirror(a)
    def shift(spec, d, k):
        a = dict(spec); a['at'] = tuple(np.array(a['at']) + np.array(d) * k); return a
    if name == 'itman': return dict(L=LAPTOP)
    if name == 'sleepy': return dict(L=hang(True), R=hang(False))
    if name in ('kind', 'elder'):
        if ph is not None: return dict(L=hang(True), R=hang(False))
        welcome = shift(CHAT, (.015, -.01, .045), g) if name == 'kind' else hang(True)
        if st.get('thumb'): return dict(L=welcome if name == 'kind' else hang(True), R=THUMB)
        return dict(L=welcome, R=hang(False))
    if name == 'ideas':  # one finger up whenever he is on his feet and still
        if ph is not None: return dict(L=hang(True), R=hang(False))
        right = shift(IDEA, (-.012, -.02, .035), g)
        if st.get('eureka'): right = blend(right, EUREKA, st['eureka'])
        return dict(L=hang(True), R=right)
    if name.startswith('smell'):
        if ph is not None: base = dict(L=hang(True), R=hang(False))
        else: base = dict(L=hang(True), R=hang(False))
        if name == 'smell2': base['R'] = CAN
        if name == 'smell3': base['L'] = NOTE; base['R'] = PEN if ph is None else base['R']
        stare, scratch = st.get('stare', 0), st.get('scratch', 0)
        if stare:
            for k, v in dict(smell1=dict(R=mirror(dict(CHIN, pole=(1, -.1, -.8)))), smell2=dict(L=CHIN), smell3=dict(R=mirror(CHIN)))[name].items(): base[k] = blend(base[k], v, stare)
        if scratch:
            k = 'L' if name == 'smell2' else 'R'
            base[k] = blend(base[k], SCRATCH if k == 'R' else mirror(SCRATCH), scratch)
        return base
    if name == 'colleague':
        return dict(R=MUG, L=hang(True) if ph is not None else shift(CHAT, (.035, -.015, .075), g))
    if name == 'caretaker':
        if st.get('mop') is not None:
            a = 2 * math.pi * st['mop']; x, y = .05 * math.sin(a), -.025 * math.cos(a)
            return dict(R=dict(MOP, at=(-.075 + x, -.205 + y, -.16), fingers=(.6, -.8, 0), palm=(.8, .6, 0), pole=(-1, .4, -.4)),
                        L=dict(MOP, at=(-.005 + x, -.20 + .6 * y, -.04), fingers=(-.6, -.8, 0), palm=(-.8, .6, 0), pole=(1, .3, -.5)))
        return dict(R=shift(MOP, (0, .04, -.08), 1) if ph is not None else MOP, L=hang(True))
    right = hang(False) if ph is not None else shift(IDEA, (-.012, -.02, .035), g)
    if st.get('eureka'): right = blend(right, EUREKA, st['eureka'])
    if st.get('slump'): right = blend(right, CREST, st['slump'])
    return dict(L=NOTE, R=right)

# ------------------------------------------------------------------ sandals, hair on chin and shins, props
SOLE = .022

def body_normals(P, v):
    f = P.base.fv[P.base.body]; n = np.zeros_like(v)
    fn = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])
    for i in range(4): np.add.at(n, f[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def sock_feet(P, rest, posed):
    """Melt the toes together inside the socks."""
    f = P.base.fv[P.base.body]; ankle = P.rig.head[P.rig.ix['foot.L']]
    toes = (rest[:, 2] < ankle[2]) & (rest[:, 1] < ankle[1] - .045)
    e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); e = np.concatenate([e, e[:, ::-1]])
    e = e[toes[e[:, 0]]]; v = posed.copy(); n = np.bincount(e[:, 0], minlength=len(v))
    for _ in range(45):
        acc = np.zeros_like(v); np.add.at(acc, e[:, 0], v[e[:, 1]])
        sel = toes & (n > 0); v[sel] = v[sel] * .4 + acc[sel] / n[sel, None] * .6
    v[toes] += body_normals(P, v)[toes] * .007
    return v

def inward(co, faces, used, box):
    """Of the points in the box, those facing other skin close by: the walls of the shut mouth."""
    tree = BVHTree.FromPolygons([tuple(q) for q in co], [tuple(int(i) for i in f) for f in faces])
    n = np.zeros_like(co)
    for f in faces:
        n[list(f)] += np.cross(co[f[2]] - co[f[0]], co[f[3]] - co[f[1]])
    out = np.zeros(len(used), bool)
    for k in np.nonzero(box)[0]:
        i = used[k]; dn = unit(n[i])
        out[k] = tree.ray_cast(Vector(co[i] + dn * .012), Vector(dn), .35)[0] is not None
    return out

def paint_body(P, o, rest, used):
    """Beard shadow, tired eyes, a clean shiny scalp and socks, as data on the skin's points."""
    b, rig = P.b, P.rig
    def put(name, val, kind='FLOAT'):
        a = o.data.attributes.new(name, kind, 'POINT')
        a.data.foreach_set('value' if kind == 'FLOAT' else 'color', np.asarray(val, np.float32).ravel())
    stub = P.stubble()[used] * b.get('stubble', 0)
    if b['name'] == 'itman':  # patchy
        v = rest[used]; stub = stub * np.clip(.55 + .9 * np.sin(v[:, 0] * 190) * np.sin(v[:, 2] * 230 + v[:, 0] * 90), 0, 1.4)
    put('stubble', stub)
    eyes = P.place(P.bigger(swap(P.proxies['eyes'].fit(P.rest_raw)), np.ones(len(P.proxies['eyes'].refs))))
    rings = np.zeros(len(used))
    if b.get('rings'):
        v = rest[used]
        for k in (-1, 1):
            half = eyes[eyes[:, 0] * k > 0]; c = half.mean(0); r = np.ptp(half[:, 2]) / 2
            d = np.hypot((v[:, 0] - c[0]) / 1.5, (v[:, 2] - (c[2] - r * 1.5)) / .8)
            rings = np.maximum(rings, np.clip(1 - (d / r - .4), 0, 1) * (v[:, 1] < c[1]) * (v[:, 2] < c[2] - r * .6))
    put('rings', rings * b.get('rings', 0))
    scalp = np.zeros(len(used)); col = np.zeros((len(used), 4))
    if b['name'] in ('beard', 'bald', 'smell3') or b.get('thin_hair'):
        head = rig.W[used][:, rig.tree('head')].sum(1) > .7
        if b['name'] == 'bald': head = rig.W[used][:, rig.tree('head')].sum(1) + rig.W[used][:, rig.ix['neck03']] > .5
        e = eyes.mean(0); v = rest[used]
        over = np.maximum((v[:, 2] - e[2] - .05) / .02, np.minimum((v[:, 1] - e[1] - .09) / .03, (v[:, 2] - e[2] + .01) / .02))
        if b['name'] == 'bald':  # and round the sides and nape, where the picture has a crop too
            over = np.maximum(over, np.minimum((v[:, 1] - e[1] - .045) / .02, (v[:, 2] - e[2] + .14) / .03))
        scalp = np.clip(over, 0, 1) * head * (.82 if b['name'] == 'beard' else .72 if b.get('thin_hair') else .97)
        im = np.array(Image.open(f'{OUT}/tex/skin-{b["name"]}.png').convert('RGB'), float)
        brow = used[head & (np.abs(v[:, 0]) < .03) & (v[:, 2] - e[2] > .025) & (v[:, 2] - e[2] < .05) & (v[:, 1] < e[1] + .02)]
        uv = P.base.uv[np.unique(P.base.fuv[P.base.body][np.isin(P.base.fv[P.base.body], brow)])]
        px = im[((1 - uv[:, 1]) * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)]
        col[:] = (*rgb(*np.median(px, 0)), 1)
    if b['name'] == 'tall':  # adapt lip tint to tanned brown skin so lips read full and natural
        co = P.rest_raw; mouth = co[P.proxies['teeth'].refs[:, 0]].mean(0)
        y = co[used, 1] - mouth[1]; x = np.abs(co[used, 0]); front = co[used, 2] - mouth[2]
        ramp = lambda v: np.clip(v, 0, 1)
        im = np.array(Image.open(f'{OUT}/tex/skin-{b["name"]}.png').convert('RGB'), float)
        near = used[(np.abs(y - .55) < .15) & (np.abs(x - .5) < .12) & (front > -.5)]
        uv = P.base.uv[np.unique(P.base.fuv[P.base.body][np.isin(P.base.fv[P.base.body], near)])]
        px = im[((1 - uv[:, 1]) * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)]
        skin = np.median(px, 0)
        lip = skin * np.array((.78, .60, .55))
        scalp = ramp((y - .0) / .02) * ramp((.34 - y) / .1) * ramp((.36 - x) / .1) * (front > -.05) * .48
        t = (ramp((.12 - y) / .04) * ramp((.27 - x) / .06))[:, None]
        col[:, :3] = [rgb(*c) for c in skin * (1 - t) + lip * t]; col[:, 3] = 1
    # the inside of the mouth is a dark hole, not a red one
    co = P.rest_raw; mouth = co[P.proxies['teeth'].refs[:, 0]].mean(0); d = co[used] - mouth
    cave = (np.abs(d[:, 0]) < .34) & (np.abs(d[:, 1]) < .22) & (d[:, 2] > -.9) & (d[:, 2] < .15)
    cave = inward(co, P.base.fv[P.base.body], used, cave)
    edge = (np.abs(d[:, 0]) < .3) & (np.abs(d[:, 1]) < .16) & (d[:, 2] > -.8) & (d[:, 2] < .07) & ~cave
    scalp = np.where(edge, np.maximum(scalp, .45), scalp); col[edge] = (*rgb(96, 52, 44), 1)  # corners: only shade
    scalp = np.where(cave, 1.0, scalp); col[cave] = (*rgb(46, 22, 22), 1)
    put('scalp', scalp); put('scalpcol', col, 'FLOAT_COLOR')
    sock = np.zeros(len(used)); scol = np.zeros((len(used), 4)); z = rest[used, 2]
    ankle = rig.head[rig.ix['foot.L']][2]
    if b['name'] in ('beard', 'smell3'):
        top = ankle + .085; sock = np.clip((top + .006 - z) / .016, 0, 1) ** 1.5; scol[:] = (*rgb(214, 206, 188), 1)
        scol[(z > top - .022) & (z < top - .012)] = (*rgb(150, 40, 40), 1)
    put('sock', sock); put('sockcol', scol, 'FLOAT_COLOR')

def surface(P, v, mask, used, count, rnd):
    """Points and normals spread over the body where the mask (per base vertex) says."""
    f = P.base.fv[P.base.body]; shown = np.zeros(len(v), bool); shown[used] = True
    f = f[shown[f].all(1) & (mask[f].mean(1) > .25)]
    tri = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    area = np.linalg.norm(np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]), axis=1) * mask[tri].mean(1)
    cum = np.cumsum(area); n = body_normals(P, v); out = []
    for _ in range(count):
        a, b_, c = tri[int(np.searchsorted(cum, rnd.random() * cum[-1]))]
        x, y = rnd.random(), rnd.random()
        if x + y > 1: x, y = 1 - x, 1 - y
        out.append((v[a] * (1 - x - y) + v[b_] * x + v[c] * y, unit(n[a] * (1 - x - y) + n[b_] * x + n[c] * y), a))
    return out

def face_regions(P):
    """Masks over the base mesh: chin and cheeks, and the upper lip."""
    co = P.rest_raw; mouth = co[P.proxies['teeth'].refs[:, 0]].mean(0)
    head = P.rig.W[:, P.rig.tree('head')].sum(1) > .3
    y = co[:, 1] - mouth[1]; x = np.abs(co[:, 0]); front = co[:, 2] - mouth[2]
    lip = head & (y > .11) & (y < .34) & (x < .34) & (front > .0)
    chin = head & (y < -.17) & (y > -.85) & (front > -.75) & (x < .72) | head & (y >= -.17) & (y < .22) & (x > .42) & (x < .72) & (front > -.7)
    return chin.astype(float), lip.astype(float), y, x

def facial_hair(P, st, V, used, pose, parent, shirt):
    b, rig = P.b, P.rig; rnd = random.Random(5); R = pose[0][rig.ix['head']]
    fwd = R @ np.array([0, -1.0, 0]); side = R @ np.array([1.0, 0, 0]); down = np.array([0, 0, -1.0])
    chin, lip, ry_, ax = face_regions(P); v = V['body']; k = b['top'] / 1.39
    centre = np.dot(rig.at(pose, 'head'), side)
    long_ = b['name'] == 'beard'
    strands = []
    def keep_out(q):
        near = shirt.find_nearest(Vector(q), .08)
        if near[0] is None: return q
        p, n = np.array(near[0]), np.array(near[1])
        return p + n * .007 if np.dot(q - p, n) < .007 else q
    if long_:
        for root, n, a in surface(P, v, chin, used, 1700, rnd):
            off = np.dot(root, side) - centre
            low_ = min(1.0, max(0.0, (-ry_[a] - .1) / .45)); mid_ = max(0.0, 1 - ax[a] / .62)
            length = (.03 + .20 * low_ * mid_ ** .7) * k * rnd.uniform(.75, 1.1)
            ph = rnd.random() * 6.28; d0 = unit(n * .8 + down * .5 + fwd * .15)
            for j in range(6):
                jit = np.array([rnd.uniform(-1, 1) for _ in range(3)]) * .0035
                q = root.copy(); pts = [q.copy()]
                for i in range(1, 15):
                    t = i / 14
                    d = unit(d0 * (1 - t) + (down + fwd * .08) * t - side * off * 7 * t)
                    q = q + d * length / 14
                    if length > .05: q = keep_out(q)
                    wave = side * math.sin(t * 11 + ph) * .0035 * t + fwd * math.cos(t * 9 + ph) * .003 * t
                    pts.append(q + wave + jit * t + side * st.get('sway', 0) * t * t * (length / .2))
                strands.append(pts)
    mouth_up = R @ np.array([0, 0, 1.0])
    if b['name'] == 'idead': lip = lip * (ry_ < .22) * (ax < .25)
    for root, n, a in surface(P, v, lip, used, 1500 if long_ else 450 if b['name'] == 'idead' else 1100, rnd):
        off = np.dot(root, side) - centre; sg = 1 if off > 0 else -1
        length = (.027 if long_ else .017 if b['name'] == 'caretaker' else .008) * rnd.uniform(.6, 1.15)
        if long_: length *= .5 + abs(off) / .022
        droop = .15 if b['name'] == 'idead' or long_ and abs(off) < .012 else .5
        q = root.copy(); pts = [q]
        for i in range(1, 15):
            t = i / 14
            d = unit(side * sg + n * .45 * (1 - t) - mouth_up * droop * (.3 + t * (1.6 if long_ and abs(off) > .012 else .3)))
            q = q + d * length / 14; pts.append(q + n * .0015 * math.sin(t * 3.14))
        strands.append(pts)
    col = {'beard': (232, 228, 220), 'caretaker': (162, 158, 150), 'idead': (32, 22, 18)}[b['name']]
    strands_object('beard', strands, .00024 if b['name'] != 'idead' else .00017, rgb(*col), parent, .42, .4)

def bushy_brows(P, V, pose, parent):
    rnd = random.Random(9); R = pose[0][P.rig.ix['head']]
    fwd = R @ np.array([0, -1.0, 0]); side = R @ np.array([1.0, 0, 0]); up = R @ np.array([0, 0, 1.0])
    hv = V['brows']; tris, cum = cap_triangles(hv, P.proxies['brows']); centre = np.dot(hv.mean(0), side); strands = []
    for _ in range(700):
        p = sample(hv, tris, cum, rnd); sg = 1 if np.dot(p, side) > centre else -1
        d = unit(side * sg * 1.0 + fwd * rnd.uniform(.3, .9) + up * rnd.uniform(-.2, .7)); L_ = rnd.uniform(.007, .016)
        strands.append([p + d * L_ * t - up * L_ * .4 * t * t for t in (j / 7 for j in range(8))])
    strands_object('brow', strands, .00022, rgb(*P.b['browcol']), parent, .5, .3)

def shin_hair(P, V, used, rest, extra, parent):
    rnd = random.Random(13); ankle = P.rig.head[P.rig.ix['foot.L']][2]
    mask = ((rest[:, 2] < extra['hem']) & (rest[:, 2] > ankle + .09)).astype(float)
    strands = []
    for p, n, a in surface(P, V['body'], mask, used, 2600, rnd):
        d = unit(n * .8 - np.array([0, 0, .7]) + np.array([rnd.uniform(-.4, .4) for _ in range(3)])); L_ = rnd.uniform(.006, .015)
        strands.append([p + d * L_ * t - np.array([0, 0, L_ * .4 * t * t]) for t in (j / 5 for j in range(6))])
    strands_object('shin', strands, .0001, rgb(112, 96, 80), parent, .5, .2)

def sandals(P, rest, used, pose, parent):
    leather = mat('leather', rgb(96, 58, 34), .45, noise_amt=.2, scale=60, bump=.3); sole = mat('sole', rgb(48, 34, 24), .8)
    R, T = pose; rig = P.rig
    for s_, k in (('L', 1), ('R', -1)):
        i = rig.ix[f'foot.{s_}']; move = lambda p: tuple(R[i] @ np.array(p) + T[i])
        v = rest[used]; ankle = rig.head[i]
        foot = v[(v[:, 2] < ankle[2] * .9) & (v[:, 0] * k > 0)]
        low = foot[foot[:, 2] < foot[:, 2].min() + .035]
        hull = geometry.convex_hull_2d([Vector((p[0], p[1])) for p in low])
        pts = low[hull][:, :2]; c = pts.mean(0); pts = c + (pts - c) * 1.09
        z0 = foot[:, 2].min()
        loft([[move((x, y, z)) for x, y in pts] for z in (z0 - SOLE + .002, z0 - .008, z0 + .001)], sole, parent, sub=0)
        def strap(y0, width):
            band = v[(np.abs(v[:, 1] - y0) < width) & (v[:, 0] * k > 0) & (v[:, 2] < ankle[2] * 1.15)]
            if len(band) < 8: return
            xs = np.linspace(band[:, 0].min(), band[:, 0].max(), 9); top = []
            for x in xs:
                near = band[np.abs(band[:, 0] - x) < (xs[1] - xs[0])]
                top.append(near[:, 2].max() if len(near) else z0)
            prof = [(xs[0] - .007, z0)] + [(x + (x - xs[4]) * .08, z + .009) for x, z in zip(xs, top)] + [(xs[-1] + .007, z0)]
            loft([[move((x, y0 - width, z)), move((x, y0 + width, z))] for x, z in prof], leather, parent, sub=1, close=False)
        strap(ankle[1] - .085, .014); strap(ankle[1] - .035, .011)

def slides(P, rest, used, pose, parent):
    """Rubber slides: a thick sole that bends at the ball of the foot and one broad, holed band over it."""
    rubber = mat('slide', rgb(*P.b['slides']), .55, noise_amt=.06, scale=80)
    hole = mat('slidehole', rgb(*[c * .35 for c in P.b['slides']]), .8)
    R, T = pose; rig = P.rig; thick = P.b.get('sole', SOLE)
    for s_, k in (('L', 1), ('R', -1)):
        i, j = rig.ix[f'foot.{s_}'], rig.ix[f'toe3-1.{s_}']
        v = rest[used]; ankle = rig.head[i]
        foot = v[(v[:, 2] < ankle[2] * .9) & (v[:, 0] * k > 0)]
        z0 = foot[:, 2].min(); toe, heel = foot[:, 1].min(), foot[:, 1].max(); ball_y = rig.head[j][1]
        def move(p):  # ahead of the ball it goes with the toes
            p = np.array(p, float); u = min(1.0, max(0.0, (ball_y + .012 - p[1]) / .03))
            return tuple((R[i] @ p + T[i]) * (1 - u) + (R[j] @ p + T[j]) * u)
        def across(y):
            near = foot[(np.abs(foot[:, 1] - y) < .012) & (foot[:, 2] < z0 + .04)]
            return (near[:, 0].min(), near[:, 0].max()) if len(near) > 2 else (ankle[0] - .02, ankle[0] + .02)
        rings = []
        ys = np.linspace(toe - .010, heel + .010, 18)
        for n, y in enumerate(ys):
            lo, hi = across(min(max(y, toe + .012), heel - .012)); c = (lo + hi) / 2
            end = min(n, len(ys) - 1 - n); w = ((hi - lo) / 2 + .008) * (.68, .9, 1)[min(end, 2)]
            top, bot = z0 + .001, z0 - thick + .001
            rings.append([move((c + dx * w, y, z)) for dx, z in ((-.86, bot), (.86, bot), (1, bot + .007), (1, top - .007), (.9, top), (-.9, top), (-1, top - .007), (-1, bot + .007))])
        loft(rings, rubber, parent, sub=1)
        rows = []
        for y in np.linspace(toe + .048, toe + .125, 6):
            near = foot[np.abs(foot[:, 1] - y) < .009]
            lo, hi = across(y); xs = np.linspace(lo, hi, 9); step = xs[1] - xs[0]
            high = [max([p[2] for p in near if abs(p[0] - x) <= step] or [z0 + .02]) for x in xs]
            top = [(x + (x - xs[4]) * .10, z + .008) for x, z in zip(xs, high)]
            rows.append((y, [(lo - .010, z0 - .004), (lo - .010, z0 + .012)] + top + [(hi + .010, z0 + .012), (hi + .010, z0 - .004)]))
        band = loft([[move((x, y, z)) for x, z in prof] for y, prof in rows], rubber, parent, sub=1, close=False)
        skin = band.modifiers.new('t', 'SOLIDIFY'); skin.thickness = .0045; skin.offset = 0
        for row, at in ((1, 4), (1, 8), (2, 6), (3, 4), (3, 8), (4, 6)):
            y, prof = rows[row]; x, z = prof[at]
            ball(*move((x, y, z + .0022)), .0048, .0062, .0022, hole, parent)

def crocs(P, rest, used, pose, parent):
    """Foam clogs (no logo): chunky white sole with blue stripe, rounded holed toe dome, blue heel strap."""
    main_col, accent_col = P.b['crocs']
    foam = mat('clogwhite', rgb(*main_col), .48, noise_amt=.05, scale=90)
    blue = mat('clogblue', rgb(*accent_col), .42, noise_amt=.04, scale=90)
    hole = mat('cloghole', rgb(26, 32, 42), .85)
    R, T = pose; rig = P.rig; thick = P.b.get('sole', SOLE)
    for s_, k in (('L', 1), ('R', -1)):
        i, j = rig.ix[f'foot.{s_}'], rig.ix[f'toe3-1.{s_}']
        v = rest[used]; ankle = rig.head[i]
        foot = v[(v[:, 2] < ankle[2] * .9) & (v[:, 0] * k > 0)]
        z0 = foot[:, 2].min(); toe, heel = foot[:, 1].min(), foot[:, 1].max(); ball_y = rig.head[j][1]
        flen = heel - toe
        def move(p):
            p = np.array(p, float); u = min(1.0, max(0.0, (ball_y + .012 - p[1]) / .03))
            return tuple((R[i] @ p + T[i]) * (1 - u) + (R[j] @ p + T[j]) * u)
        def across(y):
            near = foot[(np.abs(foot[:, 1] - y) < .014) & (foot[:, 2] < z0 + .055)]
            return (near[:, 0].min(), near[:, 0].max()) if len(near) > 2 else (ankle[0] - .03, ankle[0] + .03)
        # 1. Chunky rounded white EVA sole + 2. bold blue midsole stripe wrapping perimeter
        ys = np.linspace(toe - .017, heel + .016, 20)
        sole_rings, stripe_rings = [], []
        top, bot = z0 + .008, z0 - thick + .001
        sb, st_ = z0 - thick * .62, z0 - thick * .10
        for n, y in enumerate(ys):
            lo, hi = across(min(max(y, toe + .012), heel - .012)); c = (lo + hi) / 2
            end = min(n, len(ys) - 1 - n)
            taper = (.56, .84, .96, 1.0)[min(end, 3)]
            if n < 5: taper = max(taper, 1.05 * math.sin(math.pi * (n + .8) / 10))
            w = ((hi - lo) / 2 + .014) * taper
            sole_rings.append([move((c + dx * w, y, z)) for dx, z in (
                (-.84, bot), (.84, bot), (.97, bot + .005), (.99, top - .005), (.92, top), (-.92, top), (-.99, top - .005), (-.97, bot + .005))])
            ws = w * 1.03 + .0042
            stripe_rings.append([move((c + dx * ws, y, z)) for dx, z in (
                (-1.0, sb), (1.0, sb), (1.01, st_), (-1.01, st_))])
        loft(sole_rings, foam, parent, sub=1)
        loft(stripe_rings, blue, parent, sub=1)
        # 3. Closed rounded white upper/vamp dome covering the toes back to instep
        rows = []; vent_pts = []
        v_ys = np.linspace(toe - .017, toe + flen * .60, 10)
        for n, y in enumerate(v_ys):
            u = n / (len(v_ys) - 1)
            lo, hi = across(min(max(y, toe + .012), heel - .012)); c = (lo + hi) / 2
            end_k = (.56, .84, .96, 1.0)[min(n, 3)]
            w = ((hi - lo) / 2 + .015) * end_k
            near = foot[(np.abs(foot[:, 1] - y) < .012) & (foot[:, 2] < ankle[2] * .85)]
            h_foot = (near[:, 2].max() - z0) if len(near) > 2 else .032
            dome_h = max(h_foot + .016, .036 + .034 * math.sin(min(1.0, u * 1.15) * math.pi / 2))
            z_base = z0 + .004 if n == 0 else z0 + .002
            if n == 0: dome_h = 0.0
            elif n == 1: dome_h = max(dome_h, .040)
            xs = np.linspace(-1.0, 1.0, 9)
            z_off = 0.0 if n == 0 else .006
            prof = [(c - w, z_base)]
            for x in xs:
                arch = math.sqrt(max(0.0, 1.0 - x * x))
                prof.append((c + x * w * .98, z_base + z_off + dome_h * (arch ** .68)))
            prof.append((c + w, z_base))
            rows.append((y, prof))
            if n in (2, 4, 6):
                for idx in ((4, 6) if n == 2 else (3, 5, 7) if n == 4 else (4, 6)):
                    x_, z_ = prof[idx]
                    vent_pts.append((x_, y, z_ + .0016, .0048, .0054, .0024))
            if n in (3, 5, 7):
                for sg in (-1, 1):
                    side_x = c + sg * (w + .0015)
                    vent_pts.append((side_x, y, z0 + .019, .0026, .0048, .0042))
        upper_obj = loft([[move((x, y, z)) for x, z in prof] for y, prof in rows], foam, parent, sub=1, close=False)
        solid = upper_obj.modifiers.new('t', 'SOLIDIFY'); solid.thickness = .0048; solid.offset = 0
        # 4. Ventilation holes on dome and side walls
        for x_, y_, z_, rx_, ry_, rz_ in vent_pts:
            ball(*move((x_, y_, z_)), rx_, ry_, rz_, hole, parent)
        # 5. Blue heel strap + side rivet buttons
        y_piv = toe + flen * .56
        lo_p, hi_p = across(y_piv); cp = (lo_p + hi_p) / 2; wp = (hi_p - lo_p) / 2 + .020
        z_piv = z0 + .046
        y_back = heel + .024
        strap_pts = []
        for t in np.linspace(0, 1, 15):
            a = math.pi * t  # 0 (right) -> pi/2 (back) -> pi (left)
            sx = cp + math.cos(a) * wp * (1.0 - .04 * math.sin(a))
            sy = y_piv + math.sin(a) * (y_back - y_piv)
            sz = z_piv + .006 * math.sin(a)
            strap_pts.append(move((sx, sy, sz)))
        loft([[(p[0], p[1], p[2] - .0075), (p[0], p[1], p[2] + .0075)] for p in strap_pts], blue, parent, sub=1, close=False)
        tube(strap_pts, [.0052] * len(strap_pts), blue, parent)
        for sg in (-1, 1):
            riv = move((cp + sg * (wp + .001), y_piv, z_piv))
            ball(*riv, .0065, .0078, .0078, blue, parent)

def neck_loop(P, v, upper):
    """Ordered vertex loop of the upper garment's neck opening (highest boundary loop)."""
    fv = P.proxies['suit'].fv[upper[P.proxies['suit'].fv[:, 0]]]
    ec = {}
    for f in fv:
        for a, b_ in zip(f, np.roll(f, -1)):
            if a != b_: e = (min(int(a), int(b_)), max(int(a), int(b_))); ec[e] = ec.get(e, 0) + 1
    adj = {}
    for a, b_ in ec:
        if ec[(a, b_)] == 1:
            adj.setdefault(a, []).append(b_); adj.setdefault(b_, []).append(a)
    seen = set(); best = None
    for start in adj:
        if start in seen: continue
        loop = [start]; seen.add(start); cur = start
        while True:
            nxt = [x for x in adj[cur] if x not in seen]
            if not nxt: break
            cur = nxt[0]; seen.add(cur); loop.append(cur)
        if len(loop) >= 12:
            zm = float(v[loop, 2].mean())
            if best is None or zm > best[0]: best = (zm, loop)
    return best[1] if best else []

def collar_trim(P, tv, upper, parent):
    """A crisp ribbed ringer collar band around the T-shirt neckline."""
    loop = neck_loop(P, tv, upper)
    if len(loop) < 12: return
    pts = tv[loop]; c = pts.mean(0)
    ring = [tuple(p + unit(p - c) * .002 + np.array([0, 0, .0022])) for p in pts]
    blue = mat('collar', rgb(*P.b['collar']), .82, sheen=.15)
    t = tube(ring, [.0058] * len(ring), blue, parent)
    t.data.splines[0].use_cyclic_u = True

def watch(P, V, M, pose, parent):
    """A round black watch on a black strap, on the left wrist."""
    rig = P.rig; R = pose[0]; rest = M['body']
    black = mat('strapk', rgb(20, 20, 22), .5); case = mat('case', rgb(26, 26, 30), .22, .5, coat=.6); glass = mat('dial', rgb(8, 10, 16), .05, coat=1)
    t, _ = arm_param(rig, rest, 'L', 'lowerarm01', 'wrist')
    near = (side_weights(rig, 'lowerarm01', 'L') + rig.W[:, rig.ix['wrist.L']] > .6) & (np.abs(t - .90) < .06)
    pts = V['body'][near]
    if len(pts) < 8: return
    a = unit(rig.at(pose, 'wrist.L') - rig.at(pose, 'lowerarm01.L')); c = pts.mean(0)
    back = -(R[rig.ix['wrist.L']] @ hand_axes(rig, 'L')[1]); back = unit(back - a * np.dot(back, a)); e = np.cross(a, back)
    flat = pts - c; flat = flat - np.outer(flat @ a, a); ang = np.arctan2(flat @ e, flat @ back); rad = np.linalg.norm(flat, axis=1)
    def reach(q):
        d = np.abs(np.angle(np.exp(1j * (ang - q))))
        return float((rad * np.exp(-(d / .35) ** 2)).sum() / np.exp(-(d / .35) ** 2).sum()) + .0015
    around = [(q, reach(q)) for q in np.linspace(-math.pi, math.pi, 33)[:-1]]
    rings = [[tuple(c + a * off + (back * math.cos(q) + e * math.sin(q)) * r) for off in (-.010, .010)] for q, r in around]
    band = loft(rings + rings[:1], black, parent, sub=0, close=False)
    skin = band.modifiers.new('t', 'SOLIDIFY'); skin.thickness = .0035; skin.offset = 0
    top = c + back * (reach(0) + .001)
    cylinder(top - back * .002, top + back * .008, .020, case, parent)
    cylinder(top + back * .0075, top + back * .0092, .0155, glass, parent)

def cylinder(p0, p1, r, m, parent, verts=32):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p0 + p1) / 2)
    o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); add(o, m, True, parent)
    bev = o.modifiers.new('b', 'BEVEL'); bev.width = min(.003, r * .3); bev.segments = 2; bev.limit_method = 'ANGLE'
    return o

def block_(c, size, m, parent, R, bev=.002):
    """A box turned with a bone."""
    o = box(*c, *size, m, bev, parent); o.rotation_euler = Matrix(R.tolist()).to_euler(); return o

def grip(P, pose, s_, along, off):
    """A point in the hand: along the fingers and out from the palm."""
    rig = P.rig; fdir, palm = hand_axes(rig, s_); R = pose[0][rig.ix[f'wrist.{s_}']]
    return rig.at(pose, f'wrist.{s_}') + R @ fdir * along + R @ palm * off

def mug(P, pose, parent):
    c = grip(P, pose, 'R', .046, .043) + np.array([0, 0, .022])
    china = mat('china', rgb(236, 232, 222), .12, coat=.8); coffee = mat('coffee', rgb(52, 28, 14), .15)
    cylinder(c - (0, 0, .05), c + (0, 0, .052), .035, china, parent)
    cylinder(c + (0, 0, .0521), c + (0, 0, .0532), .031, coffee, parent)
    band = mat('band', rgb(206, 82, 40), .2, coat=.6); cylinder(c - (0, 0, .016), c + (0, 0, .012), .0356, band, parent)
    out = unit(pose[0][P.rig.ix['wrist.R']] @ hand_axes(P.rig, 'R')[1] * (1, 1, 0))  # the handle on the far side
    tube([tuple(c + out * .033 + (0, 0, .028)), tuple(c + out * .058 + (0, 0, .016)), tuple(c + out * .056 + (0, 0, -.014)), tuple(c + out * .033 + (0, 0, -.026))], [.0056] * 4, china, parent)

def mop(P, st, pose, parent):
    g = grip(P, pose, 'R', .038, .022); walking = st.get('phase') is not None
    foot = g + np.array([-.06, -.19, -.52]) if walking else np.array([g[0] - .075, g[1] - .09, .075])
    foot[2] = max(foot[2], .075)
    d = unit(g - foot); top = g + d * .2
    if st.get('mop') is not None:  # the handle runs through both hands down to the floor
        high = grip(P, pose, 'L', .038, .022); d = unit(high - g); d = unit(np.array([d[0], d[1], max(d[2], .45)]))
        foot = g - d * (g[2] - .075) / d[2]; top = high + d * .09
    wood = mat('handle', rgb(178, 134, 82), .4, coat=.3, noise_amt=.18, scale=30); steel = mat('ferrule', (.55, .57, .6), .3, 1)
    cylinder(foot, top, .0125, wood, parent); cylinder(foot - d * .006, foot + d * .045, .021, steel, parent)
    ball(*top, .016, .016, .016, mat('cap', rgb(40, 70, 130), .3), parent)
    rnd = random.Random(17); strands = []
    for _ in range(420):
        a = rnd.random() * 6.28; r = .016 + rnd.random() * .012; out = np.array([math.cos(a), math.sin(a), 0])
        L_ = rnd.uniform(.085, .12); spread = rnd.uniform(.02, .085); p0 = foot + out * r * .6
        pts = []
        for j in range(8):
            t = j / 7; q = p0 + out * spread * t ** .7 - np.array([0, 0, L_ * t])
            if not walking: q[2] = max(q[2], .004 + rnd.random() * .006)
            pts.append(q)
        strands.append(pts)
    strands_object('mophead', strands, .0028, rgb(198, 190, 170), parent, .9, .1)

def notebook(P, pose, parent):
    R = pose[0][P.rig.ix['spine01']]; c = grip(P, pose, 'L', .05, .020)
    cover = mat('cover', rgb(30, 70, 150), .4); paper = mat('paper', rgb(238, 234, 220), .8); wire = mat('wire', (.6, .62, .64), .25, 1)
    part = lambda off, size, m: block_(c + R @ np.array(off), size, m, parent, R)
    part((0, 0, 0), (.098, .007, .132), paper); part((0, -.0048, 0), (.104, .003, .14), cover); part((0, .0048, 0), (.104, .003, .14), cover)
    part((.004, -.0068, .03), (.06, .001, .022), paper)
    for i in range(9):
        z = -.058 + .0145 * i
        tube([tuple(c + R @ np.array([.048, -.007, z])), tuple(c + R @ np.array([.058, 0, z + .003])), tuple(c + R @ np.array([.048, .007, z + .006]))], [.0017] * 3, wire, parent)

def surface_front(tree):
    def front(x, z, lift=.006):
        p = hit(tree, (x, -1.5, z), (0, 1, 0))
        return None if p is None else p + np.array([0, -lift, 0])
    return front

def ribbon(pts, m, parent, w=.0055):
    if len(pts) > 2: loft([[tuple(q + np.array([-w, 0, 0])), tuple(q + np.array([w, 0, 0]))] for q in pts], m, parent, sub=0, close=False)

def holiday_front(P, tv, jf, pose, parent):
    """A row of buttons."""
    rig = P.rig; H = P.b['top']; jt = bvh(tv, jf); neck = rig.at(pose, 'neck01'); R = pose[0][rig.ix['spine02']]
    bone = mat('button', rgb(232, 222, 190), .25, coat=.5)
    fwd = R @ np.array([0, -1.0, 0])
    for i in range(5):
        o = neck + R @ np.array([0, 0, -(.085 + .058 * i) * H])
        p = hit(jt, o + fwd * .8, -fwd)
        if p is not None: ball(*(p + fwd * .004), .0075, .0075, .0075, bone, parent)

def hoodie(P, tv, jf, pose, parent):
    """The hood lying on his back, two drawstrings and the pouch seam."""
    rig = P.rig; H = P.b['top']; neck = rig.at(pose, 'neck02'); R = pose[0][rig.ix['spine01']]
    col = P.b.get('top_col', (27, 27, 31)); front = surface_front(bvh(tv, jf))
    hood = mat('hood', rgb(*col), .9, bump=.4, scale=120, noise_amt=.08); cord = mat('cord', rgb(178, 176, 170), .8)
    at = lambda x, y, z: tuple(neck + R @ np.array([x, y, z]))
    tube([at(-.066, .006, -.05), at(-.042, .066, -.012), at(0, .08, -.028), at(.042, .066, -.012), at(.066, .006, -.05)], [.018, .03, .038, .03, .018], hood, parent)
    for k in (-1, 1):
        pts = [front(neck[0] + k * (.024 + .004 * i / 6), neck[2] - .04 - .019 * i, .007) for i in range(7)]
        pts = [tuple(q) for q in pts if q is not None]
        if len(pts) > 2: tube(pts, [.0028] * len(pts), cord, parent)
    seam = mat('seam', rgb(*[c * .6 for c in col]), .9); z = rig.at(pose, 'root')[2] + .05 * H
    for k in (-1, 1):
        pts = [front(neck[0] + k * x, z + dz, .002) for x, dz in ((.035, .055), (.06, .045), (.088, .005), (.092, -.03))]
        pts = [tuple(q) for q in pts if q is not None]
        if len(pts) > 2: tube(pts, [.0028] * len(pts), seam, parent)

def it_gear(P, tv, jf, pose, parent):
    """Hood and headphones when wearing a hoodie; always keycard on its reel and the laptop."""
    rig = P.rig; H = P.b['top']; neck = rig.at(pose, 'neck02'); R = pose[0][rig.ix['spine01']]
    tree = bvh(tv, jf); front = surface_front(tree)
    black = mat('plastic', rgb(20, 20, 23), .35, coat=.3); pad = mat('pad', rgb(34, 34, 38), .8, bump=.3, scale=80)
    metal = mat('metal', (.55, .57, .6), .3, 1)
    if P.b.get('outfit') == 'hoodie':
        at = lambda x, y, z: tuple(neck + R @ np.array([x, y, z]))
        w = .046 * H
        tube([at(-w, -.035, -.028), at(-w * 1.25, .012, -.006), at(0, .06, .004), at(w * 1.25, .012, -.006), at(w, -.035, -.028)], [.007] * 5, black, parent)
        for k in (-1, 1):
            c = neck + R @ np.array([k * w * 1.02, -.048, -.04])
            d = R @ unit(np.array([k * .5, -.75, .45]))
            cylinder(c - d * .014, c + d * .012, .027, black, parent); cylinder(c - d * .019, c - d * .012, .025, pad, parent)
            cylinder(c + d * .012, c + d * .0135, .013, metal, parent)
        hoodie(P, tv, jf, pose, parent)
    hem = rig.at(pose, 'root'); card = mat('card', rgb(226, 232, 240), .3, coat=.5); ink = mat('cardink', rgb(40, 90, 160), .5)
    top = front(-.055 * H, hem[2] + .035 * H, .008)
    if top is not None:
        cylinder(top, top + np.array([0, -.008, 0]), .016, black, parent)
        low = top + np.array([0, -.014, -.085])
        tube([tuple(top + np.array([0, -.006, 0])), tuple(low + np.array([0, 0, .034]))], [.0014] * 2, metal, parent)
        box(*low, .046, .004, .062, card, .003, parent); box(low[0], low[1] - .0027, low[2] + .018, .04, .001, .012, ink, 0, parent)
    if P.busy: return
    # the laptop, half shut, between his left arm and his ribs
    elbow = rig.at(pose, 'lowerarm01.L'); wrist = rig.at(pose, 'wrist.L')
    a = unit(wrist - elbow); up = unit(np.array([0, 0, 1.0]) - a * a[2]); side = np.cross(up, a)
    Rm = np.stack([side, a, up], 1); c = (elbow + wrist) / 2 + up * .102 + side * .004
    shell = mat('alu', (.32, .33, .35), .35, 1); screen = mat('screen', rgb(30, 60, 90), .15)
    block_(c - side * .007, (.009, .235, .165), shell, parent, Rm, .003)
    lid = rot(Vector(a), .12) @ Rm
    block_(c + side * .009, (.007, .235, .165), shell, parent, lid, .003)
    block_(c + side * .0045, (.002, .22, .15), screen, parent, lid, 0)
    block_(c + side * .0132, (.001, .035, .035), mat('sticker', rgb(230, 200, 60), .4), parent, lid, 0)

def can(P, pose, parent):
    c = grip(P, pose, 'R', .046, .038) + np.array([0, 0, .018])
    body_ = mat('can', rgb(24, 26, 30), .25, .8); lime = mat('lime', rgb(150, 230, 40), .25, .6); tin = mat('tin', (.7, .72, .74), .25, 1)
    cylinder(c - (0, 0, .06), c + (0, 0, .06), .030, body_, parent); cylinder(c - (0, 0, .018), c + (0, 0, .028), .0306, lime, parent)
    cylinder(c + (0, 0, .06), c + (0, 0, .066), .027, tin, parent)

def untidy(P, st, M, V, used, pose, parent):
    """Ponytail and wisps, an overgrown fringe, or what is left round the sides."""
    b = P.b; name = b['name']; rnd = random.Random(23); R = pose[0][P.rig.ix['head']]
    fwd = R @ np.array([0, -1.0, 0]); side = R @ np.array([1.0, 0, 0]); down = np.array([0, 0, -1.0]); up = R @ np.array([0, 0, 1.0])
    rest, v = M['body'], V['body']; e = M['eyes'].mean(0); strands = []
    head = P.rig.W[:, P.rig.tree('head')].sum(1) > .5
    col = rgb(*b['haircol'])
    jit = lambda k: np.array([rnd.uniform(-1, 1) for _ in range(3)]) * k
    if name == 'smell1':
        hv = V['hair']; back = -fwd
        knot = hv[np.argmax(hv @ unit(back + up * .25))] + back * .006
        for _ in range(900):
            q = knot + jit(.016); d = unit(back * .9 + jit(.3)); pts = [q]; L_ = rnd.uniform(.2, .28); ph = rnd.random() * 6.28
            for i in range(1, 15):
                t = i / 14; q = q + unit(d * (1 - t) ** 2 + down * (t + .15)) * L_ / 14
                pts.append(q + side * math.sin(t * 7 + ph) * .006 * t)
            strands.append(pts)
        chin, lip, ry_, ax = face_regions(P)
        for p, n, a in surface(P, v, chin * (ry_ < -.3) * (ax < .45), used, 650, rnd):
            L_ = rnd.uniform(.015, .055); d0 = unit(n * .7 + down * .6); ph = rnd.random() * 6.28
            strands.append([p + unit(d0 * (1 - t) + down * t) * L_ * t + side * math.sin(t * 12 + ph) * .004 * t for t in (j / 14 for j in range(15))])
    if name == 'smell2':  # a fringe down into the eyes
        m = head & (rest[:, 2] > e[2] + .055) & (rest[:, 2] < e[2] + .11) & (rest[:, 1] < e[1] + .045)
        for p, n, a in surface(P, v, m.astype(float), used, 900, rnd):
            L_ = rnd.uniform(.045, .085); d0 = unit(n * .9 + fwd * .5 + jit(.2)); q = p; pts = [q]; ph = rnd.random() * 6.28
            for i in range(1, 15):
                t = i / 14; q = q + unit(d0 * (1 - t) ** 1.5 + down * t * 1.4) * L_ / 14
                pts.append(q + side * math.sin(t * 8 + ph) * .002)
            strands.append(pts)
    if name == 'smell3':  # frizz round the sides and back, nothing on top
        m = head & (rest[:, 2] > e[2] - .045) & (rest[:, 2] < e[2] + .055) & (rest[:, 1] > e[1] + .07)
        for p, n, a in surface(P, v, m.astype(float), used, 2600, rnd):
            L_ = rnd.uniform(.014, .034); d = unit(n + jit(.7)); e1 = unit(np.cross(d, up)); e2 = np.cross(d, e1); ph = rnd.random() * 6.28
            strands.append([p + d * L_ * t + (e1 * math.cos(ph + t * 11) + e2 * math.sin(ph + t * 11)) * .0045 * t for t in (j / 14 for j in range(15))])
    strands_object('untidy', strands, .00024, col, parent, .5, .3)

def pencil(P, v, used, parent):
    """A thin, neat moustache drawn along the top of the upper lip."""
    co = P.rest_raw; mouth = co[P.proxies['teeth'].refs[:, 0]].mean(0); n = body_normals(P, v)
    y = co[used, 1] - mouth[1]; x = co[used, 0]; front = co[used, 2] - mouth[2]
    ink = mat('pencil', rgb(34, 24, 18), .7)
    for k in (-1, 1):
        pts = []
        for i in range(6):
            u = i / 5; want = .014 + .25 * u
            near = used[(np.abs(x * k - want) < .028) & (np.abs(y - (.135 - .045 * u * u)) < .035) & (front > -.25)]
            if len(near):
                j = near[np.argmax(co[near, 2])]; pts.append(tuple(v[j] + n[j] * .0028))
        if len(pts) > 2: tube(pts, [.0036 * (1 - .7 * i / len(pts)) for i in range(len(pts))], ink, parent)

def extras(P, st, M, V, tv, jacket, trousers, kept, used, pose, parent, extra):
    b = P.b; suit = P.proxies['suit']; name = b['name']; P.busy = bool(st.get('urinal'))
    jf = suit.fv[jacket[suit.fv[:, 0]] & kept]
    if name == 'beard':
        facial_hair(P, st, V, used, pose, parent, bvh(tv, jf))
        bushy_brows(P, V, pose, parent); shin_hair(P, V, used, M['body'], extra, parent)
        sandals(P, M['body'], used, pose, parent); holiday_front(P, tv, jf, pose, parent)
    if name == 'caretaker': facial_hair(P, st, V, used, pose, parent, bvh(tv, jf))
    if name == 'idead': pencil(P, V['body'], used, parent)
    if name == 'colleague':
        if not st.get('urinal'): mug(P, pose, parent)
        sleeve_rolls(P, pose, M, parent)
    if name == 'caretaker' and not P.busy: mop(P, st, pose, parent)
    if name == 'idead':
        if not st.get('urinal'): notebook(P, pose, parent)
        sleeve_rolls(P, pose, M, parent)
    if b.get('watch'): watch(P, V, M, pose, parent)
    if b.get('slides'): slides(P, M['body'], used, pose, parent)
    if b.get('crocs'): crocs(P, M['body'], used, pose, parent)
    if b.get('collar'): collar_trim(P, tv, jacket, parent)
    if name == 'itman': it_gear(P, tv, jf, pose, parent)
    if name.startswith('smell'): untidy(P, st, M, V, used, pose, parent)
    if name == 'smell1': sandals(P, M['body'], used, pose, parent)
    if name == 'smell2':
        if not P.busy: can(P, pose, parent)
        hoodie(P, tv, jf, pose, parent)
    if name == 'smell3':
        sandals(P, M['body'], used, pose, parent)
    if name == 'smell3' and not P.busy:
        notebook(P, pose, parent)
        a = grip(P, pose, 'R', .06, .012)
        cylinder(a - (0, 0, .045), a + (0, 0, .07), .0055, mat('pen', rgb(30, 90, 190), .3, coat=.5), parent)

def sleeve_rolls(P, pose, M, parent):
    rig = P.rig; R, T = pose
    cloth = mat('roll', rgb(*P.b.get('roll', (158, 188, 224))), .8, noise_amt=.06, scale=200, bump=.2)
    for s_ in 'LR':
        i = rig.ix[f'lowerarm01.{s_}']
        t, axis = arm_param(rig, M['suit'], s_, 'lowerarm01', 'wrist')
        cw = P.pw['suit'][:, rig.tree(f'lowerarm01.{s_}')].sum(1)
        ring = M['suit'][(cw > .5) & (np.abs(t - .2) < .06)]
        if len(ring) < 4: continue
        c = ring.mean(0); a = unit(axis); r = np.median(np.linalg.norm(np.cross(ring - c, a), axis=1))
        e1 = unit(np.cross(a, [0, 1.0, 0])); e2 = np.cross(a, e1)
        for off, thick in ((-.008, .0085), (.006, .0075)):
            pts = [R[i] @ (c + a * off + (e1 * math.cos(j / 12 * 6.283) + e2 * math.sin(j / 12 * 6.283)) * r * .98) + T[i] for j in range(13)]
            tube([tuple(q) for q in pts], [thick] * 13, cloth, parent)

# ------------------------------------------------------------------ studio, frames, command line
parent_head = np.eye(3)

def studio():
    s = bpy.context.scene
    bg = s.world.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (.7, .7, .72, 1); bg.inputs[1].default_value = .32
    s.cycles.transparent_max_bounces = 48; s.cycles.seed = 3
    def aim(pos, sx, sy, power, col=(1, 1, 1), at=(0, 0, 1.0)):
        r = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        light(*pos, sx, sy, power, col, r)
    aim((-1.5, -1.9, 2.55), .9, .9, 46, (1, .96, .92))        # key, upper front-left
    aim((1.9, -1.8, 1.35), 1.4, 1.4, 13, (.90, .94, 1))       # fill
    aim((1.2, 1.3, 2.2), .5, 1.2, 40, (1, .97, .93))          # rim, behind right
    aim((-1.4, 1.2, 1.8), .5, 1.0, 20, (.92, .95, 1))
    light(0, -.6, 2.75, 2.4, .8, 12, (1, .97, .94))           # the ceiling lamps

def render(P, path, st, angle, window, ppm, samples):
    global parent_head
    reset(int(os.environ.get('SPP', samples)), int(os.environ.get('THREADS', '1'))); studio()
    parent = empty(0, 0, 0, 1, angle)
    parent_head = rz(st.get('head', 0))
    info = build(P, st, parent)
    tmp = f'{path}.{os.getpid()}.png'
    shoot(tmp, *window, ppm); os.replace(tmp, path)
    return info

CHEAT = .36
def turn_angle(i, n=9): return -(math.pi / 2 - CHEAT) + (math.pi - 2 * CHEAT) * i / (n - 1)
def turn_state(i, n=9):
    """Head and eyes run ahead of the body."""
    lead = math.sin(math.pi * i / (n - 1))
    if i == 0: return dict(head=0.0)
    up = lambda a: max(0.0, 1 - abs(i - a) / 1.5) * .022
    return dict(head=.62 * lead, eyes=.16 * lead, chest=.12 * lead, steps=(up(2.5), up(5.5)))
# side on at the urinal, turned a little to the wall; the head comes round to the neighbour
URINAL_ANGLE = -(math.pi / 2 + .28)
URINAL = [dict(head=0), dict(head=.45, eyes=.15), dict(head=.9, eyes=.25), dict(head=1.0, eyes=.2, face=dict(jaw=.35)), dict(head=1.0, eyes=.2, face=dict(jaw=.7, oh=.6)), dict(head=1.0, eyes=.2, face=dict(jaw=.2, ee=1))]
SMIRK = dict(smirk=1, smile=.15, brow=.5, doubt=.9, look=.38, jaw=0, ee=0, lid=.12)
SLY = dict(smile=.02, brow=.24, doubt=.45, lid=-.04, units={'mouth-protusion': .58, 'mouth-pursing': .32})
TALK = [dict(), dict(jaw=.25), dict(jaw=1.0), dict(jaw=.6, oh=1), dict(jaw=.22, ee=1), dict(blink=1), dict(brow=.9, doubt=0)]
# the colleagues' talking loop: mouth, how far the free hand lifts, a little nod
CHATTER = [({}, 0, 0), (dict(jaw=.3), .3, .02), (dict(jaw=.9), .8, .05), (dict(jaw=.45, oh=1), 1, .02), (dict(jaw=.15, ee=.8), .7, 0),
           (dict(jaw=.65), .4, -.03), (dict(jaw=.2, blink=1), .2, 0), (dict(jaw=.45, ee=.4), .1, .02)]
NOD = [0, .14, .30, .22, .08, 0]
# the IT man: staring (breathing, one rare blink) and barely opening his mouth
STARE = [dict(breathe=math.sin(i / 8 * 2 * math.pi) * .5 + .5, face=dict(blink=1) if i == 5 else {}) for i in range(8)]
MUMBLE = [dict(face=dict(jaw=j)) for j in (0, .14, .06, .2, .04, .1)]

SHEET_PPM = 232        # the tallest of them stands about 420 px high
SHEET_BYTES = 230_000  # loaded on demand, one file per person

def sheet_frames(n):
    """name, state, angle for every picture the game needs of person n."""
    side, quarter = math.pi / 2, .8
    out = [(f'walk-{i:02d}', dict(phase=i / 12, sway=.012 * math.sin(4 * math.pi * (i / 12 - .15))), side) for i in range(12)]
    for i, (angle, head) in enumerate(((side, 0), (math.pi / 4, -.45), (0, -.55), (-math.pi / 4, -.45), (-side, 0))):
        out.append((f'turn-{i}', dict(head=head, eyes=head * .25), angle))
    for tag, f in (('rest', {}), ('small', dict(jaw=.25)), ('ah', dict(jaw=1.0)), ('oh', dict(jaw=.6, oh=1)), ('blink', dict(blink=1))):
        out.append((f'talk-{tag}', dict(face=f), quarter))
    for tag, st in (('wall', {}), ('half', dict(head=.6, eyes=.2)), ('look', dict(head=1.2, chest=.2, eyes=.2))):
        out.append((f'urinal-{tag}', dict(st, urinal=True), URINAL_ANGLE))
    if n in (2, 4, 6): out.append(('smirk', dict(face=SLY if n == 2 else SMIRK), quarter))
    if n == 5: out += [(f'mop-{i}', dict(mop=i / 4, slump=.25), quarter) for i in range(4)]
    if n == 6:
        out.append(('idea', dict(eureka=1.1, nod=-.08, face=dict(brow=1.25, jaw=.6, lid=-.36)), quarter))
        out.append(('dejected', dict(slump=1.0, face=dict(smile=-.85, brow=.05, jaw=0, ee=0, lid=.17, units={'mouth-depression': .5})), quarter))
    if n == 7: out += [('stare', {}, quarter), ('stare-blink', dict(face=dict(blink=1)), quarter)]
    if 8 <= n <= 10:
        out += [('stare-0', dict(stare=1), side - CHEAT), ('stare-1', dict(stare=1, nod=.13), side - CHEAT),
                ('armpit', dict(scratch=1.0, head=.15), side - CHEAT)]
    if n == 11:  # he talks with his eyes half open, sleeps at the wall and jolts awake to ask about the deadline
        wide = dict(blink=0, lid=-.4, brow=1.5, smile=.1, units={'eye-left-opened-up': 1.0, 'eye-right-opened-up': 1.0})
        def doze(name, st):
            if name.startswith('talk-') and name != 'talk-blink': return dict(st, face=dict(st['face'], blink=.45))
            if name in ('urinal-wall', 'urinal-half'): return dict(st, nod=.2)
            if name == 'urinal-look': return dict(st, nod=-.2, face=dict(wide, jaw=.1))
            return st
        out = [(name, doze(name, st), angle) for name, st, angle in out]
        out.append(('awake', dict(nod=-.27, face=dict(wide, jaw=.75, oh=.5)), quarter))
    if n in (12, 13): out.append(('thumb', dict(thumb=1, face=dict(jaw=.3)), quarter))
    if n == 15:
        out += [('hood', dict(hood=1.0), quarter), ('hiss', dict(hood=1.0, gape=1.0, tongue=1.0), quarter),
                ('tongue', dict(tongue=1.0), quarter), ('back', dict(head=2.3, chest=.3, eyes=.2), math.pi - .7)]
    if n == 14: out.append(('idea', dict(eureka=1.1, nod=-.08, face=dict(brow=1.1, jaw=.6, lid=-.34)), quarter))
    return out

def bleed(rgba):
    """Carry the edge colours out under the clear pixels, so no scaling can bring in a fringe."""
    a = np.array(rgba, float); col = a[..., :3]; have = a[..., 3] > 8
    for _ in range(6):
        acc = np.zeros_like(col); cnt = np.zeros(have.shape)
        for ax, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            acc += np.roll(col * have[..., None], step, ax); cnt += np.roll(have, step, ax)
        new = ~have & (cnt > 0); col[new] = acc[new] / cnt[new, None]; have |= new
    col[~have] = 0
    return Image.fromarray(a.round().astype(np.uint8), 'RGBA')

def cut_off(path):
    """Whether the picture runs out through its bottom edge."""
    a = Image.open(path).getchannel('A')
    return a.crop((0, a.height - 1, a.width, a.height)).getextrema()[1] >= 6

def sheet(P, n, target, frames):
    """Render every frame, cut each to its outline and pack them into man-n.webp with its atlas."""
    x0, x1, z0, z1 = -.85, .85, -.14, P.b['top'] + .5  # a near foot shows below the floor point
    cut = []
    for name, st, angle in sheet_frames(n):
        path = f'{frames}/{n}-{name}.png'
        if not os.path.exists(path) or cut_off(path):
            part = f'{frames}/{n}-{name}.part.png'  # a run cut short leaves no half picture behind
            render(P, part, st, angle, (x0, x1, z0, z1), SHEET_PPM, int(os.environ.get('SPP', 40)))
            os.replace(part, path)
            print('DONE', n, name, flush=True)
        im = Image.open(path).convert('RGBA')
        a = np.array(im); a[a[..., 3] < 6] = 0; im = Image.fromarray(a, 'RGBA')
        l, t, r, b = im.getbbox()
        ax, ay = -x0 * im.width / (x1 - x0), z1 * im.width / (x1 - x0)  # where the floor point under him lands
        cut.append((name, im.crop((l, t, r, b)), round(ax - l), round(ay - t)))
    order = sorted(cut, key=lambda c: -c[1].height)
    best = None
    for width in range(640, 2049, 64):  # shelves, tallest first; keep the width that wastes least
        x = y = row = 0; spots = {}
        for name, im, _, _ in order:
            if x + im.width > width: x, y, row = 0, y + row + 2, 0
            spots[name] = (x, y); x += im.width + 2; row = max(row, im.height)
        if best is None or width * (y + row) < best[0]: best = (width * (y + row), width, y + row, spots)
    _, W, H, spots = best
    atlas = Image.new('RGBA', (W, H))
    for name, im, _, _ in cut: atlas.paste(im, spots[name])
    atlas = bleed(atlas)
    for q in range(90, 20, -4):
        atlas.save(f'{target}/man-{n}.webp', 'WEBP', quality=q, alpha_quality=90, method=6, exact=True)
        if os.path.getsize(f'{target}/man-{n}.webp') <= SHEET_BYTES: break
    info = dict(person=n, name=P.b['name'], ppm=SHEET_PPM, size=[W, H], walk=dict(frames=12, stride=round(stride_of(P), 4)),
                frames=[dict(name=name, x=spots[name][0], y=spots[name][1], w=im.width, h=im.height, ax=ax, ay=ay) for name, im, ax, ay in cut])
    with open(f'{target}/man-{n}.json', 'w') as f: json.dump(info, f, separators=(',', ':'))
    print('SHEET', n, W, H, os.path.getsize(f'{target}/man-{n}.webp'), 'bytes, quality', q, flush=True)

def main(argv):
    global DATA, OUT
    DATA, OUT, n, what = argv[0], os.path.abspath(argv[1]), int(argv[2]), argv[3]
    target = OUT
    if what == 'peek':
        os.makedirs(OUT, exist_ok=True); tmp = f'{tempfile.mkdtemp()}/peek.png'
        peek(tmp, 420 * float(os.environ.get('SCALE', 1)))
        im = Image.open(tmp).convert('RGBA'); a = np.array(im); a[a[..., 3] < 6] = 0; im = Image.fromarray(a, 'RGBA')
        l, t, r, b = im.getbbox(); im = im.crop((0, t, r, b))
        for q in range(90, 30, -5):
            im.save(f'{OUT}/snake-peek.webp', 'WEBP', quality=q, alpha_quality=80, method=6)
            if os.path.getsize(f'{OUT}/snake-peek.webp') <= 70 * 1024: break
        print('PEEK', im.size, os.path.getsize(f'{OUT}/snake-peek.webp'), flush=True); return
    if what == 'sheet':  # the working pictures stay out of the target folder
        OUT = os.environ.get('FRAMES') or tempfile.mkdtemp(prefix='people-')
    os.makedirs(f'{OUT}/tex', exist_ok=True)
    P = Person(n); name = P.b['name']; H = P.b['top']
    if what == 'sheet': return sheet(P, n, target, OUT)
    win = WINDOW[n]
    ppm = float(os.environ.get('PPM', 300)) * float(os.environ.get('SCALE', 1))
    jobs = []  # file, state, angle, window, px per metre, samples
    if what == 'stills':
        big = float(os.environ.get('PPM', 900))
        head_z = H - .16 * (1 if n < 2 else 1.02) - (.075 if n == 3 else 0) - (.02 if n == 8 else 0)
        for tag, angle in (('three', .62), ('left', -math.pi / 2), ('right', math.pi / 2), ('front', 0.0)):
            jobs.append((f'{name}-{tag}', {}, angle, win, big, 32))
        r = {0: .19, 1: .19, 3: .25}.get(n, .22)
        close = (-r, r, head_z - r + .01, head_z + r + .01 + (.03 if n in (2, 6) else 0)); near = float(os.environ.get('PPM', 2500))
        jobs.append((f'{name}-face', {}, .42, close, near, 16))
        if n == 2: jobs.append((f'{name}-face-sly', dict(face=SLY), .25, close, near, 16))
        if n in (4, 6): jobs.append((f'{name}-face-smirk', dict(face=SMIRK), .42, close, near, 16))
    elif what == 'turn':
        jobs = [(f'{name}-turn-{i:02d}', turn_state(i), turn_angle(i), win, ppm, 48) for i in range(9)]
    elif what == 'urinal' and n in (2, 4, 6):
        jobs = [(f'{name}-urinal-{i:02d}', dict(st, urinal=True), URINAL_ANGLE, win, ppm, 48) for i, st in enumerate(URINAL)]
    elif what == 'smirk' and n in (4, 6):
        jobs = [(f'{name}-smirk-{i:02d}', dict(face={k: v * q for k, v in SMIRK.items()}, urinal=True, head=.9), URINAL_ANGLE, win, ppm, 48) for i, q in enumerate((.35, .7, 1.0))]
    elif what == 'walk':
        jobs = [(f'{name}-walk-{i:02d}', dict(phase=i / 16, sway=.012 * math.sin(4 * math.pi * (i / 16 - .15))), math.pi / 2 - CHEAT, win, ppm, 48) for i in range(16)]
    elif what == 'talk':
        if 7 <= n <= 10: loop = MUMBLE
        elif n < 4: loop = [dict(face=f, sway=.006 * math.sin(i * .9)) for i, f in enumerate(TALK)]
        else: loop = [dict(face=dict(f), g=g, nod=d) for f, g, d in CHATTER]
        jobs = [(f'{name}-talk-{i:02d}', st, math.pi / 2 - CHEAT, win, ppm, 48) for i, st in enumerate(loop)]
    elif what == 'stare' and 8 <= n <= 10:  # a slow nod, one rare blink
        jobs = [(f'{name}-stare-{i:02d}', dict(stare=1, nod=.13 * math.sin(math.pi * i / 7) ** 2, face=dict(blink=1) if i == 6 else {}), math.pi / 2 - CHEAT, win, ppm, 48) for i in range(8)]
    elif what == 'armpit' and 8 <= n <= 10:
        jobs = [(f'{name}-armpit-{i:02d}', dict(scratch=k, head=.15 * k), math.pi / 2 - CHEAT, win, ppm, 48) for i, k in enumerate((.35, .75, 1.0, .93))]
    elif what == 'stare' and n == 7:
        jobs = [(f'{name}-stare-{i:02d}', st, math.pi / 2 - CHEAT, win, ppm, 48) for i, st in enumerate(STARE)]
    elif what == 'nod' and n in (4, 5, 6):
        jobs = [(f'{name}-nod-{i:02d}', dict(nod=v, face=dict(smile=1.0, blink=.6 * (i == 2))), math.pi / 2 - CHEAT, win, ppm, 48) for i, v in enumerate(NOD)]
    elif what == 'eureka' and n == 6:  # frame 0 is the talking stance, so it blends with the loop
        jobs = [(f'{name}-eureka-{i:02d}', dict(eureka=k, nod=-.08 * k, face=dict(brow=.55 + .7 * k, jaw=.22 + .5 * k, lid=-.28 - .08 * k)), math.pi / 2 - CHEAT, win, ppm, 48)
                for i, k in enumerate((0, .45, 1.1, 1.0))]
    elif what == 'crest' and n == 6:
        jobs = [(f'{name}-crest-{i:02d}', dict(slump=k, face=dict(smile=1.25 - 2.1 * k, brow=.55 - .5 * k, jaw=.22 * (1 - k), ee=0, lid=-.28 + .45 * k, units={'mouth-corner-puller': .9 * (1 - k), 'mouth-part-later': .7 * (1 - k), 'mouth-depression': .5 * k})), math.pi / 2 - CHEAT, win, ppm, 48)
                for i, k in enumerate((0, .4, .8, 1.0))]
    else: raise SystemExit(__doc__)
    a, z = (int(argv[4]), int(argv[5])) if len(argv) > 5 else (0, len(jobs) - 1)
    only = os.environ.get('ONLY')
    import time
    for i, (tag, st, angle, window, px, spp) in enumerate(jobs):
        if i < a or i > z or (only and tag.split('-', 1)[1] not in only.split(',')): continue
        if os.environ.get('GLOW'): tag += '-glow'
        t0 = time.time()
        info = render(P, f'{OUT}/{tag}.png', st, angle, window, px, spp)
        print('DONE', tag, round(time.time() - t0, 1), 's', flush=True)
        if what == 'walk':
            print('GAIT', i, 'knee', round(info['L']['knee_deg']), 'hip', round(info['L']['hip_deg']), 'lift', round(info['move'][2], 3), flush=True)
    if what == 'walk':
        print('STRIDE', round(stride_of(P), 3), 'm per cycle; on screen at this angle', round(stride_of(P) * math.cos(CHEAT), 3))

if __name__ == '__main__':
    main(sys.argv[1:])
