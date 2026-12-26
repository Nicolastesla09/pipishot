"""Render the pictures of the scares (art/scenes/scare-*.webp) from MakeHuman data with `bpy` / Cycles.

    REAL_TEX=/path/to/textures python tools/scares.py D OUT name... [--raw DIR]

D is MakeHuman's `data` folder (see tools/people.py). The figures are our own designs; helpers come
from tools/ghost.py. Every picture is cut to its content: what stands or sits touches the bottom edge,
what hangs touches the top. Environment: SPP, THREADS, SCALE; GRADE_ONLY=1 with --raw regrades.
"""
import sys, os, math, random, types, tempfile
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import people, ghost
from people import Base, unit, rx, ry, rz, rot, mesh, bvh, frame, two_bone, hand_axes, skin_pts
from ghost import Woman, ramp, nodes, attribute, flat, link, strands, add_mesh
from blender_kit import reset, D, bpy, Vector
from mathutils import Matrix, noise

R_ = random.Random(1)
def rnd(a, b): return R_.uniform(a, b)
Z3 = np.zeros(3)


# ------------------------------------------------------------------ posing
def limb(P, local, world, pose0, key, spec, anchor, turn_):
    """Put a hand or a foot at a point of the room, the joint pointing to `pole`; aim what is at its end."""
    rig = P.rig; leg = spec.get('leg'); s_ = spec['side']
    a, m, e = (f'upperleg01.{s_}', f'lowerleg01.{s_}', f'foot.{s_}') if leg else (f'upperarm01.{s_}', f'lowerarm01.{s_}', f'wrist.{s_}')
    A, M, E = (rig.head[rig.ix[n]] for n in (a, m, e))
    sh = rig.at(pose0, a); goal = np.array(spec['at'], float); pole = np.array(spec['pole'], float)
    mid, end = two_bone(sh, goal, np.linalg.norm(M - A), np.linalg.norm(E - M), pole)
    back = np.array([0, -1.0 if leg else 1.0, 0])
    world[a] = frame(mid - sh, pole) @ frame(M - A, back).T
    world[m] = frame(end - mid, pole) @ frame(E - M, back).T
    if 'fingers' in spec:
        fdir, palm = hand_axes(rig, s_)
        want = frame(unit(np.array(spec['fingers'], float)), np.array(spec['palm'], float))
        Rw = want @ frame(fdir, palm).T
        u = unit(world[m] @ (E - M))
        q = Matrix((Rw @ world[m].T).tolist()).to_quaternion()
        ang = 2 * math.atan2(float(np.dot((q.x, q.y, q.z), u)), q.w); ang = (ang + math.pi) % (2 * math.pi) - math.pi
        world[f'lowerarm02.{s_}'] = rot(Vector(u), ang * .6) @ world[m]
        world[e] = Rw
        for i, deg in enumerate(spec.get('curl', (20, 25, 30, 35, 40)), 1):
            for j in (1, 2, 3):
                n = f'finger{i}-{j}.{s_}'; k = rig.ix[n]
                axis = unit(np.cross(unit(rig.tail[k] - rig.head[k]), palm))
                local[n] = rot(Vector(axis), math.radians(deg * (.4 if j == 1 else 1.0) * (.5 if i == 1 else 1.0)))
                if j == 1 and i > 1: local[n] = rot(Vector(unit(palm)), math.radians(spec.get('splay', 0) * (i - 3.4))) @ local[n]

ghost.free_arm = limb


def hand(s_, at, pole, fingers=None, palm=None, curl=None, splay=0):
    d = dict(side=s_, at=at, pole=pole, splay=splay)
    if fingers: d.update(fingers=fingers, palm=palm, curl=curl or (20, 25, 30, 35, 40))
    return d


def foot(s_, at, pole):
    return dict(side=s_, at=at, pole=pole, leg=True)


# ------------------------------------------------------------------ a person
def person(st, female=None, male=None, stretch=None):
    """Build a figure in the pose `st`; returns (W, V) with its masks."""
    keep_f = ghost.FEMALE
    if female: ghost.FEMALE = female
    W = Woman(); ghost.FEMALE = keep_f
    if male: W.raw = Base().morph(male)
    if stretch: stretch(W.raw)
    st.setdefault('cam', dict(at=(0, -5, 1), to=(0, 0, 1)))
    V = W.build(st)
    base = W.base; rig = W.rig
    V['eyesg'] = np.where(W.proxies['eyes'].fit(W.raw)[:, 0] > 0, 1, -1)
    rest = V['rest']; rmid = (W.ec[1] + W.ec[-1]) / 2; rel = rest - rmid; hw = V['head_w']
    scalp = hw * ramp(rel[:, 2] + rel[:, 1] * .55, .055, .085)
    V['scalp'] = np.maximum(scalp, hw * ramp(rel[:, 1], .09, .12) * ramp(rel[:, 2], -.08, -.02))
    rm = rest - V['mouthc']
    V['lips'] = np.clip(1.3 * np.exp(-((rm[:, 0] / .030) ** 2) - ((rm[:, 2] / .016) ** 2)) * ramp(-rm[:, 1], -.03, .0), 0, .9)
    V['vein'] = np.clip(.45 + 1.2 * np.exp(-(np.linalg.norm(rel, axis=1) / .085) ** 2) + .4 * (1 - hw), 0, 1)
    V['normals'] = normals_of(V['body'], base.fv[base.body])
    return W, V


def normals_of(v, faces):
    n = np.zeros_like(v)
    fn = np.cross(v[faces[:, 2]] - v[faces[:, 0]], v[faces[:, 3]] - v[faces[:, 1]])
    for k in range(4): np.add.at(n, faces[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


def bone_w(W, *names):
    rig = W.rig; ix = sorted({i for n in names for s in ('.L', '.R', '') if n + s in rig.ix for i in rig.tree(n + s)})
    return np.clip(rig.W[:, ix].sum(1), 0, 1)


def skin(W, V, keep, m=None, sub=2, name='body'):
    base = W.base
    keep = keep & base.body
    o = mesh(name, V['body'], base.fv, base.uv, base.fuv, m or ghost.skin_material(), 0, None, keep)
    used = np.array(sorted({int(x) for f in base.fv[keep] for x in f}))
    for k, v in (('sock', np.clip(V['sock'] * .93, 0, 1)), ('vein', V['vein']), ('scalp', V['scalp']), ('lips', V['lips']), ('inside', V['inside'])):
        attribute(o, k, v, used)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    V['used'] = used
    return o


def shell(W, V, region, off, m, smooth=6, wrinkle=.008, holes=0.0, seed=1, name='cloth'):
    """A garment: the body's own skin over `region`, smoothed, pushed out and creased."""
    base = W.base; F = base.fv[base.body]
    F = F[(region[F] > .5).all(1)]
    v = V['body'].copy()
    used = np.unique(F)
    a = np.concatenate([F[:, k] for k in range(4)]); b = np.concatenate([F[:, (k + 1) % 4] for k in range(4)])
    for _ in range(smooth):
        s = np.zeros_like(v); c = np.zeros(len(v))
        np.add.at(s, a, v[b]); np.add.at(c, a, 1); np.add.at(s, b, v[a]); np.add.at(c, b, 1)
        v[used] = v[used] * .4 + .6 * s[used] / c[used][:, None]
    n = normals_of(v, F)
    for i in used:
        p = v[i]
        k = noise.noise((p[0] * 14 + seed, p[1] * 14, p[2] * 22)) + .5 * noise.noise((p[0] * 40, p[1] * 40, p[2] * 40 + seed))
        v[i] = p + n[i] * (off + wrinkle * k)
    if holes:
        mid = v[F].mean(1)
        F = F[[noise.noise((p[0] * 17, p[1] * 17 + seed, p[2] * 17)) < 1 - holes for p in mid]]
    re = -np.ones(len(v), int); used = np.unique(F); re[used] = np.arange(len(used))
    o = add_mesh(name, v[used], [tuple(re[f]) for f in F], m)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .002
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
    return o, v


def cloth(name, c1, c2, rough=.8, scale=6, weave=500, sheen=.3):
    n = nodes(name); p = n.p
    col = n.mix(n.step(n.noise(scale, 6), .42, .66), c1, c2)
    col = n.mix(n.step(n.noise(scale * 3.3, 5), .55, .72, 0, .7), col, tuple(x * .35 for x in c2))
    n.L(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Specular IOR Level'].default_value = .2
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .003
    n.L(n.mth('ADD', n.noise(weave, 2), n.mth('MULTIPLY', n.noise(40, 5, dist=1.2), 5.0)), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def rags(points, m, lengths=(.1, .35), width=(.012, .04), count=60, down=(0, 0, -1), seed=3):
    """Torn strips hanging from points of a garment."""
    r = random.Random(seed); down = np.array(down, float)
    for _ in range(count):
        p = np.array(points[r.randrange(len(points))]); L = r.uniform(*lengths); w = r.uniform(*width)
        side = unit(np.cross(down, (r.uniform(-1, 1), r.uniform(-1, 1), .1)))
        vs, fs = [], []
        for i in range(9):
            t = i / 8
            q = p + down * L * t + side * .02 * math.sin(t * 5 + p[0] * 40)
            k = w * (1 - t * .85) * (1 + .4 * noise.noise((t * 9, p[1] * 30, 1)))
            vs += [q - side * k / 2, q + side * k / 2]
        for i in range(8): fs.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        add_mesh('rag', vs, fs, m)


def face_bits(W, V, glow=.3, pupil=.1, brows=True, eye_at=None, eye_scale=1.0):
    pose = V['pose']; rig = W.rig
    for sg in (1, -1):
        pts = V['eyes'][V['eyesg'] == sg]; c = (pts.min(0) + pts.max(0)) / 2
        r = float(np.ptp(pts, axis=0).max()) / 2 * eye_scale
        ghost.eyeball(c, r, np.array(eye_at, float) if eye_at is not None else c + pose[0][rig.ix['head']] @ np.array((0, -3.0, 0)), pupil, glow, 3 + sg)
    if brows:
        bp = W.proxies['brows']
        tex = people.tinted_alpha(f'{bp.dir}/{os.path.basename(bp.dir)}.png', (30, 26, 28), f'{people.OUT}/tex/brows.png', .8)
        mesh('brows', V['brows'], bp.fv, bp.uv, bp.fuv, people.tex_mat('brows', tex, rough=.6, alpha=True, spec=.15), 0)


def nails(W, V, col=(.01, .011, .013), thick=.0036, long=.012, sides='LR', digits=(1, 2, 3, 4, 5)):
    rig = W.rig; pose = V['pose']
    m = flat('nail', col, .18, .5)
    for s_ in sides:
        for i in digits:
            k = rig.ix[f'finger{i}-3.{s_}']
            a = pose[0][k] @ rig.head[k] + pose[1][k]; b = pose[0][k] @ rig.tail[k] + pose[1][k]
            d = unit(b - a)
            strands([[b - d * .008, b + d * .004, b + d * long]], [thick], m, 'nail')


def thin(W, V, factors, sinew=0.0):
    """Draw the flesh in towards its bones: factors = [(bone, factor)]; joints keep a little more."""
    rig = W.rig; R, T = V['pose']; v = V['body']
    best = np.full(len(v), 1e9); out = v.copy()
    for bone, f in factors:
        i = rig.ix[bone]; a = R[i] @ rig.head[i] + T[i]; b = R[i] @ rig.tail[i] + T[i]
        d = b - a; t = np.clip((v - a) @ d / max(float(d @ d), 1e-12), 0, 1); q = a + t[:, None] * d
        dist = np.linalg.norm(v - q, axis=1); w = np.clip(rig.W[:, i] * 3, 0, 1)
        near = (dist < best) & (rig.W[:, i] > .12)
        e1 = unit(np.cross(d, (0.3, 1.0, 0.2))); e2 = np.cross(unit(d), e1)
        ang = np.arctan2((v - q) @ e2, (v - q) @ e1)
        k = f + (1 - f) * .45 * (2 * np.abs(t - .5)) ** 6 + sinew * np.abs(np.sin(ang * 2.5 + t * 1.5)) ** 3 * np.sin(math.pi * t)
        k = 1 + (k - 1) * w
        out[near] = (q + (v - q) * k[:, None])[near]; best[near] = dist[near]
    V['body'] = out


def back_nails(W, V, s_, digits, col, radius, rise):
    rig = W.rig; R, T = V['pose']; shift = V.get('shift', {})
    m = flat('backnail', col, .12, .6)
    _, palm = hand_axes(rig, s_)
    for i in digits:
        k = rig.ix[f'finger{i}-3.{s_}']
        a = R[k] @ rig.head[k] + T[k] + shift.get(i, 0); b = R[k] @ rig.tail[k] + T[k] + shift.get(i, 0); d = unit(b - a); L = np.linalg.norm(b - a)
        up = R[k] @ (-np.asarray(palm)); up = unit(up - d * float(up @ d))
        strands([[a + d * L * .50 + up * rise * .9, a + d * L * .68 + up * rise, a + d * L * .84 + up * rise * .9, a + d * L * .96 + up * rise * .7]],
                [radius], m, 'nail')


def long_hair(W, V, st, cloth_tree=None, upward=False, seed=5):
    """ghost.hair; `upward` grows it against gravity, for pictures that are turned over afterwards."""
    base = W.base
    ids = np.where(V['scalp'] > .6)[0]; used = set(V['used'].tolist())
    keep = base.fv[base.body]
    M = np.diag((1.0, 1, -1 if upward else 1))
    U = dict(V)
    U['body'] = V['body'] @ M; U['eyes'] = V['eyes'] @ M; U['normals'] = V['normals'] @ M
    U['pose'] = (np.array([M @ r @ M for r in V['pose'][0]]), V['pose'][1])
    U['body_tree'] = bvh(U['body'], keep)
    U['scalp_ids'] = [int(i) for i in ids if i in used]
    cam = st['cam']
    before = set(D.objects)
    ghost.hair(W, U, cloth_tree, dict(st, cam=dict(at=tuple(M @ np.array(cam['at'], float)), to=tuple(M @ np.array(cam['to'], float)))), seed)
    if upward:
        for o in set(D.objects) - before: o.scale = (1, 1, -1)


def falling(W, V, count, lengths, seed):
    """Wet hair of someone upside down: modelled head up, so it goes straight up from the scalp."""
    r = random.Random(seed); used = set(V['used'].tolist())
    ids = [int(i) for i in np.where(V['scalp'] > .6)[0] if i in used]
    centre = V['body'][ids].mean(0)
    m = ghost.hair_material()
    locks = [ids[r.randrange(len(ids))] for _ in range(max(1, count // 22))]
    for k in range(count):
        lock = locks[k % len(locks)]
        root = V['body'][ids[r.randrange(len(ids))]] if k % 5 == 0 else V['body'][lock] + np.array([r.gauss(0, .004) for _ in range(3)])
        out = unit(root - centre); L = r.uniform(*lengths); ph = (lock % 97) * .13
        tip = V['body'][lock] + out * .03 + np.array((0, 0, L))
        pts = [root, root + out * .012]
        for j in range(1, 12):
            t = j / 11
            q = root + out * (.012 + .022 * math.sin(t * math.pi * .6)) + np.array((.012 * math.sin(t * 9 + ph), .008 * math.cos(t * 7 + ph), L * t))
            pts.append(q * (1 - t * .5) + (tip - np.array((0, 0, L * (1 - t)))) * t * .5)
        strands([pts], [r.uniform(.00035, .0009)], m)


# ------------------------------------------------------------------ solid things
def tube(pts, r, m, res=4):
    cu = D.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = res; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
    for i, (q, k) in enumerate(zip(pts, rs)): s.points[i].co = (*q, 1); s.points[i].radius = k
    o = D.objects.new('t', cu); cu.materials.append(m); return link(o)


def lathe(profile, m, loc=(0, 0, 0), n=72, wave=0.0, waves=18, squash=1.0):
    V = []
    for k, (r, z) in enumerate(profile):
        for i in range(n):
            a = 2 * math.pi * i / n
            f = 1 + wave * math.sin(a * waves + 1.5 * noise.noise((a, z * 9, 2))) * (1 - k / len(profile))
            V.append((loc[0] + r * f * math.cos(a), loc[1] + r * f * math.sin(a) * squash, loc[2] + z))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(profile) - 1) for i in range(n)]
    return add_mesh('l', V, F, m)


def box(c, size, m, bev=.008, R=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2
    if R is not None: o.rotation_euler = R
    o.data.materials.append(m); return o


def wood(name, scan_, size, tint, bright=1.0, keep=.6, rough=(.45, .8)):
    from realrooms import Surface
    s = Surface(name, .5)
    s.scanned(scan_, size, tint, keep, bright, .01, rough)
    s.dirt('#14100a', blotch=.55, crease=.8, streak=.4, reach=.05)
    return s.done()


# ------------------------------------------------------------------ the scares
SKINNY = dict(ghost.FEMALE)
def all_but(W, *names): return 1 - bone_w(W, *names)


def gown_mat():
    return cloth('gown', (.30, .31, .28), (.09, .085, .06), .7, 6)


def scare_crawl():
    st = dict(jaw=.55, frown=.6, lid=-.8, fingers=1.9, locks=170, per=24, thick=1.7, wisps=150, length=.6, part=.02,
              open=[('eye', 1, -.02, .06, .06), ('eye', -1, -.02, .045, .05)],
              bones=dict(root=(84, 0, 0), spine03=(-8, 0, 6), spine02=(-12, 8, 8), neck01=(-24, 6, 0), neck02=(-24, 14, 0), neck03=(-20, 24, 0), head=(-18, 36, 0)),
              cam=dict(at=(.25, -3.6, 1.45), to=(0, 0, .5)))
    h = .95   # the hips, in the standing figure
    st['arms'] = dict(aL=hand('L', (.66, -.55, h - .50), (.6, .3, 1), (.4, -1, 0), (0, 0, -1), (5, -12, -8, 0, 8)),
                      aR=hand('R', (-.52, -.78, h - .50), (-1, .1, .7), (-.3, -1, 0), (0, 0, -1), (8, -10, -2, 6, 12)),
                      lL=foot('L', (.50, .42, h - .45), (.6, -.1, 1)),
                      lR=foot('R', (-.66, .12, h - .45), (-.8, .1, 1)))
    W, V = person(st)
    keep = bone_w(W, 'neck01', 'neck02', 'neck03', 'head', 'wrist', 'lowerarm02', 'foot') + bone_w(W, 'lowerarm01', 'lowerleg02')
    skin(W, V, (keep[W.base.fv] > .3).any(1))
    face_bits(W, V, glow=.55, pupil=.075, brows=False, eye_at=st['cam']['at'], eye_scale=1.04)
    nails(W, V, long=.016)
    m = gown_mat()
    region = 1 - bone_w(W, 'neck02', 'head', 'lowerarm02', 'wrist', 'foot')
    o, v = shell(W, V, region, .016, m, smooth=10, wrinkle=.016, holes=.16)
    pts = v[np.where((bone_w(W, 'spine05', 'spine01') > .5) & (region > .5))[0]]
    rags(pts[::3], m, (.12, .42), (.02, .06), 90, down=(0, 0, 1))   # turned over with the picture, these hang
    falling(W, V, 1500, (.2, .65), 5)
    face = V['eyes'].mean(0); to_cam = unit(np.array(st['cam']['at']) - face)
    return dict(cam=st['cam'], flip=True, cut='top', size=620,
                lights=[(tuple(face + to_cam * .45 + (-.12, 0, .12)), .14, 2.6, (.8, .9, .95)), ((.1, -2.0, 1.5), .4, 11, (.68, .82, .9)), ((-1.6, -1.4, -.4), .5, 34, (.62, .80, .90)), ((1.7, -.4, 1.6), .3, 30, (.55, .68, 1)), ((.2, -1.6, .2), .3, 6, (.7, .85, .9)), ((0, 1.4, 1.8), .4, 45, (.3, .48, .7))])


def scare_crawl2():
    st = dict(jaw=.12, frown=.2, wide=.5, lid=-.9, brow=.2, locks=300, per=36, thick=1.2, wisps=240, length=.85, part=.01,
              open=[('eye', 1, -.012, .040, .045), ('eye', -1, -.012, .040, .045), (0, -.055, .042, .075)],
              bones=dict(neck01=(0, 3, 0), neck02=(0, 4, 0), head=(2, 5, 0)),
              cam=dict(at=(0, -2.2, 1.56), to=(0, 0, 1.53)))
    W, V = person(st)
    skin(W, V, (bone_w(W, 'neck01', 'head')[W.base.fv] > .3).any(1), sub=3)
    face_bits(W, V, glow=.18, pupil=.085, brows=True, eye_at=st['cam']['at'], eye_scale=.99)
    falling(W, V, 2600, (.16, .55), 11)
    return dict(cam=st['cam'], flip=True, cut='top', size=720, head=.11, fade_bottom=.06,
                lights=[((-.9, -.6, 1.15), .15, 7, (.66, .85, .92)), ((.7, -.2, 1.9), .12, 4, (.6, .72, 1)), ((0, -1.4, 1.5), .3, 1.6, (.7, .8, .85)), ((-.5, .6, 1.8), .2, 12, (.3, .48, .72))])


TALLMAN = dict(mix=dict(caucasian=1), weight=-1.0, muscle=-.6, height=.8, years=60,
               detail={'head/head-oval': .8, 'neck/neck-scale-vert-incr': 1.0, 'neck/neck-scale-horiz-decr': .6})


def lank(co):
    """Longer in the leg and the neck than anyone is. MakeHuman space: y up."""
    y = co[:, 1].copy(); lo = y.min(); H = y.max() - lo
    hip = lo + .50 * H; neck = lo + .84 * H
    new = np.where(y < hip, lo + (y - lo) * 1.55, y + (hip - lo) * .55)
    new = np.where(y > neck, new + (y - neck) * .15, new)
    co[:, 1] = new
    co[:, 0] *= np.where(np.abs(co[:, 0]) < 3.5, .88, 1); co[:, 2] *= .9


def faceless(W, V):
    """Smooth the face away: what is left is skin over hollows."""
    base = W.base; F = base.fv[base.body]; hw = V['head_w']
    used = np.unique(F); v = V['body']
    sel = used[hw[used] > .8]
    a = np.concatenate([F[:, k] for k in range(4)]); b = np.concatenate([F[:, (k + 1) % 4] for k in range(4)])
    m = hw[a] > .8; a2 = np.concatenate([a[m], b[hw[b] > .8]]); b2 = np.concatenate([b[m], a[hw[b] > .8]])
    for _ in range(90):
        s = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(s, a2, v[b2]); np.add.at(c, a2, 1)
        v[sel] = v[sel] * .3 + .7 * s[sel] / np.maximum(c[sel], 1)[:, None]
    c = v[sel].mean(0)
    v[sel] = c + (v[sel] - c) * 1.07


def blank_skin():
    n = nodes('blank'); p = n.p
    col = n.mix(n.step(n.noise(20, 5), .42, .70), (.66, .67, .62), (.44, .47, .47))
    col = n.mix(n.step(n.noise(55, 4), .58, .74, 0, .35), col, (.18, .17, .18))
    n.L(col, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .38
    p.inputs['Subsurface Weight'].default_value = .2; p.inputs['Subsurface Scale'].default_value = .006
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .003
    n.L(n.noise(160, 4), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def longarms(co):
    lank(co)
    x = co[:, 0]; a = np.abs(x); sel = a > 2.0
    co[:, 0] = np.where(sel, np.sign(x) * (2.0 + (a - 2.0) * 1.5), x)


def loft(name, path, m, n=80, per=8, fold=.05, gap_from=1.1, ragged=0.0):
    """path: (point, half width, half depth, side axis). One cloth along it, closed round."""
    vs, fs = [], []; rows = (len(path) - 1) * per + 1
    P_ = [np.array(p[0], float) for p in path]
    for j in range(rows):
        t = j / per; i = min(int(t), len(path) - 2); u = t - i
        p0, p1, p2, p3 = (P_[max(0, min(len(P_) - 1, i + k))] for k in (-1, 0, 1, 2))
        c = .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
        axis = unit((p2 - p0) * (1 - u) + (p3 - p1) * u)
        w = path[i][1] * (1 - u) + path[i + 1][1] * u; d = path[i][2] * (1 - u) + path[i + 1][2] * u
        side_ = unit(np.asarray(path[i][3]) * (1 - u) + np.asarray(path[i + 1][3]) * u)
        front = unit(np.cross(axis, side_)); across = unit(np.cross(front, axis))
        f_ = j / (rows - 1)
        for k in range(n):
            a_ = 2 * math.pi * k / n
            k_ = 1 + fold * f_ * math.sin(a_ * 11 + 2 * noise.noise((a_ * 2, f_ * 3, 3))) + .05 * noise.noise((a_ * 4, f_ * 9, 7))
            q = c + (across * w * math.cos(a_) + front * d * math.sin(a_)) * k_
            if j == rows - 1 and ragged: q = q - axis * ragged * abs(noise.noise((a_ * 7, 2, 5)))
            vs.append(q)
    for j in range(rows - 1):
        gap = .5 * max(0.0, j / (rows - 1) - gap_from)
        for k in range(n):
            if gap and abs(math.remainder(2 * math.pi * (k + .5) / n - math.pi / 2, 2 * math.pi)) < gap: continue
            fs.append((j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k))
    o = add_mesh(name, vs, fs, m)
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = .004
    return o


def tall_figure(st, look, roll, gape=1.0):
    """Barefoot, one long worn coat, and a head with nothing on it."""
    W, V = person(st, male=dict(TALLMAN), stretch=longarms)
    rig = W.rig; pose = V['pose']; R = pose[0]
    thin(W, V, [(f'finger{i}-{j}.{s_}', .78) for s_ in 'LR' for i in (1, 2, 3, 4, 5) for j in (1, 2, 3)])
    pale = blank_skin()
    # arms that reach the knees: drawn down from the shoulders
    low = {}
    for s_ in 'LR':
        top_z = rig.at(pose, f'upperarm01.{s_}')[2]
        w = np.clip(rig.W[:, rig.tree(f'upperarm01.{s_}')].sum(1), 0, 1)
        lift = dict(L=.055, R=-.025)[s_]
        V['body'][:, 2] -= w * np.maximum(top_z - V['body'][:, 2], 0) * .45
        for b_ in ('upperarm01', 'lowerarm01', 'wrist'):
            q = rig.at(pose, f'{b_}.{s_}').copy(); q[2] -= max(top_z - q[2], 0) * .45 - lift; low[f'{b_}.{s_}'] = q
        V['body'][:, 2] += w * lift
    keep = bone_w(W, 'wrist', 'lowerarm02', 'foot', 'lowerleg02')
    skin_o = mesh('body', V['body'], W.base.fv, W.base.uv, W.base.fuv, pale, 0, None, W.base.body & (keep[W.base.fv] > .3).any(1))
    s = skin_o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
    coat = cloth('coat', (.17, .105, .048), (.050, .032, .016), .72, 5, 420, .2)
    legs = cloth('trouser', (.035, .033, .030), (.012, .012, .011), .85, 9, 600, .25)
    body = 1 - bone_w(W, 'neck01', 'head', 'wrist', 'foot')
    shell(W, V, body * bone_w(W, 'upperleg01', 'upperleg02', 'lowerleg01'), .010, legs, smooth=12, wrinkle=.006, name='trousers')
    at = lambda b: rig.at(pose, b)
    side = lambda b: R[rig.ix[b]] @ np.array((1.0, 0, 0))
    sh = (at('upperarm01.L') + at('upperarm01.R')) / 2; hips = (at('upperleg01.L') + at('upperleg01.R')) / 2
    knees = (at('lowerleg01.L') + at('lowerleg01.R')) / 2
    feet = (at('foot.L') + at('foot.R')) / 2
    wide = float(np.linalg.norm(at('upperarm01.L') - at('upperarm01.R'))) / 2
    path = [(at('neck01') + (at('neck02') - at('neck01')) * .3, .055, .055, side('spine01')),
            (sh * .6 + at('neck01') * .4, wide * .80, .080, unit(side('spine01') + (0, 0, .24))),
            (sh * .85 + at('spine02') * .15 + (0, .012, .012), wide * 1.02, .092, unit(side('spine01') + (0, 0, .18))),
            (at('spine02'), wide * .84, .092, side('spine02')),
            (at('spine04'), .125, .088, side('spine04')),
            (hips, .150, .105, side('root')),
            (knees, .160, .105, side('root')),
            (knees * .55 + feet * .45, .190, .125, side('root'))]
    loft('coat', path, coat, fold=.09, gap_from=.72, ragged=.09)
    for s_ in 'LR':
        a, b, c = low[f'upperarm01.{s_}'], low[f'lowerarm01.{s_}'], low[f'wrist.{s_}']
        inward = unit(sh - a)
        tube([a + inward * .05, a + (b - a) * .12, a + (b - a) * .55, b, b + (c - b) * .5, b + (c - b) * .9],
             [.045, .056, .044, .040, .032, .030], coat, 8)
    wrapped_head(W, V, look, roll, gape)
    # the collar, standing open
    nb = at('neck01'); sx = -side('spine01')
    loft('collar', [(nb + (0, 0, -.015), .070, .064, sx), (nb + (0, -.012, .050), .100, .088, sx)], coat, fold=.04, gap_from=-1.6)
    return W, V


def linen():
    n = nodes('linen'); p = n.p
    col = n.mix(n.step(n.noise(9, 6), .40, .64), (.33, .29, .21), (.13, .115, .085))
    col = n.mix(n.step(n.noise(31, 5), .55, .72, 0, .8), col, (.085, .065, .035))
    col = n.mix(n.attr('wet'), col, (.006, .004, .003))
    n.L(col, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .85
    n.L(n.mth('MULTIPLY', n.mth('SUBTRACT', 1.0, n.attr('wet')), .15), p.inputs['Specular IOR Level'])
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .0025
    n.L(n.mth('ADD', n.noise(130, 3), n.mth('MULTIPLY', n.noise(38, 4, dist=1.6), 2.0)), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def wrapped_head(W, V, look, roll, gape=1.0):
    """A head bound tight in old linen: cloth stretched over the face, sinking into eyes and open mouth."""
    rig = W.rig; R = V['pose'][0]; H = R[rig.ix['head']]; base = W.base
    hw = V['head_w']; F = base.fv[base.body]; F = F[(hw[F] > .5).all(1)]
    hv = V['body'][np.unique(F)]; c = (hv.min(0) + hv.max(0)) / 2
    tree = bvh(V['body'], F)
    n, m_ = 200, 150
    th = np.linspace(0, 2 * math.pi, n, endpoint=False); el = np.linspace(-1.35, math.pi / 2, m_)
    D_ = np.array([[(math.cos(e) * math.sin(t), -math.cos(e) * math.cos(t), math.sin(e)) for t in th] for e in el])
    r = np.full((m_, n), np.nan)
    for j in range(m_):
        for i in range(n):
            d = H @ D_[j, i]
            hit_ = tree.ray_cast(Vector(c + d * .4), Vector(-d), .4)
            if hit_[0] is not None: r[j, i] = .4 - hit_[3]
    r = np.where(np.isnan(r), .055, np.clip(r, .045, .16))
    def blur(a, k):
        for _ in range(k):
            a = (a + np.roll(a, 1, 1) + np.roll(a, -1, 1) + np.vstack([a[:1], a[:-1]]) + np.vstack([a[1:], a[-1:]])) / 5
        return a
    r = np.maximum(blur(r, 4), blur(r, 40) * .97) + .006   # cloth bridges what it cannot follow
    r = blur(r, 3)
    P_ = D_ * r[..., None]
    local = lambda p_: (p_ - c) @ H
    eyes = [local(V['eyes'][V['eyesg'] == sg].mean(0)) for sg in (1, -1)]
    mouth = local(V['body'][(V['lips'] > .6) & (V['head_w'] > .5)].mean(0))
    x, y, z = P_[..., 0], P_[..., 1], P_[..., 2]
    front = ramp(-y, .02, .05)
    dent = np.zeros_like(r); wet = np.zeros_like(r); rim = np.zeros_like(r)
    for e in eyes:
        q = np.sqrt(((x - e[0] * 1.05) / .022) ** 2 + ((z - e[2] + .002) / .017) ** 2)
        dent += front * .022 * np.exp(-q ** 4); rim += front * .004 * np.exp(-((q - 1.35) / .3) ** 2)
        wet = np.maximum(wet, np.clip(1.3 * front * np.exp(-(q / 1.1) ** 4), 0, .92))
    mz = mouth[2] - .006 * gape
    q = np.sqrt((x / (.026 * gape)) ** 2 + ((z - mz) / (.038 * gape)) ** 2)
    dent += front * .052 * gape * np.exp(-q ** 4); rim += front * .006 * np.exp(-((q - 1.25) / .25) ** 2)
    wet = np.maximum(wet, np.clip(1.9 * front * np.exp(-(q / 1.25) ** 4), 0, 1))
    drip = front * np.exp(-((x - .006) / .012) ** 2) * ramp(mz - z, .02, .035) * (1 - ramp(mz - z, .06, .1))
    wet = np.maximum(wet, drip * .7)
    # turns of the bandage, and creases dragged out from the mouth
    turn = np.mod((z + x * .28) / .034, 1.0); turn2 = np.mod((z - x * .45) / .061 + .3, 1.0)
    crease = .0022 * turn ** 3 + .0016 * turn2 ** 4 + .0012 * np.sin(np.arctan2(z - mz, x) * 17) * np.exp(-((q - 2.0) / .8) ** 2) * front
    crease *= 1 - np.clip(wet * 1.2, 0, 1)
    r2 = r - dent + rim + crease
    P_ = D_ * r2[..., None]
    f = unit(np.array(look, float)); up = np.array((0, 0, 1.0))
    if abs(f @ up) > .9: up = np.array((0, 1.0, 0))
    up = unit(up - f * (up @ f)); side_ = np.cross(-f, up)
    H2 = rot(Vector(f), math.radians(roll)) @ np.stack([side_, -f, up], 1)
    c2 = c + np.array((0, 0, .012))
    vs = c2 + P_.reshape(-1, 3) @ H2.T * 1.24
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m_ - 1) for i in range(n)]
    cl = linen()
    add_mesh('wrap', vs, fs, cl, wet=wet.ravel())
    # gathered at the throat, tied, one end come loose
    nb = rig.at(V['pose'], 'neck01') + (0, 0, -.03)
    chin = c2 + H2 @ np.array((0, .012, -.085))
    th_ = nb + (chin - nb) * .52
    loft('gather', [(chin + H2 @ np.array((0, .030, -.004)), .036, .034, H2[:, 0]), (th_ + (0, .006, 0), .034, .034, H2[:, 0]), (nb, .062, .062, (1, 0, 0))], cl, fold=.0, gap_from=2)
    for o_ in [D.objects['gather']]:
        for v_ in o_.data.vertices:
            p_ = np.array(v_.co); axis = p_ - th_
            a_ = math.atan2(axis[1], axis[0])
            v_.co = Vector(p_ + unit(np.array((axis[0], axis[1], 0))) * .006 * math.sin(a_ * 14 + p_[2] * 90))
    cord = flat('cord', (.085, .062, .035), .85, .2)
    for dz, tl in ((.006, .006), (-.008, -.005)):
        tube([th_ + (.043 * math.cos(t), .043 * math.sin(t), dz + tl * math.cos(t * 1 + .7)) for t in np.linspace(0, 2 * math.pi, 40)], .0065, cord)
    k = th_ + np.array((.014, -.047, 0))
    tube([k + (-.012, 0, .008), k + (.006, -.008, -.006), k + (.012, 0, .010), k + (-.008, -.008, -.010), k + (-.012, 0, .008)], .0062, cord)
    for dx, L in ((-.012, .10), (.016, .15)):
        tube([k, k + (dx, -.02, -L * .5), k + (dx * 1.6, -.014, -L)], .005, cord)
    # the loose strip, down to the chest
    s0 = th_ + np.array((-.022, -.048, -.008)); vs, fs = [], []
    for i in range(26):
        t = i / 25
        q_ = s0 + np.array((-.035 * t + .012 * math.sin(t * 7), -.085 * math.sin(math.pi * min(1, t * 1.4) / 2) - .02 * t, -.46 * t))
        wdt = .024 * (1 - .45 * t); tw = .9 * math.sin(t * 4.5)
        d_ = np.array((math.cos(tw), math.sin(tw), .05)) * wdt / 2
        vs += [q_ - d_, q_ + d_]
    for i in range(25): fs.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    add_mesh('strip', vs, fs, cl, wet=np.repeat(np.linspace(.1, .55, 26), 2))
    V['headc'] = c2


TALL_LIGHTS = [((-2.2, -1.0, 1.9), .4, 45, (.62, .78, .90)), ((2.0, .3, 2.2), .3, 55, (.45, .6, 1)), ((.6, -2.4, .4), .6, 8, (.6, .75, .8)), ((-.8, 1.6, 2.4), .4, 40, (.3, .48, .7))]


def scare_tall():
    st = dict(jaw=1.0, frown=.3, lid=-.2, fingers=1.9, bones=dict(spine03=(8, 0, 0), spine02=(9, 0, 0), spine01=(6, 0, 0), neck01=(8, 0, 0)),
              arms=dict(aL=hand('L', (.33, -.05, .86), (.3, 1, 0), (.10, -.1, -1), (-.2, -1, 0), (6, 8, 12, 16, 20), 5),
                        aR=hand('R', (-.33, -.05, .86), (-.3, 1, 0), (-.10, -.1, -1), (.2, -1, 0), (6, 8, 12, 16, 20), 5)),
              cam=dict(at=(0, -9, 1.0), to=(0, 0, .9)))
    W, V = tall_figure(st, (.06, -1, -.22), -13)
    c = V['headc']
    return dict(cam=st['cam'], cut='bottom', size=700, lights=TALL_LIGHTS + [(tuple(c + (-.45, -.9, .1)), .25, 6, (.75, .86, .92))], fade_bottom=0)


def scare_tall2():
    st = dict(jaw=1.0, frown=.3, lid=-.2, fingers=2.0,
              bones=dict(root=(8, 0, -62), spine05=(14, 0, 0), spine04=(20, 0, 0), spine03=(24, 0, 0), spine02=(24, 0, 0), spine01=(20, 0, 0),
                         neck01=(-6, 0, 6), neck02=(-14, 4, 10), neck03=(-18, 6, 22), head=(-22, 6, 30)),
              cam=dict(at=(0, -9, 1.1), to=(0, 0, .8)))
    # the arms hang straight from shoulders that are now far out in front
    st['arms'] = dict(aL=hand('L', (-.42, -.10, .34), (.8, .5, .2), (0, 0, -1), (-.5, -.8, 0), (6, 10, 14, 20, 24)),
                      aR=hand('R', (-.62, .12, .40), (.8, .5, .2), (0, 0, -1), (.5, .8, 0), (6, 10, 14, 20, 24)))
    W, V = tall_figure(st, (.10, -.92, -.38), 7, 1.3)
    c = V['headc']
    return dict(cam=st['cam'], cut='bottom', size=700, lights=TALL_LIGHTS + [(tuple(c + (-.3, -.8, -.45)), .25, 8, (.75, .86, .92))], fade_bottom=0)


def porcelain(name, lips=(.28, .03, .03), cracks=1.0):
    n = nodes(name); p = n.p
    col = n.mix(n.step(n.noise(14, 5), .45, .68), (.72, .66, .56), (.50, .43, .33))
    col = n.mix(n.attr('blush'), col, (.55, .16, .12))
    col = n.mix(n.attr('lips'), col, lips)
    col = n.mix(n.attr('sock'), col, (.14, .07, .05))
    v = n.nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 24
    warp = n.nt.nodes.new('ShaderNodeVectorMath'); warp.operation = 'ADD'
    t = n.nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 30; n.L(n.pos, t.inputs['Vector'])
    sc = n.nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = .06; n.L(t.outputs['Color'], sc.inputs[0])
    n.L(n.pos, warp.inputs[0]); n.L(sc.outputs[0], warp.inputs[1]); n.L(warp.outputs[0], v.inputs['Vector'])
    crack = n.mth('MULTIPLY', n.step(v.outputs['Distance'], 0, .016, cracks, 0), n.step(n.noise(9, 3), .46, .56))
    col = n.mix(crack, col, (.05, .03, .02))
    n.L(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .16; p.inputs['Coat Weight'].default_value = .4
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .6; b.inputs['Distance'].default_value = .002
    n.L(n.mth('SUBTRACT', 1.0, crack), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


DOLLFACE = dict(mix=dict(caucasian=1), weight=.3, muscle=-.5, height=0, years=20,
                detail={'head/head-round': .9, 'eyes/l-eye-scale-incr': 1.0, 'eyes/r-eye-scale-incr': 1.0, 'nose/nose-scale-horiz-decr': .8,
                        'mouth/mouth-scale-horiz-decr': .7, 'cheek/l-cheek-volume-incr': .7, 'cheek/r-cheek-volume-incr': .7})


def doll(turned):
    """An old porcelain doll, sitting: a painted head and hands, a velvet dress with lace."""
    head = dict(neck01=(0, 0, 0), head=(14, 0, 0)) if turned else dict(neck01=(0, 4, 0), neck02=(0, 8, 0), head=(-4, 9, 0))
    st = dict(jaw=.08, frown=-.15, lid=-.75, brow=.6, bones=head)
    W, V = person(st, female=DOLLFACE)
    neck = W.rig.at(V['pose'], 'neck01')
    k = 1.38   # a head far too big for the body, as dolls have
    top = np.array((0, 0, .40))
    move = lambda v: (v - neck) * k + top
    for key in ('body', 'eyes', 'brows', 'lashes'): V[key] = move(V[key])
    mouth = move(V['mouthc']); eyes = {sg: V['eyes'][V['eyesg'] == sg].mean(0) for sg in (1, -1)}
    yaw = math.radians(68 if turned else -6)
    Ry = rz(yaw); piv = np.array((0, 0, .40))
    spin = lambda v: (v - piv) @ Ry.T + piv
    for key in ('body', 'eyes', 'brows'): V[key] = spin(V[key])
    mouth = spin(mouth); eyes = {sg: spin(c) for sg, c in eyes.items()}
    base = W.base
    keep = base.body & (bone_w(W, 'neck01', 'head')[base.fv] > .4).any(1)
    o = mesh('head', V['body'], base.fv, base.uv, base.fuv, porcelain('china'), 0, None, keep)
    used = np.array(sorted({int(x) for f in base.fv[keep] for x in f}))
    cheek = np.zeros(len(base.co))
    for sg in (1, -1):
        c = (eyes[sg] + mouth) / 2 + Ry @ np.array((sg * .035, -.01, -.01))
        cheek = np.maximum(cheek, np.exp(-(np.linalg.norm(V['body'] - c, axis=1) / .036) ** 2))
    socket = np.zeros(len(base.co))
    for sg in (1, -1):
        d = np.linalg.norm((V['body'] - eyes[sg]) * (1, 1, 1.3), axis=1)
        socket = np.maximum(socket, np.exp(-((d - .026) / .012) ** 2) * .8)
    lips = np.exp(-(np.linalg.norm((V['body'] - mouth) * (1, .6, 1.9), axis=1) / .03) ** 4)
    for key, val in (('blush', cheek * .7), ('lips', np.clip(lips, 0, 1)), ('sock', socket)):
        attribute(o, key, val, used)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 3
    for sg in (1, -1):
        pts = V['eyes'][V['eyesg'] == sg]; c = (pts.min(0) + pts.max(0)) / 2
        r = float(np.ptp(pts, axis=0).max()) / 2 * 1.02
        ghost.eyeball(c, r, c + Ry @ np.array((0 if turned else .1, -3, 0)), .16, .25 if not turned else .05, 3 + sg)
    bp = W.proxies['brows']
    tex = people.tinted_alpha(f'{bp.dir}/{os.path.basename(bp.dir)}.png', (60, 34, 22), f'{people.OUT}/tex/dbrow.png', 1.0)
    mesh('brows', V['brows'], bp.fv, bp.uv, bp.fuv, people.tex_mat('dbrow', tex, rough=.5, alpha=True, spec=.1), 0)
    # ringlets and a bonnet
    hair = ghost.flat('curl', (.045, .016, .008), .3, .35)
    cen = V['body'][used][V['body'][used][:, 2] > mouth[2]].mean(0)
    rad = float(np.linalg.norm(V['body'][used] - cen, axis=1)[V['body'][used][:, 2] > cen[2]].max())
    loc = lambda q: cen + Ry @ (np.array(q) * rad)
    r = random.Random(7)
    head_v = V['body'][used]
    Hm = (head_v - cen) @ Ry   # the head's own axes
    cap = {int(i) for i, q in zip(used, Hm) if q[2] + q[1] * .75 > rad * .42 or (q[1] > rad * .15 and q[2] > -rad * .35)}
    F = base.fv[keep]; F = F[[all(int(x) in cap for x in f) for f in F]]
    vs = V['body'] + normals_of(V['body'], base.fv[keep]) * .004
    ids = np.unique(F); re = -np.ones(len(vs), int); re[ids] = np.arange(len(ids))
    o_ = add_mesh('cap', vs[ids], [tuple(re[f]) for f in F], hair)
    s_ = o_.modifiers.new('s', 'SUBSURF'); s_.levels = s_.render_levels = 2
    for i in cap:
        for _ in range(3):
            q = vs[i] + np.array([r.gauss(0, .003) for _ in range(3)])
            out = unit(q - cen); d = unit(np.cross(np.cross(out, (0, 0, -1)), out))
            strands([[q, q + d * .012 + out * .004, q + d * .025 + out * .003]], [.0006], hair)
    for i in range(46):   # ringlets down both sides and behind
        a_ = (1 if i % 2 else -1) * r.uniform(1.15, 3.14)
        start = loc((math.sin(a_) * .95, -math.cos(a_) * .9, r.uniform(.1, .45)))
        L = rad * r.uniform(.9, 1.6); rr_ = rad * r.uniform(.07, .10); ph = r.uniform(0, 6.3)
        out = unit(np.array((start[0] - cen[0], start[1] - cen[1], 0)))
        ax = lambda t: start + out * rad * .22 * math.sin(t * 1.6) + np.array((0, 0, -L * t))
        side_ = np.cross(out, (0, 0, 1))
        for k in range(5):
            pts = [ax(t) + (out * math.cos(t * 26 + ph + k * .25) + side_ * math.sin(t * 26 + ph + k * .25)) * rr_ * (1 - .35 * t) for t in np.linspace(0, 1, 90)]
            strands([pts], [.0012], hair)
    velvet = cloth('velvet', (.028, .10, .062), (.010, .038, .03), .75, 9, 800, .8)
    lace = cloth('lace', (.55, .50, .38), (.28, .22, .13), .8, 14, 260, .3)
    ribbon = cloth('ribbon', (.055, .035, .02), (.02, .012, .008), .5, 12, 600, .4)
    lathe([(.29, .005), (.27, .035), (.20, .085), (.13, .14), (.085, .20), (.068, .255)], velvet, wave=.11, waves=17, squash=.9)
    lathe([(.305, .0), (.295, .012), (.28, .03)], lace, wave=.1, waves=44, squash=.9)
    lathe([(.066, .25), (.085, .30), (.09, .345), (.07, .375), (.045, .395), (.034, .41)], velvet, squash=.75)
    lathe([(.04, .398), (.082, .372), (.10, .352)], lace, wave=.14, waves=30, squash=.8)
    lathe([(.07, .25), (.075, .265), (.07, .28)], ribbon, squash=.8)
    for i in range(3): lathe([(0, 0), (.007, .004), (0, .012)], ribbon, (0, -.072, .292 + i * .022), 12)
    for sg in (1, -1):
        sh = np.array((sg * .085, -.005, .35)); el = np.array((sg * .15, -.06, .24)); wr = np.array((sg * .165, -.175, .135))
        lathe([(.012, -.045), (.043, -.02), (.047, .01), (.03, .04), (.008, .048)], velvet, tuple(sh + (sg * .012, 0, -.012)), 36, wave=.08, waves=11)
        tube([sh, el, el + (wr - el) * .75], [.026, .022, .017], velvet)
        tube([el + (wr - el) * .72, el + (wr - el) * .82], [.022, .019], lace)
        tube([el + (wr - el) * .8, wr], [.012, .009], porcelain_flat())
        for f in range(4):
            a = wr + np.array((sg * (f - 1.5) * .010, -.004, -.003))
            tube([wr, a + (sg * (f - 1.5) * .003, -.022, -.008), a + (sg * (f - 1.5) * .006, -.036, -.028 + .006 * (f % 2))], [.009, .0062, .0045], porcelain_flat(), 3)
        hip = np.array((sg * .06, -.10, .065)); ankle = np.array((sg * (.15 if sg > 0 else .11), -.37, .04))
        tube([hip, (hip + ankle) / 2 + (0, 0, .012), ankle], [.033, .026, .018], lace)
        shoe = cloth('shoe', (.02, .012, .008), (.006, .004, .003), .28, 12, 300, 0)
        tube([ankle + (0, .01, 0), ankle + (sg * .006, -.035, -.004), ankle + (sg * .012, -.07, .004)], [.025, .031, .016], shoe)
        tube([ankle + (-.022, -.012, .024), ankle + (0, -.02, .036), ankle + (.022, -.012, .024)], .004, shoe)
    cam = dict(at=(.25 if turned else 0, -3.0, .72), to=(0, -.05, .3))
    return dict(cam=cam, cut='bottom', size=600, fade_bottom=0,
                lights=[((-1.0, -.8, .9), .2, 7.5, (.72, .84, .92)), ((.9, .2, .9), .15, 7, (.5, .65, 1)), ((.15, -1.2, .12), .2, 1.2, (.65, .8, .85)), ((-.3, .7, 1.0), .2, 9, (.3, .48, .7))])


def porcelain_flat():
    m = D.materials.get('pflat')
    if not m:
        m = flat('pflat', (.66, .59, .48), .16, .5); m.name = 'pflat'
    return m


def scare_doll(): return doll(True)
def scare_doll2(): return doll(False)


def dummy_skin(n_seams):
    n = nodes('dummy'); p = n.p
    col = n.mix(n.step(n.noise(7, 6), .42, .66), (.56, .43, .27), (.36, .25, .14))
    col = n.mix(n.step(n.noise(30, 5), .57, .70, 0, .85), col, (.09, .055, .03))
    col = n.mix(n.attr('seam'), col, (.02, .012, .008))
    col = n.mix(n.attr('lips'), col, (.20, .02, .02))
    col = n.mix(n.attr('inside'), col, (0, 0, 0))
    n.L(col, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .2; p.inputs['Coat Weight'].default_value = .5
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .003
    n.L(n.mth('SUBTRACT', n.mth('MULTIPLY', n.noise(60, 3), .15), n.attr('seam')), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


MANNEQUIN = dict(mix=dict(caucasian=1), weight=-.85, muscle=-.3, height=.7, years=26,
                 detail={'head/head-oval': .9, 'neck/neck-scale-vert-incr': .7, 'eyes/l-eye-scale-incr': .4, 'eyes/r-eye-scale-incr': .4})


def dummy(smiling):
    st = dict(jaw=.3 if smiling else 0, frown=-1.6 if smiling else 0, wide=1.6 if smiling else 0, lid=-.6 if smiling else -.1, brow=.1, fingers=1.05,
              bones=dict(neck02=(0, 9, 0), head=(0, 12, 0)) if smiling else dict(head=(4, 0, 0)),
              arms=dict(aL=hand('L', (.30, -.04, .83), (.4, 1, 0), (.12, -.2, -1), (-1, 0, 0), (5, 4, 6, 8, 10)),
                        aR=hand('R', (-.27, -.10, 1.02), (-1, .6, 0), (.1, -.9, -.2), (0, 0, -1), (5, 0, 8, 16, 24))),
              cam=dict(at=(0, -8, 1.0), to=(0, 0, .87)))
    W, V = person(st, female=MANNEQUIN)
    if not smiling: faceless(W, V)
    base = W.base
    yaw = 0 if smiling else math.radians(42)
    Ry = rz(yaw)
    for key in ('body', 'eyes', 'brows', 'lashes', 'teeth'): V[key] = V[key] @ Ry.T
    V['mouthc'] = Ry @ V['mouthc']
    pose = (np.array([Ry @ r for r in V['pose'][0]]), V['pose'][1] @ Ry.T)
    V['pose'] = pose; V['normals'] = V['normals'] @ Ry.T
    rig = W.rig; seam = np.zeros(len(base.co))
    for bone, axis_to, w in [('neck01', 'head', .007), ('upperarm01', 'lowerarm01', .006), ('lowerarm01', 'wrist', .006), ('wrist', None, .005), ('spine04', 'spine02', .006)]:
        for s_ in ('.L', '.R', ''):
            if bone + s_ not in rig.ix: continue
            c = rig.at(pose, bone + s_)
            i = rig.ix[bone + s_]; d = unit(pose[0][i] @ (rig.tail[i] - rig.head[i]))
            if bone == 'upperarm01': c = c + d * .035
            rel = V['body'] - c
            near = np.linalg.norm(rel, axis=1) < .11
            seam = np.maximum(seam, near * np.exp(-((rel @ d) / w) ** 2))
    o = mesh('body', V['body'], base.fv, base.uv, base.fuv, dummy_skin(1), 0, None, base.body)
    used = np.array(sorted({int(x) for f in base.fv[base.body] for x in f}))
    attribute(o, 'seam', seam, used); attribute(o, 'inside', V['inside'], used)
    attribute(o, 'lips', V['lips'] if smiling else V['lips'] * 0, used)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
    if smiling:
        face_bits(W, V, glow=.25, pupil=.07, brows=True, eye_at=st['cam']['at'])
        import people as p_
        tp = W.proxies['teeth']
        mesh('teeth', V['teeth'], tp.fv, tp.uv, tp.fuv, flat('teeth', (.5, .46, .3), .2, .5), 0, None, p_.enamel(tp))
    # an old shift on it
    ghost.dress_material = lambda: cloth('shift', (.22, .15, .12), (.09, .055, .045), .75, 7)
    ghost.dress(W, V, dict(hem=.62, sleeve=.0001))
    for o_ in list(D.objects):
        if o_.name.startswith('sleeve'): D.objects.remove(o_)
    iron = flat('iron', (.02, .018, .016), .4, .5)
    lathe([(0, 0), (.25, 0), (.25, .02), (.20, .035), (.04, .05), (.022, .06)], iron, (0, .02, -.055), 48)
    tube([(0, .06, -.01), (0, .06, .75)], .014, iron)
    return dict(cam=st['cam'], cut='bottom', size=660, fade_bottom=0,
                lights=[((-1.8, -1.2, 1.7), .35, 38, (.70, .82, .92)), ((1.6, -.2, 2.0), .25, 35, (.5, .65, 1)), ((.3, -2.0, .3), .5, 6, (.65, .78, .8)), ((-.7, 1.3, 2.2), .3, 30, (.3, .48, .7))])


def scare_dummy(): return dummy(False)
def scare_dummy2(): return dummy(True)


OLD = dict(mix=dict(caucasian=1), weight=-.45, muscle=-.5, height=-.3, years=88,
           detail={'head/head-oval': .4, 'cheek/l-cheek-volume-decr': .9, 'cheek/r-cheek-volume-decr': .9, 'cheek/l-cheek-bones-incr': .5, 'cheek/r-cheek-bones-incr': .5,
                   'eyes/l-eye-bag-incr': 1.0, 'eyes/r-eye-bag-incr': 1.0, 'nose/nose-volume-incr': .3})


def old_skin():
    n = nodes('old'); p = n.p
    img = n.nt.nodes.new('ShaderNodeTexImage')
    img.image = D.images.load(f'{people.DATA}/skins/textures/old_lightskinned_female_diffuse.png', check_existing=True)
    hsv = n.nt.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = .35; hsv.inputs['Value'].default_value = .9
    n.L(img.outputs['Color'], hsv.inputs['Color'])
    col = n.mix(n.attr('sock'), hsv.outputs[0], (.04, .02, .02))
    col = n.mix(n.attr('lips'), col, (.09, .04, .045))
    col = n.mix(n.attr('inside'), col, (0, 0, 0))
    n.L(col, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5
    b = n.nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .003
    n.L(n.mth('ADD', n.noise(120, 5), n.mth('MULTIPLY', n.noise(45, 4, dist=1.5), 2.5)), b.inputs['Height']); n.L(b.outputs[0], p.inputs['Normal'])
    return n.m


def bun(W, V, seed=4):
    """Thin grey hair drawn back tight into a knot."""
    rig = W.rig; H = V['pose'][0][rig.ix['head']]
    eyes = V['eyes'].mean(0)
    loc = V['body'] - eyes
    ids = [int(i) for i in np.where(V['scalp'] > .5)[0] if i in set(V['used'].tolist())]
    centre = V['body'][ids].mean(0)
    knot = eyes + H @ np.array((0, .185, -.015))
    tree = bvh(V['body'], W.base.fv[W.base.body])
    m = ghost.flat('grey', (.30, .29, .27), .35, .4)
    r = random.Random(seed)
    for _ in range(2600):
        a = V['body'][ids[r.randrange(len(ids))]] + np.array([r.gauss(0, .006) for _ in range(3)])
        pts = []
        for j in range(14):
            t = j / 13
            q = a + (knot - a) * t
            out = unit(q - centre)
            hit_ = tree.ray_cast(Vector(centre + out * .4), Vector(-out), .4)
            if hit_[0] is not None:
                surf = np.array(hit_[0]) + out * (.003 + .006 * r.random())
                if np.linalg.norm(q - centre) < np.linalg.norm(surf - centre): q = surf
            pts.append(q)
        strands([pts], [.00045], m)
    for _ in range(420):
        u = unit(np.array([r.gauss(0, 1) for _ in range(3)])); w = unit(np.cross(u, (r.gauss(0, 1), r.gauss(0, 1), .4))); x = np.cross(u, w)
        rr_ = r.uniform(.022, .045)
        strands([[knot + (w * math.cos(t) + x * math.sin(t)) * rr_ for t in np.linspace(0, r.uniform(3, 6), 16)]], [.0006], m)
    for _ in range(60):   # loose ones
        a = V['body'][ids[r.randrange(len(ids))]]; out = unit(a - centre)
        pts = [a + out * .012 * j / 6 + np.array((0, 0, -.012 * (j / 3) ** 2)) + np.array((r.gauss(0, .003), r.gauss(0, .003), 0)) for j in range(9)]
        strands([pts], [.0003], m)


def chair(seat=.47, tilt=0.0):
    """A bent-wood rocking chair facing -y."""
    w = wood('chairwood', 'weathered_brown_planks', .9, '#b98256', 1.7, .6, (.25, .55))
    for sg in (1, -1):
        x = sg * .29
        tube([(x, y, .035 + .22 * ((y - .02) / .62) ** 2) for y in np.linspace(-.52, .60, 24)], .028, w)
        tube([(x, -.25, .06), (x, -.26, seat), (x * 1.04, -.27, seat + .22), (x * 1.08, -.30, seat + .235)], .026, w)
        tube([(x, .24, .06), (x, .22, seat), (x * .98, .26, seat + .24), (x * .95, .30, seat + .42), (x * .92, .34, seat + .54)], .027, w)
        tube([(x * 1.08, -.36, seat + .225), (x * 1.1, -.20, seat + .245), (x * 1.08, .08, seat + .235), (x * .97, .27, seat + .25)], .033, w)
        lathe([(.0, 0), (.035, .012), (.03, .045), (0, .06)], w, (x * .92, .34, seat + .535), 20)
    for i in range(7):
        box((-.24 + i * .08, -.02, seat - .022), (.072, .54, .028), w)
    for y, z in ((-.27, .2), (.23, .2)): tube([(-.29, y, z), (.29, y, z)], .018, w)
    tube([(-.27, .33, seat + .46), (-.14, .35, seat + .49), (0, .355, seat + .50), (.14, .35, seat + .49), (.27, .33, seat + .46)], .030, w)
    tube([(-.29, .23, seat + .07), (0, .25, seat + .07), (.29, .23, seat + .07)], .022, w)
    for x in (-.18, -.06, .06, .18):
        tube([(x, .245, seat + .07), (x, .27, seat + .24), (x, .31, seat + .38), (x, .35, seat + .48)], .012, w)


def rocker(turned):
    n_ = 45 if turned else 0
    bones = dict(spine05=(6, 0, 0), spine02=(8, 0, 0), spine01=(6, 0, 0),
                 neck01=(2, 0, n_), neck02=(2, 0, n_), neck03=(0, 4 if turned else 0, n_), head=(-6 if turned else 10, 14 if turned else 3, n_))
    h = .95
    st = dict(jaw=.35 if turned else 0, frown=-1.1 if turned else .3, wide=1.0 if turned else 0, lid=-.85 if turned else 0, brow=.2, fingers=1.25, bones=bones,
              arms=dict(aL=hand('L', (.31, -.27, h + .12), (.8, .8, 0), (0, -1, -.1), (0, 0, -1), (10, 15, 30, 40, 45)),
                        aR=hand('R', (-.31, -.27, h + .12), (-.8, .8, 0), (0, -1, -.1), (0, 0, -1), (10, 15, 30, 40, 45)),
                        lL=foot('L', (.13, -.42, h - .40), (.1, -1, .6)), lR=foot('R', (-.13, -.42, h - .40), (-.1, -1, .6))),
              cam=dict(at=(1.35, 2.9, 1.55), to=(0, 0, .72)))
    W, V = person(st, female=OLD)
    # sat down: the hips on the seat
    drop = np.array((0, .08, .58 - W.rig.at(V['pose'], 'root')[2]))
    for k in ('body', 'eyes', 'brows', 'lashes', 'teeth'): V[k] = V[k] + drop
    V['pose'] = (V['pose'][0], V['pose'][1] + drop); V['mouthc'] = V['mouthc'] + drop
    keep = bone_w(W, 'neck01', 'head', 'wrist', 'lowerarm02')
    skin(W, V, (keep[W.base.fv] > .3).any(1), old_skin(), sub=2)
    face_bits(W, V, glow=.5 if turned else .1, pupil=.055, brows=True, eye_at=st['cam']['at'])
    if turned:
        tp = W.proxies['teeth']
        mesh('teeth', V['teeth'], tp.fv, tp.uv, tp.fuv, flat('teeth', (.22, .18, .08), .25, .5), 0, None, people.enamel(tp))
    bun(W, V)
    dress = cloth('dress', (.055, .042, .060), (.022, .016, .026), .85, 9, 500, .35)
    region = 1 - bone_w(W, 'neck02', 'head', 'wrist', 'foot')
    shell(W, V, region, .014, dress, smooth=10, wrinkle=.012)
    shawl = cloth('shawl', (.16, .14, .12), (.06, .05, .045), .95, 30, 120, .5)
    up = region * np.clip((V['body'][:, 2] - (W.rig.at(V['pose'], 'spine02')[2] - .12)) > 0, 0, 1) * (1 - bone_w(W, 'lowerarm01'))
    o, v = shell(W, V, up, .040, shawl, smooth=12, wrinkle=.014, seed=8, name='shawl')
    sel = v[np.where(up > .5)[0]]; low = sel[sel[:, 2] < sel[:, 2].min() + .09]
    rags(low, shawl, (.05, .14), (.008, .018), 160)
    # a blanket over the lap, falling to the floor
    blanket = cloth('blanket', (.10, .045, .030), (.035, .02, .018), .9, 11, 180, .5)
    NU, NV = 50, 40
    vs, fs = [], []
    for j in range(NV):
        t = j / (NV - 1)
        y = .06 - .52 * min(1, t / .55); z = .66 - .03 * t - max(0, t - .55) / .45 * .56
        for i in range(NU):
            u = i / (NU - 1) * 2 - 1
            vs.append((u * (.24 + .05 * t), y - .02 * math.sin(u * 9) * max(0, t - .4), z - .10 * u ** 4 + .014 * noise.noise((u * 4, t * 7, 1))))
    for j in range(NV - 1):
        for i in range(NU - 1): a = j * NU + i; fs.append((a, a + 1, a + NU + 1, a + NU))
    add_mesh('blanket', vs, fs, blanket)
    chair()
    return dict(cam=st['cam'], cut='bottom', size=620, fade_bottom=0,
                lights=[((-1.2, 1.6, 1.9), .4, 30, (.66, .80, .92)), ((1.9, .4, 1.6), .25, 24, (.55, .7, 1)), ((.9, 2.2, .5), .5, 7, (.65, .75, .8)), ((-1.0, -1.2, 2.2), .3, 45, (.32, .5, .75)), ((2.2, 2.4, 1.3), .5, 22, (.75, .82, .88))])


def scare_rocker(): return rocker(False)
def scare_rocker2(): return rocker(True)


def wet_skin(W, V, keep):
    m = ghost.skin_material()
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Coat Weight'].default_value = .5; p.inputs['Coat Roughness'].default_value = .08
    return skin(W, V, keep, m, sub=3)


def scare_hand():
    """Four fingers come up from behind the rim and hook over it towards us."""
    st = dict(jaw=0, frown=0, lid=0, fingers=1.75, bones={},
              arms=dict(aL=hand('L', (.20, -.42, 1.25), (1, .5, 0), (0, -.75, .66), (0, -.66, -.75), (20, 50, 55, 54, 48))),
              cam=dict(at=(.2, -3, 1.42), to=(.2, -.4, 1.34)))
    W, V = person(st)
    rig = W.rig
    thin(W, V, [(f'finger{i}-{j}.L', .80) for i in (2, 3, 4, 5) for j in (1, 2, 3)])
    R, T = V['pose']
    roots = {i: R[rig.ix[f'finger{i}-1.L']] @ rig.head[rig.ix[f'finger{i}-1.L']] + T[rig.ix[f'finger{i}-1.L']] for i in (2, 3, 4, 5)}
    cx = np.mean([p[0] for p in roots.values()]); moved = V['body'].copy()
    for i in (2, 3, 4, 5):   # the fingers drawn together
        w = np.clip(rig.W[:, [rig.ix[f'finger{i}-{j}.L'] for j in (1, 2, 3)]].sum(1), 0, 1)
        moved[:, 0] += w * (cx - roots[i][0]) * .2
    V['body'] = moved
    V['shift'] = {i: np.array(((cx - roots[i][0]) * .2, 0, 0)) for i in roots}
    ix = [rig.ix[f'finger{i}-{j}.L'] for i in (2, 3, 4, 5) for j in (1, 2, 3)]
    fing = np.clip(rig.W[:, ix].sum(1), 0, 1)
    base = V['body']
    knuckle = np.array([V['pose'][0][rig.ix[f'finger{i}-1.L']] @ rig.head[rig.ix[f'finger{i}-1.L']] + V['pose'][1][rig.ix[f'finger{i}-1.L']] for i in (2, 3, 4, 5)])
    near = np.min([np.linalg.norm(base - k, axis=1) for k in knuckle], axis=0) < .024
    keep = (fing > .45) | (near & (bone_w(W, 'wrist') > .3) & (np.clip(rig.W[:, rig.tree('finger1-1.L')].sum(1), 0, 1) < .1))
    wet_skin(W, V, keep[W.base.fv].all(1))
    back_nails(W, V, 'L', (2, 3, 4, 5), (.035, .018, .016), .0036, .0062)
    pts = base[(fing > .6) & (rig.W[:, rig.tree('wrist.L')].sum(1) > .5)]
    mid = (pts.min(0) + pts.max(0)) / 2
    mid = np.array((mid[0], mid[1], mid[2]))
    cam = dict(at=(mid[0], mid[1] - 2.0, mid[2] + .42), to=tuple(mid))
    return dict(cam=cam, cut='bottom', size=None, width=300, frame=(.28, .28),
                lights=[((mid[0] - .5, mid[1] - .5, mid[2] + .5), .15, 6, (.72, .86, .92)), ((mid[0] + .5, mid[1] - .1, mid[2] + .3), .1, 4, (.55, .68, 1)),
                        ((mid[0], mid[1] + .4, mid[2] + .5), .15, 7, (.35, .52, .75)), ((mid[0], mid[1] - .8, mid[2] - .1), .2, 1.2, (.6, .75, .8))])


def scare_arm():
    st = dict(jaw=0, frown=0, lid=0, fingers=2.0, bones={},
              arms=dict(aL=hand('L', (.40, -.16, .66), (.9, .3, 0), (-.10, -.12, -1), (-.15, -1, .12), (6, 4, 10, 18, 28), splay=9)),
              cam=dict(at=(.3, -4, 1.1), to=(.3, 0, 1.1)))
    def longer(co):
        x = co[:, 0]; a = np.abs(x); sel = a > 1.8
        co[:, 0] = np.where(sel, np.sign(x) * (1.8 + (a - 1.8) * 1.38), x)
    W, V = person(st, stretch=longer)
    bones = [('upperarm01.L', .60), ('upperarm02.L', .56), ('lowerarm01.L', .58), ('lowerarm02.L', .52), ('wrist.L', .80)]
    bones += [(f'finger{i}-{j}.L', .70) for i in (1, 2, 3, 4, 5) for j in (1, 2, 3)]
    thin(W, V, bones, sinew=.10)
    keep = bone_w(W, 'upperarm01', 'upperarm02', 'lowerarm01', 'wrist') * (W.rig.W[:, W.rig.tree('upperarm01.L')].sum(1) > .5)
    wet_skin(W, V, (keep[W.base.fv] > .3).any(1))
    nails(W, V, (.035, .03, .03), .0024, .016, 'L')
    sh = W.rig.at(V['pose'], 'upperarm01.L'); wr = W.rig.at(V['pose'], 'wrist.L')
    mid = (sh + wr) / 2
    return dict(cam=dict(at=(mid[0], mid[1] - 4, mid[2] + .1), to=(mid[0], mid[1], mid[2] - .1)), cut='top', size=660, head=.05, frame=(.85, 1.4),
                lights=[((mid[0] - 1.0, -.7, mid[2] - .1), .25, 34, (.74, .88, .95)), ((mid[0] + .9, .7, mid[2] + .2), .15, 55, (.6, .75, 1)),
                        ((mid[0] - .8, .8, mid[2] - .5), .15, 30, (.6, .78, 1)), ((mid[0], -1.6, mid[2] - .7), .3, 9, (.68, .8, .84))])


def door(open_):
    """An old panelled door in its frame."""
    paint = wood('paint', 'wood_peeling_paint_weathered', 1.3, '#c4d2c6', 2.6, .5, (.45, .8))
    frame_m = wood('frame', 'weathered_brown_planks', 1.1, '#c29c7a', 2.0, .5)
    iron = flat('iron', (.05, .032, .018), .42, .5)
    W_, H = .92, 2.12
    before = set(D.objects)
    # stiles, rails and sunk panels
    for x in (-W_ / 2 + .065, W_ / 2 - .065): box((x, 0, H / 2), (.13, .055, H), paint)
    box((0, 0, H / 2), (.10, .054, H), paint)
    for z, h in ((.11, .22), (.93, .16), (1.55, .12), (H - .065, .13)): box((0, 0, z), (W_ - .26, .056, h), paint)
    for sx in (-1, 1):
        x = sx * (W_ / 4 - .015)
        for z0, z1 in ((.22, .85), (1.01, 1.49), (1.61, H - .13)):
            zc, h = (z0 + z1) / 2, z1 - z0; w = W_ / 2 - .18
            box((x, .012, zc), (w + .02, .016, h + .02), paint, .002)
            box((x, -.006, zc), (w - .09, .03, h - .09), paint, .014)
            for dx, dz, a, b in ((0, h / 2 - .012, w, .024), (0, -h / 2 + .012, w, .024), (w / 2 - .012, 0, .024, h), (-w / 2 + .012, 0, .024, h)):
                box((x + dx, -.02, zc + dz), (a, .022, b), paint, .009)
    bpy.ops.mesh.primitive_uv_sphere_add(location=(.33, -.095, 1.02), radius=.038); o = bpy.context.object; o.data.materials.append(iron); o.data.shade_smooth()
    tube([(.33, -.03, 1.02), (.33, -.08, 1.02)], .014, iron)
    box((.33, -.033, .99), (.055, .012, .17), iron, .004)
    box((.33, -.041, .955), (.012, .006, .03), flat('hole', (0, 0, 0), 1, 0), .002)
    if open_:
        # swung about its left edge, away from us
        piv = Vector((-W_ / 2, 0, 0)); Rm = Matrix.Rotation(math.radians(31), 4, 'Z')
        bpy.context.view_layer.update()
        for o in set(D.objects) - before:
            o.matrix_world = Matrix.Translation(piv) @ Rm @ Matrix.Translation(-piv) @ o.matrix_world
    # the frame, deep, with a lintel moulding
    for x in (-W_ / 2 - .075, W_ / 2 + .075): box((x, .01, (H + .06) / 2), (.13, .14, H + .06), frame_m, .014)
    box((0, .01, H + .10), (W_ + .28, .14, .13), frame_m, .014)
    box((0, -.01, H + .19), (W_ + .40, .18, .05), frame_m, .01)
    for x in (-W_ / 2 - .075, W_ / 2 + .075):
        box((x, -.07, (H + .06) / 2), (.05, .03, H + .02), frame_m, .01)
        box((x, -.02, .09), (.16, .18, .18), frame_m, .012)
    box((0, .0, -.015), (W_ + .02, .16, .035), frame_m, .006)
    black = flat('void', (0, 0, 0), 1, 0)
    for z in (.55, 1.45): box((-W_ / 2 + .012, -.036, z + .1), (.03, .014, .16), iron, .004)
    if open_:
        box((0, .62, H / 2), (W_ + .3, .02, H + .1), black, 0)
        for sg in (-1, 1):
            c = np.array((W_ / 2 - .064 + sg * .030, .16, 1.83 + (sg > 0) * .007))
            ghost.eyeball(c, .017, c + np.array((0, -3, -.9)), .09, .55, 5 + sg)
    else:
        box((0, .06, H / 2), (W_ + .02, .02, H), black, 0)
    return dict(cam=dict(at=(0, -6.0, 1.35), to=(0, 0, 1.12)), cut='bottom', size=700, fade_bottom=0,
                lights=[((-1.9, -1.3, 2.5), .5, 150, (.66, .80, .90)), ((1.6, -.9, .9), .3, 32, (.55, .68, .95)), ((-.2, -2.2, .2), .6, 30, (.6, .72, .78))])


def scare_door(): return door(False)
def scare_door2(): return door(True)


SCARES = {n.replace('_', '-'): f for n, f in list(globals().items()) if n.startswith('scare_')}


# ------------------------------------------------------------------ the shot
def render(name, path):
    s = reset(int(os.environ.get('SPP', 72)), int(os.environ.get('THREADS', 3)))
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.04, .06, .09, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .3
    R_.seed(len(name))
    st = SCARES[name]()
    to = Vector(st['cam']['to'])
    for at, size, power, col in st['lights']:
        l = D.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col
        ob = D.objects.new('a', l); ob.location = at
        ob.rotation_euler = (to - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); link(ob)
    c = D.cameras.new('c'); cam = D.objects.new('c', c); link(cam)
    at = Vector(st['cam']['at']); cam.location = at; q = (to - at).to_track_quat('-Z', 'Y'); cam.rotation_euler = q.to_euler()
    s.camera = cam
    # frame what there is to see
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    inv = cam.matrix_world.inverted()
    xs, ys = [], []
    for o in s.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        ev = o.evaluated_get(dg)
        for corner in ev.bound_box:
            p = inv @ (ev.matrix_world @ Vector(corner))
            if p.z < -.05: xs.append(p.x / -p.z); ys.append(p.y / -p.z)
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    if st.get('frame'):   # a window of so many metres at the target
        d = (to - at).length; w, h = st['frame']
        x0, x1, y0, y1 = -w / 2 / d, w / 2 / d, -h / 2 / d, h / 2 / d
    else:
        pad = .03 * max(x1 - x0, y1 - y0); x0 -= pad; x1 += pad; y0 -= pad; y1 += pad
    w, h = x1 - x0, y1 - y0
    scale = float(os.environ.get('SCALE', 1))
    H = 820 if st.get('size') is None else st['size'] * 1.12
    W = H * w / h
    s.render.resolution_x, s.render.resolution_y = round(W * scale), round(H * scale)
    big = max(w, h)
    c.sensor_fit = 'HORIZONTAL' if w >= h else 'VERTICAL'
    c.sensor_width = c.sensor_height = 36; c.lens = 36 / big
    c.shift_x = (x0 + x1) / 2 / big; c.shift_y = (y0 + y1) / 2 / big
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    np.save(path + '.npy', np.array([st.get('size') or 0, st.get('width', 0), bool(st.get('flip')), dict(bottom=0, top=1)[st['cut']],
                                     st.get('fade_bottom', 0), st.get('head', 0)], float))
    if st.get('only'):   # the row under which nothing is kept
        d = inv @ Vector((st['cam']['to'][0], st['cam']['to'][1], st['only'][0]))
        v = (d.y / -d.z - y0) / h
        np.save(path + '.cut.npy', np.array([1 - v]))


def largest(mask):
    """The biggest connected piece of a mask."""
    left = mask.copy(); best = np.zeros_like(mask)
    while left.sum() > best.sum():
        piece = np.zeros_like(mask); i = np.argmax(left); piece.flat[i] = True
        while True:
            grow = piece.copy()
            grow[1:] |= piece[:-1]; grow[:-1] |= piece[1:]; grow[:, 1:] |= grow[:, :-1].copy(); grow[:, :-1] |= grow[:, 1:].copy()
            grow &= left
            if grow.sum() == piece.sum(): break
            piece = grow
        left &= ~piece
        if piece.sum() > best.sum(): best = piece
    return best


def grade(path, out, name):
    size, width, flip, top, fade, off = np.load(path + '.npy')
    im = Image.open(path).convert('RGBA')
    if os.path.exists(path + '.cut.npy') and os.path.getmtime(path + '.cut.npy') >= os.path.getmtime(path):
        row = int(np.load(path + '.cut.npy')[0] * im.height)
        im = im.crop((0, 0, im.width, max(8, min(im.height, row))))
    if flip: im = im.transpose(Image.FLIP_TOP_BOTTOM)
    if off:
        box_ = im.getchannel('A').getbbox(); im = im.crop((0, box_[1] + int(off * (box_[3] - box_[1])), im.width, im.height))
    a = np.array(im, float) / 255
    rgb, al = a[..., :3], a[..., 3]
    lum = (rgb @ [.299, .587, .114])[..., None]
    rgb = lum + (rgb - lum) * (.72 if name.startswith(('scare-door', 'scare-doll', 'scare-rocker', 'scare-dummy')) else .55)
    rgb = np.clip(rgb * np.array((.93, 1.0, 1.04)), 0, 1)
    rgb = np.clip((rgb ** 1.14) * 1.12, 0, 1)
    h, w = al.shape
    blur = np.array(Image.fromarray((rgb * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(1, h / 300))), float) / 255
    rgb = np.clip(rgb + (rgb - blur) * .4, 0, 1)
    g = np.random.default_rng(3).normal(0, 22, (h, w))
    g = np.array(Image.fromarray((128 + g).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.5)), float) - 128
    rgb = np.clip(rgb + g[..., None] / 255 * (.10 * np.clip(rgb.mean(-1, keepdims=True) * 4, .12, 1)), 0, 1)
    y = np.linspace(0, 1, h)[:, None]
    if not top and name not in ('scare-hand', 'scare-door', 'scare-door2'): rgb = rgb * (1 - .35 * ramp(y * np.ones((h, w)), .6, 1.0))[..., None]
    if fade: al = al * ramp(1 - y * np.ones((h, w)), 0, fade)
    al = np.where(al < .03, 0, al)
    if name == 'scare-hand': al = al * largest(al > .05)
    rgb = np.where(al[..., None] == 0, 0, rgb)
    res = Image.fromarray((np.dstack([rgb, al]) * 255 + .5).astype(np.uint8), 'RGBA')
    res = res.crop(res.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    if name == 'scare-hand': res = res.crop((0, 0, res.width, round(res.height * .94)))
    if width: res = res.resize((int(width), round(res.height * width / res.width)), Image.LANCZOS)
    elif res.height > size * float(os.environ.get('SCALE', 1)):
        k = size / res.height; res = res.resize((round(res.width * k), int(size)), Image.LANCZOS)
    q, soft = 74, res
    while True:
        soft.save(out, 'WEBP', quality=q, alpha_quality=60, method=6)
        if os.path.getsize(out) <= 69 * 1024: break
        if q > 34: q -= 5
        else: soft = soft.resize((round(soft.width * .93), round(soft.height * .93)), Image.LANCZOS); q = 50
    print(name, soft.size, os.path.getsize(out) // 1024, 'KiB q', q, flush=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    raw = None
    if '--raw' in args:
        i = args.index('--raw'); raw = args[i + 1]; del args[i:i + 2]
    people.DATA, OUT = args[0], args[1]
    tmp = tempfile.mkdtemp(prefix='scare-'); people.OUT = tmp
    raw = raw or tmp
    os.makedirs(raw, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    import time
    for name in args[2:] or list(SCARES):
        path = f'{raw}/{name}.png'; t = time.time()
        if not os.environ.get('GRADE_ONLY'): render(name, path)
        grade(path, f'{OUT}/{name}.webp', name)
        print(name, 'took', round(time.time() - t), 's', flush=True)
