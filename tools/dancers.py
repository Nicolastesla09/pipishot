"""Render 3 animated PG-13 club dancers (art/scenes/dancer-0..2.webp) from MakeHuman data with Blender Cycles.

    python tools/dancers.py ID [--frames-dir DIR] [--samples N]

Each dancer is a 6-frame horizontal loop strip (1200x400 = 6 x 200x400, transparent RGBA WebP, <= 120 KiB).
Zero MakeHuman T-shirt logos, zero nudity/NSFW exposure, stylish Teen/PG-13 partywear only.
"""
import sys, os, math, argparse
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import blender_kit as K
import people as P

D, bpy = K.D, K.bpy
DATA = '/tmp/makehuman/usr/share/makehuman/data'
ART = os.path.join(HERE, '..', 'art', 'scenes')
TEX_TMP = '/tmp/dancer-tex'
P.DATA = DATA

FRAMES = 6
FRAME_W, FRAME_H = 200, 400
MAX_BYTES = 120 * 1024

DANCERS = {
    0: dict(
        name='ruby',
        mix=dict(caucasian=0.65, asian=0.35),
        weight=-0.30, muscle=-0.05, height=0.10,
        skin='young_lightskinned_female_diffuse.png',
        tint=(1.0, 0.94, 0.90),
        hair='long01', haircol=(78, 44, 32),
        cloth='female_elegantsuit01',
        top=(216, 36, 76), top_rough=0.34, top_metal=0.18, top_coat=0.35,
        bot=(44, 28, 52), bot_rough=0.48, bot_metal=0.06, bot_coat=0.10,
        bodysuit=None,
        shoes='shoes03', shoe_col=(36, 26, 40),
        eyes='brown',
        style='sway',
        angle=0.18,
    ),
    1: dict(
        name='violet',
        mix=dict(african=0.20, caucasian=0.55, asian=0.25),
        weight=-0.28, muscle=0.05, height=0.05,
        skin='young_lightskinned_female_diffuse2.png',
        tint=(0.96, 0.89, 0.82),
        hair='ponytail01', haircol=(110, 48, 34),
        cloth='female_sportsuit01',
        top=(168, 66, 240), top_rough=0.28, top_metal=0.36, top_coat=0.45,
        bot=(38, 38, 66), bot_rough=0.44, bot_metal=0.14, bot_coat=0.15,
        bodysuit=(54, 36, 78),  # seamless dark satin waist band (PG-13)
        shoes='shoes03', shoe_col=(30, 28, 44),
        eyes='brown',
        style='groove',
        angle=-0.16,
    ),
    2: dict(
        name='cyan',
        mix=dict(caucasian=0.80, asian=0.20),
        weight=-0.32, muscle=-0.05, height=0.0,
        skin='young_lightskinned_female_diffuse.png',
        tint=(1.0, 0.95, 0.91),
        hair='bob02', haircol=(226, 190, 124),
        cloth='female_casualsuit02',
        top=(30, 212, 224), top_rough=0.30, top_metal=0.22, top_coat=0.38,
        bot=(34, 48, 88), bot_rough=0.46, bot_metal=0.08, bot_coat=0.12,
        bodysuit=None,
        shoes='shoes03', shoe_col=(34, 34, 52),
        eyes='blue',
        style='handsup',
        angle=0.14,
    ),
}


def srgb(c):
    return P.rgb(*c)


def make_mat(name, col255, rough=0.40, metal=0.10, coat=0.20, sheen=0.35):
    m = D.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*srgb(col255), 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    if 'Sheen Weight' in p.inputs:
        p.inputs['Sheen Weight'].default_value = sheen
    return m


def make_tinted_hair(name, src_path, col255, gain=1.15):
    os.makedirs(TEX_TMP, exist_ok=True)
    out = os.path.join(TEX_TMP, f'{name}.png')
    P.tinted_alpha(src_path, col255, out, gain=gain)
    return P.tex_mat(name, out, rough=0.38, alpha=True, sheen=0.30, spec=0.45, coat=0.25)


def make_tinted_skin(name, src_path, tint):
    os.makedirs(TEX_TMP, exist_ok=True)
    out = os.path.join(TEX_TMP, f'{name}.png')
    im = np.array(Image.open(src_path).convert('RGB'), float) * np.array(tint, float)
    Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(out)
    return P.tex_mat(name, out, rough=0.46, sss=0.06, tint=None, spec=0.40)


def morph_female(base, spec):
    co = base.co.copy()
    have = {k[8:-6] for k in base.targets.files if k.endswith('.index')}
    tri = lambda v, lo, mid, hi: {lo: max(0, -v), mid: 1 - abs(v), hi: max(0, v)}
    muscle = tri(spec['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle')
    weight = tri(spec['weight'], 'minweight', 'averageweight', 'maxweight')

    def add_(name, w):
        if w > 1e-4 and name in have:
            co[:] += w * base.delta(name)

    for e, we in spec['mix'].items():
        add_(f'macrodetails/{e}-female-young', we)
    for m, wm in muscle.items():
        for g, wg in weight.items():
            w = wm * wg
            add_(f'macrodetails/universal-female-young-{m}-{g}', w)
            h = spec['height']
            add_(f'macrodetails/height/female-young-{m}-{g}-{"maxheight" if h > 0 else "minheight"}', w * abs(h))
    # Friendly upbeat smile
    if 'mouth/mouth-angles-up' in have:
        co[:] += 0.65 * base.delta('mouth/mouth-angles-up')
    return co


def dance_pose(rig, style, phase):
    """Smooth looped PG-13 club dance pose in Blender Z-up space (facing -Y)."""
    rx, ry, rz = P.rx, P.ry, P.rz
    s1 = math.sin(phase)
    c1 = math.cos(phase)
    s2 = math.sin(phase * 2)
    bounce = 0.5 * (1 - math.cos(phase * 2))
    local, world = {}, {}

    # Rhythmic hip sway + gentle upper torso twist
    local['root'] = ry(0.06 * s1) @ rz(0.14 * s1)
    local['spine02'] = ry(-0.06 * s1) @ rx(0.03 * bounce)
    local['spine04'] = rz(-0.14 * s1) @ ry(-0.04 * s1)
    local['neck01'] = rz(0.08 * s1) @ ry(0.03 * c1)
    local['head'] = rx(-0.04 * bounce) @ ry(0.07 * s1)

    # Light knee bounce
    knee = 0.14 * bounce
    local['upperleg01.L'] = rx(-knee) @ ry(-0.03 * s1)
    local['lowerleg01.L'] = rx(knee * 1.6)
    local['upperleg01.R'] = rx(-knee) @ ry(-0.03 * s1)
    local['lowerleg01.R'] = rx(knee * 1.6)

    # Solve arm IK in posed world space (facing -Y, +Z up, +X left arm)
    pose0 = rig.pose(local=local, move=(0, 0, -0.025 * bounce))
    def aim_arm(s_, dx, dy, dz, pole):
        sh = rig.at(pose0, f'upperarm01.{s_}')
        a = rig.head[rig.ix[f'upperarm01.{s_}']]
        e = rig.head[rig.ix[f'lowerarm01.{s_}']]
        w = rig.head[rig.ix[f'wrist.{s_}']]
        l1 = float(np.linalg.norm(e - a))
        l2 = float(np.linalg.norm(w - e))
        goal = sh + np.array([dx, dy, dz], float)
        mid, end = P.two_bone(sh, goal, l1, l2, np.array(pole, float))
        back = np.array([0.0, 1.0, 0.0])
        world[f'upperarm01.{s_}'] = P.frame(mid - sh, np.array(pole, float)) @ P.frame(e - a, back).T
        world[f'lowerarm01.{s_}'] = P.frame(end - mid, np.array(pole, float)) @ P.frame(w - e, back).T

    if style == 'sway':
        aim_arm('L', 0.20 + 0.04 * s1, -0.22 - 0.04 * c1, 0.14 + 0.10 * s1, (0.6, 0.4, -0.7))
        aim_arm('R', -0.20 - 0.04 * c1, -0.24 + 0.04 * s1, 0.08 - 0.08 * s1, (-0.7, 0.3, -0.6))
    elif style == 'groove':
        aim_arm('L', 0.19 + 0.04 * s2, -0.24, 0.06 + 0.10 * c1, (0.7, 0.35, -0.6))
        aim_arm('R', -0.19 - 0.04 * s2, -0.24, 0.06 - 0.10 * c1, (-0.7, 0.35, -0.6))
    else:
        aim_arm('L', 0.18 + 0.04 * s1, -0.16 - 0.03 * c1, 0.28 + 0.07 * s2, (0.8, 0.3, -0.4))
        aim_arm('R', -0.18 + 0.04 * s1, -0.16 + 0.03 * c1, 0.28 - 0.07 * s2, (-0.8, 0.3, -0.4))

    return rig.pose(local=local, world=world, move=(0, 0, -0.025 * bounce))


def club_studio():
    s = bpy.context.scene
    bg = s.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.48, 0.42, 0.56, 1)
    bg.inputs[1].default_value = 0.35
    s.cycles.transparent_max_bounces = 32
    s.cycles.seed = 7

    def aim(pos, sx, sy, power, col, at=(0, 0, 0.98)):
        r = (K.Vector(at) - K.Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        K.light(*pos, sx, sy, power, col, r)

    aim((-1.4, -2.2, 2.2), 1.3, 1.3, 96, (1.0, 0.95, 0.90))     # warm flattering key
    aim((1.8, -1.9, 1.5), 1.5, 1.5, 52, (0.88, 0.92, 1.0))      # soft front fill
    aim((1.3, 1.3, 2.0), 0.8, 1.4, 62, (1.0, 0.38, 0.82))       # magenta club rim
    aim((-1.3, 1.3, 1.9), 0.8, 1.4, 58, (0.28, 0.94, 1.0))      # cyan club rim


def build_dancer(base, spec, phase, parent):
    co = morph_female(base, spec)
    cloth = P.Proxy('clothes', spec['cloth'])
    shoes = P.Proxy('clothes', spec['shoes'])
    hair = P.Proxy('hair', spec['hair'])
    brows = P.Proxy('eyebrows', 'eyebrow001')
    lashes = P.Proxy('eyelashes', 'eyelashes01')
    eyes = P.Proxy('eyes', 'high-poly')

    # Convert to Blender Z-up metres and ground feet cleanly at z = 0
    to_b = lambda v: P.swap(v * 0.1)
    body_r = to_b(co)
    shoes_r = to_b(shoes.fit(co))
    floor = float(shoes_r[:, 2].min())
    shift = np.array([0.0, 0.0, -floor])
    body_r = body_r + shift
    cloth_r = to_b(cloth.fit(co)) + shift
    shoes_r = shoes_r + shift
    hair_r = to_b(hair.fit(co)) + shift
    brows_r = to_b(brows.fit(co)) + shift
    lashes_r = to_b(lashes.fit(co)) + shift
    eyes_r = to_b(eyes.fit(co)) + shift

    rig = P.Rig(body_r, len(body_r))
    waist_z = float(rig.head[rig.ix['spine02'], 2])

    # Hide only real body faces covered by clothes/shoes; base.body drops MakeHuman helper cubes!
    hidden = np.zeros(len(body_r), dtype=bool)
    for v in cloth.hidden:
        hidden[v] = True
    for v in shoes.hidden:
        hidden[v] = True
    keep_body = base.body & ~hidden[base.fv].all(1)

    pose = dance_pose(rig, spec['style'], phase)
    body_p = P.skin_pts(body_r, rig.W, pose)
    cloth_p = P.skin_pts(cloth_r, cloth.bind(rig.W), pose)
    shoes_p = P.skin_pts(shoes_r, shoes.bind(rig.W), pose)
    hair_p = P.skin_pts(hair_r, hair.bind(rig.W), pose)
    brows_p = P.skin_pts(brows_r, brows.bind(rig.W), pose)
    lashes_p = P.skin_pts(lashes_r, lashes.bind(rig.W), pose)
    eyes_p = P.skin_pts(eyes_r, eyes.bind(rig.W), pose)

    # Re-ground posed feet on z = 0
    z_shift = np.array([0.0, 0.0, -float(shoes_p[:, 2].min())])
    body_p += z_shift; cloth_p += z_shift; shoes_p += z_shift
    hair_p += z_shift; brows_p += z_shift; lashes_p += z_shift; eyes_p += z_shift

    # Materials (use PIL pre-tinted skin to avoid Blender 5.3 ShaderNodeMixRGB issue)
    skin_m = make_tinted_skin(f'skin-{spec["name"]}', f'{DATA}/skins/textures/{spec["skin"]}', spec['tint'])
    top_m = make_mat('top', spec['top'], spec['top_rough'], spec['top_metal'], spec['top_coat'], 0.42)
    bot_m = make_mat('bot', spec['bot'], spec['bot_rough'], spec['bot_metal'], spec['bot_coat'], 0.30)
    shoe_m = make_mat('shoe', spec['shoe_col'], rough=0.20, metal=0.12, coat=0.75, sheen=0.0)
    hair_m = make_tinted_hair(f'hair-{spec["name"]}', f'{DATA}/hair/{spec["hair"]}/{spec["hair"]}_diffuse.png', spec['haircol'])
    brow_m = make_tinted_hair(f'brows-{spec["name"]}', f'{DATA}/eyebrows/eyebrow001/eyebrow001.png', tuple(max(18, c - 30) for c in spec['haircol']), gain=1.0)
    lash_m = make_tinted_hair(f'lashes-{spec["name"]}', f'{DATA}/eyelashes/eyelashes01/eyelashes01.png', (28, 22, 24), gain=1.1)
    eye_m = P.tex_mat('eyes', f'{DATA}/eyes/materials/{spec["eyes"]}_eye.png', rough=0.08, coat=1.0, spec=0.8)

    body_o = P.mesh('body', body_p, base.fv, base.uv, base.fuv, skin_m, 1, parent, keep_body)
    if spec['bodysuit']:
        band_m = make_mat('bodysuit', spec['bodysuit'], rough=0.34, metal=0.28, coat=0.35)
        body_o.data.materials.append(band_m)
        body_mz = []
        for i, f in enumerate(base.fv):
            if not keep_body[i]:
                continue
            ids = f[:3] if f[3] == f[0] else f
            z = float(body_r[ids, 2].mean())
            body_mz.append(int(waist_z - 0.14 <= z <= waist_z + 0.12))
        if len(body_o.data.polygons) == len(body_mz):
            body_o.data.polygons.foreach_set('material_index', body_mz)

    # Split clothing cleanly at waist height (zero logos, crisp two-piece clubwear)
    cloth_o = P.mesh('cloth', cloth_p, cloth.fv, cloth.uv, cloth.fuv, top_m, 1, parent)
    cloth_o.data.materials.append(bot_m)
    cut_z = waist_z - 0.02 if spec['cloth'] == 'female_elegantsuit01' else waist_z + 0.01
    # Compute per-polygon rest Z matching P.mesh (skips degenerate quads with ids[3]==ids[0])
    cloth_mz = []
    for f in cloth.fv:
        ids = f[:3] if f[3] == f[0] else f
        cloth_mz.append(int(cloth_r[ids, 2].mean() < cut_z))
    if len(cloth_o.data.polygons) == len(cloth_mz):
        cloth_o.data.polygons.foreach_set('material_index', cloth_mz)

    P.mesh('shoes', shoes_p, shoes.fv, shoes.uv, shoes.fuv, shoe_m, 1, parent)
    P.mesh('hair', hair_p, hair.fv, hair.uv, hair.fuv, hair_m, 0, parent)
    P.mesh('brows', brows_p, brows.fv, brows.uv, brows.fuv, brow_m, 0, parent)
    P.mesh('lashes', lashes_p, lashes.fv, lashes.uv, lashes.fuv, lash_m, 0, parent)
    P.mesh('eyes', eyes_p, eyes.fv, eyes.uv, eyes.fuv, eye_m, 0, parent)


def pack(pngs, out_path):
    strip = Image.new('RGBA', (FRAME_W * FRAMES, FRAME_H), (0, 0, 0, 0))
    for i, p in enumerate(pngs):
        im = Image.open(p).convert('RGBA').resize((FRAME_W, FRAME_H), Image.LANCZOS)
        strip.paste(im, (i * FRAME_W, 0))
    q = 84
    while True:
        strip.save(out_path, 'WEBP', quality=q, alpha_quality=84, method=6)
        sz = os.path.getsize(out_path)
        if sz <= MAX_BYTES or q <= 46:
            break
        q -= 6
    print(f'{out_path}: {strip.size} {sz / 1024:.1f} KiB q={q}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id', type=int, choices=sorted(DANCERS))
    ap.add_argument('--frames-dir')
    ap.add_argument('--samples', type=int, default=24)
    ap.add_argument('--threads', type=int, default=4)
    a = ap.parse_args()

    spec = DANCERS[a.id]
    fdir = a.frames_dir or f'/tmp/frames-dancer{a.id}'
    os.makedirs(fdir, exist_ok=True)
    os.makedirs(ART, exist_ok=True)

    base = P.Base()
    pngs = []
    for k in range(FRAMES):
        path = os.path.join(fdir, f'f{k}.png')
        pngs.append(path)
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            print(f'cached {path}')
            continue
        phase = 2 * math.pi * k / FRAMES
        K.reset(a.samples, a.threads)
        club_studio()
        parent = K.empty(0, 0, 0, 1, spec['angle'] + 0.08 * math.sin(phase))
        build_dancer(base, spec, phase, parent)
        K.shoot(path, -0.58, 0.58, -0.04, 2.28, 173)
        print(f'rendered dancer-{a.id} frame {k}/{FRAMES - 1}', flush=True)

    pack(pngs, os.path.join(ART, f'dancer-{a.id}.webp'))


if __name__ == '__main__':
    main()
