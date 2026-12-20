import { normalizeLang } from './i18n.js'

export const WIN_MOODS = [
  'ecstatic',
  'smug',
  'relieved',
  'wink',
  'champion',
  'evil_grin',
  'heart_eyes',
  'money_eyes',
  'boss',
  'zen',
]
export const LOSE_MOODS = [
  'crying',
  'angry',
  'deadpan',
  'shocked',
  'embarrassed',
  'dizzy',
  'soul_out',
  'clown',
  'frozen_statue',
  'rage_fire',
]

// The stickman speaks only once per stage: a win or lose quote at the end.
export const SPEECH = {
  en: {
    win: [
      'Pure physics perfection!',
      'Flush it! Next stage, please!',
      'Calculated. Every single drop!',
      'Sniper accuracy! What a legend!',
      'Too easy! Bring on the storm!',
      'Right down the drain! Boom!',
      'Einstein would be proud of that arc!',
      'Nothing but water. Flawless!',
      'Isaac Newton just tipped his apple hat!',
      'Nikola Tesla called — he approves that curve!',
      'Galileo dropped jaws watching that parabola!',
      'Pythagoras himself could not angle it better!',
      'Archimedes yelled Eureka in the next room!',
      'Stephen Hawking just smiled from the cosmos!',
      'NASA wants my trajectory calculator!',
      'SpaceX should hire me for orbital landings!',
      'Golden ratio? More like golden arc!',
      'Olympics, add this sport immediately!',
      'Efren Reyes just clapped for that shot!',
      'Give me a Nobel Prize in Bathroom Physics!',
      'Not a single splash out of line. Art!',
      'That parabola belongs in the Louvre!',
      'My math teacher finally forgives me!',
      'Zero luck, 100% ballistic mastery!',
      'Straight into the porcelain pocket!',
      'Call me Hawkeye of the restroom!',
      'First try? Second? Who cares — I won!',
      'Even the wind gave up trying to stop me!',
      'Smooth like silk, deadly like a laser!',
      'Bow down to the apex aimer!',
    ],
    lose: [
      'Ugh, the wind stole my glory!',
      'Nooo! My poor floor!',
      'Who turned up the gravity?!',
      'I blamed the physics engine!',
      'Clean-up on aisle one...',
      'So close! Let me redo the math!',
      'Well... that was embarrassing.',
      'Wait, was the bowl moving?!',
      'Newton sabotaged that parabola!',
      'Blame the Coriolis effect!',
      'Controller drift! I swear!',
      'Lag! Definitely server lag!',
      'The janitor is going to hate me...',
      'My cat walked on the slider!',
      'Air resistance lied to me!',
      'That was a warning shot... obviously.',
      'I forgot to carry the one!',
      'Sun was in my eyes! Even indoors!',
      'Porcelain forcefield confirmed!',
      'Why is the bowl so small all of a sudden?',
      'Time to retire... right after one more try.',
      'Science betrayed me today!',
      'I aimed with my heart, not my brain.',
      'Okay, pretend nobody saw that.',
    ],
  },
  es: {
    win: [
      '¡Pura perfección física!',
      '¡Tira de la cadena! ¡Siguiente!',
      '¡Calculado gota a gota!',
      '¡Puntería de francotirador!',
      '¡Demasiado fácil! ¡Trae la tormenta!',
      '¡Directo al desagüe! ¡Bum!',
      '¡Einstein aplaudiría ese arco!',
      '¡Impecable, ni una gota perdida!',
      '¡Isaac Newton soltó su manzana al verlo!',
      '¡Nikola Tesla aprobó esa curva!',
      '¡Galileo alucinaría con esa parábola!',
      '¡Ni Pitágoras calcularía mejor ángulo!',
      '¡Arquímedes gritó Eureka desde al lado!',
      '¡Stephen Hawking sonríe desde el cosmos!',
      '¡La NASA quiere mi calculadora orbital!',
      '¡SpaceX me ficha para aterrizajes!',
      '¿Proporción áurea? ¡Arco dorado!',
      '¡Agreguen este deporte a los Olímpicos!',
      '¡Premio Nobel de Física de Baño ya!',
      '¡Esa parábola va directa al Louvre!',
      '¡Mi profe de mates por fin está orgulloso!',
      '¡Cero suerte, 100% pura balística!',
      '¡Directo a la tronera de porcelana!',
      '¡Llámame Ojo de Halcón del baño!',
      '¿Primer intento? ¡Ganar es ganar!',
      '¡Ni el viento pudo frenar esa curva!',
      '¡Suave como seda, preciso como láser!',
      '¡Efren Reyes me pide clases ahora!',
      '¡Brutal, limpio y legendario!',
      '¡Nadie puede con esta precisión!',
    ],
    lose: [
      '¡El viento me robó la gloria!',
      '¡Nooo! ¡Pobre suelo!',
      '¿Quién subió la gravedad?!',
      '¡Culpa del motor de física!',
      'Se necesita fregona urgente...',
      '¡Qué cerca! ¡Recalculemos!',
      'Bueno... qué vergüenza.',
      'Espera, ¿se movía la taza?!',
      '¡Newton saboteó esa parábola!',
      '¡Culpa del efecto Coriolis!',
      '¡Drift en el control! ¡Lo juro!',
      '¡Lag! ¡Segurísimo que fue lag!',
      'El conserje me va a odiar...',
      '¡Mi gato pisó la barra de potencia!',
      '¡La resistencia del aire me mintió!',
      'Era solo un tiro de advertencia...',
      '¡Olvidé llevarme uno en la suma!',
      '¡Me dio el sol en los ojos adentro!',
      '¡La taza tiene campo de fuerza!',
      '¿Por qué la taza es tan pequeña ahora?',
      'Me retiro... justo después de otra partida.',
      '¡La ciencia me traicionó hoy!',
      'Apunté con el corazón, no con el cerebro.',
      'Fingimos que nadie vio eso, ¿vale?',
    ],
  },
}

const lastPicked = new Map()

export function pickMood(won, rand = Math.random) {
  const pool = won ? WIN_MOODS : LOSE_MOODS
  return pool[Math.floor(rand() * pool.length) % pool.length]
}

export function pickSpeech(category, lang = 'en', rand = Math.random) {
  if (typeof lang === 'function') {
    rand = lang
    lang = 'en'
  }
  const code = normalizeLang(lang)
  const dict = SPEECH[code] || SPEECH.en
  const pool = dict[category] || dict.win
  if (pool.length <= 1) return pool[0]
  const key = code + ':' + category
  const prev = lastPicked.get(key)
  let idx = Math.floor(rand() * pool.length) % pool.length
  if (rand === Math.random && idx === prev) {
    idx = (idx + 1 + Math.floor(rand() * (pool.length - 1))) % pool.length
  }
  lastPicked.set(key, idx)
  return pool[idx]
}
