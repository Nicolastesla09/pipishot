"""Render the toilets of the old times (art/toilets/ID.webp, 640x640, transparent).

    REAL_TEX=/path/to/textures python tools/eratoilets.py ID [ID...]
    ... --preview OUTDIR      half size, 24 samples, PNG only
    ... --samples N --threads N

Orthographic, looking down by asin(22/132), so that the opening is the ellipse of src/toilets.js:
centre (260,342), 132 x 22, floor contact on row 590. Shapes follow the porcelain profile of
src/physics.js (CERAMIC_CLASSIC): nothing solid over the opening or under the front of the bowl.
One world unit is 100 sprite pixels; x to the right, y away, z = 0 at the rim.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as rr
from realrooms import Surface, reset, D, bpy, bmesh, Vector, rnd, lin
from blender_kit import tube
from mathutils import noise
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'toilets')
SIN = 22 / 132
COS = math.sqrt(1 - SIN * SIN)

# ---------------- screen to world ----------------
def P(px, py, y=0.0):
    """The point at depth y that is drawn at sprite pixel (px,py)."""
    return Vector(((px - 260) / 100, y, ((342 - py) / 100 - y * SIN) / COS))
def Z(py): return (342 - py) / 100 / COS
def X(px): return (px - 260) / 100
def floor(d): return 590 - d * SIN * 100     # authored row whose front edge at depth -d touches the floor
def ground(y, d=1.4): return 590 - (d + y) * SIN * 100     # the row of a point on the floor at depth y

# ---------------- materials ----------------
def scan(name, map_, size=2.0, tint='#ffffff', keep=1.0, bright=1.0, bump=.04, rough=None, crease=.6,
         blotch=.3, dirt='#2a1d11', dust=0, shift=None, coat=0, metal=0):
    s = Surface(name, .6, metal=metal, coat=coat)
    s.scanned(map_, size, tint, keep, bright, bump, rough, shift or (rnd(0, 3), rnd(0, 3), rnd(0, 3)))
    s.dirt(dirt, blotch=blotch, crease=crease, dust=dust, reach=.22)
    return s.done()
def plain(name, col, col2, scale=3, rough=.45, bump=.02, metal=0, coat=0, crease=.5, dirt='#1c130a', speck=None):
    """A glaze, paint or polish: two tones drifting, fine grain, grime in the creases."""
    s = Surface(name, rough, metal=metal, coat=coat)
    f = s.span(s.noise(scale, 7), .35, .68)
    s.col = s.mix(s.rgb(col), s.rgb(col2), f)
    if speck:
        v = s.n('TexVoronoi', {'Vector': s.pos(), 'Scale': 13}, out='Distance')
        s.col = s.mix(s.col, s.rgb(speck), s.math('MULTIPLY', s.span(v, .12, .24, 1, 0), s.span(s.noise(2.2, 3), .45, .55)))
    s.rough = s.span(s.noise(9, 5), .3, .7, rough * .7, min(1, rough * 1.35))
    s.height.append((s.noise(22, 5), bump))
    s.dirt(dirt, blotch=.25, crease=crease, reach=.2)
    return s.done()
def black(col='#0b0806'):
    s = Surface('dark', .75, col=col, spec=.12); return s.done()

# ---------------- shapes ----------------
def apply(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def rough(o, amp=.03, freq=2.2, voxel=.03, smooth=2):
    """Remesh and push the skin in and out: broken, worn edges."""
    m = o.data.materials[0]
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    q = o.modifiers.new('s', 'SMOOTH'); q.iterations = smooth; q.factor = .5
    apply(o)
    me = o.data; me.update()
    off = Vector((rnd(0, 9), rnd(0, 9), rnd(0, 9)))
    normals = [v.normal.copy() for v in me.vertices]
    for v, n in zip(me.vertices, normals):
        p = v.co * freq + off
        v.co += n * amp * (noise.noise(p) + .5 * noise.noise(p * 2.7) + .25 * noise.noise(p * 6))
    me.materials.clear(); me.materials.append(m); me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(50))
    return o
def slab(pts, d, m, y1=None, bev=.04):
    """A front outline in sprite pixels (as seen at depth 0) drawn out from -d to y1."""
    q = [(X(a), Z(b)) for a, b in pts]
    return rr.prism(q, -d, d if y1 is None else y1, m, bev)
def cut(o, r=1.32, depth=1.0, inside=None):
    """Bore the opening down into a solid."""
    c = rr.lathe([(0, -depth), (r * .72, -depth * .92), (r * .96, -depth * .45), (r, .0), (r, .9), (0, .9)], inside or o.data.materials[0], n=64)
    b = o.modifiers.new('cut', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'
    b.material_mode = 'TRANSFER'
    apply(o); D.objects.remove(c)
    return o
def pit(m, r=1.33, depth=1.0, top=-.02, water=True):
    """The dark inside, seen through the mouth."""
    rr.lathe([(r, top), (r * .96, -.35), (r * .8, -depth * .75), (r * .4, -depth)], m, n=64)
    if water: rr.lathe([(r * .9, -.42), (0, -.42)], black('#070a0b'), n=48)
def ring(m, ri=1.32, ro=1.68, z=0.0, th=.13, n=72, wob=0.0, name='rim'):
    """A rounded rim round the opening."""
    c = (ri + ro) / 2; a = (ro - ri) / 2
    pr = [(c + a * math.cos(t), z + th * .5 * math.sin(t) - th * .5) for t in np.linspace(0, 2 * math.pi, 17)]
    o = rr.lathe(pr, m, n=n)
    if wob:
        for v in o.data.vertices:
            v.co.z += wob * noise.noise(v.co * 2.3); k = 1 + wob * .6 * noise.noise(v.co * 3.1 + Vector((4, 1, 2)))
            v.co.x *= k; v.co.y *= k
    return o
def path(pts, m, r, res=10):
    """A tube through (px,py,depth) points."""
    rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
    return tube([P(*p) for p in pts], rs, m, res=res)
def lump(px, py, y, rx, ry, rz, m, amp=.05, voxel=.035):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    me = D.meshes.new('lump'); bm.to_mesh(me); bm.free(); me.materials.append(m); me.shade_smooth()
    o = rr.link(D.objects.new('lump', me)); o.location = P(px, py, y)
    return rough(o, amp, 2.5, voxel) if amp else o

# ---------------- 55 Dinosaur Swamp ----------------
def eggshell():
    shell = plain('shell', '#e6d8b6', '#b79f74', 1.6, .42, .03, speck='#5e4326', dirt='#3a2a14', crease=.4)
    inner = plain('inner', '#6b5332', '#2e2113', 2.5, .5, .02)
    mud = scan('mud', 'brown_mud_02', 2.2, '#f0d8b8', bright=1.9, bump=.07, rough=(.3, .75), crease=.8)
    moss = scan('moss', 'forest_ground_04', 1.3, '#b7c88a', bright=1.25, bump=.06)
    # lower half: a thick cup, its top edge broken into teeth
    prof = [(0, 483), (55, 481), (105, 468), (138, 440), (162, 405), (172, 368), (167, 334)]
    out = [(r / 100, Z(py)) for r, py in prof]
    n = 120; rings = out + [(r - .09, z) for r, z in out[::-1]]
    rings = [(max(r, 0), z) for r, z in rings]
    V = []; k0 = len(out) - 1
    jag = [rnd(-.07, .11) if i % 3 == 0 else rnd(-.03, .03) for i in range(n)]
    for j, (r, z) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * i / n
            dz = jag[i] if j in (k0, k0 + 1) else 0
            V.append((r * math.cos(a), r * math.sin(a), z + dz - (.09 if j > k0 + 1 else 0) * 0))
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    cup = rr.mesh(V, F, shell, True)
    cup.data.materials.append(inner)
    for p in cup.data.polygons:
        if p.index // n > k0: p.material_index = 1
    cup.data.set_sharp_from_angle(angle=math.radians(50))
    pit(black('#140d07'), 1.34, 1.1, -.12, water=False)
    ring(inner, 1.31, 1.45, -.03, .07, wob=.06)
    # the tall broken half standing behind, curved round the back of the cup
    edge = [(398, 350), (394, 300), (393, 252), (374, 190), (389, 172), (369, 148), (372, 86), (392, 56), (418, 78), (437, 40), (466, 66),
            (491, 36), (512, 34), (534, 74), (558, 52), (590, 100), (576, 130), (592, 150), (586, 250), (582, 352), (545, 400), (487, 440), (420, 420)]
    back = slab(edge, .2, shell, .12, 0)
    rough(back, .028, 3.0, .028)
    for v in back.data.vertices:
        x = v.co.x * 100 + 260
        bend = 1.0 * ((x - 490) / 105) ** 2
        v.co.y += .35 - bend * .55
        v.co.z += bend * .55 * SIN / COS
    for a, b in [((470, 40), (484, 120)), ((484, 120), (466, 165)), ((484, 120), (520, 150)), ((586, 250), (535, 270)), ((372, 150), (415, 172))]:
        path([(a[0], a[1], -.3), ((a[0] + b[0]) / 2 + rnd(-9, 9), (a[1] + b[1]) / 2 + rnd(-9, 9), -.32), (b[0], b[1], -.3)], inner, [.012, .008, .003])
    # a wide nest heaped up round both shells
    low = floor(1.25)
    heap = rr.lathe([(0, Z(low)), (2.12, Z(low)), (2.0, Z(548)), (1.62, Z(520)), (1.2, Z(490)), (.6, Z(470)), (0, Z(468))], mud, (X(345), 0, 0), n=72)
    for v in heap.data.vertices: v.co.y *= .58
    rough(heap, .1, 2.6, .035)
    for px, py, y, rx, ry, rz in [(455, 495, .2, .75, .6, .55), (505, 535, .1, .55, .6, .4), (400, 470, .5, .8, .6, .4), (200, 562, -.3, .65, .6, .2), (300, 522, -.35, .6, .5, .34)]:
        lump(px, py, y, rx, ry, rz, mud, .09)
    stick = [scan('stick%d' % i, n_, .8, t, bright=b_) for i, (n_, t, b_) in enumerate([('bark_brown_02', '#ffffff', 1.5), ('bark_willow', '#d0b080', 1.3)])]
    def twigs(n, cx, row, w, d, dr):
        for _ in range(n):
            a = rnd(math.pi * .92, math.pi * 2.08); da = rnd(.2, .42) * random.choice((-1, 1))
            q = [(cx + w * math.cos(t) * rnd(.93, 1.05), row - dr * math.sin(t) + rnd(-9, 9), d * math.sin(t) * rnd(1.0, 1.1) - .04) for t in (a, a + da / 2, a + da)]
            path(q, random.choice(stick), [rnd(.018, .034)] * 2 + [.008], 6)
    twigs(70, 345, 562, 208, 1.25, 10); twigs(46, 345, 540, 180, 1.0, 9); twigs(30, 345, 516, 140, .75, 8); twigs(14, 350, 495, 105, .55, 6)
    for px, py, y in [(300, 530, -.8), (462, 508, -.6), (192, 564, -.75), (515, 550, -.55)]:
        lump(px, py, y, .26, .22, .1, moss, .06, .025)
    # fern fronds, growing out of the nest
    leaf = [plain('leaf%d' % i, a, b, 5, .5, .02, dirt='#2a2208') for i, (a, b) in enumerate([('#5f8a34', '#35561f'), ('#87a447', '#4d6b28'), ('#a08b3e', '#6e5a24')])]
    def frond(pts, m, w):
        a, b, c = [P(*p) for p in pts]
        q = lambda t: a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t
        tube([q(t / 8) for t in range(9)], [.028 * (1 - t / 10) for t in range(9)], m)
        for i in range(2, 22):
            t = i / 22; p = q(t); along = (q(t + .02) - q(t - .02)).normalized()
            side = along.cross(Vector((0, -1, .25))).normalized()
            L = w * math.sin(math.pi * min(.95, t * .85 + .08)) / 100
            for s in (-1, 1):
                tip = p + side * s * L + along * L * .55 + Vector((0, rnd(-.04, .04), -.03))
                mid = (p + tip) / 2; wid = along * L * .17
                rr.mesh([p, mid + wid, tip, mid - wid], [(0, 1, 2, 3)], m, True)
    for k, (pts, w) in enumerate([
            (((255, 548, -.9), (180, 508, -1.0), (140, 566, -1.1)), 30), (((285, 565, -1.0), (215, 525, -1.15), (170, 582, -1.25)), 24),
            (((440, 540, -.7), (505, 465, -.8), (556, 535, -.9)), 36), (((478, 525, -.1), (535, 450, 0), (560, 500, -.2)), 34),
            (((415, 545, -.95), (428, 492, -1.05), (482, 500, -1.15)), 25), (((370, 560, -1.1), (420, 535, -1.2), (478, 576, -1.2)), 22),
            (((300, 545, -1.0), (320, 510, -1.1), (372, 540, -1.2)), 20), (((480, 550, .4), (535, 505, .5), (562, 565, .3)), 28)]):
        frond(pts, leaf[k % 3], w)

# ---------------- 56 Mammoth camp ----------------
def bone(a, b, m, r=.09, knob=1.6):
    """A long bone between two (px,py,depth) points."""
    p, q = [v if isinstance(v, Vector) else P(*v) for v in (a, b)]; d = q - p
    tube([p, p + d * .2, p + d * .5, p + d * .8, q], [r * 1.25, r * .8, r * .66, r * .85, r * 1.3], m, res=6)
    side = d.cross(Vector((0, 1, 0))).normalized()
    for end in (p, q):
        for s in (-1, 1):
            o = rr.link(D.objects.new('k', _ball(m, r * knob * .62)))
            o.location = end + side * s * r * .7
def _ball(m, r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    for v in bm.verts: v.co *= 1 + .12 * noise.noise(v.co * 14)
    me = D.meshes.new('b'); bm.to_mesh(me); bm.free(); me.materials.append(m); me.shade_smooth(); return me

def bonepit():
    bone_m = [plain('bone%d' % i, a, b, 2.4, .55, .035, dirt='#4a3218', crease=.75, speck='#7a5c38') for i, (a, b) in enumerate(
        [('#dccfae', '#a8906a'), ('#c9b78f', '#8c7350'), ('#e8dfc6', '#bda884')])]
    hide = scan('hide', 'leather_white', 2.6, '#b48a5c', keep=.3, bright=1.35, bump=.06, rough=(.55, .85), blotch=.5, crease=.8)
    fur = scan('fur', 'faux_fur_geometric', 1.0, '#8a6038', keep=0, bright=1.5, bump=.09, rough=(.8, 1))
    cord = plain('cord', '#8a6c42', '#4f3a20', 6, .8, .03)
    earth = scan('earth', 'rocky_gravel', 2.4, '#b09478', bump=.08)
    stone_m = scan('rk', 'rock_boulder_dry', 2.0, '#c2b4a4', bump=.07)
    # hide stretched round the pit, narrowing to a stone and earth footing
    body = rr.lathe([(0, Z(486)), (.7, Z(478)), (1.3, Z(446)), (1.57, Z(405)), (1.66, Z(370)), (1.56, Z(345))], hide, n=90)
    for v in body.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        k = 1 + .035 * math.sin(a * 17 + 1) * min(1, max(0, (v.co.z - Z(478)) * 1.5)) + .03 * noise.noise(v.co * 3)
        v.co.x *= k; v.co.y *= k
    pit(black('#130c06'), 1.33, 1.05, -.08, water=False)
    ring(earth, 1.31, 1.55, -.04, .2, wob=.07)
    # bones laid round the lip
    n = 17
    for i in range(n):
        a = 2 * math.pi * i / n + .12
        b = a + 2 * math.pi / n * 1.15
        p = Vector((1.5 * math.cos(a), 1.5 * math.sin(a), rnd(-.03, .03)))
        q = Vector((1.52 * math.cos(b), 1.52 * math.sin(b), rnd(.0, .06)))
        bone(p, q, bone_m[i % 3], .075 if math.sin(a) < .3 else .06, 1.55)
    for t in (388, 438):
        w = 1.69 if t < 400 else 1.4
        rr.rod([Vector((w * math.cos(a), w * math.sin(a), Z(t) + .05 * noise.noise(Vector((a * 3, t, 0)))))
                for a in np.linspace(math.pi, 2 * math.pi, 50)], .026, cord)
    for i, a in enumerate(np.linspace(math.pi * 1.08, math.pi * 1.92, 7)):
        c, s = math.cos(a), math.sin(a)
        for d in (-1, 1):
            rr.rod([Vector((1.71 * math.cos(a + d * .07), 1.71 * math.sin(a + d * .07), Z(376))), Vector((1.67 * math.cos(a - d * .07), 1.67 * math.sin(a - d * .07), Z(402)))], .014, cord)
    # footing
    for px, py, y, rx, ry, rz in [(285, 545, -.35, .6, .55, .42), (375, 556, -.55, .7, .55, .36), (455, 545, -.2, .55, .6, .45),
                                  (345, 510, .3, .9, .8, .55), (240, 570, -.3, .3, .4, .2), (500, 572, .1, .25, .4, .17)]:
        lump(px, py, y, rx, ry, rz, stone_m, .09)
    for _ in range(26):
        lump(rnd(235, 500), rnd(565, 578), -rnd(.7, 1.0), rnd(.07, .16), .1, rnd(.05, .1), stone_m, .02, .025)
    bone((228, 578, -1.0), (300, 556, -1.15), bone_m[1], .055)
    bone((420, 575, -1.1), (505, 556, -.9), bone_m[0], .05)
    # shoulder blade standing as the back, on a bound bundle
    blade = [(432, 352), (418, 300), (394, 245), (374, 175), (368, 105), (382, 72), (420, 52), (480, 38), (545, 48), (588, 86), (592, 120), (566, 190), (545, 260), (532, 352)]
    o = slab(blade, .17, bone_m[0], .09, 0); rough(o, .022, 2.5, .028, 3)
    for v in o.data.vertices: v.co.y += .55
    rr.rod([P(478, 345, .3), P(486, 230, .3), P(482, 62, .32)], .075, bone_m[2])
    fur_o = slab([(396, 345), (400, 280), (440, 250), (520, 244), (582, 262), (585, 420), (540, 470), (480, 440), (430, 380)], .3, fur, .3, 0)
    rough(fur_o, .09, 4, .03)
    for v in fur_o.data.vertices: v.co.y += .75
    # posts and stones carrying the back down to the ground
    for a, b in [((470, 575, .5), (500, 330, .75)), ((400, 540, .6), (440, 330, .75)), ((505, 570, .2), (550, 340, .65))]:
        bone(a, b, bone_m[1], .1, 1.3)
    for px, py, y, rx, ry, rz in [(455, 480, .55, .55, .5, .5), (478, 530, .45, .42, .5, .45)]:
        lump(px, py, y, rx, ry, rz, stone_m, .09)
    # crossed tusks in front of the blade
    for pts in [((492, 578, -.2), (560, 470, -.1), (590, 300, 0), (520, 150, .0), (392, 66, .1)),
                ((420, 505, .9), (398, 350, .25), (400, 250, .15), (470, 135, .2), (588, 60, .25))]:
        path(list(pts), bone_m[2], [.17, .15, .12, .09, .018])
    for y0 in (214, 224, 234):
        rr.rod([P(436, y0 - 8, -.2), P(470, y0 + 4, -.28), P(505, y0 - 4, -.15)], .022, cord)

# ---------------- 58 River house ----------------
def bricks(rows, mats, d, gap=.035, unit=92, amp=.014, y1=None):
    """Courses of separate bricks; a row is (top, bottom, left, right) in sprite pixels."""
    for i, (t, b, l, r) in enumerate(rows):
        x = l; first = unit if i % 2 == 0 else unit * .55
        while x < r - 1:
            w = first if x == l else unit
            e = min(r, x + w)
            if r - e < unit * .35: e = r
            dd = d + rnd(-.035, .025)
            o = rr.block((X(x) + X(e)) / 2, ((y1 if y1 is not None else d) - dd) / 2, (Z(t) + Z(b)) / 2 + 0,
                         X(e) - X(x) - gap, (y1 if y1 is not None else d) + dd, Z(t) - Z(b) - gap, random.choice(mats), bev=.035)
            if amp: rough(o, amp, 4, .035, 1)
            x = e

def limestone():
    lime = [scan('lime%d' % i, 'white_sandstone_blocks_02' if i else 'sandstone_cracks', 3.2, t, keep=.6, bright=b, bump=.035, blotch=.4, crease=.7, dirt='#5a4020')
            for i, (t, b) in enumerate([('#e8d8b4', 1.25), ('#eddcb8', 1.15)])]
    mud = [scan('mb%d' % i, 'clay_floor_001', 1.6, t, bright=b, bump=.05, blotch=.4) for i, (t, b) in enumerate([('#d8b48a', 1.25), ('#c69c70', 1.2), ('#dcc09a', 1.2)])]
    plaster = scan('pl', 'yellow_plaster', 3.0, '#f0dcb4', keep=.7, bright=1.1, bump=.04, blotch=.45, crease=.6, dirt='#5a3c1c')
    pot = scan('pot', 'clay_plaster', 1.4, '#e08a54', keep=.6, bright=1.35, bump=.03, blotch=.4)
    sand = scan('sand', 'sand_01', 1.0, '#f0d9a8', bump=.03)
    # the seat: one thick stone with a corbelled underside
    seat = slab([(91, 342), (420, 342), (578, 346), (574, 392), (490, 406), (420, 414), (205, 414), (150, 410), (100, 392), (88, 366)], 1.62, lime[0], bev=.07)
    rough(seat, .022, 2.6, .032, 1)
    cut(seat, 1.32, .66, black('#241a10'))
    pit(black('#120d07'), 1.3, .66, -.3, water=False)
    ring(lime[1], 1.31, 1.5, .035, .07, wob=.02)
    # two piers of mud brick
    bricks([(408, 444, 135, 232), (444, 480, 160, 245), (480, 516, 196, 270), (516, 552, 214, 282), (552, floor(1.15), 210, 288)], mud, 1.15, unit=62)
    bricks([(408, 444, 388, 484), (444, 480, 398, 484), (480, 516, 404, 488), (516, 552, 408, 500), (552, floor(1.15), 408, 506)], mud, 1.15, unit=62)
    slab([(250, 414), (410, 414), (414, floor(.1)), (240, floor(.1))], .1, mud[1], .9)
    # sand pot between them
    cx = 348; base = floor(.7)
    prof = [(0, base), (.4, base), (.6, 562), (.68, 528), (.58, 494), (.42, 478), (.5, 462), (.4, 460), (.34, 478)]
    o = rr.lathe([(r, Z(py)) for r, py in prof], pot, (X(cx), -.7, 0), n=48)
    for v in o.data.vertices: v.co.x *= 1 + .03 * noise.noise(v.co * 4)
    rr.lathe([(.4, Z(467)), (.2, Z(461)), (0, Z(458))], sand, (X(cx), -.7, 0))
    path([(352, 466, -.75), (388, 440, -1.0), (405, 428, -1.05)], scan('wd', 'rough_wood', 1.0, bright=1.4), .035)
    for _ in range(60):
        px = rnd(250, 450)
        o = rr.link(D.objects.new('g', rr.stone(sand, rnd(.012, .032)))); o.location = P(px, floor(1.0) - rnd(0, 4), -rnd(.8, 1.1))
    # low plastered back with a rounded head
    head = [(368, 80), (380, 58), (410, 46), (545, 46), (576, 58), (588, 82)]
    back = slab(head + [(586, 366), (489, 394), (492, floor(.3)), (430, floor(.3)), (424, 344), (392, 340), (392, 250), (368, 150)], .28, plaster, .42, .06)
    for v in back.data.vertices: v.co.y += .25
    rough(back, .018, 2.0, .03)
    red = plain('ochre', '#9c4a26', '#6e3018', 4, .7, .02)
    blue = plain('blue', '#3d6c74', '#274a54', 4, .7, .02)
    # an invented border
    for py, m in ((92, red), (102, blue), (206, red)):
        slab([(384, py), (573, py), (573, py + 5), (384, py + 5)], .04, m, .0, .008)
    for i in range(6):
        cx = 398 + i * 33
        for dx, h, m in ((-9, 20, blue), (0, 30, red), (9, 20, blue)):
            slab([(cx - 3, 196), (cx + 3, 196), (cx + dx + 5, 196 - h), (cx + dx, 191 - h), (cx + dx - 5, 196 - h)], .045, m, .0, .006)
    for i in range(7):
        rr.lathe([(0, .02), (.07, .012), (.08, 0)], red if i % 2 else blue, P(396 + i * 28, 118, -.035), rot=(math.pi / 2, 0, 0), n=20)

# ---------------- 59 Brick town ----------------
def brick():
    # pale buff brick: the walls of its town are red
    fired = [scan('f%d' % i, 'clay_floor_001', 1.4 + .2 * i, t, keep=.3, bright=b, bump=.05, blotch=.4, crease=.75, dirt='#5a4026')
             for i, (t, b) in enumerate([('#ecd3a2', 1.4), ('#d8b984', 1.4), ('#f3dfb6', 1.4), ('#c9a26c', 1.35)])]
    mortar = scan('mortar', 'rough_concrete', 1.4, '#8c7456', bump=.03)
    tile = scan('tile', 'clay_floor_001', 2.8, '#ecd6aa', keep=.3, bright=1.35, bump=.035, blotch=.45)
    clay = scan('clay', 'clay_plaster', 1.2, '#d88858', keep=.7, bump=.03, blotch=.5)
    seat = slab([(92, 340), (430, 340), (580, 344), (578, 378), (90, 376)], 1.62, tile, bev=.07)
    rough(seat, .014, 3, .03, 1)
    cut(seat, 1.32, .6, black('#2a150c'))
    pit(black('#120806'), 1.3, .6, -.25, water=False)
    ring(clay, 1.31, 1.52, .04, .09, wob=.015)
    rows = [(378, 408, 92, 488), (408, 438, 112, 486), (438, 468, 152, 486), (468, 498, 204, 486), (498, 528, 216, 488), (528, 558, 212, 500), (558, floor(1.4), 214, 508)]
    bricks(rows[:2], fired, 1.45, unit=80)
    bricks(rows[2:], fired, 1.35, unit=80)
    for t, b, l, r in rows:
        slab([(l + 10, t), (r - 8, t), (r - 8, b), (l + 10, b)], 1.39 if t < 438 else 1.29, mortar, .8, 0)
    # stepped back
    stepped = [(352, 388, 396, 584), (316, 352, 396, 584), (280, 316, 396, 584), (244, 280, 392, 584), (208, 244, 384, 584),
               (172, 208, 376, 584), (136, 172, 370, 584), (100, 136, 370, 584), (70, 100, 394, 560), (42, 70, 420, 534)]
    bricks(stepped, fired, .0, unit=72, y1=.75)
    for t, b, l, r in stepped: slab([(l + 8, t), (r - 8, t), (r - 8, b + 1), (l + 8, b + 1)], -.1, mortar, .65, 0)
    bricks([(30, 42, 414, 540)], [tile], .08, unit=64, y1=.8)
    bricks([(376, floor(.35), 488, 580)][:0], fired, .3)
    bricks([(388, 418, 486, 576), (418, 448, 486, 512), (448, 478, 486, 516), (478, 508, 486, 522), (508, 538, 486, 522), (538, floor(.6), 488, 522)], fired, .6, unit=60)
    # drain pipe at the foot
    path([(262, 548, -1.0), (262, 548, -1.45)], clay, .25)
    rr.lathe([(.17, 0), (.27, 0), (.29, .08), (.29, .2), (.24, .22)], clay, P(262, 548, -1.42), rot=(math.pi / 2, 0, 0))
    rr.lathe([(.18, .1), (0, .1)], black('#0a0503'), P(262, 548, -1.45), rot=(math.pi / 2, 0, 0))
    wet = plain('wet', '#4a3120', '#2a1a10', 3, .15, .02)
    lump(262, floor(1.6) - 3, -1.6, .3, .2, .035, wet, .02, .02)

# ---------------- 63 Edo house ----------------
def kawaya():
    cedar = [scan('cd%d' % i, 'japanese_cedar_planks' if i < 2 else 'dark_wooden_planks', 3.0, t, keep=.55, bright=b, bump=.05, rough=(.45, .8), blotch=.6, crease=.8)
             for i, (t, b) in enumerate([('#b8967c', 1.15), ('#9c8272', 1.1), ('#c8a88c', 1.45)])]
    board = [scan('bd%d' % i, 'brown_planks_05', 2.4, t, keep=.85, bright=b, bump=.04, rough=(.35, .7)) for i, (t, b) in enumerate([('#a88060', 1.35), ('#8c6850', 1.3)])]
    iron = scan('iron', 'rust_coarse_01', .8, '#776a60', keep=.5, bump=.02)
    bam = plain('bam', '#c9ac6a', '#8e7436', 4, .35, .015)
    top = slab([(90, 338), (428, 338), (580, 342), (578, 370), (90, 366)], 1.64, cedar[2], bev=.05)
    cut(top, 1.32, .5, black('#1c110a'))
    lip = ring(plain('lip', '#8a5a36', '#4c2c18', 5, .3, .01, coat=.3), 1.31, 1.45, .03, .07)
    pit(black('#0e0905'), 1.3, .9, -.1, water=False)
    body = slab([(100, 366), (486, 366), (488, 470), (510, 556), (500, floor(1.4)), (228, floor(1.4)), (214, 530), (242, 486), (178, 462), (126, 434), (104, 400)], 1.42, black('#1a0f08'), bev=0)
    cut(body, 1.32, .8)
    # boards on the face, each cut to the outline
    outline = [(98, 368), (488, 368), (490, 470), (512, 552), (512, floor(1.45)), (228, floor(1.45)), (212, 530), (240, 488), (176, 464), (124, 436), (100, 400)]
    def clip(poly, lo, hi):
        for k, lim in ((1, lo), (-1, -hi)):
            out = []
            for i in range(len(poly)):
                a, b = poly[i - 1], poly[i]
                ia, ib = a[0] * k >= lim, b[0] * k >= lim
                if ia != ib:
                    t = (lim * k - a[0]) / (b[0] - a[0]); out.append((lim * k, a[1] + t * (b[1] - a[1])))
                if ib: out.append(b)
            poly = out
        return poly
    for i, (lo, hi) in enumerate([(96, 152), (152, 208), (208, 264), (264, 322), (322, 376), (376, 434), (434, 516)]):
        q = clip(outline, lo + 1.6, hi - 1.6)
        if len(q) > 2: slab(q, 1.47 + rnd(-.015, .015), cedar[i % 2], -1.3, .022)
    for py, l, r in ((378, 100, 488), (548, 220, 508)):
        slab([(l, py), (r, py), (r, py + 17), (l, py + 17)], 1.52, cedar[1], -1.45, .025)
        for px in range(l + 14, r, 54):
            rr.lathe([(0, .035), (.035, .02), (.045, 0)], iron, P(px, py + 8, -1.53), rot=(math.pi / 2, 0, 0), n=16)
    # back board
    for i, (lo, hi) in enumerate([(392, 440), (440, 492), (492, 540), (540, 584)]):
        o = slab([(lo + 2, 66), (hi - 2, 66), (hi - 2, 372 if lo < 488 else 372), (lo + 2, 372)], .1, board[i % 2], .2, .022)
        o.location.y = .3
    slab([(370, 68), (400, 68), (400, 150), (390, 246), (394, 250), (394, 150), (370, 150)], .12, board[1], .3, .015)
    slab([(372, 66), (394, 66), (394, 150), (372, 150)], .14, board[1], .35, .02)
    slab([(366, 42), (592, 42), (592, 68), (366, 68)], .28, cedar[2], .5, .035)
    for py in (112, 288):
        slab([(392, py), (584, py), (584, py + 20), (392, py + 20)], .02, cedar[0], .25, .02)
    # the small upright hood at the back of the opening
    hood = [(394, 348), (396, 276), (404, 254), (420, 244), (440, 246), (454, 260), (458, 348)]
    slab(hood, -.0, scan('hood', 'rough_wood', 1.6, '#e8c8a0', bright=1.5, bump=.03), .3, .05)
    slab([(396, 346), (456, 346), (460, 362), (392, 362)], .25, cedar[1], .4, .02)
    # a water dipper on a peg
    path([(520, 150, .15), (520, 150, -.1)], cedar[1], .032)
    path([(520, 152, -.05), (516, 180, -.08), (508, 232, -.1)], bam, .025)
    rr.lathe([(0, 0), (.2, .0), (.23, .26), (.19, .27), (.17, .05), (0, .05)], bam, P(506, 260, -.14), rot=(.06, .08, 0))
    for z in (.03, .22):
        rr.lathe([(.21 + z * .1, z), (.235 + z * .1, z + .025), (.21 + z * .1, z + .05)], plain('bind', '#4a3018', '#2c1c0c', 8), P(506, 260, -.14), rot=(.06, .08, 0))

# ---------------- 64 Old village ----------------
def cane(a, b, r, m, node=.55, tie=None):
    """A bamboo pole between two world points, with its joints."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    rot = d.to_track_quat('Z', 'Y').to_euler()
    pr = [(0, 0), (r * .96, 0)]
    z = rnd(.1, node)
    while z < L - .08:
        pr += [(r * .94, z - .045), (r * 1.14, z - .008), (r * 1.14, z + .012), (r * .92, z + .03), (r * .97, z + .07)]; z += node * rnd(.85, 1.2)
    pr += [(r * .95, L), (r * .6, L), (r * .55, L - .04), (0, L - .04)]
    o = rr.lathe(pr, m, a, n=20, rot=rot)
    o.data.materials.append(PITH[0])
    for p in o.data.polygons:
        if p.index >= (len(pr) - 4) * 20: p.material_index = 1
    return o
PITH = [None]
def lashing(px, py, y, m, r=.16, turns=4, axis='x'):
    c = P(px, py, y)
    pts = []
    for i in range(turns * 16 + 1):
        t = i / 16 * 2 * math.pi; s = (i / (turns * 16) - .5) * .17
        a, b = math.cos(t) * r, math.sin(t) * r
        pts.append(c + (Vector((s + b * .25, b, a)) if axis == 'x' else Vector((a, b, s + a * .25))))
    rr.rod(pts, .018, m, 2)

def bamboo():
    canes = [plain('cane%d' % i, a, b, 2.2, .3, .012, coat=.15, speck='#4c3a14', crease=.7) for i, (a, b) in enumerate(
        [('#d9bd6c', '#9a7c34'), ('#bda850', '#76702c'), ('#c99e56', '#855c28'), ('#a8a452', '#636424')])]
    PITH[0] = plain('pith', '#e2cf9c', '#8d6c3c', 6, .7, .02)
    cord = plain('rattan', '#9a7640', '#50381a', 7, .65, .03)
    weave = [plain('wv%d' % i, a, b, 5, .45, .02, crease=.8) for i, (a, b) in enumerate([('#cfae66', '#8c6c2e'), ('#a88540', '#66491c'), ('#d9bf80', '#a08448')])]
    jar = plain('glaze', '#6b3f1e', '#2c1a0d', 2.2, .22, .02, coat=.4, speck='#9a7440')
    mud = scan('mud', 'brown_mud_dry', 2.0, '#c4a47c', bright=1.15, bump=.08)
    # the deck: poles from front to back round the hole
    r = .105
    deck = []
    for i in range(19):
        x = X(96) + i * .217
        if x > X(488): break
        near, far = -1.55 - rnd(0, .08), 1.55 + rnd(-.05, .08)
        z = Z(342) - r + rnd(-.008, .008)
        hole = math.sqrt(1.34 ** 2 - x * x) if abs(x) < 1.34 else 0
        for y0, y1 in (((near, -hole), (hole, far)) if hole else ((near, far),)):
            cane((x, y0, z), (x, y1, z), r, canes[i % 3], .9)
    ring(cord, 1.31, 1.47, .025, .12)
    for k in range(34):
        a = 2 * math.pi * k / 34
        rr.rod([Vector((1.3 * math.cos(a), 1.3 * math.sin(a), -.09)), Vector((1.39 * math.cos(a + .05), 1.39 * math.sin(a + .05), .045)), Vector((1.5 * math.cos(a + .1), 1.5 * math.sin(a + .1), -.09))], .016, weave[1], 2)
    pit(black('#120d06'), 1.31, 1.0, -.1, water=False)
    # rails under the deck
    for d in (-1.45, 1.5):
        cane((X(86), d, Z(342) - 2 * r - .1), (X(494), d, Z(342) - 2 * r - .1), .11, canes[2], .8)
    for px in (112, 238, 364, 464):
        lashing(px, 368, -1.45, cord, .17)
    # woven skirt following the underside of the seat
    prof = [(162, 372), (156, 396), (140, 424), (114, 448), (80, 466)]
    n = 44
    for j in range(len(prof) - 1):
        (r0, p0), (r1, p1) = prof[j], prof[j + 1]
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            out = .035 if (i + j) % 2 else -.02
            V = []
            for rad, py, lift in ((r0, p0, 0), ((r0 + r1) / 2, (p0 + p1) / 2, out), (r1, p1, 0)):
                for a in (a0, (a0 + a1) / 2, a1):
                    R_ = rad / 100 + lift
                    V.append((R_ * math.cos(a), R_ * math.sin(a), Z(py) - .012))
            rr.mesh(V, [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 7, 6), (4, 5, 8, 7)], weave[(i + j) % 2 * 1], True)
    for rad, py in ((1.64, 372), (1.43, 424), (.84, 466)):
        rr.rod([(rad * math.cos(a), rad * math.sin(a), Z(py)) for a in np.linspace(0, 2 * math.pi, 80)], .035, cord)
    rr.lathe([(.78, Z(466)), (0, Z(474))], weave[1])
    # legs
    for px0, px1, d, rr_ in [(138, 222, -1.25, .11), (458, 494, -1.25, .12), (168, 232, 1.0, .1), (448, 488, 1.05, .1)]:
        base = P(px1, ground(d, 1.25), d)
        cane(base, P(px0, 368, d), rr_, canes[0], .6)
        lashing(px0 + (px1 - px0) * .18, 402, d, cord, rr_ + .03, 5, 'z')
    cane(P(196, 470, -1.3), P(478, 470, -1.3), .065, canes[1], .7)
    for px in (204, 468): lashing(px, 470, -1.34, cord, .11, 3)
    # the jar sunk in the ground
    cx, d = 340, -.35; base = floor(.35) - 5
    body = rr.lathe([(.55, Z(base)), (.96, Z(560)), (1.02, Z(534)), (.88, Z(508)), (.62, Z(496)), (.6, Z(486)), (.72, Z(481)), (.7, Z(473)), (.54, Z(473)), (.5, Z(500))], jar, (X(cx), d, 0), n=64)
    rr.lathe([(.55, Z(486)), (0, Z(486))], black('#071012'), (X(cx), d, 0))
    for i in range(26):
        a = math.pi + math.pi * i / 25 + rnd(-.05, .05)
        lump(cx + 98 * math.cos(a) + rnd(-6, 6), floor(1.1) - 14 + rnd(-4, 5), d + .9 * math.sin(a) * rnd(.9, 1.1), rnd(.16, .3), rnd(.18, .28), rnd(.09, .17), mud, .06, .03)
    grass = plain('grass', '#718c34', '#3f5a1c', 8, .6, .01)
    for _ in range(150):
        px = random.choice([rnd(232, 300), rnd(390, 505)]); py = floor(1.2) - rnd(0, 6); d = -rnd(.9, 1.3)
        path([(px, py, d), (px + rnd(-6, 6), py - rnd(10, 22), d + rnd(-.05, .05)), (px + rnd(-18, 18), py - rnd(16, 34), d - rnd(0, .1))], grass, [.014, .01, .002], 4)
    # woven screen behind
    y = .55
    rows = 27
    stakes = [398, 431, 465, 499, 533, 567]
    for j in range(rows):
        py = 56 + j * 11.5
        for k in range(2 if py < 250 else 1):
            pts = [P(380 if py < 250 else 398, py, y)]
            for i, s in enumerate(stakes): pts.append(P(s, py + rnd(-1, 1), y + (.075 if (i + j) % 2 else -.075)))
            pts.append(P(584, py, y))
            a = pts
            V = [v + Vector((0, 0, h)) for v in a for h in (-.052, .052)]
            F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(a) - 1)]
            rr.mesh(V, F, weave[(j * 7 + j // 3) % 3], True)
            break
    for s in stakes: cane(P(s, 368, y), P(s, 52, y), .032, canes[2], .8)
    for px in (380, 584): cane(P(px, 520, y - .05), P(px, 34, y - .05), .1, canes[0], .7)
    for py in (52, 366): cane(P(364, py, y - .2), P(598, py, y - .2), .085, canes[1], .7)
    for px in (380, 584):
        for py in (52, 366): lashing(px, py, y - .22, cord, .12, 4)

# ---------------- 65 Old courtyard ----------------
def lacquer():
    red = plain('red', '#a3200f', '#5e0c06', 1.8, .16, .012, coat=.6, dirt='#2a0d05', speck='#3a0a05')
    red2 = plain('red2', '#8c190c', '#4e0a05', 2.5, .25, .02, coat=.4)
    brass = plain('brass', '#d9b462', '#8a6422', 4, .28, .012, metal=1, crease=.8)
    inside = plain('black', '#17100c', '#080505', 3, .2, .008, coat=.5)
    prof = [(92, 470), (132, 452), (158, 424), (170, 392), (169, 364), (164, 340)]
    n = 24
    for i in range(n):
        a0 = 2 * math.pi * i / n + .012; a1 = 2 * math.pi * (i + 1) / n - .012
        k = 1 + rnd(-.006, .006)
        V = [(r / 100 * k * math.cos(a), r / 100 * k * math.sin(a), Z(py)) for r, py in prof for a in np.linspace(a0, a1, 4)]
        F = [(j * 4 + c, j * 4 + c + 1, j * 4 + c + 5, j * 4 + c + 4) for j in range(len(prof) - 1) for c in range(3)]
        rr.mesh(V, F, red, True)
    rr.lathe([(.9, Z(472)), (1.3, Z(450)), (1.55, Z(424)), (1.66, Z(392)), (1.65, Z(364)), (1.6, Z(342))], black('#1c0603'), n=72)
    ring(red2, 1.31, 1.66, .03, .12)
    rr.lathe([(1.33, -.04), (1.3, -.4), (1.1, -.82), (.6, -.95), (0, -.97)], inside)
    for py, r in ((362, 1.69), (424, 1.585)):
        rr.lathe([(r - .02, Z(py + 9)), (r + .025, Z(py + 6)), (r + .035, Z(py - 6)), (r - .01, Z(py - 9))], brass, n=96)
        for k in range(30):
            a = 2 * math.pi * k / 30
            rr.link(D.objects.new('n', _ball(brass, .025))).location = (math.cos(a) * (r + .04), math.sin(a) * (r + .04), Z(py))
    # round foot on a joined stand: apron, three legs, a stretcher ring
    rr.lathe([(0, Z(462)), (1.0, Z(464)), (1.12, Z(478)), (1.14, Z(496)), (1.0, Z(504)), (0, Z(504))], red2, (X(330), 0, 0), n=64)
    rr.lathe([(1.13, Z(480)), (1.17, Z(486)), (1.13, Z(492))], brass, (X(330), 0, 0), n=64)
    for px, side, y, foot in [(262, -1, -.55, 578), (424, 1, -.55, 578), (345, 0, .8, 560)]:
        path([(px - side * 14, 484, y), (px + side * 20, 508, y), (px - side * 14, 548, y), (px + side * 10, foot - 6, y)], red, [.19, .19, .11, .14], 14)
        lump(px + side * 12, foot - 2, y, .19, .2, .1, brass, 0)
    rr.lathe([(.66, Z(540) - .05), (.84, Z(540)), (.66, Z(540) + .06), (.58, Z(540)), (.66, Z(540) - .05)], red2, (X(342), 0, 0), n=64)
    rr.lathe([(0, Z(565)), (.3, Z(560)), (.14, Z(545)), (.2, Z(525)), (.34, Z(500))], red2, (X(342), .1, 0))
    # the rear legs and rails that carry the back
    path([(560, 370, .55), (548, 440, .5), (490, 500, .45), (488, 545, .4), (500, 574, .4)], red, [.14, .17, .12, .11, .15], 14)
    lump(500, 576, .4, .19, .2, .1, brass, 0)
    path([(404, 370, .55), (420, 440, .5), (400, 500, .3)], red, [.12, .11, .1], 10)
    for row, l, r_ in ((478, 340, 525), (380, 400, 570)):
        path([(l, row, .3), (r_, row, .5)], red2, .08)
    # carved low back
    arch = [(392, 372), (392, 250), (370, 150), (370, 90), (384, 66), (412, 74), (428, 52), (456, 38), (505, 34), (540, 42), (556, 64), (576, 58), (590, 78), (588, 100), (584, 130), (584, 376), (540, 410), (500, 420), (470, 400)]
    o = slab(arch, .08, red2, .1, .05); o.location.y = .55
    def line(pts, r=.035, m=None, y=.44): path([(a, b, y) for a, b in pts], m or red, r, 8)
    line([(398, 340), (398, 260), (382, 170), (382, 96), (396, 84), (424, 92), (442, 66), (478, 52), (516, 52), (540, 66), (552, 84), (574, 78), (576, 340)], .045)
    line([(398, 312), (576, 312)], .04)
    for s in (-1, 1):
        line([(478 + s * (44 - 38 * t / 3.4) * math.cos(t * 2.4) * (1 if t else 1), 100 + 34 * (1 - t / 3.8) * math.sin(t * 2.4)) for t in np.linspace(0, 3.4, 30)], .022, brass)
    for px, py in ((400, 348), (574, 348), (400, 116), (574, 116)):
        rr.lathe([(0, .05), (.06, .025), (.075, 0)], brass, P(px, py, .42), rot=(math.pi / 2, 0, 0), n=18)
    # the lid leaning on it
    cx, cy = 490, 236
    pr = [(0, .14), (.3, .13), (.33, .09), (.78, .08), (.82, .12), (.9, .11), (.93, .0), (0, 0)]
    rr.lathe(pr, red, P(cx, cy, .3), rot=(math.pi / 2 - .1, 0, 0), n=64)
    for r in (.56, .86):
        rr.lathe([(r - .025, .1), (r, .145), (r + .025, .1)], brass, P(cx, cy, .3), rot=(math.pi / 2 - .1, 0, 0), n=64)
    path([(468, 236, .1), (490, 228, .02), (512, 236, .1)], brass, .045)

# ---------------- 66 Jungle city ----------------
def glyph():
    rock = scan('rock', 'mossy_sandstone', 2.6, '#d8d2bc', keep=.75, bright=1.35, bump=.07, blotch=.35, crease=.85, dirt='#1c2010')
    rock2 = scan('rock2', 'sandstone_cracks', 2.4, '#c4bda4', keep=.5, bright=1.25, bump=.06, blotch=.4, crease=.85, dirt='#1c2010')
    moss = scan('moss', 'forest_ground_04', 1.0, '#94c45a', bright=1.35, bump=.09, rough=(.8, 1))
    leaf = plain('leaf', '#5c8c30', '#2c4c16', 6, .45, .01)
    vine = scan('vine', 'bark_willow', .7, '#b09870', bright=1.2, bump=.03)
    seat = slab([(90, 340), (430, 340), (580, 344), (576, 392), (94, 396)], 1.6, rock, bev=.07)
    rough(seat, .028, 2.6, .032, 1)
    cut(seat, 1.32, .55, black('#161208'))
    pit(black('#0c0b06'), 1.3, .55, -.25, water=False)
    ring(rock2, 1.31, 1.53, .035, .09, wob=.04)
    body = slab([(112, 396), (488, 396), (488, 440), (130, 440)], 1.42, rock2, bev=.05); rough(body, .022, 3, .032, 1)
    body = slab([(166, 440), (486, 440), (486, 476), (188, 476)], 1.3, rock, bev=.05); rough(body, .022, 3, .032, 1)
    body = slab([(216, 476), (486, 476), (492, 552), (212, 552)], 1.15, rock2, bev=.06); rough(body, .022, 3, .032, 1)
    body = slab([(208, 552), (514, 552), (514, floor(1.4)), (208, floor(1.4))], 1.4, rock, bev=.06); rough(body, .03, 3, .032, 1)
    def carve(pts, y, m=rock, r=.032):
        q = [P(a, b, y) for a, b in pts]
        for a, b in zip(q, q[1:]):
            d = b - a
            o = rr.block(*((a + b) / 2), d.length + r * 1.7, .09, r * 1.9, m, bev=.014)
            o.rotation_euler = (0, -math.atan2(d.z, d.x), 0)
    def spiral(cx, cy, s, flip, y, m=rock):
        pts = [(1, 1), (-1, 1), (-1, -1), (.55, -1), (.55, .55), (-.5, .55), (-.5, -.45), (.05, -.45)]
        carve([(cx + flip * a * s, cy + b * s) for a, b in pts], y, m)
    # the carved face: stepped spirals round a ringed boss
    spiral(264, 514, 27, 1, -1.2); spiral(440, 514, 27, -1, -1.2)
    for r, t in ((.28, .06), (.16, .1), (.06, .13)):
        rr.lathe([(r, 0), (r - .02, t), (0, t)], rock, P(352, 514, -1.15), rot=(math.pi / 2, 0, 0), n=10)
    for px in range(150, 490, 30):
        carve([(px, 430), (px, 406), (px + 17, 406), (px + 17, 421)], -1.44, rock, .022)
    for px in range(204, 484, 34):
        slab([(px, 449), (px + 19, 449), (px + 9, 468)], 1.35, rock2, -1.2, .015)
    # stone back slab
    o = slab([(392, 372), (392, 250), (370, 150), (372, 80), (396, 76), (398, 50), (430, 46), (434, 34), (520, 34), (524, 48), (562, 50), (566, 76), (590, 80), (588, 372), (540, 404), (486, 400)], .22, rock2, .25, .05)
    o.location.y = .45; apply(o); rough(o, .022, 2.6, .03, 1)
    y = .2
    carve([(400, 90), (570, 90), (570, 330), (400, 330), (400, 90)], y, rock, .045)
    spiral(446, 134, 24, 1, y); spiral(524, 134, 24, -1, y)
    for r, t, n in ((.52, .08, 8), (.34, .13, 16), (.16, .18, 8), (.06, .22, 6)):
        rr.lathe([(r, 0), (r - .035, t), (0, t)], rock if n != 16 else rock2, P(485, 214, .24), rot=(math.pi / 2, 0, 0), n=n)
    for i in range(12):
        a = i * math.pi / 6
        carve([(485 + 60 * math.cos(a), 214 + 60 * math.sin(a)), (485 + 74 * math.cos(a), 214 + 74 * math.sin(a))], y, rock, .04)
    for px in (418, 446, 474, 502, 530):
        carve([(px, 314), (px + 14, 296), (px + 28, 314)], y, rock, .028)
    # moss, vine and leaves
    for px, py, y, rx, rz in [(382, 76, .2, .24, .14), (420, 44, .3, .36, .12), (540, 52, .2, .4, .14), (582, 92, .2, .16, .22), (470, 34, .4, .3, .08),
                              (108, 344, -1.0, .2, .08), (450, 343, -1.2, .42, .09), (484, 380, -1.4, .14, .26), (236, 556, -1.3, .36, .1), (470, 556, -1.35, .45, .12), (210, 470, -1.2, .16, .1), (420, 330, .2, .3, .1)]:
        lump(px, py, y, rx, rx * .7, rz, moss, .07, .025)
    def vines(pts, r, k):
        path(pts, vine, [r] * len(pts))
        for _ in range(k):
            i = random.randrange(len(pts) - 1); t = random.random()
            a, b = pts[i], pts[i + 1]
            p = P(*(a[j] + (b[j] - a[j]) * t for j in range(3))) + Vector((rnd(-.08, .08), -rnd(.02, .1), rnd(-.08, .08)))
            d = Vector((rnd(-1, 1), rnd(-.3, .1), rnd(-1, .3))).normalized(); s = d.cross(Vector((0, 1, 0))).normalized()
            L = rnd(.12, .22)
            rr.mesh([p, p + d * L * .5 + s * L * .33, p + d * L, p + d * L * .5 - s * L * .33], [(0, 1, 2, 3)], leaf, True)
    vines([(402, 44, .1), (470, 58, -.0), (548, 48, -.0), (586, 100, -.1), (568, 180, .1), (590, 260, .0), (572, 340, -.2), (500, 380, -1.0), (484, 450, -1.45), (500, 540, -1.5)], .03, 70)
    vines([(374, 80, .0), (384, 120, .1), (374, 170, .1)], .016, 14)
    for _ in range(90):
        px = rnd(212, 512)
        path([(px, floor(1.45), -1.45), (px + rnd(-9, 9), floor(1.45) - rnd(8, 26), -1.45 - rnd(0, .1))], leaf, [.018, .002], 3)

# ---------------- 67 Palace ----------------
def closestool():
    gold = plain('gilt', '#c9a35a', '#9a743a', 3, .42, .018, metal=1, crease=.9, dirt='#3a2408')
    velvet = scan('velvet', 'velour_velvet', 1.2, '#a3162c', keep=0, bright=1.9, bump=.03, rough=(.75, .95), blotch=.15, crease=.6, dirt='#1c0208')
    china = plain('china', '#f1efe8', '#d6d8d4', 2, .1, .006, coat=.6, crease=.5, dirt='#6a5630')
    blue = plain('cobalt', '#27488c', '#132a58', 5, .12, .006, coat=.5)
    wood = plain('dwood', '#4a2a14', '#24120a', 4, .35, .02, coat=.3)
    # seat box, upholstered, under a gilt frame
    top = slab([(94, 344), (484, 344), (488, 368), (92, 368)], 1.62, gold, bev=.07)
    cut(top, 1.34, .5, black('#1a0d0a'))
    ring(china, 1.31, 1.66, .075, .15)
    rr.lathe([(1.49 - .02, .072), (1.49, .09), (1.49 + .02, .072)], blue, n=96)
    rr.lathe([(1.33, -.02), (1.27, -.45), (1.0, -.82), (.4, -.98), (0, -1)], plain('pot', '#3a4248', '#1c2228', 2, .12, .004, coat=.5))
    skirt = slab([(100, 368), (486, 368), (486, 448), (452, 452), (420, 466), (380, 450), (336, 462), (300, 474), (268, 464), (230, 468), (190, 448), (150, 446), (110, 424)], 1.46, velvet, -1.0, .11)
    core = slab([(108, 368), (486, 368), (486, 450), (240, 466), (140, 440)], 1.2, velvet, 1.3, .08); cut(core, 1.34, .9, black('#1a0d0a'))
    def trim(pts, y, r, m=gold): path([(a, b, y) for a, b in pts], m, r, 8)
    trim([(100, 372), (486, 372)], -1.52, .065)
    trim([(104, 376), (112, 422), (150, 446), (190, 448), (230, 468), (268, 464), (300, 474), (336, 462), (380, 450), (420, 466), (452, 452), (486, 448)], -1.5, .052)
    for px in range(120, 480, 22):
        rr.link(D.objects.new('s', _ball(gold, .034))).location = P(px, 391, -1.49)
    # apron carving
    for s in (-1, 1):
        trim([(300 + s * (8 + 50 * (1 - t / 4.2) * (1 - math.cos(t * 1.7)) / 2 + 6 * t), 440 + 26 * (1 - t / 4.6) * math.cos(t * 1.7)) for t in np.linspace(0, 4.2, 30)], -1.54, .026)
    rr.lathe([(0, .09), (.09, .06), (.15, 0)], gold, P(300, 424, -1.47), rot=(math.pi / 2, 0, 0), n=12)
    # cabriole legs
    def leg(pts, rs, y):
        path([(a, b, y) for a, b in pts], gold, rs, 14)
        a, b = pts[-1]
        rr.lathe([(0, -.02), (.11, 0), (.15, .08), (.1, .15), (0, .15)], gold, P(a, b + 14, y), n=24)
    for y, k in ((-1.3, 1), (1.0, .82)):
        dy = ground(y, 1.3) - 14
        leg([(246, 448), (214, 486), (240, 532), (236, 556), (222, dy)], [.2 * k, .19 * k, .085 * k, .07 * k, .1 * k], y)
        leg([(540, 366), (538, 440), (492, 500), (490, 540), (508, dy)], [.14 * k, .17 * k, .09 * k, .08 * k, .1 * k], y)
        for a, b in ((214, 486),):
            trim([(a - 8, b - 24), (a, b), (a + 6, b + 26)], y - .19 * k, .03)
    # tall padded back
    def arch(l, r, t, b): return [(l, b), (l, t + 42), (l + 14, t + 14), (l + 46, t + 8), ((l + r) / 2, t - 8), (r - 46, t + 8), (r - 14, t + 14), (r, t + 42), (r, b)]
    o = slab([(384, 376), (384, 250), (368, 150), (368, 82), (390, 56), (430, 52), (478, 36), (530, 50), (570, 56), (590, 84), (586, 376)], .08, wood, .14, .05); o.location.y = .7
    pad = slab(arch(392, 570, 62, 318), .2, velvet, .12, .17)
    pad.location.y = .48
    for px, py in [(452, 130), (512, 130), (422, 188), (482, 188), (542, 188), (452, 246), (512, 246)]:
        rr.link(D.objects.new('t', _ball(gold, .042))).location = P(px, py, .26)
    for a, b in [((452, 130), (422, 188)), ((452, 130), (482, 188)), ((512, 130), (482, 188)), ((512, 130), (542, 188)), ((422, 188), (452, 246)), ((482, 188), (452, 246)), ((482, 188), (512, 246)), ((542, 188), (512, 246))]:
        trim([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], .285, .008, black('#3a0610'))
    frame = arch(386, 576, 56, 326)
    trim(frame + [frame[0]], .32, .06)
    trim([(378, 376), (378, 250), (366, 150), (368, 84), (390, 58), (430, 52), (478, 36), (530, 50), (568, 56), (588, 84), (584, 376)], .56, .055)
    for s in (-1, 1):
        trim([(478 + s * (6 + 40 * t / 3.6), 42 - 12 * (1 - t / 3.6) * math.sin(t * 2) + 14 * t / 3.6) for t in np.linspace(0, 3.6, 24)], .26, .028)
    lump(478, 34, .3, .12, .1, .11, gold, 0)
    # the seat frame runs back under the padded back, and its posts rise from the rear legs
    rail = slab([(470, 344), (580, 344), (584, 372), (540, 392), (470, 392)], 1.3, gold, 1.0, .06)
    for y in (-1.2, .62):
        for px, top in ((566, 90), (396, 84)):
            path([(px, 372, y if y > 0 else .5), (px + (8 if px > 500 else -12), 250, .6), (px - (0 if px > 500 else 20), 150, .62), (px, top, .62)], gold, .06, 8)
    path([(540, 366, -1.0), (566, 362, -.4), (572, 372, .5)], gold, .09)
    path([(560, 372, -.6), (578, 320, .1), (576, 250, .6)], gold, .1)

# ---------------- older seats ----------------
def boards(xs, outline, front, mats, back=-1.3):
    """Upright planks, each cut to the outline."""
    def clip(poly, lo, hi):
        for k, lim in ((1, lo), (-1, -hi)):
            out = []
            for i in range(len(poly)):
                a, b = poly[i - 1], poly[i]
                ia, ib = a[0] * k >= lim, b[0] * k >= lim
                if ia != ib:
                    t = (lim * k - a[0]) / (b[0] - a[0]); out.append((lim * k, a[1] + t * (b[1] - a[1])))
                if ib: out.append(b)
            poly = out
        return poly
    done = []
    for i, (lo, hi) in enumerate(zip(xs, xs[1:])):
        q = clip(outline, lo + 1.8, hi - 1.8)
        if len(q) > 2: done.append(slab(q, front + rnd(-.02, .02), mats[i % len(mats)], back, .022))
    return done
def nails(pts, y, m):
    for px, py in pts: rr.lathe([(0, .035), (.035, .02), (.045, 0)], m, P(px, py, y), rot=(math.pi / 2, 0, 0), n=14)

def stone():
    rock = [scan('r%d' % i, n_, 2.6, t, keep=.6, bright=b, bump=.09, blotch=.45, crease=.85) for i, (n_, t, b) in enumerate(
        [('rock_boulder_dry', '#cfc4b4', 1.15), ('sandstone_cracks', '#b8ab98', 1.05), ('rock_surface', '#c4b8a6', 1.2)])]
    moss = scan('moss', 'forest_ground_04', 1.0, '#94c45a', bright=1.35, bump=.09, rough=(.8, 1))
    prof = [(0, 484), (80, 476), (132, 444), (160, 408), (174, 368), (170, 344)]
    bowl = rr.lathe([(r / 100, Z(py)) for r, py in prof] + [(0, Z(344))], rock[0], n=48)
    rough(bowl, .09, 1.7, .035, 3)
    cut(bowl, 1.32, .75, black('#141009'))
    pit(black('#0e0b07'), 1.3, .75, -.2, water=False)
    ring(rock[2], 1.31, 1.6, .03, .11, wob=.07)
    for px, py, y, rx, ry, rz, i in [(330, 500, 0, 1.0, .9, .45, 1), (355, 556, -.3, 1.25, .95, .36, 2), (290, 545, -.6, .65, .55, .34, 0),
                                     (450, 540, -.4, .6, .6, .5, 0), (460, 450, .5, .5, .6, .7, 2), (470, 390, .7, .7, .5, .5, 1), (500, 568, .1, .4, .4, .22, 1)]:
        lump(px, py, y, rx, ry, rz, rock[i], .1)
    o = slab([(394, 376), (394, 252), (372, 150), (374, 92), (398, 58), (452, 40), (520, 36), (566, 58), (590, 100), (584, 200), (586, 372), (540, 420), (460, 410)], .22, rock[1], .25, .06)
    rough(o, .04, 2.0, .03, 2)
    for v in o.data.vertices: v.co.y += .45
    ochre = scan('ochre', 'sandstone_cracks', 1.2, '#d07030', keep=.2, bright=1.2, bump=.05, blotch=.6)
    pts = [(486 + (6 + 62 * t) * math.cos(t * 16), 180 + (6 + 62 * t) * math.sin(t * 16)) for t in np.linspace(0, 1, 90)]
    path([(a + rnd(-1, 1), b + rnd(-1, 1), .205) for a, b in pts], ochre, [rnd(.022, .042) for _ in pts], 4)
    for i in range(6):
        px = 428 + i * 24
        path([(px, 286, .205), (px + 7, 312 + rnd(-6, 6), .205)], ochre, .028)
    for px, py, y, rx, rz in [(110, 344, -.5, .26, .09), (420, 338, -.9, .34, .09), (400, 66, .2, .28, .14), (540, 48, .2, .34, .1),
                              (250, 558, -1.2, .34, .1), (480, 552, -.9, .36, .14), (190, 420, -1.2, .14, .16)]:
        for _ in range(9):
            r_ = rnd(.05, .11)
            lump(px + rnd(-70, 70) * rx, py + rnd(-60, 60) * rz, y + rnd(-.1, .1), r_, r_, r_ * .6, moss, .05, .018)

def roman():
    def marble(name, base, dark, vein):
        m = Surface(name, .25, coat=.3)
        m.col = m.mix(m.rgb(base), m.rgb(dark), m.span(m.noise(1.3, 6), .4, .7))
        for k, sc, sh in ((1.0, .9, 0), (.6, 2.1, 5)):
            v = m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(sc, 9, (1, 1, 1.8), (sh, sh, 0)), .5, False), clamp=False)
            m.col = m.mix(m.col, m.rgb(vein), m.math('MULTIPLY', m.span(v, 0, .03, 1, 0), k))
        m.rough = m.span(m.noise(7, 5), .3, .7, .16, .4); m.height.append((m.noise(14, 6), .014))
        m.dirt('#5a4a30', blotch=.25, crease=.75, reach=.22)
        return m.done()
    white = marble('mw', '#e6e2da', '#cbc7bf', '#85868c')
    grey = marble('mg', '#b9b8b3', '#9a9994', '#65666c')
    seat = slab([(92, 340), (430, 340), (580, 344), (578, 416), (96, 416), (88, 370)], 1.6, white, bev=.09)
    cut(seat, 1.32, .7, black('#15120d'))
    slot = slab([(249, 344), (271, 344), (270, 374), (281, 382), (284, 394), (277, 406), (260, 410), (243, 406), (236, 394), (239, 382), (250, 374)], 2.0, black('#0c0a07'), -.9, 0)
    b = seat.modifiers.new('k', 'BOOLEAN'); b.object = slot; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
    apply(seat); D.objects.remove(slot)
    pit(black('#0c0a07'), 1.3, .7, -.25, water=False)
    ring(grey, 1.31, 1.47, .03, .06)
    slab([(92, 412), (576, 412), (570, 426), (100, 426)], 1.52, grey, bev=.035)
    # two carved ends with scrolls
    for pts, scrolls in [
            ([(118, 410), (246, 410), (238, 440), (262, 470), (282, 510), (274, 546), (296, floor(1.3)), (214, floor(1.3)), (226, 540), (212, 500), (178, 462), (130, 436)], [(178, 434, 22, 1), (246, 544, 20, -1)]),
            ([(392, 410), (500, 410), (490, 440), (486, 480), (502, 530), (514, floor(1.3)), (400, floor(1.3)), (414, 530), (420, 490), (404, 450)], [(448, 436, 22, -1), (458, 540, 22, 1)])]:
        slab(pts, 1.3, white, 1.1, .08)
        for cx, cy, r, flip in scrolls:
            q = [(cx + flip * r * (1 - t / 1.25) * math.cos(t * 12), cy + r * (1 - t / 1.25) * math.sin(t * 12)) for t in np.linspace(0, 1, 50)]
            path([(a, b_, -1.34) for a, b_ in q], grey, [.05 - .03 * i / 50 for i in range(50)], 4)
        a, c = scrolls
        path([(a[0], a[1] + a[2], -1.33), ((a[0] + c[0]) / 2 - 6 * a[3], (a[1] + c[1]) / 2, -1.33), (c[0], c[1] - c[2], -1.33)], grey, .03)
    slab([(280, floor(.2) - 22), (410, floor(.2) - 22), (410, floor(.2)), (280, floor(.2))], .2, grey, 1.0)
    # back slab with a moulded arch
    back = slab([(394, 376), (394, 252), (372, 150), (372, 106), (392, 68), (428, 46), (480, 36), (532, 46), (570, 70), (588, 106), (584, 372)], .12, white, .2, .05)
    back.location.y = .45
    def mould(pts, r, m): path([(a, b_, .3) for a, b_ in pts], m, r, 8)
    mould([(410, 334), (410, 200), (394, 140), (398, 106), (420, 78), (452, 62), (480, 56), (510, 62), (546, 80), (566, 106), (566, 334), (410, 334)], .055, grey)
    for r, t in ((.44, .05), (.36, .03)):
        rr.lathe([(r, 0), (r - .03, t), (r - .07, 0)], grey, P(486, 156, .33), rot=(math.pi / 2, 0, 0), n=48)
    for i in range(10):
        a = i * math.pi / 5
        path([(486, 156, .28), (486 + 27 * math.cos(a), 156 + 27 * math.sin(a), .29)], grey, [.05, .012], 3)

def medieval():
    rock = [scan('s%d' % i, n_, 2.2, t, keep=.6, bright=b, bump=.08, blotch=.45, crease=.85) for i, (n_, t, b) in enumerate(
        [('rock_surface', '#b8b0a2', 1.15), ('sandstone_cracks', '#a8a094', 1.1), ('rock_boulder_dry', '#c0b6a6', 1.0)])]
    oak = scan('oak', 'weathered_brown_planks', 3.0, '#d8b088', keep=.8, bright=1.5, bump=.05, rough=(.4, .7), blotch=.4, crease=.8)
    iron = scan('iron', 'rust_coarse_01', .9, '#5c5450', keep=.4, bump=.02)
    mortar = scan('mortar', 'rough_concrete', 1.4, '#a89c88', bump=.03)
    seat = slab([(90, 340), (430, 340), (580, 343), (578, 374), (92, 374)], 1.62, oak, bev=.05)
    cut(seat, 1.32, .5, black('#140c07'))
    pit(black('#0c0805'), 1.3, .9, -.2, water=False)
    ring(oak, 1.31, 1.42, .025, .05)
    for px in (108, 420, 540):
        slab([(px, 339), (px + 18, 339), (px + 18, 376), (px, 376)], 1.66, iron, -1.5, .012)
        nails([(px + 9, 350), (px + 9, 366)], -1.68, iron)
    rows = [(374, 418, 98, 492), (418, 458, 132, 486), (458, 496, 206, 486), (496, 536, 220, 492), (536, floor(1.35), 212, 508)]
    bricks(rows, rock, 1.35, gap=.05, unit=108, amp=.035)
    for t, b, l, r in rows: slab([(l + 14, t), (r - 12, t), (r - 12, b), (l + 14, b)], 1.2, mortar, .7, 0)
    # stone back with an arched niche
    course = [(324, 374, 396, 582), (274, 324, 394, 582), (222, 274, 382, 584), (168, 222, 374, 584), (116, 168, 372, 586), (70, 116, 386, 578), (40, 70, 420, 548)]
    wall = []
    for t, b, l, r in course:
        if t >= 274 or t < 116: wall.append((t, b, l, r))
        else: wall += [(t, b, l, 442), (t, b, 530, r)]
    for row in wall: bricks([row], rock, .1, gap=.045, unit=88 if row[3] - row[2] > 90 else 120, amp=.03, y1=.8)
    slab([(440, 116), (532, 116), (532, 276), (440, 276)], -.5, black('#1a130d'), .7, 0)
    for i in range(7):
        a0, a1 = math.pi * i / 7, math.pi * (i + 1) / 7
        q = [(486 + rad * math.cos(a), 170 - rad * math.sin(a)) for rad, a in ((44, a0 + .02), (66, a0 + .02), (66, a1 - .02), (44, a1 - .02))]
        o = slab(q, .14, rock[i % 3], .6, .025)
    for px in (420, 530):
        slab([(px, 172), (px + 22, 172), (px + 22, 250), (px, 250)], .13, rock[1], .6, .03)
    slab([(432, 250), (540, 250), (536, 272), (436, 272)], .3, rock[0], .6, .03)
    wax = plain('wax', '#d8c690', '#a8905c', 6, .45, .01)
    rr.lathe([(0, 0), (.11, 0), (.1, .34), (.06, .36), (0, .33)], wax, P(486, 250, -.05), n=20)
    path([(486, 213, -.05), (488, 204, -.05)], black('#120c08'), .014)

def outhouse():
    wood = [scan('w%d' % i, n_, 3.0, t, keep=.6, bright=b, bump=.07, rough=(.55, .9), blotch=.55, crease=.85) for i, (n_, t, b) in enumerate(
        [('weathered_planks', '#e8d0b0', 2.0), ('weathered_brown_planks', '#dcc4a8', 1.9), ('weathered_planks', '#c8b498', 1.8)])]
    iron = scan('iron', 'rust_coarse_01', .8, '#80685a', keep=.6, bump=.02)
    seat = slab([(90, 339), (430, 339), (580, 343), (578, 370), (90, 368)], 1.62, wood[0], bev=.04)
    cut(seat, 1.32, .5, black('#180f08'))
    pit(black('#0e0905'), 1.3, .9, -.2, water=False)
    ring(wood[1], 1.31, 1.4, .02, .04)
    body = slab([(102, 368), (486, 368), (488, 470), (508, floor(1.3)), (228, floor(1.3)), (214, 530), (240, 486), (130, 434)], 1.26, black('#140c06'), bev=0)
    cut(body, 1.32, .8)
    outline = [(96, 368), (490, 368), (492, 470), (514, floor(1.4)), (222, floor(1.4)), (212, 530), (240, 490), (176, 464), (122, 436), (98, 398)]
    boards([96, 160, 214, 278, 330, 392, 446, 516], outline, 1.4, wood)
    for row, l, r in ((380, 100, 488), (546, 222, 510)):
        slab([(l, row), (r, row), (r, row + 20), (l, row + 20)], 1.47, wood[2], -1.38, .02)
        nails([(px, row + 10) for px in range(l + 14, r, 46)], -1.49, iron)
    xs = [392, 438, 490, 540, 586]
    planks = []
    for i, (lo, hi) in enumerate(zip(xs, xs[1:])):
        top = [62, 44, 50, 70][i]
        o = slab([(lo + 2, top + rnd(-6, 6)), ((lo + hi) / 2, top - 8), (hi - 2, top + rnd(-6, 8)), (hi - 2, 374), (lo + 2, 374)], .09, wood[i % 3], .09, .022)
        o.location.y = .35; planks.append(o)
    # a crescent sawn through
    moon = [(490 + 40 * math.cos(a), 152 - 40 * math.sin(a)) for a in np.linspace(math.radians(70), math.radians(290), 24)]
    moon += [(512 + 37.6 * math.cos(a), 152 - 37.6 * math.sin(a)) for a in np.linspace(math.radians(268), math.radians(92), 20)]
    saw = slab(moon, -.1, black('#100a05'), 1.0, 0)
    for o in planks:
        b = o.modifiers.new('m', 'BOOLEAN'); b.object = saw; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
        bpy.context.view_layer.update(); apply(o)
    D.objects.remove(saw)
    pale = scan('cutw', 'rough_wood', 1.0, '#f0d0a0', bright=1.7, bump=.02)
    path([(a, b_, .23) for a, b_ in moon + moon[:1]], pale, .022, 3)
    slab([(374, 96), (398, 96), (398, 160), (392, 250), (394, 372), (392, 372), (390, 250), (374, 150)], .2, wood[2], .5, .02)
    for row in (84, 260):
        slab([(380, row), (590, row), (590, row + 26), (380, row + 26)], .2, wood[1], .34, .025)
        nails([(px, row + 13) for px in (416, 466, 516, 566)], .17, iron)

def victorian():
    china = plain('china', '#f2f0e8', '#d8dcd6', 1.8, .09, .005, coat=.7, crease=.6, dirt='#6a5630')
    blue = plain('cobalt', '#2b52a0', '#15306a', 6, .12, .006, coat=.6)
    wood = plain('mahog', '#8a3418', '#47170a', 2.2, .22, .015, coat=.6, crease=.7)
    brass = plain('brass', '#d4ac5a', '#8a6424', 5, .28, .012, metal=1, crease=.85)
    iron = scan('iron', 'rust_coarse_01', 1.4, '#6c6a6c', keep=.15, bright=1.2, bump=.025, rough=(.35, .6), blotch=.2, crease=.7)
    prof = [(0, 482), (70, 476), (122, 450), (152, 420), (171, 384), (173, 356), (166, 340)]
    bowl = rr.lathe([(r / 100, Z(py)) for r, py in prof] + [(1.33, Z(338)), (1.3, -.4), (1.0, -.85), (0, -1.0)], china, n=96)
    bowl.data.materials.append(black('#10181a'))
    for f in bowl.data.polygons:
        if f.index // 96 >= len(prof): f.material_index = 1
    ring(wood, 1.31, 1.75, .11, .13)
    rr.lathe([(.55, Z(470)), (.7, Z(492)), (.66, Z(512)), (.78, Z(540)), (1.04, Z(560)), (1.16, Z(floor(1.16))), (0, Z(floor(1.16)))], china, (X(322), 0, 0), n=72)
    rr.lathe([(.74, Z(478)), (.8, Z(486)), (.72, Z(494))], china, (X(322), 0, 0), n=72)
    slab([(420, 356), (460, 354), (476, 372), (470, 396), (392, 420)], .7, china, .7, .2)
    # an invented flower band
    def on(a, py, out=.012):
        rows_ = [356, 384, 420, 450]; rad = np.interp(py, rows_, [173, 171, 152, 122]) / 100 + out
        return Vector((rad * math.cos(a), rad * math.sin(a), Z(py)))
    for row in (362, 420):
        rr.rod([on(a, row) for a in np.linspace(math.pi, 2 * math.pi, 90)], .016, blue)
    rr.rod([on(a, 391 + 11 * math.sin(a * 13)) for a in np.linspace(math.pi, 2 * math.pi, 160)], .014, blue)
    for i in range(7):
        a = math.pi * (1.08 + .14 * i)
        row = 391 - 9 * math.sin(a * 13)
        for k in range(5):
            t = k * 2 * math.pi / 5
            o = rr.link(D.objects.new('f', _ball(blue, .046))); o.location = on(a + .048 * math.cos(t), row + 9 * math.sin(t), 0)
        rr.link(D.objects.new('f', _ball(brass, .028))).location = on(a, row, .04)
        for side in (-1, 1):
            path_ = [on(a + .1 * side, row + 2), on(a + .15 * side, row - 9), on(a + .18 * side, row - 4)]
            tube(path_, [.012, .032, .004], blue)
    # cast iron cistern on two iron stays
    slab([(390, 92), (576, 92), (576, 292), (390, 292)], .38, iron, .62, .08)
    slab([(372, 62), (592, 62), (586, 94), (378, 94)], .46, iron, .7, .06)
    slab([(386, 286), (580, 286), (572, 306), (394, 306)], .44, iron, .66, .04)
    for a, b_ in ((404, 112), (562, 112), (404, 270), (562, 270)): nails([(a, b_)], -.41, brass)
    for l, t, r, b_ in [(420, 122, 546, 262)]:
        for q in ([(l, t), (r, t)], [(r, t), (r, b_)], [(r, b_), (l, b_)], [(l, b_), (l, t)]):
            path([(q[0][0], q[0][1], -.4), (q[1][0], q[1][1], -.4)], iron, .035)
    for k in range(8):
        a = k * math.pi / 4
        path([(483, 192, -.41), (483 + 30 * math.cos(a), 192 + 30 * math.sin(a), -.4)], brass, [.04, .008], 3)
    rr.lathe([(.11, 0), (.09, .06), (0, .08)], brass, P(483, 192, -.4), rot=(math.pi / 2, 0, 0), n=32)
    for a_, b_, y in (((548, 300), (448, 408), .3), ((566, 300), (470, 398), .6)):
        path([(a_[0], a_[1], y), (a_[0] - 4, 356, y), (b_[0] + 50, b_[1] - 8, y), (b_[0], b_[1], y)], iron, .075, 14)
    path([(548, 306, .3), (524, 350, .3), (504, 342, .3), (516, 326, .3)], iron, .04)
    # brass pipe down to the bowl, with collars
    path([(456, 298, .1), (456, 344, .1), (452, 372, .1), (420, 384, .1), (372, 386, .2)], brass, .11, 16)
    for px, py, rot in ((456, 310, (0, 0, 0)), (456, 346, (0, 0, 0)), (412, 385, (0, math.pi / 2, 0))):
        rr.lathe([(.11, -.05), (.16, -.04), (.16, .04), (.11, .05)], brass, P(px, py, .1), rot=rot, n=32)
    # lever, chain and porcelain pull
    path([(400, 84, -.3), (376, 76, -.5)], brass, .035)
    for i in range(19):
        o = rr.lathe([(.028 + .013 * math.cos(t), .013 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)], brass, P(376, 82 + i * 9.4, -.5), rot=(math.pi / 2, 0, 0) if i % 2 else (math.pi / 2, 0, 1.3), n=14)
    rr.lathe([(0, .02), (.06, 0), (.11, -.14), (.12, -.26), (.08, -.34), (0, -.36)], china, P(376, 260, -.5), n=28)
    rr.lathe([(.075, -.02), (.085, .02), (.04, .06)], brass, P(376, 259, -.5), n=20)

TOILETS = dict(eggshell=eggshell, bonepit=bonepit, limestone=limestone, brick=brick, kawaya=kawaya,
               bamboo=bamboo, lacquer=lacquer, glyph=glyph, closestool=closestool,
               stone=stone, roman=roman, medieval=medieval, outhouse=outhouse, victorian=victorian)

# ---------------- camera, light, output ----------------
def stage(samples, size, threads):
    s = reset(samples, threads)
    s.render.resolution_x = s.render.resolution_y = 640; s.render.resolution_percentage = size
    s.cycles.max_bounces = 5
    s.world.node_tree.nodes['Background'].inputs[0].default_value = lin('#a9b4c4')
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .5
    def sun(to_from, strength, col, angle):
        l = D.lights.new('s', 'SUN'); l.energy = strength; l.color = lin(col)[:3]; l.angle = angle
        o = rr.link(D.objects.new('s', l)); o.rotation_euler = Vector(to_from).to_track_quat('Z', 'Y').to_euler()
    sun((-.75, -.55, .62), 4.0, '#fff0da', .3)      # key from the upper left
    sun((.25, -1, .12), .55, '#dfe6f4', .8)         # front fill
    sun((.9, .35, .55), 2.6, '#cfe0ff', .2)         # edge light, keeps the outline off a dark room
    c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 6.4
    o = rr.link(D.objects.new('c', c)); s.camera = o
    target = P(320, 320)
    o.location = target - Vector((0, COS, -SIN)) * 20
    o.rotation_euler = (math.pi / 2 - math.asin(SIN), 0, 0)
    return s

def render(name, preview=None, samples=64, threads=4):
    rr.R.seed(sum(map(ord, name))); random.seed(len(name) * 101 + ord(name[0]))
    s = stage(24 if preview else samples, 50 if preview else 100, threads)
    TOILETS[name]()
    out = preview or OUT; os.makedirs(out, exist_ok=True)
    png = os.path.join(preview or os.environ.get('TOILET_PNG') or '/tmp', name + '.png')
    s.render.filepath = png; bpy.ops.render.render(write_still=True)
    if preview: return
    im = Image.open(png).convert('RGBA')
    a = np.array(im); a[a[:, :, 3] < 3] = 0; im = Image.fromarray(a)
    path_ = os.path.join(OUT, name + '.webp'); q = 90
    while True:
        im.save(path_, 'WEBP', quality=q, alpha_quality=90, method=6)
        if os.path.getsize(path_) <= 45 * 1024 or q <= 40: break
        q -= 4
    print(path_, os.path.getsize(path_) // 1024, 'KiB q', q, flush=True)

if __name__ == '__main__':
    import argparse, time
    p = argparse.ArgumentParser()
    p.add_argument('ids', nargs='+', choices=list(TOILETS))
    p.add_argument('--preview'); p.add_argument('--samples', type=int, default=64); p.add_argument('--threads', type=int, default=4)
    a = p.parse_args()
    for i in a.ids:
        t = time.time(); render(i, a.preview, a.samples, a.threads); print(i, 'took', round(time.time() - t), 's', flush=True)
