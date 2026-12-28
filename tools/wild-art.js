// Three.js landscape plates for the expedition. Central eight units remain visible on phones.
import * as T from 'three'

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(2160, 1200)
const camera = new T.OrthographicCamera(-12, 12, 10, -10 / 3, 0.1, 100)
camera.position.z = 32
const palettes = [
  ['282453', 'e95850', 'ffcb68', 'ac4128', '552638', 'a2452c'],
  ['293647', 'd28f58', 'ffdd93', '84584a', '352f40', '614337'],
  ['193467', '6dd5f5', 'fffde7', '9bbbe3', '395384', 'b5d9ed'],
  ['140f35', '773265', 'e89091', '52275c', '181a40', '17304d'],
  ['083643', '44b9b1', 'ffeda8', '228980', '113946', '324e46'],
  ['1a1124', 'a93032', 'ff9437', '84303b', '311e2c', '40212c'],
  ['38cfc9', '026590', '021a40', '064367', '042540', '175466'],
  ['10263c', '547390', 'ffbf80', '424868', '182134', '353746'],
  ['42436e', 'ec978f', 'ffdda6', '8a6473', '383450', '513d4a'],
  ['090723', '322078', 'cd608f', '402759', '171533', '241936'],
]
let scene, rand, pal
const r = (a, b) => a + (b - a) * rand()
const color = hex => new T.Color('#' + hex)
const pick = a => a[Math.floor(rand() * a.length)]
const flat = hex => new T.MeshBasicMaterial({ color: color(hex) })
function model(shape, mat, x, y, z) {
  const mesh = new T.Mesh(
    shape,
    typeof mat === 'string' ? new T.MeshStandardMaterial({ color: color(mat), flatShading: true }) : mat,
  )
  mesh.position.set(x, y, z)
  scene.add(mesh)
  return mesh
}
const box = (x, y, z, w, h, d, m) => model(new T.BoxGeometry(w, h, d), m, x, y, z)
const ball = (x, y, z, w, h, m, sub = 1) => {
  const o = model(new T.IcosahedronGeometry(1, sub), m, x, y, z)
  o.scale.set(w, h, w)
  return o
}
function rod(a, b, radius, mat, end = radius, sides = 9) {
  const start = new T.Vector3(...a),
    v = new T.Vector3(...b).sub(start)
  const m = model(new T.CylinderGeometry(end, radius, v.length(), sides), mat, ...start.addScaledVector(v, 0.5).toArray())
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
function sky(id) {
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 1200
  const c = canvas.getContext('2d')
  const g = c.createLinearGradient(0, 0, 0, 830)
  for (const i of [0, 1, 2]) g.addColorStop(i / 2, '#' + pal[i])
  c.fillStyle = g
  c.fillRect(0, 0, 2160, 1200)
  function glow(x, y, size, tint) {
    const g = c.createRadialGradient(x, y, 0, x, y, size)
    g.addColorStop(0, '#' + tint)
    g.addColorStop(1, '#' + tint.slice(0, 6) + '00')
    c.fillStyle = g
    c.fillRect(x - size, y - size, 2 * size, 2 * size)
  }
  c.globalCompositeOperation = 'lighter'
  if (id === 91) {
    c.translate(1040, 444)
    c.rotate(-0.38)
    c.scale(1, 0.55)
    for (let i = 0; i < 34000; i++) {
      const d = r(0, 1150),
        a = d * 0.0059 + Math.PI * (i % 2) + r(-0.4, 0.4) * rand() + r(-0.05, 0.05)
      const x = Math.cos(a) * d,
        y = Math.sin(a) * d
      glow(x, y, i % 8 === 0 ? r(12, 89) : r(0.7, 4), pick(['5471ce0c', 'ce518608', '56c0d413', 'ffd1bd0c']))
    }
    glow(0, 0, 330, 'fd905baf')
    glow(0, 0, 130, 'fff0d6')
    c.resetTransform()
  }
  if (id === 88) {
    for (let i = 0; i < 75; i++) {
      const x = r(-300, 2550)
      c.fillStyle = '#a9ffff06'
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + r(4, 70), 0)
      c.lineTo(x - 340, 840)
      c.fill()
    }
    for (let i = 0; i < 2100; i++) glow(r(0, 2160), r(0, 930), r(1, 3), 'aaffff70')
  } else {
    for (let i = 0; i < (id === 91 ? 4400 : 440); i++) glow(r(0, 2160), r(0, id === 91 ? 900 : 340), r(0.6, 2.8), 'd0faffab')
    if ([82, 83, 84, 86, 90].includes(id)) {
      glow(1180, 410, 320, 'ffbc6677')
      c.fillStyle = '#ffe8ac'
      c.beginPath()
      c.arc(1180, 410, id === 82 ? 99 : 54, 0, 7)
      c.fill()
    }
    if (id !== 91)
      for (let i = 0; i < 180; i++) {
        c.save()
        c.translate(r(0, 2160), r(120, 700))
        c.scale(1, r(0.04, 0.16))
        glow(0, 0, r(50, 480), 'ffdbc80d')
        c.restore()
      }
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  scene.background = texture
}
function ridge(z, base, height, mat, ice = false, valley = 0) {
  const geo = new T.PlaneGeometry(27, 7, 140, 20)
  const p = geo.attributes.position,
    colors = []
  const phase = r(0, 6)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      v = (p.getY(i) + 3.5) / 7
    const top =
      base +
      height *
        (0.4 * Math.sin(1.2 * x + phase) +
          0.21 * Math.sin(3 * x + phase) +
          0.39 * Math.sin(0.57 * x + phase) +
          r(-0.125, 0.125)) +
      valley * Math.min(1, Math.abs(x) / 4)
    const y = -1 + (1 + top) * v
    p.setXYZ(i, x + r(-0.07, 0.07), y, 2 * (1 - v) + 0.32 * Math.sin(4 * x + y) + r(-0.26, 0.26))
    const tint = ice && y > base + r(-0.75, 0.3) ? 'eefbff' : mat
    colors.push(...color(tint).multiplyScalar(r(0.78, 1.15)).toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  model(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }), 0, 0, z)
}
function pine(x, y, z, h, tint) {
  rod([x, y, z], [x, y + h, z], 0.05 * h, tint, 0.01)
  for (let i = 0; i < 4; i++)
    rod([x, y + h * (0.12 + 0.16 * i), z], [x, y + h * (0.55 + 0.15 * i), z], h * (0.26 - 0.04 * i), tint, 0, 8)
}
function cactus(x, y, z, h) {
  const green = '267565',
    radius = 0.063 * h
  const branch = (a, b, s) => rod([a, b, z], [a, s, z], radius, green, radius * 0.88, 18)
  branch(x, y, y + h)
  for (let d of [-1, 0, 1]) {
    const k = x + d * h * 0.22,
      start = y + h * (0.28 + (d + 1) * 0.09),
      top = d ? start + 0.31 * h : y + h
    if (d) {
      rod([x, start, z], [k, start + 0.12 * h, z], radius * 0.84, green)
      branch(k, start + 0.12 * h, top)
    }
    ball(k, top, z, radius, radius, green)
    for (let i = 0; i < 4; i++)
      rod(
        [k + (i - 1.5) * radius * 0.45, d ? start + 0.12 * h : y, z + radius * 0.77],
        [k + (i - 1.5) * radius * 0.42, top, z + radius * 0.77],
        radius * 0.08,
        '76a952',
      )
    for (let i = 0; i < 5; i++)
      ball(
        k + Math.sin(i * 2.51) * radius * 0.51,
        top + radius,
        z + Math.cos(i * 2.51) * radius * 0.5,
        radius * 0.36,
        radius * 0.55,
        'ff4159',
      )
  }
}
function city(id) {
  for (let i = 0; i < 46; i++) {
    const x = i * 0.55 - 12,
      h = r(2.2, 6.2),
      w = r(0.6, 1.4),
      z = -11 + (i % 7)
    const tower = new T.Group()
    const start = scene.children.length
    box(x, h / 2, z, w, h, 0.45, pick([pal[3], pal[4]]))
    rod([x, h, z], [x, h + r(0.1, 1.2), z], 0.024, pal[4])
    const neon = flat(pick(['ef855a', '40edff', 'fa468a', 'f3c475']))
    if (id === 85) box(x - w / 2, h / 2, z + 0.23, 0.055, h, 0.08, neon)
    for (let j = 0; j < 34; j++)
      if (rand() < 0.67)
        box(x + w * ((j % 3) - 1) * 0.27, h - 0.25 - Math.floor(j / 3) * 0.27, z + 0.24, w * 0.11, 0.107, 0.05, neon)
    tower.add(...scene.children.slice(start))
    if (id === 89) tower.rotation.z = r(-0.14, 0.14)
    scene.add(tower)
  }
  if (id === 89) {
    for (const x of [-3, 3.8]) {
      rod([x, 0, 1], [x + 0.24, 5, 1], 0.11, '352435')
      box(x + 0.2, 4.6, 1, 1.2, 0.13, 0.18, '392931')
    }
    for (const y of [4.5, 4.8, 5]) {
      const pts = [
        [-2.8, y, 1],
        [-1, y - 0.9, 1],
        [1, y - 1.05, 1],
        [4, y, 1],
      ].map(p => new T.Vector3(...p))
      model(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 36, 0.022, 6), '1a1722', 0, 0, 0)
    }
  }
}
function lava() {
  const cone = new T.CylinderGeometry(0.92, 8.6, 4.8, 72, 20, true)
  const pos = cone.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = 1 + 0.05 * Math.sin(13 * Math.atan2(pos.getZ(i), pos.getX(i)))
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) + r(-0.15, 0.15), pos.getZ(i) * k)
  }
  model(cone, new T.MeshStandardMaterial({ color: 0x4c2734, flatShading: true }), 0, 2.1, -5)
  for (let i = 0; i < 16; i++) {
    let x = r(-0.7, 0.7)
    for (let j = 0; j < 30; j++) {
      const nx = x + r(-0.15, 0.15) + x * 0.058
      rod([x, 4.55 - j * 0.14, 5], [nx, 4.41 - j * 0.14, 5], r(0.012, 0.062), flat(pick(['ff4700', 'ffae2a', 'ed2a09'])))
      x = nx
    }
  }
  for (let i = 0; i < 112; i++) {
    const h = r(0, 5.6),
      s = r(0.2, 0.66) * (1 + h * 0.23)
    ball(h * 0.45 + r(-s, s), 4.7 + h, -6, s, s, pick(['372635', '563343', '5b3034']))
  }
  const light = new T.PointLight(0xff400c, 87, 8)
  light.position.set(0, 4.4, -3)
  scene.add(light)
}
function reef() {
  for (let i = 0; i < 27; i++) {
    const x = r(-11, 11),
      h = r(1.6, 4.6),
      z = r(1, 4),
      mat = pick(['ff4159', 'f5994f', '9354bf', 'dc3886'])
    let a = x
    for (let n = 0; n < 6; n++) {
      const b = a + r(-0.22, 0.22),
        y = (n * h) / 8
      rod([a, y, z], [b, y + h / 8, z], 0.091, mat, 0.06)
      rod([b, y + h / 8, z], [b + r(-0.41, 0.41), y + h / 8 + r(0.1, 0.5), z], 0.055, mat, 0.014)
      a = b
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = r(-6, 6),
      y = 4.53 + Math.sin(x * 0.8) * 0.68 + r(-0.56, 0.56),
      s = r(0.07, 0.26)
    ball(x, y, -4, s, s * 0.55, '114665')
    rod([x - s, y, -4], [x - s * 1.65, y, -4], 0, '114665', s * 0.52, 3)
  }
}
function falls() {
  for (let i = 0; i < 63; i++) {
    const x = r(-11, 11),
      h = 4.3 + Math.sin(x) * 0.25 + Math.min(2, Math.abs(x) * 0.48)
    box(x, h / 2, -4, 1.24, h, 2, pick(['234847', '29413d', '275953']))
    pine(x, h, -4, r(0.35, 1.65), '135444')
  }
  for (let k = -1; k <= 1; k++)
    for (let i = 0; i < 68; i++) {
      const x = k * 3.2 + r(-1.2, 1.2),
        h = 4.97 + Math.abs(k) * 1.45 + r(-0.16, 0.16)
      rod([x, 0, -0.3], [x, h, -1], r(0.045, 0.13), pick(['72ced1', 'c2fbfb', '7be5da', 'e0ffff']), 0.046)
    }
}
function ruins() {
  for (let i = -4; i <= 4; i++) {
    const x = 3 * i + 0.6,
      h = r(1.4, 4.9),
      d = r(-0.48, 0.48)
    rod([x, 0, 0], [x + d, h, 0], 0.45, 'ce8651', 0.32, 12)
    for (let j = 0; j < 3; j++) box(x + d, h + j * 0.152, 0, 0.93 + j * 0.14, 0.18, 1, 'f7b679').rotation.z = -d * 0.5
    if (i % 2 === 0) box(x + d + 0.55, h + 0.64, 0, 2.9, 0.57, 1, 'b07046').rotation.z = -d
  }
}
function planet() {
  ball(1.81, 4.11, -7, 1.34, 1.34, 'f28352', 5)
  for (let i = 0; i < 28; i++) {
    const ring = model(
      new T.RingGeometry(1.55 + i * 0.044, 1.58 + i * 0.044, 126),
      new T.MeshBasicMaterial({ color: color(pick(['ea9268', 'ffd5a5', 'ce7375'])), side: T.DoubleSide }),
      1.81,
      4.11,
      -7,
    )
    ring.rotation.order = 'ZXY'
    ring.rotation.x = 1.34
    ring.rotation.z = 0.36
  }
  ball(-2.7, 5.13, -8, 0.47, 0.47, '63d9ff', 4)
}
function ground(id) {
  box(0, -1.66, 10, 25, 3.32, 1, pal[5])
  for (let i = 0; i < 180; i++) {
    const x = r(-12.5, 12.5),
      y = r(-3.5, -0.3)
    const col = color(pal[5]).multiplyScalar(r(0.3, 1.4))
    const m = new T.MeshStandardMaterial({ color: col, flatShading: true })
    if ([85, 89, 91].includes(id)) box(x, y, 11, 1.97, 0.08, 0.1, m)
    else ball(x, y, 11, r(0.16, 1.04), r(0.18, 0.51), m)
  }
  box(0, -0.06, 13, 24, 0.14, 0.5, pal[5])
  if ([85, 91].includes(id))
    for (const y of [-0.04, -0.8]) box(0, y, 13.4, 24, 0.035, 0.04, flat(id === 85 ? 'ff4799' : '61ffff'))
}
window.landscape = id => {
  let state = 321 + id
  rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  scene = new T.Scene()
  pal = palettes[id - 82]
  sky(id)
  scene.fog = new T.FogExp2(color(pal[1]), id === 91 ? 0.003 : 0.014)
  const sun = new T.DirectionalLight(0xffeed7, 2.6)
  sun.position.set(-8, 8, 4)
  scene.add(sun, new T.HemisphereLight(0xe6f3ff, 0x946f85, 1.53))
  if (id === 91) planet()
  else if (id === 85 || id === 89) city(id)
  else {
    ridge(-16, 4.1, 1.85, pal[3], id === 84 || id === 90)
    ridge(-12, 2.5, 1.5, pal[4], id === 84)
    if (id === 82) for (const x of [-9, -5.3, -2.3, 2.6, 6, 9]) cactus(x, 0, 3, r(2.7, 4.1))
    if (id === 83) ruins()
    if (id === 86) falls()
    if (id === 87) lava()
    if (id === 88) reef()
    if (id === 90) ridge(-1, 0.15, 0.77, '59384b', false, 5.4)
    if ([84, 86, 90].includes(id))
      for (let i = 0; i < 42; i++) {
        const x = r(-12, 12)
        if (Math.abs(x) > 1.96) pine(x, 0, 3, r(0.7, 3.5), id === 84 ? '234864' : '113c3b')
      }
  }
  ground(id)
  renderer.render(scene, camera)
  const data = renderer.domElement.toDataURL('image/webp', 0.89)
  scene.traverse(o => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  scene.background.dispose()
  return data
}
