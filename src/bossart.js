// Painted in world coordinates beside the rear stall.
export function drawBoss(b, m, game) {
  const state = game.bossState
  if (!state) return
  const { c, oval, fill, stroke } = b
  const { X, Y, u } = m
  const stride = state.entrance < 1 && game.motion ? Math.sin(game.time * 27) * 9 : 0
  c.save()
  c.translate(X(12.1 - 1.15 * state.entrance), Y(0))
  c.scale(u / 100, u / 100)
  oval(0, 0, 24, 4, '#15162550')
  stroke(`M-9 -40 L${-12 + stride} -2 M8 -40 L${12 - stride} -2`, '#171d2d', 8)
  fill('M-21 -74 Q0 -89 21 -74 L15 -37 H-16 Z', '#333f58', '#171d2d', 2)
  fill('M-7 -76 H8 L0 -53 Z', '#f6eedb')
  fill('M-2 -74 H3 L4 -62 L0 -58 L-3 -62 Z', '#a13e47')
  stroke('M-17 -68 L-26 -53 L-9 -50 M18 -68 L25 -53 L10 -50', '#333f58', 7)
  const face = state.looking ? -1 : 1
  c.scale(face, 1)
  oval(1, -94, 17, 19, '#f1c5a1', 0, '#34253a', 2)
  oval(16, -91, 4, 3, '#e4a989')
  oval(state.warning ? 5 : 8, -97, 2.1, 2.8, '#222231')
  stroke('M4 -102 L12 -103 M5 -87 L12 -87', '#61424b', 1.8)
  c.restore()
  if (!state.looking && state.entrance === 1) {
    // The other stall is behind the playable bowl and its splash has no collider or score.
    c.save()
    c.strokeStyle = '#eec76290'
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(X(11.13), Y(0.50))
    c.quadraticCurveTo(X(11.4), Y(0.58), X(11.65), Y(0.33))
    c.stroke()
    c.restore()
  }
}
