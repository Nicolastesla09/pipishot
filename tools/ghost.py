"""Render the woman of the horror stages (art/scenes/ghost-*.webp) from MakeHuman data with `bpy` / Cycles.

    python tools/ghost.py D OUT [far near lunge lunge2 lunge3] [--raw DIR]

D is MakeHuman's `data` folder (see tools/people.py, whose helpers this reuses). She is our own design:
a drowned adult woman in a long torn pale dress, long wet black hair, one staring eye.
Writes OUT/ghost-<name>.webp. Environment: SPP (samples), THREADS, SCALE (picture size, default 1).
--raw DIR also keeps the untouched renders.
"""
import sys, os, math, random, types
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import people
from people import (Base, Rig, Proxy, swap, skin_pts, unit, rx, ry, rz, rot, mesh, arms_one, free_arm, bvh)
from blender_kit import reset, D, bpy, Vector
from mathutils import Matrix, noise

FEMALE = dict(mix=dict(asian=.7, caucasian=.3), weight=-.75, muscle=-.55, height=.35, years=31,
              detail={'head/head-oval': .7, 'cheek/l-cheek-volume-decr': .8, 'cheek/r-cheek-volume-decr': .8,
                      'cheek/l-cheek-bones-incr': .5, 'cheek/r-cheek-bones-incr': .5, 'chin/chin-height-incr': .4,
                      'neck/neck-scale-vert-incr': .8, 'neck/neck-scale-horiz-decr': .5,
                      'eyes/l-eye-scale-incr': .6, 'eyes/r-eye-scale-incr': .6, 'nose/nose-scale-horiz-decr': .2})
TALL = 1.72  # metres, to the crown


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the body
class Woman:
    def __init__(self):
        self.base = base = Base()
        f = FEMALE
        co = base.co.copy(); have = {k[8:-6] for k in base.targets.files if k.endswith('.index')}
        def add(name, w):
            if w > 1e-4 and name in have: co[:] += w * base.delta(name)
        old = min(1, max(0, (f['years'] - 25) / 65.0))
        tri = lambda v, lo, mid, hi: {lo: max(0, -v), mid: 1 - abs(v), hi: max(0, v)}
        for a, wa in {'young': 1 - old, 'old': old}.items():
            for e, we in f['mix'].items(): add(f'macrodetails/{e}-female-{a}', wa * we)
            for m, wm in tri(f['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle').items():
                for g, wg in tri(f['weight'], 'minweight', 'averageweight', 'maxweight').items():
                    w = wa * wm * wg
                    add(f'macrodetails/universal-female-{a}-{m}-{g}', w)
                    add(f'macrodetails/height/female-{a}-{m}-{g}-maxheight', w * f['height'])
        for name, w in f['detail'].items():
            if name not in have: raise KeyError(name)
            add(name, w)
        self.raw = co
        self.proxies = dict(eyes=Proxy('eyes', 'high-poly'), brows=Proxy('eyebrows', 'eyebrow010') if os.path.isdir(f'{people.DATA}/eyebrows/eyebrow010') else Proxy('eyebrows', 'eyebrow001'),
                            lashes=Proxy('eyelashes', 'eyelashes01'), teeth=Proxy('teeth', 'teeth_base'))
        self.b = dict(top=TALL)

    def build(self, st):
        """st: the pose. Returns everything in posed metres."""
        base = self.base; raw = self.raw.copy()
        def t(name, w):
            if w: raw[:] += w * base.delta(name)
        jaw = st.get('jaw', 0)
        t('mouth/mouth-angles-down', st.get('frown', .5))
        t('mouth/mouth-scale-horiz-incr', st.get('wide', 0))
        t('mouth/mouth-upperlip-volume-decr', .5); t('mouth/mouth-lowerlip-volume-decr', .4)
        t('eyebrows/eyebrows-trans-up', st.get('brow', .1))
        rig = Rig(swap(raw), len(raw))
        co = swap(raw); eyes0 = swap(self.proxies['eyes'].fit(raw))
        rest = co.copy()
        ec = {1: eyes0[eyes0[:, 0] > 0].mean(0), -1: eyes0[eyes0[:, 0] < 0].mean(0)}
        mouth = swap(self.proxies['teeth'].fit(raw)).mean(0)
        neck = rig.head[rig.ix['neck01']]
        # which of the head is inside the mouth: points that cannot see out to the front
        body_faces = base.fv[base.body]
        tree = bvh(co, body_faces)
        inside = np.zeros(len(co))
        near = np.where((np.linalg.norm((co - mouth) * (1, .8, 1.3), axis=1) < .55) & (co[:, 1] > mouth[1] - .6))[0]
        for i in near:
            dirs = [(0, -1, 0), (.3, -1, .1), (-.3, -1, .1), (0, -1, -.25)]
            if all(tree.ray_cast(Vector(co[i] + np.array(d) * .012), Vector(d).normalized(), 3)[0] is not None for d in dirs):
                inside[i] = 1
        self.inside = inside
        # eyelids wide
        lid = st.get('lid', -.45)
        eye_ref = {}
        for s_, sg in (('L', 1), ('R', -1)):
            c = ec[sg]
            for bone, ang in ((f'orbicularis03.{s_}', lid * .55), (f'orbicularis04.{s_}', -lid * .18)):
                w = rig.W[:, rig.ix[bone]]; sel = w > 0
                turned = (co[sel] - c) @ rx(ang).T + c
                co[sel] += w[sel, None] * (turned - co[sel])
        # sunken sockets (the rim goes back, the eyeball with it)
        sock = np.zeros(len(co))
        for sg in (1, -1):
            d = np.linalg.norm((rest - ec[sg]) * (1, .5, 1.15), axis=1)
            ring = np.exp(-((d - .24) / .13) ** 2) * (rest[:, 1] < ec[sg][1] + .2)
            co[:, 1] += .045 * ring
            sock = np.maximum(sock, np.exp(-(d / .40) ** 4))
        # hollow cheeks
        for sg in (1, -1):
            c = np.array([sg * .42, mouth[1] + .25, mouth[2] + .12])
            d = np.linalg.norm(rest - c, axis=1)
            co[:, 1] += .075 * np.exp(-(d / .2) ** 2); co[:, 0] -= sg * .045 * np.exp(-(d / .22) ** 2)
        # the jaw, further than a jaw goes
        head_w = np.clip(rig.W[:, rig.tree('head')].sum(1), 0, 1)
        jw = np.clip(rig.W[:, rig.tree('jaw')].sum(1), 0, 1)
        if jaw:
            h = rig.head[rig.ix['jaw']].copy()
            a = st.get('hinge', .42) * jaw
            turned = (co - h) @ rx(a).T + h
            sel = jw > 0
            co[sel] += jw[sel, None] * (turned[sel] - co[sel])
            # ... and the chin and cheeks dragged long after it
            low = ramp(mouth[2] - rest[:, 2], -.02, .5) * ramp(neck[2] + .9 - rest[:, 2], 1.2, .2) * head_w
            front = ramp(mouth[1] + 1.0 - rest[:, 1], 0, .6)
            drop = st.get('drop', .40) * jaw * jw * front
            co[:, 2] -= drop
            x = rest[:, 0]
            # the mouth narrows to a long hole instead of a grin
            lips = np.exp(-(((rest[:, 2] - mouth[2] + .1) / .5) ** 2)) * np.exp(-((rest[:, 0] / .55) ** 2)) * front * head_w
            co[:, 0] -= x * .10 * lips * min(jaw, 1.6)
        # ------------------------------------------ arms and fingers a little too long
        stretch = {'upperarm': 1.10, 'lowerarm': 1.22, 'wrist': 1.06, 'finger': st.get('fingers', 1.55)}
        n = len(rig.names); off = np.zeros((n, 3)); grow = np.zeros((n, 3))
        for i, name in enumerate(rig.names):  # parents come first
            p = rig.parent[i]
            if p >= 0:
                k = next((v for key, v in stretch.items() if rig.names[p].startswith(key)), 1)
                pa = rig.tail[p] - rig.head[p]
                along = np.clip(np.dot(rig.head[i] - rig.head[p], pa) / max(np.dot(pa, pa), 1e-9), 0, 1.3)
                off[i] = off[p] + (k - 1) * along * pa
            k = next((v for key, v in stretch.items() if name.startswith(key)), 1)
            grow[i] = (k - 1) * (rig.tail[i] - rig.head[i])
        move = np.zeros_like(co)
        for i in np.where(rig.W.any(0))[0]:
            sel = rig.W[:, i] > 0
            a = rig.tail[i] - rig.head[i]
            tpar = np.clip(((co[sel] - rig.head[i]) @ a) / max(np.dot(a, a), 1e-9), 0, 1.25)
            move[sel] += rig.W[sel, i:i + 1] * (off[i] + tpar[:, None] * grow[i])
        co = co + move
        rig.tail = rig.tail + off + grow; rig.head = rig.head + off
        # ------------------------------------------ to metres, soles on 0
        bv = np.unique(body_faces)
        floor = co[bv, 2].min(); s = TALL / (co[bv, 2].max() - floor)
        place = lambda v: (v - np.array([0, 0, floor])) * s
        co = place(co); rig.head = place(rig.head); rig.tail = place(rig.tail)
        self.rig, self.s = rig, s
        prox = {}
        eyes = eyes0.copy(); eyes[:, 1] += .045
        prox['eyes'] = place(eyes)
        for k in ('brows', 'lashes', 'teeth'):
            v = swap(self.proxies[k].fit(raw))
            if k == 'lashes':
                for sg in (1, -1):
                    d = np.linalg.norm((v - ec[sg]) * (1, .5, 1.15), axis=1)
                    v[:, 1] += .045 * np.exp(-((d - .24) / .13) ** 2)
            prox[k] = place(v)
        pw = {k: self.proxies[k].bind(rig.W) for k in prox}
        # ------------------------------------------ the pose
        local, world = {}, {}
        for b_, (ax, ay, az) in st.get('bones', {}).items():
            local[b_] = rz(math.radians(az)) @ ry(math.radians(ay)) @ rx(math.radians(ax))
        pose0 = rig.pose(local, world)
        P = types.SimpleNamespace(rig=rig, b=dict(top=TALL))
        anchor = rig.at(pose0, 'spine01'); turn_ = pose0[0][rig.ix['spine01']]
        for s_, spec in st.get('arms', {}).items():
            free_arm(P, local, world, pose0, s_, spec, anchor, turn_)
        pose = rig.pose(local, world)
        out = dict(body=skin_pts(co, rig.W, pose))
        for k in prox: out[k] = skin_pts(prox[k], pw[k], pose)
        out.update(pose=pose, sock=sock, inside=inside, head_w=head_w,
                   mouthc=place(mouth), rest=place(swap(raw)))
        self.ec = {sg: place(ec[sg]) for sg in ec}
        return out


# ------------------------------------------------------------------ materials
def nodes(name):
    m = D.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    def mix(fac, a, b, kind='MIX'):
        x = nt.nodes.new('ShaderNodeMixRGB'); x.blend_type = kind
        for i, v in enumerate((fac, a, b)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            elif isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: nt.links.new(v, x.inputs[i])
        return x.outputs[0]
    def mth(op, a, b=0.0):
        x = nt.nodes.new('ShaderNodeMath'); x.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: nt.links.new(v, x.inputs[i])
        return x.outputs[0]
    def attr(n, out='Fac'):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = n; return a.outputs[out]
    def noise_(scale, detail=4, vec=None, dist=0.0):
        t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail
        t.inputs['Distortion'].default_value = dist
        nt.links.new(vec or pos, t.inputs['Vector']); return t.outputs[0]
    def step(v, a, b, lo=0.0, hi=1.0):
        r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
        nt.links.new(v, r.inputs[0]); r.inputs[1].default_value = a; r.inputs[2].default_value = b
        r.inputs[3].default_value = lo; r.inputs[4].default_value = hi; return r.outputs[0]
    pos = nt.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    return types.SimpleNamespace(m=m, nt=nt, p=p, mix=mix, mth=mth, attr=attr, noise=noise_, step=step, L=nt.links.new, pos=pos)


def skin_material():
    n = nodes('skin'); p = n.p
    img = n.nt.nodes.new('ShaderNodeTexImage')
    img.image = D.images.load(f'{people.DATA}/skins/textures/young_lightskinned_female_diffuse.png', check_existing=True)
    hsv = n.nt.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = .18; hsv.inputs['Value'].default_value = .93
    n.L(img.outputs['Color'], hsv.inputs['Color'])
    col = n.mix(1.0, hsv.outputs[0], (.80, .93, 1.0), 'MULTIPLY')
    # drowned: blue-grey patches and livid blotches
    col = n.mix(n.step(n.noise(11, 5), .45, .68, 0, .8), col, (.13, .19, .25))
    col = n.mix(n.step(n.noise(26, 4), .55, .72, 0, .55), col, (.16, .11, .17))
    # veins: thin ridges of a warped noise, two sizes, only where `vein` says
    veins = n.mth('ADD', n.step(n.mth('ABSOLUTE', n.mth('SUBTRACT', n.noise(19, 2, dist=.6), .5)), .0, .022, 1, 0),
                  n.step(n.mth('ABSOLUTE', n.mth('SUBTRACT', n.noise(47, 2, dist=.5), .5)), .0, .018, .7, 0))
    veins = n.mth('MULTIPLY', n.mth('MINIMUM', veins, 1.0), n.step(n.noise(14, 2), .38, .62))
    col = n.mix(n.mth('MULTIPLY', veins, n.attr('vein')), col, (.035, .055, .10))
    col = n.mix(n.step(n.noise(75, 5), .45, .65, 0, .5), col, (.10, .12, .14))
    col = n.mix(n.attr('sock'), col, (.010, .006, .010))
    col = n.mix(n.attr('lips'), col, (.05, .025, .05))
    col = n.mix(n.attr('scalp'), col, (.004, .004, .005))
    col = n.mix(n.attr('inside'), col, (0, 0, 0))
    n.L(col, p.inputs['Base Color'])
    wet = n.step(n.noise(34, 4), .42, .62, .22, .55)
    n.L(n.mth('MAXIMUM', wet, n.mth('MULTIPLY', n.attr('inside'), 1.0)), p.inputs['Roughness'])
    n.L(n.mth('MULTIPLY', n.mth('SUBTRACT', 1.0, n.attr('inside')), .5), p.inputs['Specular IOR Level'])
    p.inputs['Subsurface Weight'].default_value = .25; p.inputs['Subsurface Scale'].default_value = .006
    p.inputs['Subsurface Radius'].default_value = (.6, .8, 1.0)
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .55; b.inputs['Distance'].default_value = .0025
    n.L(n.mth('ADD', n.noise(420, 3), n.mth('MULTIPLY', n.noise(120, 4), 1.6)), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def attribute(o, name, values, used):
    a = o.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(values, np.float32)[used])


def flat(name, col, rough=.6, spec=.3, emit=0.0):
    m = D.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = spec
    if emit:
        p.inputs['Emission Color'].default_value = (*col, 1); p.inputs['Emission Strength'].default_value = emit
    return m


def link(o, parent=None):
    bpy.context.collection.objects.link(o); return o


def vmesh(name, verts, faces, cols, m):
    """A mesh with a colour on every point."""
    me = D.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(cols, np.float32).ravel())
    for f in me.polygons: f.use_smooth = True
    o = D.objects.new(name, me); me.materials.append(m); return link(o)


def eyeball(c, r, look, pupil, glow, seed):
    """A wet eye all of white, a tiny pupil, red threads at its edges. Its pole is where it looks."""
    n = nodes('eye%d' % seed)
    col = n.attr('col', 'Color')
    n.L(col, n.p.inputs['Base Color']); n.p.inputs['Roughness'].default_value = .04; n.p.inputs['Specular IOR Level'].default_value = .5
    n.L(col, n.p.inputs['Emission Color']); n.p.inputs['Emission Strength'].default_value = glow
    z = unit(look - c); x = unit(np.cross((0, 0, 1), z)); y = np.cross(z, x)
    rnd = random.Random(seed)
    R, S = 90, 144
    veins = [(rnd.uniform(0, 6.283), rnd.uniform(.35, .9), rnd.uniform(-1, 1)) for _ in range(26)]
    verts, cols, faces = [], [], []
    for i in range(R + 1):
        th = math.pi * i / R
        for j in range(S):
            ph = 2 * math.pi * j / S
            verts.append(c + r * (math.sin(th) * (math.cos(ph) * x + math.sin(ph) * y) + math.cos(th) * z))
            white = np.array((.66, .68, .62))
            white = white * (1 - .75 * ramp(th, .55, 1.25)) + np.array((.20, .02, .02)) * ramp(th, .75, 1.3) * .6
            for a, start, bend in veins:
                d = math.remainder(ph - a - bend * (th - start) * .5 - .06 * math.sin(th * 23 + a * 7), 6.283)
                k = max(0, 1 - abs(d) / (.012 + .025 * max(0, th - start))) * ramp(th, start, start + .25)
                white = white * (1 - k) + np.array((.14, .0, .0)) * k
            iris = 1 - ramp(th, pupil * 2.3, pupil * 2.3 + .02)
            tone = np.array((.20, .25, .24)) * (1 - .5 * abs(math.sin(ph * 31)))
            white = white * (1 - iris) + tone * iris
            ring = math.exp(-((th - pupil * 2.3) / .028) ** 2)
            white = white * (1 - ring) + np.array((.012, .015, .016)) * ring
            k = 1 - ramp(th, pupil * .85, pupil)
            white = white * (1 - k)
            cols.append((*white, 1))
    for i in range(R):
        for j in range(S):
            a = i * S + j; b = i * S + (j + 1) % S
            faces.append((a, a + S, b + S, b))
    return vmesh('eyeball', verts, faces, cols, n.m)


# ------------------------------------------------------------------ hair
def hair_material():
    n = nodes('hair'); p = n.p
    p.inputs['Base Color'].default_value = (.0045, .005, .0065, 1); p.inputs['Roughness'].default_value = .27
    p.inputs['Specular IOR Level'].default_value = .28
    return n.m


def strands(paths, radii, m, name='hair'):
    cu = D.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 1; cu.use_fill_caps = False
    for pts, r in zip(paths, radii):
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
        for i, q in enumerate(pts):
            s.points[i].co = (*q, 1); s.points[i].radius = r * (1 - .75 * (i / (len(pts) - 1)) ** 2)
    o = D.objects.new(name, cu); cu.materials.append(m); return link(o)


def hair(W, V, dress_tree, st, seed=5):
    """Long wet locks from the scalp: they hang (or fly), lie against her and fall over her face."""
    rnd = random.Random(seed); rng = np.random.default_rng(seed)
    rig = W.rig; pose = V['pose']; R = pose[0][rig.ix['head']]
    eyes = {sg: V['eyes'][V['eyesg'] == sg].mean(0) for sg in (1, -1)}
    mid = (eyes[1] + eyes[-1]) / 2
    body_tree = V['body_tree']
    ids, normals = V['scalp_ids'], V['normals']
    fly = st.get('fly', 0)
    windows = st.get('open', [])
    cam = np.array(st['cam']['at'], float)
    fwd = unit(np.array(st['cam']['to'], float) - cam)
    right = unit(np.cross(fwd, (0, 0, 1))); up = np.cross(right, fwd)
    view = (cam, mid, right, up, fwd)
    def on_eye(w):
        if w[0] != 'eye': return w
        rel = eyes[w[1]] - cam
        flat_ = rel * np.dot(mid - cam, fwd) / np.dot(rel, fwd) - (mid - cam)
        return (float(flat_ @ right), float(flat_ @ up) + w[2], w[3], w[4])
    windows = [on_eye(w) for w in windows]
    def local(p): return R.T @ (p - mid)
    def glob(q): return R @ q + mid
    guides = []
    order = list(ids); rnd.shuffle(order)
    for i in order[:st.get('locks', 230)]:
        root = V['body'][i]; nr = normals[i]; q = local(root)
        side = 1 if q[0] > st.get('part', .015) else -1
        front = q[1] < .055 and q[2] > .035
        p = root.copy()
        length = rnd.uniform(.55, .98) * st.get('length', 1)
        ds = .018
        sweep = R @ np.array((side * .45, -.75 if front else .2, .2))
        d = unit(nr * .5 + sweep * .7)
        if front:  # a curtain: down over the face
            x = q[0] * 1.2 + rnd.uniform(-.012, .012)
            d = unit(R @ np.array((x * 2.0, -.85, -.15)) + nr * .3)
        out = unit((root - mid) * np.array((1.2, .5, .9)) + rng.normal(0, .12, 3) + np.array((0, .15, 0)))
        pts = [p]
        ph = rnd.uniform(0, 6.3); amp = rnd.uniform(.15, .55)
        for k in range(int(length / ds)):
            tk = k / (length / ds)
            g = np.array((0, 0, -1.0))
            if fly:
                wave = np.array((math.sin(tk * 9 + ph), math.cos(tk * 7 + ph * 2), math.sin(tk * 8 + ph * 3))) * amp
                g = unit(out * fly + g * (1 - fly) + wave * fly)
                d = unit(d * .72 + g * .42)
            else:
                d = unit(d * .70 + g * (.36 if k > 2 else .1) + rng.normal(0, .035, 3))
            p = p + d * ds
            for tree, margin in ((body_tree, .009), (dress_tree, .008)):
                if tree is None: continue
                loc, nn, _, dist = tree.find_nearest(Vector(p), .09)
                if loc is None: continue
                loc = np.array(loc); nn = np.array(nn)
                depth = float(np.dot(p - loc, nn))
                if depth < margin and dist < .07:
                    p = loc + nn * (margin + rnd.uniform(0, .006))
                    d = unit(d - nn * min(0, np.dot(d, nn)))
            pts.append(p)
        guides.append((np.array(pts), side, front))
    paths, radii = [], []
    per = st.get('per', 42)
    for pts, side, front in guides:
        L = len(pts); tt = np.linspace(0, 1, L)
        spread = rnd.uniform(.006, .016)
        for c in range(per):
            off = rng.normal(0, 1, 3) * spread
            # wet: thick at the root, drawn into points further down
            w = (np.clip(1 - tt * rnd.uniform(.5, 1.0), .12, 1))[:, None]
            stray = rnd.random() < .05
            q = pts + off * w * (3 if stray else 1)
            q = q + (np.sin(tt * rnd.uniform(8, 20) + rnd.random() * 6)[:, None] * rng.normal(0, .0022, 3))
            keep = rnd.uniform(.6, 1.0)
            q = q[:max(4, int(L * keep))]
            paths.append(clear_eyes(q, view, windows, side, rnd.uniform(.85, 1.15))); radii.append(rnd.uniform(.00028, .00065) * st.get('thick', 1))
    # flyaway and stray wet threads, some straight across the face
    for _ in range(st.get('wisps', 260)):
        pts, side, front = guides[rnd.randrange(len(guides))]
        q = pts + rng.normal(0, .02, 3) * np.linspace(0, 1, len(pts))[:, None]
        paths.append(clear_eyes(q, view, windows, side, rnd.uniform(st.get('wisp_in', .3), .7))); radii.append(.00022)
    strands(paths, radii, hair_material())


def clear_eyes(q, view, windows, side, soft=1.0):
    """Keep the hair off what the camera must see. A window is (dx, dz, half width, half height) in metres
    on the plane through her eyes, as seen from the camera."""
    q = q.copy()
    cam, mid, right, up, fwd = view
    depth = np.dot(mid - cam, fwd)
    for dx0, dz0, a, b in windows:
        a, b = a * soft, b * soft
        rel = q - cam
        d = rel @ fwd
        k = depth / np.maximum(d, .05)
        flat_ = rel * k[:, None] - (mid - cam)
        dx = flat_ @ right - dx0; dz = flat_ @ up - dz0
        r = np.sqrt((dx / a) ** 2 + (dz / b) ** 2)
        sel = (r < 1) & (d < depth + .035)
        if not sel.any(): continue
        first = int(np.argmax(sel))  # leave by the side the lock came in from
        come = dx0 + dx[max(0, first - 1)]
        away = side if first == 0 or abs(come) < .01 else (1 if come > 0 else -1)
        edge = a * np.sqrt(np.clip(1 - (dz / b) ** 2, 0, 1))
        push = np.where(sel, away * edge - dx, 0.0)
        for _ in range(6):
            push[1:-1] = np.where(sel[1:-1], push[1:-1], (push[:-2] + push[2:]) * .46)
        q += (push / k)[:, None] * right
    step = np.abs(np.diff(q @ right))  # a lock thrown right across is cut there
    if (step > .024).any(): q = q[:max(3, int(np.argmax(step > .024)) + 1)]
    return q


# ------------------------------------------------------------------ the dress
def dress_material():
    n = nodes('dress'); p = n.p
    sep = n.nt.nodes.new('ShaderNodeSeparateXYZ'); n.L(n.pos, sep.inputs[0])
    col = n.mix(n.step(n.noise(5, 6), .4, .68), (.46, .47, .43), (.20, .19, .14))
    col = n.mix(n.step(n.noise(17, 5), .52, .7, 0, .75), col, (.09, .075, .048))
    # the hem and the lower skirt soaked and muddy
    low = n.step(n.mth('ADD', sep.outputs['Z'], n.mth('MULTIPLY', n.noise(7, 6), .55)), .32, .95, 1, 0)
    col = n.mix(low, col, (.035, .028, .017))
    col = n.mix(n.attr('wet'), col, (.075, .085, .08))
    n.L(col, p.inputs['Base Color'])
    n.L(n.step(n.mth('MAXIMUM', low, n.attr('wet')), 0, 1, .85, .32), p.inputs['Roughness'])
    p.inputs['Sheen Weight'].default_value = .2; p.inputs['Specular IOR Level'].default_value = .25
    weave = n.mth('ADD', n.noise(600, 2), n.mth('MULTIPLY', n.noise(38, 5, dist=1.2), 6.0))
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .45; b.inputs['Distance'].default_value = .004
    n.L(weave, b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def add_mesh(name, verts, faces, m, wet=None, smooth=True):
    me = D.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    a = me.attributes.new('wet', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.zeros(len(verts), np.float32) if wet is None else np.asarray(wet, np.float32))
    if smooth:
        for f in me.polygons: f.use_smooth = True
    o = D.objects.new(name, me); me.materials.append(m); return link(o)


def dress(W, V, st):
    """A long loose gown lofted round her own shape, creased, torn at the hem, and two loose sleeves."""
    rig = W.rig; pose = V['pose']; body = V['body']
    arm_bones = [i for s_ in 'LR' for i in rig.tree(f'upperarm01.{s_}')]
    armw = rig.W[:, arm_bones].sum(1)
    faces = W.base.fv[W.base.body]
    trunk = faces[(armw[faces] < .5).all(1)]
    tree = bvh(body, trunk)
    neck = rig.at(pose, 'neck01'); root = rig.at(pose, 'root')
    top = neck[2] - .015
    hem = st.get('hem', .09)
    NA, NZ = 240, 190
    ang = np.linspace(0, 2 * math.pi, NA, endpoint=False)
    zs = np.linspace(top, hem, NZ)
    rad = np.zeros((NZ, NA)); ctr = np.zeros((NZ, 2))
    hipz = root[2]
    pts_ = body[np.unique(trunk)]
    for i, z in enumerate(zs):
        near = pts_[np.abs(pts_[:, 2] - max(z, .45)) < .08]
        c = (near[:, :2].max(0) + near[:, :2].min(0)) / 2 if len(near) else root[:2]
        if z < hipz: c = root[:2] + (c - root[:2]) * .3
        ctr[i] = c
    for _ in range(60): ctr[1:-1] = (ctr[1:-1] * 2 + ctr[:-2] + ctr[2:]) / 4
    for i, z in enumerate(zs):
        c = ctr[i]
        for j, a in enumerate(ang):
            d = np.array((math.cos(a), math.sin(a), 0))
            o = np.array((c[0], c[1], z)) + d * .8
            h = tree.ray_cast(Vector(o), Vector(-d), .8)
            rad[i, j] = .8 - h[3] if h[0] is not None else 0
    # cloth bridges hollows, and hangs from what is widest above it
    for _ in range(2):
        rad = np.maximum(rad, np.maximum(np.roll(rad, 3, 1), np.roll(rad, -3, 1)) * .97)
    for i, z in enumerate(zs):
        if z < hipz + .28:
            drop = (hipz + .28 - z)
            want = rad[max(0, i - 1)] * .999
            if z < hipz - .05: want = np.maximum(want, .15 + (hipz - z) * .065)
            rad[i] = np.maximum(rad[i] if z > hipz - .1 else 0, want)
    for _ in range(10):
        rad = (rad + np.roll(rad, 1, 1) + np.roll(rad, -1, 1)) / 3
        rad[1:-1] = (rad[1:-1] * 2 + rad[:-2] + rad[2:]) / 4
    verts = np.zeros((NZ, NA, 3)); wet = np.zeros((NZ, NA))
    for i, z in enumerate(zs):
        k = ramp(np.array(z), top - .25, top)
        for j, a in enumerate(ang):
            fall = ramp(np.array(hipz + .35 - z), 0, 1.0)
            fold = (math.sin(a * 11 + 2.5 * noise.noise((a * 2, z * 1.5, 3))) * .5 + math.sin(a * 23 + z * 4) * .22) * (.006 + .028 * fall)
            cr = noise.noise((math.cos(a) * 5, math.sin(a) * 5, z * 4)) * .008 + noise.noise((math.cos(a) * 14, math.sin(a) * 14, z * 9)) * .0025
            r = rad[i, j] + .020 * (1 - float(k)) + fold * (1 - float(k)) + cr * (1 - float(k))
            verts[i, j] = (ctr[i, 0] + math.cos(a) * r, ctr[i, 1] + math.sin(a) * r, z)
            wet[i, j] = ramp(np.array(noise.noise((math.cos(a) * 2.2, math.sin(a) * 2.2, z * 3.5))), .12, .42)
    # a neckline that dips, and a hem eaten into points with a few rents
    faces_out = []
    tear = np.array([noise.noise((math.cos(a) * 7, math.sin(a) * 7, 1.7)) * .13 + noise.noise((math.cos(a) * 26, math.sin(a) * 26, 4)) * .08 + abs(noise.noise((math.cos(a) * 60, math.sin(a) * 60, 9))) * .06 for a in ang])
    neckline = np.array([top - .002 - .07 * max(0, -math.sin(a)) ** 4 for a in ang])
    verts[0, :, 2] = neckline
    for i in range(1, 8):
        verts[i, :, 2] = np.minimum(verts[i, :, 2], verts[i - 1, :, 2] - .002)
    for i in range(NZ - 1):
        for j in range(NA):
            jj = (j + 1) % NA
            z = zs[i + 1]
            if z < hem + .12 + tear[j]: continue
            h = noise.noise((verts[i, j, 0] * 16, verts[i, j, 1] * 16, z * 7))
            if z < .75 and h > .50 + (z - hem) * .25: continue
            faces_out.append((i * NA + j, (i + 1) * NA + j, (i + 1) * NA + jj, i * NA + jj))
    m = dress_material()
    add_mesh('dress', verts.reshape(-1, 3), faces_out, m, wet.ravel())
    all_v, all_f = [tuple(v) for v in verts.reshape(-1, 3)], list(faces_out)
    # sleeves: loose tubes down each arm, ragged at the wrist
    for s_ in 'LR':
        joints = [rig.at(pose, f'clavicle.{s_}') * .35 + rig.at(pose, f'upperarm01.{s_}') * .65,
                  rig.at(pose, f'upperarm01.{s_}'), rig.at(pose, f'lowerarm01.{s_}'), rig.at(pose, f'wrist.{s_}')]
        pts = []
        for a, b, k in ((joints[0], joints[1], 5), (joints[1], joints[2], 40), (joints[2], joints[3], 40)):
            pts += [a + (b - a) * t for t in np.linspace(0, 1, k, endpoint=False)]
        pts = np.array(pts)
        for _ in range(12): pts[1:-1] = (pts[1:-1] * 2 + pts[:-2] + pts[2:]) / 4
        stop = int(len(pts) * st.get('sleeve', .86))
        NS = 72; vs = []; fs = []
        ref = np.array((0.0, -1.0, 0.0))
        for i in range(stop):
            d = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
            u = unit(ref - d * np.dot(ref, d)); v = np.cross(d, u); ref = u
            t = i / stop
            r0 = .052 - .016 * min(1, t * 2.2) + .016 * max(0, t - .55)
            for j in range(NS):
                a = 2 * math.pi * j / NS
                r = r0 + noise.noise((i * .22, math.cos(a) * 2, math.sin(a) * 2 + (s_ == 'L') * 5)) * .009 + noise.noise((i * .8, j * .3, 2)) * .003
                sag = max(0, -math.sin(a)) * 0
                vs.append(pts[i] + (u * math.cos(a) + v * math.sin(a)) * r)
        ragged = [int(stop - 2 - abs(noise.noise((j * .35, 3.3, 1))) * 26 - abs(noise.noise((j * 1.4, 8, 2))) * 12) for j in range(NS)]
        for i in range(stop - 1):
            for j in range(NS):
                if i >= ragged[j]: continue
                jj = (j + 1) % NS
                fs.append((i * NS + j, (i + 1) * NS + j, (i + 1) * NS + jj, i * NS + jj))
        add_mesh('sleeve', vs, fs, m, [.0] * len(vs))
        base_ = len(all_v); all_v += [tuple(v) for v in vs]; all_f += [tuple(base_ + x for x in f) for f in fs]
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons(all_v, all_f)


# ------------------------------------------------------------------ one picture
def arm(at, fingers, palm, pole, curl):
    return dict(at=at, fingers=fingers, palm=palm, pole=pole, curl=curl)


def hang(k, curl=(8, 14, 20, 26, 32)):
    """An arm hanging dead straight at her side."""
    return arm((k * .135, -.015, -.40), (k * .02, -.08, -1), (-k, .15, 0), (k * .25, 1, 0), curl)


POSES = dict(
    far=dict(size=(330, 600), jaw=.12, frown=.6, lid=-.5, locks=260, per=34, thick=1.7, wisps=120, length=1.02,
             bones=dict(neck01=(3, 7, 0), neck02=(3, 7, 0), neck03=(2, 6, 0), head=(2, 8, -3), spine02=(4, 0, 0)),
             open=[('eye', 1, -.002, .016, .014)], part=.02, arms=dict(L=hang(1), R=hang(-1)),
             cam=dict(at=(0, -9.0, 1.05), to=(0, 0, .885), fit=1.90),
             lights=[((-.9, -1.0, .05), .5, 30, (.62, .80, .86)), ((1.5, -.6, 1.7), .25, 11, (.75, .85, 1)),
                     ((-1.0, 1.1, 2.2), .3, 45, (.35, .5, .72)), ((1.3, .9, 1.0), .3, 25, (.3, .45, .62))],
             fade=(0.0, .0), glow=.22, pupil=.11),
    near=dict(size=(520, 700), jaw=.32, frown=.7, lid=-.6, locks=300, per=46, thick=1.0, wisps=300,
              bones=dict(neck01=(-3, -6, 0), neck02=(-2, -7, 0), neck03=(-2, -7, 2), head=(3, -9, 4), spine02=(5, 0, 0), spine01=(3, 0, 0)),
              open=[('eye', 1, -.024, .042, .068)], part=-.02,
              arms=dict(L=arm((.11, -.20, -.21), (-.15, -.55, -.8), (-.6, .3, -.5), (1, .5, 0), (4, 6, 14, 26, 36)),
                        R=arm((-.12, -.13, -.30), (.05, -.3, -1), (.8, -.4, 0), (-1, .6, 0), (10, 18, 30, 40, 48))),
              cam=dict(at=(-.05, -4.2, 1.30), to=(0, 0, 1.19), fit=1.32),
              lights=[((-.55, -.95, .55), .35, 17, (.66, .84, .84)), ((1.4, -.5, 1.55), .2, 9, (.72, .82, 1)), ((-.12, -.75, 1.30), .08, 2.6, (.75, .9, .9)),
                      ((-1.0, .8, 2.0), .3, 40, (.34, .5, .74)), ((1.1, .8, 1.3), .3, 30, (.3, .45, .62))],
              fade=(.16, .0), glow=.5, pupil=.085),
)
_lunge = dict(size=(760, 900), jaw=2.15, frown=.3, wide=-.15, lid=-.85, brow=.55, fly=.62, locks=190, per=30, thick=1.0, wisp_in=.55,
              wisps=70, length=.8, part=.0, open=[(0, -.040, .082, .130)], sleeve=.8, fingers=1.6,
              bones=dict(neck01=(9, 4, 0), neck02=(5, 4, 0), neck03=(-3, 4, 0), head=(-10, 5, 0), spine02=(9, 0, 0), spine01=(7, 0, 0)),
              arms=dict(L=arm((.074, -.235, .068), (-.35, -.12, .92), (-.05, -1, -.05), (1, .1, -.7), (-4, -8, -2, 4, 12)),
                        R=arm((-.14, -.10, -.22), (.2, -.6, -.5), (.6, -.6, .2), (-1, .4, -.3), (6, 20, 28, 36, 42))),
              lights=[((-.13, -.48, 1.24), .05, 5.0, (.82, .94, .88)), ((.75, -.45, 1.75), .18, 1.8, (.66, .76, 1)),
                      ((-.8, .5, 2.0), .3, 30, (.3, .45, .72)), ((.8, .5, 1.45), .3, 22, (.26, .4, .62)),
                      ((0, -.9, 2.05), .5, .7, (.6, .7, .8))],
              fade=(.14, .10), glow=.20, pupil=.062)


def with_(**kw):
    out = dict(_lunge); out.update(kw); return out


def bones(**kw):
    out = dict(_lunge['bones']); out.update(kw); return out


POSES['lunge'] = with_(cam=dict(at=(-.02, -1.05, 1.47), to=(.01, -.05, 1.53), fit=.37))
POSES['lunge2'] = with_(jaw=2.5, bones=bones(neck02=(5, -6, 0), neck03=(-3, -9, 0), head=(-8, -13, 5)), seed=9,
                        cam=dict(at=(.05, -1.0, 1.43), to=(.0, -.05, 1.52), fit=.37))
POSES['lunge3'] = with_(jaw=1.85, bones=bones(neck02=(5, 11, 0), neck03=(-3, 12, 0), head=(-12, 14, -6)), seed=14,
                        cam=dict(at=(-.07, -1.02, 1.52), to=(.015, -.05, 1.53), fit=.37))


def render(name, path):
    st = POSES[name]
    s = reset(int(os.environ.get('SPP', 96)), int(os.environ.get('THREADS', 2)))
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.04, .06, .09, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .25
    W = Woman(); V = W.build(st)
    rig = W.rig; base = W.base; pose = V['pose']
    keep = base.body
    body = V['body']
    skin = skin_material()
    # nothing of her trunk under the gown, so none of it can show through
    armw = rig.W[:, [i for s_ in 'LR' for i in rig.tree(f'upperarm01.{s_}')]].sum(1)
    under = (armw < .35) & (body[:, 2] > .55) & (body[:, 2] < rig.at(pose, 'neck01')[2] - .09)
    keep = keep & ~under[base.fv].all(1)
    o = mesh('body', body, base.fv, base.uv, base.fuv, skin, 0, None, keep)
    used = np.array(sorted({int(x) for f in base.fv[keep] for x in f}))
    head = rig.ix['head']; Rh = pose[0][head]
    eyec = {1: None, -1: None}
    ex = W.proxies['eyes'].fit(W.raw)[:, 0]
    V['eyesg'] = np.where(ex > 0, 1, -1)
    eyec = {sg: V['eyes'][V['eyesg'] == sg].mean(0) for sg in (1, -1)}
    mid = (eyec[1] + eyec[-1]) / 2
    # per-point masks, found in the rest shape
    rest = V['rest']; rmid = (W.ec[1] + W.ec[-1]) / 2
    rel = rest - rmid
    headw = V['head_w']
    scalp = headw * ramp(rel[:, 2] + rel[:, 1] * .55, .055, .085)
    scalp = np.maximum(scalp, headw * ramp(rel[:, 1], .09, .12) * ramp(rel[:, 2], -.08, -.02))
    rm = rest - V['mouthc']
    lips = np.exp(-((rm[:, 0] / .030) ** 2) - ((rm[:, 2] / .016) ** 2)) * ramp(-rm[:, 1], -.03, .0)
    vein = np.clip(.45 + 1.2 * np.exp(-(np.linalg.norm(rel, axis=1) / .085) ** 2) + .4 * (1 - headw), 0, 1)
    attribute(o, 'sock', np.clip(V['sock'] * .93, 0, 1), used)
    attribute(o, 'vein', vein, used); attribute(o, 'scalp', scalp, used)
    attribute(o, 'lips', np.clip(lips * 1.3, 0, .9), used)
    attribute(o, 'inside', V['inside'], used)
    sm = o.modifiers.new('s', 'SUBSURF'); sm.levels = sm.render_levels = 2
    # eyes, lashes, brows
    cam = np.array(st['cam']['at'], float)
    for sg in (1, -1):
        pts = V['eyes'][V['eyesg'] == sg]
        r = float(np.ptp(pts, axis=0).max()) / 2 * (1.09 if name.startswith('lunge') else 1.0)
        eyeball((pts.min(0) + pts.max(0)) / 2, r, cam + np.array((0, 0, 0)), st['pupil'] * 1.0, st['glow'], 3 + sg)
    lp = W.proxies['lashes']
    lash = flat('lash', (.006, .005, .006), .5, .1)
    bp = W.proxies['brows']
    brow_png = f'{bp.dir}/{os.path.basename(bp.dir)}.png'
    for k, pr, png, col in (*([] if name.startswith('lunge') else [('lashes', lp, f'{lp.dir}/eyelashes01.png', (14, 12, 14))]), ('brows', bp, brow_png, (30, 26, 28))):
        tex = people.tinted_alpha(png, col, f'{people.OUT}/tex/{k}.png', .8 if k == 'brows' else 1.0)
        mesh(k, V[k], pr.fv, pr.uv, pr.fuv, people.tex_mat(k, tex, rough=.6, alpha=True, spec=.15), 0)
    # teeth: only a few, grey and far back in the dark
    if st['jaw'] > 1:
        tp = W.proxies['teeth']
        only = people.enamel(tp)
        c = V['teeth'].mean(0)
        tv = c + (V['teeth'] - c) * np.array((.85, 1, 1)) + Rh @ np.array((0, .003, 0))
        mesh('teeth', tv, tp.fv, tp.uv, tp.fuv, flat('teeth', (.20, .19, .12), .25, .5, .02), 0, None, only)
    # the void behind the lips
    if st['jaw'] > .8:
        c = V['mouthc']
        hm = (V['body'][V['inside'] > .5]).mean(0)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=tuple(hm + Rh @ np.array((0, .028, -.004))))
        v = bpy.context.object; v.scale = (.020, .016, .030); v.rotation_euler = Matrix(Rh.tolist()).to_euler()
        m = D.materials.new('void'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Specular IOR Level'].default_value = 0; p.inputs['Roughness'].default_value = 1
        v.data.materials.append(m)
    # nails, black
    for s_ in 'LR':
        for i in range(1, 6):
            k = rig.ix[f'finger{i}-3.{s_}']
            a = skin_pts(rig.head[k][None], np.eye(len(rig.names), dtype=np.float32)[k][None], pose)[0]
            b = skin_pts(rig.tail[k][None], np.eye(len(rig.names), dtype=np.float32)[k][None], pose)[0]
            d = unit(b - a)
            strands([[b - d * .006, b + d * .006, b + d * .016]], [.0036], flat('nail', (.006, .007, .009), .18, .5), 'nail')
    V['body_tree'] = bvh(body, base.fv[keep])
    V['body_tree_faces'] = base.fv[keep]
    dress_tree = dress(W, V, st)
    if os.environ.get('WHERE'):
        for s_ in 'LR': print('wrist', s_, np.round(rig.at(pose, f'wrist.{s_}'), 3), 'tip', np.round(rig.at(pose, f'finger3-3.{s_}'), 3))
        print('mouth', np.round(rig.at(pose, 'jaw'), 3), 'spine', np.round(rig.at(pose, 'spine01'), 3))
    # where hair grows
    me = D.meshes.new('n'); faces = [list(dict.fromkeys(int(x) for x in f)) for f in base.fv[keep]]
    me.from_pydata([tuple(v) for v in body], [], faces); me.update()
    normals = np.array([v.normal for v in me.vertices]); D.meshes.remove(me)
    V['normals'] = normals
    cand = np.where(scalp > .6)[0]
    V['scalp_ids'] = [int(i) for i in cand if i in set(used.tolist())]
    if not os.environ.get('NOHAIR'): hair(W, V, dress_tree, st, st.get('seed', 5))
    # lights and camera
    for (at, size, power, col) in st['lights']:
        l = D.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col
        ob = D.objects.new('a', l); ob.location = at
        aim = Vector((0, 0, min(1.55, max(.9, at[2] + .2) if name == 'far' else 1.48))) - Vector(at)
        ob.rotation_euler = aim.to_track_quat('-Z', 'Y').to_euler(); link(ob)
    w, h = st['size']; scale = float(os.environ.get('SCALE', 1))
    s.render.resolution_x, s.render.resolution_y = round(w * scale), round(h * scale)
    c = D.cameras.new('c'); cam_o = D.objects.new('c', c); link(cam_o)
    at, to = Vector(st['cam']['at']), Vector(st['cam']['to'])
    cam_o.location = at; cam_o.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = 36 * (to - at).length / st['cam']['fit']
    s.camera = cam_o; s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('rendered', name, path)


# ------------------------------------------------------------------ the grade
def grade(path, out, name, quality):
    st = POSES[name]
    im = np.array(Image.open(path).convert('RGBA'), float) / 255
    rgb, a = im[..., :3], im[..., 3]
    h, w = a.shape
    lum = (rgb @ [.299, .587, .114])[..., None]
    rgb = lum + (rgb - lum) * .55
    rgb = rgb * np.array((.93, 1.0, 1.04))
    # deeper blacks, the lit places kept
    rgb = np.clip(rgb, 0, 1)
    rgb = np.clip((rgb ** 1.18) * 1.12, 0, 1)
    blur = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(1, h / 260))), float) / 255
    rgb = np.clip(rgb + (rgb - blur) * .45, 0, 1)
    rng = np.random.default_rng(3)
    grain = np.array(Image.fromarray((128 + rng.normal(0, 22, (h, w))).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.5)), float) - 128
    rgb = np.clip(rgb + grain[..., None] / 255 * ((.09 if name.startswith('lunge') else .16) * np.clip(rgb.mean(-1, keepdims=True) * 4, .12, 1)), 0, 1)
    bottom, sides = st['fade']
    y, x = np.mgrid[0:h, 0:w].astype(float)
    y /= h - 1; x /= w - 1
    if bottom: a = a * ramp(1 - y, 0, bottom)
    if sides:
        a = a * ramp(x, 0, sides) * ramp(1 - x, 0, sides) * ramp(y, 0, sides * .5)
    if name.startswith('lunge'):  # an oval out of the dark, with no edge of a picture anywhere
        a = a * (1 - ramp(np.hypot((x - .5) / .52, (y - .47) / .56), .70, 1.0))
        d = np.hypot((x - .5) / .62, (y - .46) / .66)
        rgb = rgb * (1 - .72 * ramp(d, .45, 1.05))[..., None]
    else:  # and here the feet
        rgb = rgb * (1 - .5 * ramp(y, .55, 1.0))[..., None]
    a = np.where(a < .02, 0, a)
    rgb = np.where(a[..., None] == 0, 0, rgb)
    res = Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), 'RGBA')
    if name.startswith('lunge'):  # fine hair is dear to store: a little smaller and softer
        res = res.resize((round(w * .8), round(h * .8)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.4))
    res.save(out, 'WEBP', quality=quality, alpha_quality=60, method=6)


if __name__ == '__main__':
    args = sys.argv[1:]
    raw = None
    if '--raw' in args:
        i = args.index('--raw'); raw = args[i + 1]; del args[i:i + 2]
    people.DATA, OUT = args[0], args[1]
    import tempfile
    tmp = tempfile.mkdtemp(prefix='ghost-')
    people.OUT = tmp
    raw = raw or tmp
    os.makedirs(raw, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    quality = dict(far=72, near=64, lunge=46, lunge2=46, lunge3=36)
    for name in args[2:] or list(POSES):
        path = f'{raw}/ghost-{name}.png'
        if not os.environ.get('GRADE_ONLY'): render(name, path)
        grade(path, f'{OUT}/ghost-{name}.webp', name, int(os.environ.get('Q', quality[name])))
        print(name, os.path.getsize(f'{OUT}/ghost-{name}.webp'))
