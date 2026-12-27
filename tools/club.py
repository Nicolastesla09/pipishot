"""Bar/Club stages (rooms 79-81): Neon Nightclub, VIP Cocktail Lounge, Rooftop Dance Club.
Same command line as realrooms.py / office.py:

    REAL_TEX=/tmp/polyhaven python tools/club.py ID [--preview OUTDIR] [--samples N] [--size PERCENT] [--threads N] [--png FILE]

Uses ONLY procedural shaders and textures already cached in /tmp/polyhaven so renders stay 100% offline.
No Vietnam references, no real brand names or logos.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import realrooms as K
import eras2 as E
import office as O
import numpy as np
from mathutils import Vector, Matrix
from eras2 import mat, flat, tube, blade, data, leafmat, sky, pick, rnd

bpy, D = K.bpy, K.D
Surface, block, mesh, lathe, lamp, emitter, lin, rod = (
    K.Surface, K.block, K.mesh, K.lathe, K.lamp, K.emitter, K.lin, K.rod
)
paint, metal, glass, box, on, slabs, city = O.paint, O.metal, O.glass, O.box, O.on, O.slabs, O.city


def bottle(x, y, z, col, h=0.28, r=0.036, glow_strength=0.35):
    """Generic unbranded glass bottle."""
    s = Surface(f'btl_{int(x*100)}_{int(z*100)}_{int(rnd(0,99))}', 0.08, 0.05, col=col, coat=1.0)
    s.put(s.p, 'Emission Color', lin(col))
    s.put(s.p, 'Emission Strength', glow_strength)
    m = s.done()
    lathe([(0, 0), (r, 0), (r, h * 0.56), (r * 0.42, h * 0.72), (r * 0.34, h), (r * 0.42, h * 1.02), (0, h * 1.02)], m, (x, y, z), 14)


def coupe_glass(x, y, z, col='#e8f4ff', drink='#ff5ea8'):
    g = glass(f'cg_{int(x*50)}_{int(y*50)}', col, 0.35, 0.04)
    lathe([(0, 0), (0.04, 0), (0.042, 0.006), (0.007, 0.012), (0.007, 0.11), (0.052, 0.145), (0.056, 0.175), (0.051, 0.175), (0.045, 0.148), (0, 0.125)], g, (x, y, z), 16)
    liq = emitter(drink, 0.9, 'liq')
    lathe([(0, 0.128), (0.043, 0.148), (0.045, 0.16), (0, 0.16)], liq, (x, y, z), 14)


def disco_ball(x, y, z, r=0.28):
    chrome = metal('disco_mirror', '#dce4f0', 0.05)
    rod([(x, y, z + r), (x, y, z + 1.1)], 0.008, chrome, 0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=r, location=(x, y, z))
    o = bpy.context.active_object
    o.data.materials.append(chrome)
    for p in o.data.polygons:
        p.use_smooth = False
    # Tiny bright specular sparkles on facets
    spark = emitter('#eef6ff', 3.5, 'disco_sp')
    for k in range(18):
        th = rnd(0, math.pi * 2)
        ph = rnd(0.25, math.pi - 0.35)
        sx = x + (r + 0.004) * math.sin(ph) * math.cos(th)
        sy = y + (r + 0.004) * math.sin(ph) * math.sin(th)
        sz = z + (r + 0.004) * math.cos(ph)
        block(sx, sy, sz, 0.03, 0.012, 0.03, spark, 0)


def palm_pot(x, y, h=1.8, potc='#20222a', glow='#20e8ff'):
    pot = paint(f'ppot_{int(x*20)}', potc, 0.3, coat=0.6, var=0.06)
    lathe([(0, 0), (0.2, 0), (0.27, 0.56), (0.29, 0.6), (0.24, 0.6), (0.22, 0.54), (0, 0.54)], pot, (x, y, 0), 22)
    ring = emitter(glow, 2.2, f'pring_{int(x*20)}')
    lathe([(0.272, 0.54), (0.295, 0.54), (0.295, 0.575), (0.272, 0.575)], ring, (x, y, 0), 22)
    bark = mat(f'pbark_{int(x*20)}', 'palm_tree_bark', 0.5, '#5a4430', 0.7, 0.75, 0.015, (0.7, 0.95))
    top_z = 0.55 + h
    rod([(x, y, 0.52), (x + 0.06 * math.sin(x), y - 0.04, 0.55 + h * 0.5), (x + 0.1 * math.sin(x), y - 0.06, top_z)], 0.048, bark, 2)
    frond_m = leafmat('pfrond', '#123828', '#226646', 0.32, 0.25)
    for k in range(11):
        a = k * (math.pi * 2 / 11) + rnd(-0.15, 0.15)
        L = rnd(0.85, 1.3)
        base = Vector((x + 0.1 * math.sin(x), y - 0.06, top_z))
        tip = base + Vector((math.cos(a) * L, math.sin(a) * L * 0.75, rnd(-0.15, 0.55)))
        mid = base.lerp(tip, 0.52) + Vector((0, 0, 0.32))
        tube([tuple(base), tuple(mid), tuple(tip)], [0.016, 0.011, 0.004], frond_m, 1)
        V, F = [], []
        for s_ in np.linspace(0.2, 0.95, 9):
            pt = (1 - s_) ** 2 * base + 2 * (1 - s_) * s_ * mid + s_ ** 2 * tip
            for side in (-1, 1):
                aa = a + side * 1.15
                blade(V, F, pt, (math.cos(aa), math.sin(aa) * 0.8, -0.35), (0, 0, 1), rnd(0.18, 0.32) * (1.15 - 0.5 * s_), 0.045, 0.55, 0.2, 4)
        K.link(D.objects.new('frond', data(V, F, frond_m)))


def marble_proc(name, base='#1b1d24', vein='#686d78', rough=0.14):
    s = Surface(name, rough, 0, col=base, coat=0.9)
    n1 = s.noise(2.6, 8, (1.4, 0.8, 1.0))
    n2 = s.n('Math', {0: s.n('Math', {0: n1, 1: 6.0}, operation='MULTIPLY')}, operation='SINE')
    v = s.span(s.n('Math', {0: n2}, operation='ABSOLUTE'), 0.0, 0.18, 1, 0)
    s.col = s.mix(s.col, s.rgb(vein), s.math('MULTIPLY', v, 0.45))
    return s.done()


# ---------------- 79, Neon Nightclub ----------------
def nightclub():
    sky([(0, '#120820'), (1, '#06040e')], None, 0.15)
    dark_wall = mat('nc_wall', 'brick_wall_02', 2.2, '#231e30', 0.25, 0.42, 0.012, (0.65, 0.92), blotch=0.4, crease=0.7)
    O.wall(dark_wall, y=10.05, z1=4.8, skirt=metal('nc_skirt', '#181822', 0.25))
    # Dark glossy dancefloor tiles with glowing neon LED grid strips
    ft = [mat(f'nc_fl{i}', 'brown_floor_tiles', 1.2, c, 0.15, b, 0.004, (0.14, 0.28), (i * 0.35, i * 0.55, 0))
          for i, (c, b) in enumerate((('#171828', 0.55), ('#1e1b30', 0.62)))]
    for m in ft:
        m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.85
    slabs(ft, 0.9, 0.9, 0.018, 0, y0=3.0, y1=10.1, groutcol='#0d0d16')
    cyan_e = emitter('#22e8ff', 2.8, 'nc_cy')
    mag_e = emitter('#ff36a0', 2.8, 'nc_mg')
    pur_e = emitter('#9b4dff', 2.4, 'nc_pr')
    gold_e = emitter('#ffd166', 2.2, 'nc_gd')
    for x in (-2.7, -0.9, 0.9, 2.7):
        box(x, 6.6, -0.002, 0.025, 6.8, 0.01, cyan_e if abs(x) < 1.5 else mag_e, 0)
    for y in (5.0, 6.8, 8.6, 9.85):
        box(0, y, -0.002, 9.6, 0.025, 0.01, mag_e if y in (5.0, 8.6) else cyan_e, 0)

    # Side acoustic panels & dark ceiling
    ceil_m = paint('nc_ceil', '#0d0c14', 0.85, var=0.1)
    block(0, 6.5, 3.85, 16, 8, 0.14, ceil_m, 0)
    truss = metal('nc_truss', '#3a3e48', 0.35)
    for z in (3.28, 3.44):
        rod([(-5.2, 8.75, z), (5.2, 8.75, z)], 0.022, truss, 0)
    for x in np.arange(-4.8, 5.0, 0.6):
        rod([(x, 8.75, 3.28), (x, 8.75, 3.44)], 0.014, truss, 0)
    for x, col in ((-3.2, '#22e8ff'), (-1.5, '#ff36a0'), (1.5, '#9b4dff'), (3.2, '#22e8ff')):
        box(x, 8.65, 3.16, 0.16, 0.16, 0.18, truss, 0.015)
        box(x, 8.58, 3.09, 0.11, 0.04, 0.11, emitter(col, 4.5, f'spot_{x}'), 0)
        lamp('SPOT', (x, 8.45, 3.04), 95, col, 0.25, (x * 0.4, 9.4, 0.8))

    # Central raised DJ booth (inside phone viewport x in [-1.4, 1.4])
    dj_body = paint('dj_body', '#151520', 0.25, coat=0.75, var=0.08)
    box(0, 9.15, 0.52, 2.5, 0.68, 1.04, dj_body, 0.02)
    box(0, 8.80, 0.99, 2.56, 0.05, 0.04, cyan_e, 0)
    box(0, 8.80, 0.07, 2.56, 0.05, 0.04, mag_e, 0)
    # Glowing geometric front stripes on DJ booth
    for k in range(-3, 4):
        h = 0.24 + 0.16 * (3 - abs(k))
        box(k * 0.29, 8.80, 0.52, 0.12, 0.03, h, [cyan_e, mag_e, pur_e][abs(k) % 3], 0.006)
    # Turntables & mixer on DJ desk
    top_m = metal('dj_top', '#222630', 0.25)
    box(0, 9.15, 1.06, 2.46, 0.64, 0.05, top_m, 0.01)
    for tx in (-0.68, 0.68):
        box(tx, 9.12, 1.11, 0.44, 0.36, 0.05, metal('tt', '#191c24', 0.28), 0.008)
        lathe([(0, 0), (0.145, 0), (0.145, 0.02), (0, 0.02)], metal('plat', '#3a4250', 0.18), (tx, 9.12, 1.135), 24)
        lathe([(0.135, 0.022), (0.145, 0.022), (0.145, 0.028), (0.135, 0.028)], cyan_e if tx < 0 else mag_e, (tx, 9.12, 1.135), 24)
    box(0, 9.14, 1.12, 0.38, 0.34, 0.06, metal('mix', '#1a1d26', 0.28), 0.006)
    for dx in (-0.1, 0, 0.1):
        box(dx, 9.03, 1.155, 0.03, 0.08, 0.015, cyan_e if dx == 0 else mag_e, 0)

    # Central glowing equalizer wall directly behind DJ booth
    eq_bg = paint('eq_bg', '#0e0d18', 0.55, var=0.08)
    box(0, 9.93, 2.02, 3.3, 0.08, 1.95, eq_bg, 0.02)
    for col_i in range(-8, 9):
        ex = col_i * 0.18
        bars = 3 + int((math.sin(col_i * 0.85) * 0.5 + 0.5) * 7)
        for b in range(bars):
            bz = 1.2 + b * 0.155
            em = cyan_e if b < 4 else pur_e if b < 7 else mag_e
            box(ex, 9.88, bz, 0.13, 0.02, 0.11, em, 0.004)
    # Neon frame around equalizer wall
    box(0, 9.87, 3.01, 3.38, 0.03, 0.035, cyan_e, 0)
    for sx in (-1.67, 1.67):
        box(sx, 9.87, 2.02, 0.035, 0.03, 1.98, mag_e, 0)

    # Disco ball & flanking speakers + backlit liquor bottle shelves
    disco_ball(0, 8.65, 2.86, 0.26)
    cab = paint('spk', '#14141c', 0.5, var=0.1)
    for sx in (-2.05, 2.05):
        box(sx, 9.35, 0.95, 0.54, 0.5, 1.9, cab, 0.02)
        for wz in (0.55, 1.32):
            lathe([(0.16, 0), (0.19, 0.015), (0.19, 0.03), (0.13, 0.03)], metal('wrim', '#485060', 0.3), (sx, 9.09, wz), 24, (math.pi / 2, 0, 0))
            lathe([(0, 0), (0.14, 0), (0.14, 0.02), (0, 0.02)], flat('cone', '#0d0e14', 0.6), (sx, 9.095, wz), 24, (math.pi / 2, 0, 0))
            lathe([(0.185, 0.025), (0.198, 0.025), (0.198, 0.036), (0.185, 0.036)], mag_e if sx < 0 else cyan_e, (sx, 9.085, wz), 24, (math.pi / 2, 0, 0))

    shelf_m = metal('shf', '#1c1d28', 0.3)
    bcols = ['#22e8ff', '#ff3ea5', '#ffd166', '#9b4dff', '#30e080', '#ff6b4a']
    for side in (-1, 1):
        cx = side * 3.55
        box(cx, 9.75, 0.5, 2.1, 0.52, 1.0, dj_body, 0.02)
        box(cx, 9.48, 0.98, 2.14, 0.04, 0.03, mag_e if side < 0 else cyan_e, 0)
        for sz in (1.42, 1.92, 2.42):
            box(cx, 9.88, sz, 1.95, 0.24, 0.03, shelf_m, 0.005)
            box(cx, 9.98, sz + 0.03, 1.9, 0.02, 0.025, pur_e if sz == 1.92 else (cyan_e if side < 0 else mag_e), 0)
            for k in range(8):
                bx = cx - 0.8 + k * 0.22 + rnd(-0.02, 0.02)
                bottle(bx, 9.86, sz + 0.015, bcols[(k + (0 if side < 0 else 2)) % len(bcols)], rnd(0.24, 0.34), 0.035, 0.55)

    # Balanced lighting so club pops while center stays calm & darkish for white stickman + dancers
    lamp('AREA', (0, 8.9, 2.95), 45, '#d6b8ff', (2.6, 0.8), (0, 9.5, 1.4))
    lamp('AREA', (-2.4, 5.2, 2.9), 75, '#ff4eb2', (2.4, 1.6), (-0.4, 9.0, 1.0))
    lamp('AREA', (2.4, 5.2, 2.9), 75, '#3ee8ff', (2.4, 1.6), (0.4, 9.0, 1.0))
    lamp('AREA', (0, 4.2, 2.6), 40, '#8868cc', (4.0, 1.4), (0, 8.8, 1.2))
    return dict(bloom=0.85, vignette=0.34, limit=188, gain=1.08, lift=0.012)


# ---------------- 80, VIP Cocktail Lounge ----------------
def lounge():
    sky([(0, '#1e1022'), (1, '#090610')], None, 0.1)
    wall_m = mat('vip_wall', 'painted_concrete', 1.8, '#26182a', 0.35, 0.45, 0.008, (0.55, 0.82), blotch=0.35, crease=0.7)
    O.wall(wall_m, y=10.05, z1=4.8, skirt=metal('vip_skirt', '#c8a048', 0.28))
    # Dark wood wainscoting panels with brass trim
    wood = mat('vip_wood', 'weathered_brown_planks', 1.3, '#3b241d', 0.55, 0.55, 0.009, (0.32, 0.55))
    for x in np.arange(-5.4, 5.8, 1.2):
        on(x - 0.55, x + 0.55, 0.08, 1.0, 10.0, wood, 0.01, 0.05)
    brass = metal('vip_brass', '#d8b058', 0.22)
    on(-6.8, 6.8, 0.99, 1.03, 9.96, brass, 0.006, 0.04)

    # Rich espresso/burgundy glossy tile floor with brass inlay strips
    fl = [mat(f'vip_fl{i}', 'brown_floor_tiles', 1.1, c, 0.22, b, 0.004, (0.18, 0.32), (i * 0.25, i * 0.4, 0))
          for i, (c, b) in enumerate((('#24181a', 0.65), ('#1b1418', 0.58)))]
    for m in fl:
        m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.72
    slabs(fl, 0.75, 0.75, 0.012, 0.5, y0=3.0, y1=10.1, groutcol='#120d0e')
    for x in (-1.5, 1.5):
        box(x, 6.6, -0.001, 0.025, 6.6, 0.01, brass, 0)

    # Dark ceiling + warm chandelier pendant globes in central view
    block(0, 6.5, 3.65, 16, 8, 0.14, paint('vip_ceil', '#160e18', 0.8), 0)
    amber_e = emitter('#ffc868', 3.4, 'vip_amb')
    em_e = emitter('#2ee69a', 1.7, 'vip_em')
    rose_e = emitter('#ff58a2', 1.9, 'vip_rs')
    for px, pz in ((-0.95, 2.75), (0, 2.62), (0.95, 2.75)):
        rod([(px, 8.7, pz + 0.12), (px, 8.7, 3.62)], 0.009, brass, 0)
        lathe([(0.05, 0), (0.06, 0.04), (0, 0.04)], brass, (px, 8.7, pz + 0.11), 16)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.14, location=(px, 8.7, pz))
        o = bpy.context.active_object
        o.data.materials.append(amber_e)
        lamp('POINT', (px, 8.55, pz - 0.18), 42, '#ffd080')

    # Backlit amber/emerald cocktail bar shelf wall (center focus)
    marble = marble_proc('vip_mrb', '#191720', '#968068', 0.1)
    bar_front = paint('vip_front', '#3d1522', 0.55, coat=0.35, var=0.1)
    box(0, 9.05, 0.48, 3.6, 0.62, 0.96, bar_front, 0.025)
    box(0, 9.05, 0.99, 3.74, 0.72, 0.06, marble, 0.014)
    # Brass slats & footrail along bar front
    for k in range(-7, 8):
        box(k * 0.22, 8.73, 0.48, 0.026, 0.026, 0.88, brass, 0.004)
    rod([(-1.75, 8.62, 0.16), (1.75, 8.62, 0.16)], 0.018, brass, 0)
    # Cocktail coupes on marble counter
    for cx, dcol in ((-1.15, '#ff58a2'), (-0.45, '#ffc868'), (0.35, '#2ee69a'), (1.05, '#c084ff')):
        coupe_glass(cx, 8.95, 1.02, '#f0f6ff', dcol)

    # Arched backlit bottle alcoves behind bar
    for ax, acol in ((-1.12, '#ff9838'), (0, '#2ee69a'), (1.12, '#ff4e98')):
        box(ax, 9.95, 2.02, 0.96, 0.05, 1.88, emitter(acol, 0.85, f'alc_{ax}'), 0)
        for sx in (-0.49, 0.49):
            box(ax + sx, 9.88, 2.02, 0.06, 0.18, 1.92, brass, 0.01)
        box(ax, 9.88, 2.97, 1.04, 0.18, 0.06, brass, 0.01)
        for sz in (1.38, 1.84, 2.3):
            box(ax, 9.85, sz, 0.94, 0.22, 0.028, marble, 0.005)
            for k in range(4):
                bx = ax - 0.31 + k * 0.21
                bottle(bx, 9.84, sz + 0.014, pick(('#ffd068', '#ff6498', '#38e89a', '#8e6cff', '#f0a038')), rnd(0.24, 0.33), 0.036, 0.48)

    # Velvet crimson VIP booths & round cocktail tables flanking both sides
    velvet = paint('vip_vel', '#6e162e', 0.85, var=0.18, bump=0.003)
    for side in (-1, 1):
        bx = side * 3.25
        # High tufted booth backrest + seat
        box(bx, 9.58, 0.78, 1.9, 0.32, 1.38, velvet, 0.06)
        box(bx, 9.15, 0.44, 1.9, 0.65, 0.3, velvet, 0.05)
        box(bx, 9.58, 1.48, 1.94, 0.34, 0.05, brass, 0.012)
        for t in range(-2, 3):
            rod([(bx + t * 0.34, 9.40, 0.56), (bx + t * 0.34, 9.40, 1.38)], 0.014, brass, 0)
        # Round marble table & glowing candle
        tx = side * 3.25
        lathe([(0, 0), (0.28, 0), (0.28, 0.04), (0.045, 0.07), (0.045, 0.68), (0.48, 0.7), (0.48, 0.74), (0, 0.74)], brass, (tx, 8.28, 0), 24)
        lathe([(0, 0.74), (0.47, 0.74), (0.47, 0.765), (0, 0.765)], marble, (tx, 8.28, 0), 24)
        lathe([(0, 0.765), (0.045, 0.765), (0.045, 0.87), (0, 0.87)], emitter('#ffb848', 2.4, f'cnd_{side}'), (tx, 8.28, 0), 16)
        lamp('POINT', (tx, 8.15, 1.05), 35, '#ffaa44')
        # Subtle purple uplight on outer walls
        box(side * 4.5, 9.9, 0.08, 0.8, 0.06, 0.06, rose_e, 0)
        lamp('SPOT', (side * 4.5, 9.75, 0.2), 65, '#c044ff', 0.25, (side * 4.5, 9.95, 2.8))

    lamp('AREA', (-2.4, 5.0, 2.7), 65, '#d898ff', (2.6, 1.4), (-0.5, 9.2, 1.2))
    lamp('AREA', (2.4, 5.0, 2.7), 65, '#ff9060', (2.6, 1.4), (0.5, 9.2, 1.2))
    lamp('AREA', (0, 4.4, 2.6), 42, '#a870c0', (3.6, 1.2), (0, 9.0, 1.0))
    return dict(bloom=0.82, vignette=0.35, limit=188, gain=1.06, lift=0.012, warm=0.014)


# ---------------- 81, Rooftop Dance Club ----------------
def rooftop():
    # Deep indigo-magenta night sky with glowing horizon
    sky([(0, '#3a1b54'), (0.22, '#201546'), (0.55, '#0b0f2c'), (1, '#040614')], None, 0.42)
    # Panoramic night city skyline behind railing
    city(54, 30, -8, 4, 24, [('#1a1f36', '#ffd27a'), ('#18223a', '#70e0ff'), ('#221a34', '#ff7cc8'), ('#161b2e', '#ffe0a0')], '#281848', 0.45, 0.72, 9)
    city(38, 18, -6, 3, 17, [('#14182a', '#ffb860'), ('#141e32', '#50e4ff'), ('#1e162c', '#ff64b8')], '#22143e', 0.35, 0.68, 4)

    # Dark slate rooftop deck tiles
    fl = [mat(f'rf_fl{i}', 'concrete_floor_worn_001', 1.4, c, 0.18, b, 0.005, (0.26, 0.52), (i * 0.4, i * 0.3, 0))
          for i, (c, b) in enumerate((('#1b1f2c', 0.56), ('#212536', 0.62)))]
    for m in fl:
        m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.55
    slabs(fl, 0.85, 0.85, 0.015, 0.5, y0=3.0, y1=10.1, groutcol='#0e1018')

    cyan_e = emitter('#2ae8ff', 2.9, 'rf_cy')
    pink_e = emitter('#ff4cb8', 2.9, 'rf_pk')
    gold_e = emitter('#ffd27a', 3.4, 'rf_gd')
    steel = metal('rf_st', '#586272', 0.25)

    # Illuminated glass safety railing spanning y = 9.85
    box(0, 9.85, 0.06, 12.8, 0.18, 0.12, metal('rf_curb', '#202634', 0.4), 0.015)
    box(0, 9.75, 0.13, 12.6, 0.03, 0.025, cyan_e, 0)
    glass_m = glass('rf_glass', '#9adcf8', 0.18, 0.04)
    for x in np.arange(-5.6, 6.2, 1.4):
        box(x, 9.85, 0.63, 0.055, 0.055, 1.06, steel, 0.008)
        if x < 5.6:
            mesh([(x + 0.04, 9.85, 0.14), (x + 1.36, 9.85, 0.14), (x + 1.36, 9.85, 1.12), (x + 0.04, 9.85, 1.12)], [(0, 1, 2, 3)], glass_m).visible_shadow = False
    box(0, 9.85, 1.14, 12.8, 0.075, 0.04, steel, 0.012)

    # Sleek neon-trimmed outdoor rooftop bar counter (center-left inside phone viewport)
    bar_body = paint('rf_bar', '#1a1e2e', 0.3, coat=0.65, var=0.08)
    marble = marble_proc('rf_mrb', '#202636', '#88a0c0', 0.12)
    box(-0.25, 8.95, 0.48, 2.55, 0.58, 0.96, bar_body, 0.025)
    box(-0.25, 8.95, 0.99, 2.68, 0.66, 0.06, marble, 0.014)
    box(-0.25, 8.65, 0.94, 2.58, 0.04, 0.03, pink_e, 0)
    box(-0.25, 8.65, 0.06, 2.58, 0.04, 0.03, cyan_e, 0)
    for k in range(5):
        cx = -1.2 + k * 0.46
        coupe_glass(cx, 8.85, 1.02, '#e8f8ff', pick(('#2ae8ff', '#ff4cb8', '#ffd27a')))

    # Backlit potted palms framing the skyline
    palm_pot(-1.82, 9.15, 1.55, '#1e2230', '#2ae8ff')
    palm_pot(1.62, 9.15, 1.65, '#1e2230', '#ff4cb8')
    palm_pot(-3.85, 8.9, 1.9, '#1e2230', '#ff4cb8')
    palm_pot(3.85, 8.9, 1.85, '#1e2230', '#2ae8ff')

    # Overhead pergola beams & warm golden festoon / fairy lights
    for px in (-4.4, -2.15, 2.15, 4.4):
        box(px, 9.3, 1.75, 0.12, 0.12, 3.5, steel, 0.01)
    box(0, 9.3, 3.32, 9.4, 0.14, 0.14, steel, 0.012)
    for sy, sz0, sag in ((8.55, 3.12, 0.34), (9.22, 3.25, 0.24)):
        pts = [(x, sy, sz0 - sag * (1 - ((x % 2.4) / 1.2 - 1) ** 2)) for x in np.linspace(-4.5, 4.5, 38)]
        rod(pts, 0.008, flat('wire', '#101218', 0.6), 0)
        for k in range(0, len(pts), 2):
            bx, by, bz = pts[k]
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.042, location=(bx, by, bz - 0.05))
            o = bpy.context.active_object
            o.data.materials.append(gold_e)

    # Club accent spot beams from overhead truss
    for sx, col in ((-2.15, '#ff4cb8'), (2.15, '#2ae8ff')):
        box(sx, 9.2, 3.15, 0.15, 0.15, 0.16, steel, 0.012)
        lamp('SPOT', (sx, 9.0, 3.05), 115, col, 0.25, (sx * 0.2, 9.4, 0.6))

    # Subtle cyan/pink deck edge glow + balanced lighting
    lamp('AREA', (0, 8.8, 3.2), 38, '#ffdca8', (3.6, 1.2), (0, 9.2, 1.0))
    lamp('AREA', (-2.8, 5.2, 2.8), 68, '#ff58c0', (2.6, 1.6), (-0.4, 9.2, 1.0))
    lamp('AREA', (2.8, 5.2, 2.8), 68, '#30e6ff', (2.6, 1.6), (0.4, 9.2, 1.0))
    lamp('AREA', (0, 4.4, 2.8), 35, '#8098e0', (4.4, 1.4), (0, 9.0, 1.0))
    return dict(bloom=0.88, vignette=0.30, limit=188, gain=1.08, lift=0.014)


PLACES = {79: (nightclub, 0.25), 80: (lounge, 0.3), 81: (rooftop, 0.28)}


def timed(f):
    def g():
        import time
        t = time.time()
        r = f()
        print('scene built in', round(time.time() - t), 's', flush=True)
        return r
    return g


K.PLACES.update({k: (timed(f), e) for k, (f, e) in PLACES.items()})

def render_club(n, out, samples, percent, threads, keep=None):
    import tempfile
    from PIL import Image
    K.R = K.random.Random(n * 31)
    s = K.reset(samples, threads)
    s.render.film_transparent = False
    s.render.image_settings.color_mode = 'RGB'
    build, exposure = PLACES[n]
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = exposure
    c = s.cycles
    c.max_bounces = 3
    c.diffuse_bounces = 1
    c.glossy_bounces = 2
    c.transparent_max_bounces = 4
    c.volume_bounces = 0
    c.sample_clamp_indirect = 4
    c.blur_glossy = 0.7
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.035
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.025, 0.035, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 1
    fx = timed(build)()
    cam = D.cameras.new('c')
    cam.sensor_width = 36
    cam.lens = 36 * K.FOC / 2160
    cam.dof.use_dof = False
    o = K.link(D.objects.new('c', cam))
    o.location = (0, 0, K.EYE)
    o.rotation_euler = (math.pi / 2, 0, 0)
    s.camera = o
    s.render.resolution_x = 2160
    s.render.resolution_y = 1200
    s.render.resolution_percentage = percent
    png = keep or os.path.join(tempfile.mkdtemp(prefix='club-'), 'r.png')
    s.render.filepath = png
    bpy.ops.render.render(write_still=True)
    if percent != 100:
        im = Image.open(png).convert('RGB').resize((2160, 1200), Image.LANCZOS)
        im.save(png)
    K.grade(png, f'{out}/room-{n}.webp', **fx)


if __name__ == '__main__':
    import argparse, time
    p = argparse.ArgumentParser()
    p.add_argument('id', type=int, choices=PLACES)
    p.add_argument('--preview')
    p.add_argument('--samples', type=int)
    p.add_argument('--size', type=int)
    p.add_argument('--threads', type=int, default=4)
    p.add_argument('--png', help='keep the raw render here')
    a = p.parse_args()
    t = time.time()
    out = a.preview or K.ART
    os.makedirs(out, exist_ok=True)
    render_club(a.id, out, a.samples or (16 if a.preview else 20), a.size or (30 if a.preview else 75), a.threads,
                a.png or (f'{a.preview}/room-{a.id}.png' if a.preview else None))
    print('seconds', round(time.time() - t))
