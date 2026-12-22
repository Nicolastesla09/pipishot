// Lifelike Office Boss stepping out from an adjacent WC stall on the right edge: tailored navy
// suit, lapels, crimson power tie, ID lanyard, wristwatch, graying hair, glinting rectangular
// glasses, and three vivid states (checking watch / suspicious side-glance warning / furious catch).
// One outfit per boss variant, so the recurring bosses read as different people.
const OUTFITS = [
  { suit: ['#2b3952', '#1f2b40', '#131b2b'], tie: ['#d1343e', '#9e1c26', '#690f16'], hair: ['#8d96a2', '#525963', '#2e333b'] }, // navy, greying
  { suit: ['#4a4f57', '#373b42', '#24272c'], tie: ['#e0a526', '#b27d12', '#76500a'], hair: ['#6b4a35', '#43301f', '#291d14'] }, // charcoal, brown
  { suit: ['#4d2f3a', '#3b222c', '#27151c'], tie: ['#2f9d8f', '#1f7268', '#124a43'], hair: ['#e4e8ec', '#b9c0c8', '#878f98'] }, // burgundy, white
]

export function drawBoss(b, m, game) {
  const state = game.bossState
  if (!state) return
  const outfit = OUTFITS[game.level.boss.variant]
  const { c, oval, fill, stroke, linear, radial } = b
  const { X, Y, u } = m
  const t = game.motion ? game.time : 0
  const stride = state.entrance < 1 && game.motion ? Math.sin(t * 22) * 10 : 0
  const breath = game.motion ? Math.sin(t * 2.8) * 1.1 : 0
  const bx = X(12.05 - 1.12 * state.entrance)
  const by = Y(0)

  // Adjacent office WC stall partition edge he walks out from
  c.save()
  const px = X(11.68)
  const pw = Math.max(14, u * 0.26)
  const ph = u * 1.95
  fill(`M${px} ${by - ph} H${px + pw + 36} V${by} H${px} Z`, linear(px, 0, px + pw, 0, '#6a7a85', '#4c5b66', '#33404a'), '#1e2830', 1.4)
  c.fillStyle = 'rgba(255,255,255,0.22)'
  c.fillRect(px + 2, by - ph + 2, 3, ph - 4)
  c.restore()

  c.save()
  c.translate(bx, by)
  c.scale(u / 100, u / 100)

  // Soft floor contact shadow
  oval(0, 0, 26, 4.8, radial(0, 0, 0, 0, 0, 26, 'rgba(10,14,22,0.52)', 'rgba(10,14,22,0)'))

  // Trousers & polished dress shoes
  const legInk = '#0e131e'
  for (const [hx, dx, far] of [
    [-8.5, -10 + stride, true],
    [8.5, 10 - stride, false],
  ]) {
    stroke(`M${hx} -42 L${dx} -5`, legInk, 12.5)
    stroke(`M${hx} -42 L${dx} -5`, far ? '#1b2436' : '#253147', 9.5)
    // Polished leather dress shoe
    const sx = state.looking ? dx - 4 : dx + 3
    oval(sx, -2.5, 8.5, 3.8, '#161110', 0, '#090707', 1.1)
    oval(sx - 2, -4, 4, 1.2, 'rgba(255,255,255,0.32)')
  }

  // Tailored dark-navy suit torso
  const torsoY = breath
  fill(
    `M-23 ${-80 + torsoY} Q0 ${-93 + torsoY} 23 ${-80 + torsoY} L19 ${-38 + torsoY} H-19 Z`,
    linear(-22, -88, 22, -38, ...outfit.suit),
    '#0d121d',
    1.8,
  )
  // White dress shirt V-front & pointed collar
  fill(`M-9 ${-83 + torsoY} H9 L0 ${-54 + torsoY} Z`, '#f4f6fa', '#cfd6e2', 0.8)
  // Suit lapels
  fill(`M-9 ${-83 + torsoY} L-16 ${-70 + torsoY} L-3 ${-56 + torsoY} Z`, '#192234', '#0d121d', 0.9)
  fill(`M9 ${-83 + torsoY} L16 ${-70 + torsoY} L3 ${-56 + torsoY} Z`, '#192234', '#0d121d', 0.9)
  // Crimson silk power tie + gold tie clip
  fill(`M-2.6 ${-80 + torsoY} H2.6 L4.6 ${-60 + torsoY} L0 ${-53 + torsoY} L-4.6 ${-60 + torsoY} Z`, linear(-4, -80, 4, -53, ...outfit.tie))
  c.fillStyle = '#ffd452'
  c.fillRect(-3.6, -66 + torsoY, 7.2, 1.8)
  // Pocket square + ID badge lanyard
  fill(`M9 ${-69 + torsoY} L16 ${-71 + torsoY} L15 ${-66 + torsoY} H9 Z`, '#f4f6fa')
  stroke(`M-5 ${-82 + torsoY} Q-7 ${-69 + torsoY} -10 ${-63 + torsoY}`, '#2864b8', 1.4)
  b.box(-14, -63 + torsoY, 8, 10, 1.2, '#e6f0ff', '#1c2b40', 0.8)
  c.fillStyle = '#2864b8'
  c.fillRect(-13, -62 + torsoY, 6, 3)
  // Belt with brass buckle
  b.box(-18.5, -42 + torsoY, 37, 4.5, 1, '#181414')
  b.box(-3.2, -42.5 + torsoY, 6.4, 5.5, 0.8, '#e8be4a', '#59420a', 0.7)

  // Arms based on state
  const armCol = '#1d273b'
  if (state.looking) {
    // Furious catch pose: left arm pointing straight at the player, right hand on hip!
    stroke(`M-20 ${-73 + torsoY} L-36 ${-69 + torsoY} L-52 ${-72 + torsoY}`, legInk, 10.5)
    stroke(`M-20 ${-73 + torsoY} L-36 ${-69 + torsoY} L-52 ${-72 + torsoY}`, armCol, 7.5)
    oval(-54, -72 + torsoY, 4.4, 3.8, '#edc09a', 0, '#3a251c', 1)
    stroke(`M-54 ${-73 + torsoY} L-62 ${-73 + torsoY}`, '#edc09a', 2.4)
    stroke(`M20 ${-73 + torsoY} L30 ${-58 + torsoY} L19 ${-47 + torsoY}`, legInk, 10.5)
    stroke(`M20 ${-73 + torsoY} L30 ${-58 + torsoY} L19 ${-47 + torsoY}`, armCol, 7.5)
    oval(18, -46 + torsoY, 4, 3.6, '#edc09a', 0, '#3a251c', 1)
  } else {
    // Casual pose: glancing at wristwatch
    stroke(`M-20 ${-73 + torsoY} L-27 ${-56 + torsoY} L-14 ${-48 + torsoY}`, legInk, 10.5)
    stroke(`M-20 ${-73 + torsoY} L-27 ${-56 + torsoY} L-14 ${-48 + torsoY}`, armCol, 7.5)
    stroke(`M20 ${-73 + torsoY} L27 ${-56 + torsoY} L14 ${-51 + torsoY}`, legInk, 10.5)
    stroke(`M20 ${-73 + torsoY} L27 ${-56 + torsoY} L14 ${-51 + torsoY}`, armCol, 7.5)
    // Silver wristwatch
    b.box(11, -54 + torsoY, 5, 4, 1, '#dce6ec', '#222', 0.7)
    oval(11, -51 + torsoY, 4, 3.5, '#edc09a', 0, '#3a251c', 0.9)
  }

  // Head
  const face = state.looking ? -1 : state.warning ? -1 : 1
  c.save()
  c.translate(0, -100 + torsoY)
  c.scale(face, 1)

  // Ear & shaded head
  oval(-14, 2, 4.5, 5.5, '#d9a47e', 0, '#422c20', 1.2)
  oval(0, 0, 16.8, 19.5, radial(-5, -7, 2, 1, 0, 21, '#f7d2b2', '#e6b28a', '#ba825e'), 0, '#3b261d', 1.8)

  // Slicked-back executive hair
  fill(
    'M-17 -3 Q-18 -21 -2 -22 Q14 -22 17 -6 Q10 -14 -4 -13 Q-12 -12 -14 0 Z',
    linear(-16, -22, 16, -4, ...outfit.hair),
    '#1b1f26',
    1.3,
  )
  // Subtle silver side temple streak
  stroke('M-13 -4 Q-12 -10 -7 -12', '#c8d0dc', 1.8)

  // Nose
  oval(15, 2, 4.4, 3.4, '#e0a57c', 0, '#4a3126', 0.9)

  // Rectangular executive glasses with lens glint
  b.box(1, -6.5, 13.5, 7.5, 1.5, 'rgba(205, 240, 255, 0.3)', '#1e242b', 1.6)
  stroke('M-12 -3 L1 -3', '#1e242b', 1.5)
  stroke('M3 -5 L6 -1', 'rgba(255,255,255,0.75)', 1.2)

  // Eyes & stern eyebrows
  const pupilX = state.warning ? 11.2 : state.looking ? 8.2 : 9.2
  oval(pupilX, -2.7, 2.2, state.looking ? 2.8 : 2.3, '#171a24')
  oval(pupilX + 0.6, -3.5, 0.65, 0.65, '#fff')
  if (state.looking) {
    stroke('M0 -11 L13 -7.5', '#343840', 3)
    // Open furious scolding mouth
    fill('M4 8.5 Q10 4 15 9 Q10 13.5 4 8.5 Z', '#611920', '#2b1815', 1.3)
    fill('M6 7.8 H13 V9.6 H6 Z', '#fff')
  } else if (state.warning) {
    stroke('M1 -10 L13 -12', '#343840', 2.4)
    stroke('M5 9.5 H12', '#4a3028', 2.1)
  } else {
    stroke('M2 -10 L13 -10', '#343840', 2.2)
    stroke('M5 9.5 Q9 10.5 13 9', '#4a3028', 1.9)
  }
  c.restore()

  // Floating state alert icon above the boss's head
  if (state.looking || state.warning) {
    const isCatch = state.looking
    const pulse = 1 + Math.sin(t * (isCatch ? 22 : 14)) * 0.14
    c.save()
    c.translate(0, -138 + torsoY)
    c.scale(pulse, pulse)
    oval(0, 0, 12.5, 12.5, isCatch ? '#e63344' : '#ffcb34', 0, '#1f1210', 2)
    c.font = '900 17px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = isCatch ? '#fff' : '#241604'
    c.fillText(isCatch ? '!' : '?', 0, 0.8)
    c.restore()
  }

  c.restore()

  // Subtle decorative background stream when boss is casually facing the stall
  if (!state.looking && state.entrance === 1) {
    c.save()
    c.strokeStyle = '#eec76288'
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(X(11.13), Y(0.5))
    c.quadraticCurveTo(X(11.4), Y(0.58), X(11.65), Y(0.33))
    c.stroke()
    c.restore()
  }
}
