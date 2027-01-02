function bottleShape(mark) {
  return '<g transform="rotate(11,12,12)">' +
    '<path d="M9 3h6v3q2.9 1.5 2.9 4v10q0 2-2 2H8.1q-2 0-2-2V10q0-2.5 2.9-4z" fill="#cbf7ff" stroke="#dffffe" stroke-width=".8"/>' +
    '<path d="M7 10q2 1 5 0t5 0v10q0 1-1.4 1H8.4Q7 21 7 20z" fill="currentColor" stroke="none"/>' +
    '<path d="M8 10v9" stroke="#fff8" stroke-width="1.2"/>' +
    '<rect x="8.4" y=".6" width="7.2" height="3.5" rx=".8" stroke="#fff8" stroke-width=".5" fill="currentColor"/>' +
    '<path d="' + mark + '" stroke="#10232d" stroke-width="1.4"/></g>'
}

const shapes = {
  moon: '<path d="M21 15a10 10 0 0 1-12-13A10 10 0 1 0 21 15Z" fill="currentColor" stroke="none"/><path d="m17 2 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 15h3m4 0h3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  target:
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  trophy:
    '<path d="M6 5H2v2q0 5 6 5 M18 5h4v2q0 5-6 5 M12 14v5 M7 21h10 M10 19h4"/><path d="M5 3h14l-1 6Q17 15 12 15T6 9Z" fill="currentColor" stroke-width="1.4"/><path d="m12 4.4 1.2 2.3 2.6.5-1.9 1.9.4 2.6L12 10.4l-2.3 1.3.4-2.6-1.9-1.9 2.6-.5Z" fill="#ae510b" stroke="none"/>',
  kidney:
    '<path d="M7 11q4-1 3.4 10m6.6-10q-4-1-3.4 10" stroke="#ffc1a0" stroke-width="1.5"/><g fill="#ff5d6e" stroke="#ff95a3" stroke-width=".8"><path d="M8 3c3 0 4 4 .9 6.1-1.9 1.3-1.4 2.9-.7 4.4C10 17.6 6.3 20 3 17 0 14 0 4 8 3Z"/><path d="M16 3c-3 0-4 4-.9 6.1 1.9 1.3 1.4 2.9.7 4.4C14 17.6 17.7 20 21 17 24 14 24 4 16 3Z"/></g><path d="M3.7 10q0-3.6 4-5M17 5q2.7 1.3 3.5 3.8" stroke="#ffdcce" stroke-width="1.5"/>',
  bottle: bottleShape('M12 12v6m-3-3h6'),
  bottleXL: bottleShape('M10 13v3m-1.5-1.5h3m3 1.5v3m-1.5-1.5h3'),
  bottleZen: bottleShape('M12 12a3 3 0 1 0 0 6a3 3 0 1 0 0-6m0 2.2v1.6'),
  sound:
    '<path d="M11 4 6 8H3v8h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.7 5.1a9.4 9.4 0 0 1 0 13.8"/>',
  mute: '<path d="M11 4 6 8H3v8h3l5 4z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  pause:
    '<rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/>',
  menu: '<path stroke-width="2.6" d="M4 7h16M4 12h16M4 17h16"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  ghost: '<path d="M5 20.500V10.500a7 7 0 0 1 14 0v10l-2.400-1.800-2.300 1.800-2.300-1.800-2.300 1.800-2.300-1.800Z"/><circle cx="9.500" cy="10.500" r="1.200" fill="currentColor"/><circle cx="14.500" cy="10.500" r="1.200" fill="currentColor"/>',
  save: '<path stroke-width="2.6" d="M12 3.500v11.500M7 10.500l5 5 5-5M4.500 20.500h15"/>',
  again: '<path stroke-width="2.6" d="M4 10a8.2 8.2 0 1 1 .5 6M4 4v6h6"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  globe: '<circle cx="12" cy="12" r="9.3"/><path d="M2.7 12h18.6M12 2.7c-5.6 5.3-5.6 13.3 0 18.6M12 2.7c5.6 5.3 5.6 13.3 0 18.6"/>',
  check: '<path stroke-width="3" d="m4 13 5 5L20 6"/>',
  close: '<path d="M5 5l14 14m0-14L5 19"/>',
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z" fill="currentColor" stroke="none"/>',
  flag: '<path d="M5 22V3"/><path d="M5 4h13l-2.5 4.5L18 13H5Z" fill="currentColor" stroke-width="1.6"/>',
  camera: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="M15.5 10.5 21.5 7v10l-6-3.5"/>',
  pencil: '<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19ZM14 7l3 3"/>',
  down: '<path stroke-width="2.8" d="m6 9 6 6 6-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path stroke="#18282e" d="M12 14v3"/>',
  angle:
    '<path d="m3 19 15-15M3 19h18M10 12q4 2 4 7"/><circle cx="3.5" cy="18.5" r="1.8" fill="currentColor"/>',
  bolt: '<path d="m14 1-11 13h8l-1 9L21 9h-8z" fill="currentColor" stroke-linejoin="round" stroke-width="1"/>',
  drag: '<path d="M9 11V4.6a1.7 1.7 0 1 1 3.4 0v6M9 10v3.3l-1.6-2a1.7 1.7 0 0 0-2.9 1.8l4 6q1 1.7 4.4 1.7h2.3q4.8 0 4.8-5.3v-4q0-2-1.8-2.1l-5.8-1.1M4.5 3 2 5.5 4.5 8M18 3l2.5 2.5L18 8" stroke-width="1.8"/>',
  drop: '<path d="M12 1.3c-1.7 3.2-7.6 9.8-7.6 14a7.6 7.6 0 1 0 15.2 0c0-4.2-5.9-10.8-7.6-14Z" stroke-width=".8" fill="currentColor"/><path d="M8 15q0 3 3 4" stroke="#fff" stroke-width="1.7"/>',
  spray:
    '<path stroke="none" fill="currentColor" d="M3 14Q1 9 18 3Q13 19 8 18q-4-.35-5-4M12 19Q13 15 24 15q-6 8-10 7-3-.6-2-3M3 8Q0 6 6 0q2 8-3 8"/>',
  wind: '<path d="M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3"/>',
  sandstorm:
    '<path d="M2 8h12a2.5 2.5 0 1 0-2-4M2 12h15a2.5 2.5 0 1 1-2 4"/><circle cx="19" cy="7" r="1.2" fill="currentColor"/><circle cx="21" cy="14" r="1.2" fill="currentColor"/><circle cx="16" cy="19" r="1.2" fill="currentColor"/>',
  fog: '<path d="M4 9h16M2 13h18M5 17h14"/>',
  quake: '<path d="M2 12h4l2-6 3 13 3-11 2 7 2-3h4"/>',
  cold: '<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19M9 4l3 3 3-3M9 20l3-3 3 3M4 9l3 3-3 3M20 9l-3 3 3 3" stroke-width="1.8"/>',
  heat: '<path d="M12 2c2 4-2 6 0 10a4 4 0 0 0 4-4c3 3 3 10-4 13-7-3-7-10-4-13 0 2 1 3 2 3 0-3 0-5 2-9Z" fill="currentColor" stroke-width="1.2"/>',
  rain: '<path d="M6 14a4.5 4.5 0 1 1 1.5-8.7A5.5 5.5 0 0 1 18 7.5a3.6 3.6 0 0 1-.5 6.5H6Z"/><path d="M8 17.5l-1 3M12 17.5l-1 3M16 17.5l-1 3"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.6l3 2.4 3-2.4M9 20.4l3-2.4 3 2.4" stroke-width="1.8"/>',
  storm: '<path d="M6 13a4.5 4.5 0 1 1 1.5-8.7A5.5 5.5 0 0 1 18 6.5a3.6 3.6 0 0 1-.5 6.5"/><path d="m12.5 10-3.5 5.2h3.4L11 21l5-6.4h-3.6l1.6-4.6Z" fill="currentColor" stroke-width="1"/>',
  lowgrav: '<circle cx="12" cy="12" r="3.2" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-24 12 12)"/><path d="M12 3v3M12 18v3" stroke-width="1.8"/>',
  humid: '<path d="M12 2.5c-2 3.7-6.5 8-6.5 12a6.5 6.5 0 0 0 13 0c0-4-4.5-8.3-6.5-12Z"/><path d="M9 15q0 3 3 3.6" stroke-width="1.8"/>',
  vibrate: '<rect x="7" y="4" width="10" height="16" rx="2"/><path d="M3 8v8M21 8v8"/>',
  x: '<path d="M4 4l16 16M20 4 4 20" stroke-width="2.8"/>',
  facebook: '<path d="M15 4h-1.5Q10 4 10 8v13M7 12h8" stroke-width="3"/>',
  threads: '<path d="M17 8q-1.5-4-5.5-4Q5 4 5 12t7 8q6 0 6-4.5 0-3.5-5-3.5-4 0-4 3t3 2.500q4 0 3.5-6Q15 8.5 12 8.500q-2 0-3 1.5"/>',
  reddit: '<ellipse cx="12" cy="14.5" rx="8.5" ry="6"/><circle cx="8.8" cy="13.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.2" cy="13.5" r="1.4" fill="currentColor" stroke="none"/><path d="M9 17q3 1.8 6 0M12 8.500l1.2-5 4.3 1" stroke-width="1.7"/><circle cx="19" cy="4.8" r="1.5"/>',
  telegram: '<path d="M21 3 2.5 10.500l6 2.5 2 6.5 3.5-4 5 3.500ZM8.5 13 17 7" stroke-width="1.9"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none"/>',
  lid: '<path d="M4 14h13a4 4 0 0 1-4 5H8a4 4 0 0 1-4-5ZM17 14 20 3" stroke-width="2.4"/>',
  dog: '<path d="M5 10 3 4l5 2h8l5-2-2 6v5a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5Z"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><path d="M10.500 16h3"/>',
  slip: '<path d="M4 20q8 3 16 0M7 5l5 6 7 1M12 11l-6 5"/><circle cx="17" cy="5" r="1.800" fill="currentColor"/>',
  stagger: '<path d="M4 12q4-8 8 0t8 0"/>',
  up: '<path stroke-width="3" d="M12 20V5M5 11l7-7 7 7"/>',
  downward: '<path stroke-width="3" d="M12 4v15M5 13l7 7 7-7"/>',
  bag: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M8 8v12M16 8v12"/>',
  d_water: '<path d="M6 4h12l-1.500 16h-9Z"/><path d="M6.700 11q2.600-1.500 5.300 0t5.300 0l-.900 8.500H7.500Z" fill="currentColor" stroke="none"/>',
  d_coffee: '<path d="M6 7h12l-1.400 14H7.400Z" /><path d="M6.900 12h10.200l-.800 8.500H7.700Z" fill="currentColor" stroke="none"/><path d="m13 12 3-10h3" stroke-width="1.800"/><path d="M9 14h2.500v2.500H9Z" fill="#fff9" stroke="none"/>',
  d_beer: '<path d="M5 9h11v12H5Z" fill="currentColor"/><path d="M16 11h2.500q2 0 2 2v2.500q0 2-2 2H16"/><path d="M4.500 9a2.500 2.500 0 0 1 2.500-4 3 3 0 0 1 5.500-.500A2.500 2.500 0 0 1 16.500 9Z" fill="#fff" stroke="none"/>',
  d_energy: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="m13.500 5-5 8h3l-1 6 5-8h-3Z" fill="currentColor" stroke="none"/>',
  d_beet: '<path d="M12 8c5 0 7 3 7 6 0 4-4 6-7 9-3-3-7-5-7-9 0-3 2-6 7-6Z" fill="currentColor" stroke="none"/><path d="M12 8V3M12 7Q8 6 7.500 2.500M12 7q4-1 4.500-4.500" stroke="#7fd06a"/>',
  d_tea: '<path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Z" fill="currentColor"/><path d="M17 10.500h1.500a2.500 2.500 0 0 1 0 5H17"/><path d="M8 6q-1.500-1.500 0-3M12.500 6q-1.500-1.500 0-3" stroke-width="1.800"/>',
  d_chilli: '<path d="M7 7q6-2 9 2 3 5 6 11-9-1-13-5T7 7Z" fill="currentColor" stroke="none"/><path d="M8 8Q5 7 4 3" stroke="#7fd06a"/>',
  d_ice: '<path d="M6 3h12l-1.400 18H7.400Z"/><rect x="8" y="8" width="5" height="5" rx="1" transform="rotate(-12 10 10)" fill="currentColor" stroke="none"/><rect x="11.500" y="13" width="4.500" height="4.500" rx="1" transform="rotate(14 13 15)" fill="currentColor" stroke="none"/>',
  d_milk: '<path d="M6 9.500 9 4h6l3 5.500V21H6Z"/><path d="M6 13h12v5H6Z" fill="currentColor" stroke="none"/><path d="M9 4V2.500h6V4M6 9.500h12" stroke-width="1.600"/>',
  d_mystery: '<path d="M9.500 2.500h5V7q3.500 1.800 3.500 5.500V19q0 2.500-2.500 2.500h-7Q6 21.500 6 19v-6.500Q6 8.800 9.500 7Z"/><path d="M10 12.500a2.200 2.200 0 1 1 2.800 2.100q-.800.300-.800 1.400" stroke-width="1.900"/><circle cx="12" cy="18.600" r="1.200" fill="currentColor" stroke="none"/>',
  heart: '<path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13Z" fill="currentColor" stroke-width="1"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.400l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.400l1-1"/>',
  more: '<circle cx="18" cy="5" r="2.8"/><circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="m8.5 10.6 7-4.100M8.5 13.400l7 4.1"/>',
  support:
    '<circle cx="12" cy="12" r="8"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>',
}
export const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`

// Clean modern slanted logotype for PipiShot.
const P = 'M0 0H24Q38 0 38 14Q38 29 22 30H14V42H0ZM14 10V20H19Q24 20 24 15Q24 10 19 10Z'
const I = 'M0 0H14V42H0Z'
const S =
  'M37 2 34 13Q26 10 20 10Q15 10 15 12.5Q15 14 23 16C34 18 37 21 37 28.5Q37 44 17 43Q7 43 -1 40L1 29Q8 32 17 32Q23 32 23 30Q23 28 15 26Q0 23 0 14Q0 -1 21 -1Q30 -1 37 2Z'
const H = 'M0 0H14V15H26V0H40V42H26V27H14V42H0Z'
const O =
  'M0 21Q0 -1 21 -1Q42 -1 42 21Q42 43 21 43Q0 43 0 21ZM14 21Q14 32 21 32Q28 32 28 21Q28 10 21 10Q14 10 14 21Z'
const T = 'M0 0H38V12H26V42H12V12H0Z'
const paths = [
  [0, P],
  [41, I],
  [58, P],
  [99, I],
  [127, S],
  [168, H],
  [211, O],
  [254, T],
]
const brand = paths.map(([x, d]) => `<path d="${d}" transform="translate(${x} 0)"/>`)
export const logo =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 339 82">
<defs>
  <linearGradient id="white" x2="0" y2="1"><stop stop-color="#f7f8fa"/><stop offset="1" stop-color="#cfd6de"/></linearGradient>
  <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#f0d478"/><stop offset=".55" stop-color="#d4a32e"/><stop offset="1" stop-color="#b28119"/></linearGradient>
  <g id="type">${brand.join('')}</g>
</defs>
<g transform="translate(26 20) skewX(-9)" stroke-linejoin="round" fill-rule="evenodd">
  <g fill="#0c1015" stroke="#0c1015" stroke-width="6"><use href="#type" y="4"/><use href="#type"/></g>
  <g fill="url(#white)">${brand.slice(0, 4).join('')}</g>
  <g fill="url(#sun)">${brand.slice(4).join('')}</g>
  <rect x="0" y="50" width="292" height="3" rx="1.5" fill="#d4a32e" opacity="0.82"/>
</g></svg>`)
const star =
  '<path d="M12 2 Q12.5 2 13 3l2.5 5.3 6 .85Q23 9.4 22 10.6L17.5 15l1 6Q18.7 22.5 17 21.7L12 19l-5 2.7Q5.3 22.5 5.5 21l1-6L2 10.6Q1 9.4 2.5 9.15l6-.85L11 3Q11.5 2 12 2Z"/>'
export const starsRow = (n) =>
  [0, 1, 2]
    .map(
      (i) => `<svg aria-hidden="true" viewBox="0 0 24 24" class="${i < n ? 'lit' : ''}">${star}</svg>`,
    )
    .join('')

// ---- Skill-rank emblems -------------------------------------------------------------------------
// One crisp 64x64 shield per tier. Every emblem uses three gradients from the shared sprite
// (emblemDefs, injected once into the page): rim (metallic), face (dark enamel) and glyph (bright
// metal), so the same markup works in the HUD, the result dialog and the ranking ladder.
const EMBLEM_COLORS = {
  bronze: ['#ffd7ac', '#dc8a4a', '#6a300e', '#4a2410', '#26110a'],
  silver: ['#ffffff', '#c7d3de', '#66778a', '#34475a', '#1a2733'],
  gold: ['#fff6b4', '#ffc93c', '#965a06', '#50360a', '#2a1c05'],
  platinum: ['#effffc', '#52e6d3', '#17756f', '#0d4a52', '#06242b'],
  diamond: ['#e6f8ff', '#62c8ff', '#1b58aa', '#12356a', '#081a3a'],
  master: ['#f6e6ff', '#b681ff', '#552aa2', '#381a72', '#1b0a3a'],
  grandmaster: ['#ffdcd8', '#ff5d68', '#86102c', '#561325', '#2a0711'],
  legend: ['#fffab8', '#ffab4a', '#d8238e', '#4a1264', '#1e0630'],
}
const SHIELD = 'M32 3 L57 11 V32 C57 47 46 57 32 62 C18 57 7 47 7 32 V11 Z'
const SHIELD_IN = 'M32 8 L52 14.5 V32 C52 44 43.5 52.5 32 57 C20.5 52.5 12 44 12 32 V14.5 Z'
const chevron = (y) => `M19 ${y} L32 ${y + 10} L45 ${y} V${y + 7} L32 ${y + 17} L19 ${y + 7} Z`
const WING = 'M9 13 L1.5 16.5 L5 21 L1.5 25.5 L5.5 29.5 L3.5 35 L9 36.5 L12 29 Z'
const wings = (id) =>
  `<g fill="url(#srg-${id}-r)"><path d="${WING}"/><path d="${WING}" transform="translate(64 0) scale(-1 1)"/></g>`
const STAR =
  'M32 17 L34.6 23 L41 23.6 L36.2 27.9 L37.7 34.2 L32 30.9 L26.3 34.2 L27.8 27.9 L23 23.6 L29.4 23Z'
const GLYPHS = {
  bronze: () => `<path d="${chevron(28)}"/>`,
  silver: () => `<path d="${chevron(21)}"/><path d="${chevron(33)}"/>`,
  gold: () => `<path d="${chevron(17)}"/><path d="${chevron(28)}"/><path d="${chevron(39)}"/>`,
  platinum: () => `<path d="${STAR}"/><path d="${chevron(38)}"/>`,
  diamond: () =>
    '<path d="M19 27 L25.5 20 H38.5 L45 27 L32 46Z"/>' +
    '<g fill="#fff" opacity=".42"><path d="M25.5 20 H38.5 L35 27 H29Z"/><path d="M32 46 L29 27 H35Z" opacity=".55"/></g>' +
    '<g fill="#000" opacity=".22"><path d="M19 27 L25.5 20 L29 27Z"/><path d="M45 27 L38.5 20 L35 27Z"/></g>',
  master: () =>
    '<path d="M17 41 L15 24 L24 31.5 L32 19 L40 31.5 L49 24 L47 41Z"/><path d="M17 44.5 H47 V49 H17Z"/>' +
    '<g fill="#fff" opacity=".4"><circle cx="15" cy="23" r="2.4"/><circle cx="32" cy="18" r="2.6"/><circle cx="49" cy="23" r="2.4"/></g>',
  grandmaster: () =>
    '<path d="M17 40 L15 24 L24 31.5 L32 17 L40 31.5 L49 24 L47 40Z"/><path d="M17 43.5 H47 V48 H17Z"/>' +
    '<path d="M32 25 L35 31 L32 37 L29 31Z" fill="#7a0a26"/>',
  legend: () =>
    '<path d="M32 14 C34.5 23 43 27 43 38 C43 46.5 38 52 32 52 C26 52 21 46.5 21 38 C21 32.5 24.5 29.5 26.5 25.5 C27 30 29.5 32 31.5 32 C30 25 29.5 19.5 32 14Z"/>' +
    '<path d="M32 33 C34 38 38 40 38 44.5 C38 48 35.5 49.5 32 49.5 C28.5 49.5 26 48 26 44.5 C26 41 29.5 39 32 33Z" fill="#fff" opacity=".6"/>',
}
const buildEmblem = (id) => {
  const decorated = ['platinum', 'grandmaster', 'legend'].includes(id)
  return (
    (decorated ? wings(id) : '') +
    `<path d="${SHIELD}" fill="url(#srg-${id}-r)"/>` +
    `<path d="${SHIELD_IN}" fill="url(#srg-${id}-f)"/>` +
    `<path d="${SHIELD_IN}" fill="none" stroke="url(#srg-${id}-r)" stroke-width="1.1" opacity=".75"/>` +
    `<path d="M32 8 L52 14.5 V24 C42 19 30 18.5 12 24 V14.5Z" fill="#fff" opacity=".1"/>` +
    `<g fill="url(#srg-${id}-g)" stroke="#000" stroke-opacity=".35" stroke-width=".7" stroke-linejoin="round">${GLYPHS[id]()}</g>`
  )
}
export const SR_EMBLEM_IDS = Object.keys(EMBLEM_COLORS)
export const emblem = (id, cls = '') =>
  `<svg class="emblem emblem-${id}${cls ? ' ' + cls : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${buildEmblem(SR_EMBLEM_IDS.includes(id) ? id : 'bronze')}</svg>`
export const emblemDefs =
  '<svg class="emblem-defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>' +
  SR_EMBLEM_IDS.map((id) => {
    const [l, m, d, f1, f2] = EMBLEM_COLORS[id]
    return (
      `<linearGradient id="srg-${id}-r" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".45" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></linearGradient>` +
      `<linearGradient id="srg-${id}-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f1}"/><stop offset="1" stop-color="${f2}"/></linearGradient>` +
      `<linearGradient id="srg-${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".6" stop-color="${m}"/><stop offset="1" stop-color="${m}"/></linearGradient>`
    )
  }).join('') +
  '</defs></svg>'
