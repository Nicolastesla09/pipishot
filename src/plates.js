// The plates of the big buttons, the tank's water and the slider fills are pictures, not CSS colours:
// a browser that forces its own dark mode repaints colours and gradients but leaves pixels alone.
// Each is painted once per size and state, never per frame.
const INK = '#160e02'
// [top, middle, bottom]
const PLATES = {
  gold: ['#ffd85a', '#f2b92b', '#d79a0e'],
  green: ['#6fe0ae', '#2fbf85', '#1a9a68'],
  red: ['#ff7a86', '#e0455a', '#b92d42'],
  blue: ['#a5dbea', '#6cb3c9', '#478ea6'],
}
const kindOf = (b) => (b.classList.contains('revive') ? 'green' : b.classList.contains('danger') ? 'red' : (b.id === 'mop' || b.classList.contains('room-random-btn')) ? 'blue' : 'gold')

const gradient = (c, stops, x1, y1) => {
  const g = c.createLinearGradient(0, 0, x1, y1)
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
  return g
}

// Sets a canvas to w×h CSS pixels and returns its context, in those units.
function sized(canvas, w, h) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const c = canvas.getContext('2d')
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  return c
}

function box(c, x, y, w, h, r) {
  c.beginPath()
  c.roundRect(x, y, w, h, Math.max(0, r))
}

function paintPlate(button) {
  const canvas = button.querySelector(':scope > canvas.plate')
  const w = button.offsetWidth, h = button.offsetHeight
  if (!canvas || !w || !h) return
  const kind = kindOf(button)
  const radius = parseFloat(getComputedStyle(button).borderTopLeftRadius) || 16
  const key = [kind, w, h, radius].join()
  if (canvas.dataset.key === key) return
  canvas.dataset.key = key
  const c = sized(canvas, w, h)
  if (!c.roundRect) return // the CSS plate underneath will do
  box(c, 0, 0, w, h, radius)
  c.fillStyle = INK
  c.fill()
  c.save()
  box(c, 3, 3, w - 6, h - 6, radius - 3)
  c.clip()
  c.fillStyle = gradient(c, PLATES[kind], 0, h)
  c.fillRect(0, 0, w, h)
  // Bevel: light along the top, shade along the bottom.
  c.fillStyle = '#ffffff70'
  box(c, 8, 6, w - 16, Math.max(4, h * 0.14), radius - 6)
  c.fill()
  c.fillStyle = '#00000030'
  c.fillRect(0, h - 9, w, 6)
  c.restore()
}

const plates = new ResizeObserver((entries) => entries.forEach((e) => paintPlate(e.target)))
function plate(button) {
  if (!button.querySelector(':scope > canvas.plate')) {
    const canvas = document.createElement('canvas')
    canvas.className = 'plate'
    canvas.setAttribute('aria-hidden', 'true')
    button.prepend(canvas)
  }
  plates.observe(button)
  paintPlate(button)
}

function watchButtons() {
  document.querySelectorAll('.big').forEach(plate)
  new MutationObserver((changes) => {
    for (const { target, addedNodes } of changes) {
      // Text written straight into a button takes its plate with it.
      if (target.classList?.contains('big') && !target.querySelector(':scope > canvas.plate')) plate(target)
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || node.className === 'plate') continue
        if (node.matches('.big')) plate(node)
        node.querySelectorAll('.big').forEach(plate)
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
}

const WATER = { '': ['#ffdd6e', '#f2b92b', '#d99a0c'], 'low-pressure': ['#f2b164', '#d98a3a', '#b36a24'], sputter: ['#e08a7a', '#c25a4c', '#94392f'] }
function watchTank(tank) {
  const track = tank?.querySelector('.liquid')
  if (!track) return
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  track.firstElementChild.append(canvas)
  let painted = ''
  const paint = () => {
    const w = track.clientWidth, h = track.clientHeight
    const state = ['sputter', 'low-pressure'].find((s) => tank.classList.contains(s)) || ''
    if (!w || !h || painted === [w, h, state].join()) return
    painted = [w, h, state].join()
    const c = sized(canvas, w, h)
    canvas.style.width = w + 'px'
    c.fillStyle = gradient(c, WATER[state], 0, h)
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffffff55'
    c.fillRect(0, 1, w, Math.max(1, h * 0.25))
  }
  new ResizeObserver(paint).observe(track)
  new MutationObserver(paint).observe(tank, { attributeFilter: ['class'] })
}

// Slider fills and knobs, set once as pictures the stylesheet lays over its own colours.
function paintSliders() {
  const canvas = document.createElement('canvas')
  const root = document.documentElement.style
  for (const [name, from, to] of [['ice', '#4a8296', '#7cc8de'], ['gold', '#b88614', '#f2b92b']]) {
    canvas.width = 256
    canvas.height = 1
    let c = canvas.getContext('2d')
    c.fillStyle = gradient(c, [from, to], 256, 0)
    c.fillRect(0, 0, 256, 1)
    root.setProperty('--fill-' + name, 'url(' + canvas.toDataURL() + ')')
    canvas.height = canvas.width = 48
    c = canvas.getContext('2d')
    c.fillStyle = '#fff'
    c.arc(24, 24, 24, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = to
    c.beginPath()
    c.arc(24, 24, 17, 0, Math.PI * 2)
    c.fill()
    root.setProperty('--knob-' + name, 'url(' + canvas.toDataURL() + ')')
  }
}

export function rasterise() {
  paintSliders()
  watchTank(document.getElementById('tank'))
  watchButtons()
}
