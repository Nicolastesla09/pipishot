// Version 10 introduced ten interludes. Version 11 inserts three more. No random draws from the older campaign's deal.
export const WILD_FIRST = 82
export const WILD_SLOTS = [4, 10, 16, 22, 28, 34, 40, 46, 52, 58]
// Indexed by room number, not display order. Insertions leave the original deal intact.
export const INSERTIONS = [14, 33, 58]
export const MOTION_SLOTS = [...WILD_SLOTS.map(i => INSERTIONS.reduce((n, at) => n >= at ? n + 1 : n, i)), ...INSERTIONS]
export const wildNames = {
  en: ['Saguaro Sunset', 'Fault Line Ruins', 'Snowman Summit', 'Monsoon Roof', 'Jade Falls', 'Ashfall Crater', 'Midnight Reef', 'Aftershock City', 'Knife Edge Pass', 'Beyond the Milky Way', 'Bullet Train', 'Free Fall Lift', 'Spin Station'],
  es: ['Ocaso entre cactus', 'Ruinas sísmicas', 'Cumbre del muñeco de nieve', 'Azotea del monzón', 'Cascada de jade', 'Cráter de ceniza', 'Arrecife nocturno', 'Ciudad de réplicas', 'Paso del abismo', 'Más allá de la Vía Láctea', 'Tren bala', 'Ascensor en caída libre', 'Estación giratoria'],
  zh: ['仙人掌落日', '断层遗迹', '雪人峰', '暴雨天台', '翡翠瀑布', '火山灰之谷', '午夜珊瑚礁', '余震之城', '悬崖索道', '银河之外', '急刹快车', '失重电梯', '旋转空间站'],
  ja: ['サボテンの夕暮れ', '断層の遺跡', '雪だるまの峰', '豪雨の屋上', '翡翠の滝', '火山灰の火口', '真夜中のサンゴ礁', '余震の街', '断崖の綱渡り', '銀河の彼方', '急ブレーキ特急', '自由落下エレベーター', '回転宇宙ステーション'],
  pt: ['Pôr do sol entre cactos', 'Ruínas sísmicas', 'Pico do boneco de neve', 'Terraço da monção', 'Cachoeira de jade', 'Cratera de cinzas', 'Recife da meia-noite', 'Cidade dos tremores', 'Passagem do abismo', 'Além da Via Láctea', 'Trem-bala', 'Elevador em queda livre', 'Estação giratória'],
  id: ['Senja Kaktus', 'Reruntuhan Sesar', 'Puncak Manusia Salju', 'Atap Musim Hujan', 'Air Terjun Giok', 'Kawah Abu', 'Karang Tengah Malam', 'Kota Gempa Susulan', 'Tebing Terjal', 'Di Luar Bima Sakti', 'Kereta Cepat', 'Lift Jatuh Bebas', 'Stasiun Berputar'],
}

const maps = [
  { weather: 'heat', fixture: 'trough', outfit: 'desert', wind: 0.4 },
  { toiletId: 'roman', outfit: 'hardhat', quake: { period: 5.5, duration: 1.3, amp: 17, phase: 2 } },
  { weather: 'snow', fixture: 'ice', outfit: 'winter', wind: -0.55 },
  { weather: 'rain', fixture: 'hoodurinal', wind: -0.45, wetGround: true, outfit: 'rain' },
  { weather: 'humid', fixture: 'waterfall', outfit: 'rain', gust: 1.5, gustRate: 1.8 },
  { weather: 'heat', fixture: 'cauldron', outfit: 'hardhat', ash: true },
  { fixture: 'nautilus', submerged: true, outfit: 'dive', x: 6.45, aim: [39, 88] },
  { fixture: 'tyre', outfit: 'hardhat', quake: { period: 3.7, duration: 1.55, amp: 23, phase: 0.6 } },
  { weather: 'wind', fixture: 'well', outfit: 'climb', rope: { y: 0.95, sway: 7, rate: 1.75 }, lift: 0.5, wind: -0.6 },
  { weather: 'lowgrav', toiletId: 'portal', outfit: 'space', space: true, move: 0.55, rate: 1.1, aim: [38, 35] },
  { inertia: 'train', fixture: 'hoodurinal', outfit: 'hardhat', aim: [40, 64] },
  { inertia: 'lift', toiletId: 'classic', outfit: 'hardhat', aim: [40, 64] },
  { inertia: 'ring', toiletId: 'portal', outfit: 'space', aim: [45, 67] },
]

export function wildLevel(n, name, seed) {
  // A shorter approach gives the opening deal more alternatives across successive careers.
  const near = n < 5 && (seed & 1)
  const goal = [54, 52, 52, 50, 50, 48, 42, 47, 44, 48, 47, 44, 50][n]
  const spec = maps[n]
  return {
    wild: true, room: WILD_FIRST + n, name, layout: 'wild-' + n + (near ? '-near' : ''), mood: 'calm',
    x: near ? 8.15 : 8.55, weather: 'calm', goals: [goal, goal + 14, goal + 24], aim: [44, 63],
    guide: 1.95, timeLimit: 32, fixed: true, scale: 1, view: [1.31, 10.5, 3.5],
    ...spec, ...(spec.quake && { quake: { ...spec.quake } }), ...(spec.rope && { rope: { ...spec.rope } }),
  }
}

// The first ash cloud arrives after two seconds. Two short coughs break each plume.
export function ashAt(time) {
  const k = time % 5.6
  const pulse = center => Math.max(0, 1 - Math.abs(k - center) / 0.23)
  return { plume: Math.max(0, Math.min(1, (k - 1) / 0.85, (3.6 - k) / 0.7)),
    warning: k >= 1 && k < 2, cough: pulse(2.23) - 0.85 * pulse(2.79) }
}
