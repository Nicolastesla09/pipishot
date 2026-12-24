// Funny titles: at most one for each turn, from what really happened in it, beside the skill ranks and the
// ladder of titles.js. The one that goes with the replay's moment is preferred, so the clip and its title
// tell the same story. The faces are paths in a box of 100, for the cards (SVG) and the clip (canvas) alike.
import { TANK } from './physics.js'
import { SILENT } from './silent.js'

const won = (g) => (g.silent ? g.silent.outcome === 'win' : g.rating > 0)
const over = (g) => (g.ended || !!g.silent?.outcome) && g.parcels > 0 && g.starter === undefined
export const SELF_HITS = 10 // drops on himself before it counts as service
export const BADGES = {
  victim: { rank: 90, goes: 'slip', face: 'dizzy', earned: (g) => g.feats.slips > 0 },
  selfService: { rank: 80, goes: 'friendly', face: 'soaked', earned: (g) => g.selfHits >= SELF_HITS },
  professor: { rank: 70, goes: 'professor', face: 'clever', earned: (g) => won(g) && g.maxBouncesScored >= 2 },
  drunkenMaster: { rank: 65, goes: 'clean', face: 'tipsy', earned: (g) => won(g) && g.drunkWin > 0 },
  // The boss himself, not a visitor: done without once being caught at it.
  employee: { rank: 60, goes: 'clean', face: 'proud', earned: (g) => won(g) && !!g.level.boss && g.level.boss.kind !== 'visit' && !g.feats.caught && !g.selfHits },
  ninja: { rank: 55, goes: 'ninja', face: 'hidden', earned: (g) => !!g.silent && won(g) && g.silent.peak < SILENT.light },
  sahara: { rank: 40, goes: 'short', face: 'parched', earned: (g) => !won(g) && missedAll(g) && g.spent >= TANK },
  ceo: { rank: 30, goes: 'short', face: 'boss', earned: (g) => !won(g) && missedAll(g) },
}
const missedAll = (g) => g.hits === 0 && !g.unbanked
export function badgeOf(g) {
  if (!over(g)) return null
  const got = Object.keys(BADGES).filter((id) => BADGES[id].earned(g))
  const fits = (id) => (BADGES[id].goes === g.moment?.kind ? 1 : 0)
  return got.sort((a, b) => fits(b) - fits(a) || BADGES[b].rank - BADGES[a].rank)[0] || null
}

// ---- Faces: [path, fill, stroke, width] ---------------------------------------------------------------
const INK = '#12171d'
const oval = (x, y, rx, ry = rx) => 'M' + (x - rx) + ' ' + y + 'a' + rx + ' ' + ry + ' 0 1 0 ' + 2 * rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + -2 * rx + ' 0Z'
const HEAD = [oval(50, 52, 40), '#ffffff', INK, 4]
const BAND = ['M11 42Q50 26 89 42L88 53Q50 38 12 53Z', INK, null]
const KNOT = ['M12 44L-2 36L2 49L-4 60L13 52Z', INK, null]
const dots = [[oval(37, 60, 4.500, 6), INK, null], [oval(64, 60, 4.500, 6), INK, null]]
const line = (d, width = 4, color = INK) => [d, null, color, width]
const FACES = {
  dizzy: [line('M30 53l12 12m0-12l-12 12M58 53l12 12m0-12l-12 12'), [oval(50, 79, 7, 5), '#7a2030', INK, 3], line('M20 20q8-10 16-2M66 12q10-4 14 6', 3, '#ffc531')],
  soaked: [...dots, line('M38 80q12-9 24 0'), ['M24 66q-6 9 0 13q7-3 0-13ZM78 64q-6 10 0 14q7-3 0-14ZM50 6q-7 11 0 16q8-4 0-16Z', '#ffc531', INK, 2]],
  clever: [[oval(36, 60, 11), '#dff4ff', INK, 3.500], [oval(64, 60, 11), '#dff4ff', INK, 3.500], line('M47 59h6', 3.500), [oval(37, 61, 3.500), INK, null], [oval(65, 61, 3.500), INK, null], line('M40 80q10 7 20-1')],
  tipsy: [line('M30 60h14M57 62q7-7 14 0'), line('M34 78q8 8 16 1t16-1'), [oval(25, 70, 6, 4) + oval(77, 71, 6, 4), '#ff9d9d', null]],
  proud: [line('M30 62q7-9 14 0M57 62q7-9 14 0'), ['M34 74h32q-4 14-16 14t-16-14Z', '#ffffff', INK, 3.500], ['M50 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z', '#ffc531', INK, 2.500]],
  hidden: [['M12 46Q50 32 88 46L90 60Q86 92 50 92T10 60Z', INK, null], ['M22 53Q50 42 78 53L75 67Q50 60 25 67Z', '#ffffff', null], [oval(38, 59, 4, 5) + oval(63, 59, 4, 5), INK, null]],
  parched: [line('M30 58q7 6 14 0M57 58q7 6 14 0'), [oval(50, 78, 9, 6), '#7a2030', INK, 3], ['M46 80h9v9q-5 5-9 0Z', '#ff8b9d', INK, 2.500], ['M76 26q-6 9 0 13q7-3 0-13Z', '#8fd8ff', INK, 2]],
  boss: [['M26 54h20v9q-10 7-20 0ZM55 54h20v9q-10 7-20 0Z', INK, null], line('M44 57h13', 3.500), line('M40 80h20'), ['M44 92l6-6 6 6-3 12h-6Z', '#d8402f', INK, 2.500]],
}
export const faceOf = (id) => [KNOT, HEAD, ...(BADGES[id].face === 'hidden' ? [] : [BAND]), ...FACES[BADGES[id].face]]
export const faceSVG = (id) => '<svg viewBox="-6 0 104 106" aria-hidden="true">' + faceOf(id).map(([d, fill, stroke, width]) =>
  '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"' : '') + '/>').join('') + '</svg>'
export function paintFace(c, id, x, y, size) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, size / 100)
  c.lineCap = c.lineJoin = 'round'
  for (const [d, fill, stroke, width] of faceOf(id)) {
    const path = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(path)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke(path)
    }
  }
  c.restore()
}
