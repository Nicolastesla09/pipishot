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

// In-stage chatter (British / Australian / American slang). Each category has its own pool; the game
// rate-limits them (see Game.say) so the stickman is chatty but never spams.
const CHATTER = {
  en: {
    confused: ['Well, this is awkward.', 'Hang on, where did that go?'],
    accurate: ['Great, great. Excellent.', 'That’s right.'],
    boss: ['Oh, it’s the boss. Act natural.', 'Morning, boss. Lovely tiles.'],
    bossBlock: ['Nothing to see here, boss.', 'Eyes front, please, mate.'],
    pest: [
      'Ugh, flying cockroaches in here... 15 seconds to finish!',
      'Wait for the bugs to leave before firing! Clock is ticking!',
      'Creepy crawlies in this WC! Shoot fast while it is clear!',
      'Spiders AND flying roaches?! Make this quick!',
    ],
    pestBlock: [
      'AAAH! Flying cockroach!! Not peeing till it is gone!',
      'Ew! Flying bug! Get it away from me!',
      'Nope, nope, nope! Roach in the room — stream on hold!',
      'I literally freeze when bugs fly in here!',
      'Shoo!! Leave so I can finish already!',
    ],
    hard: [
      'Oi, this map looks dodgy, mate. We might be toast!',
      'Crikey! This one looks proper hard, cobber.',
      "Well, that's a right pickle. Stay frosty, champ!",
      'Uh-oh. This is the bit where it all goes pear-shaped.',
      'Buckle up, buttercup. This one bites.',
    ],
    drunk: [
      'Hic! Whoa, the floor is moving, mate...',
      'I only had the one... hic... or twelve.',
      'Steady, steady... why are there two toilets?',
      "Righto, I'm absolutely trolleyed. Aim for me, will ya?",
      'The room is doing cartwheels, cobber!',
    ],
    drunkHeavy: [
      "I'm completely legless, mate! Hic!",
      'Everything is spinning like a washing machine!',
      "Who's the sheila with three heads? Oh, that's me.",
    ],
    dog: [
      "Blimey, there's a dog on guard! Wait till he's gone.",
      'Oi, good boy... please do not bite my bits!',
      'Fifteen seconds and an angry pup. Brilliant.',
      'Woof woof, yeah yeah, I heard ya, ya furry bouncer!',
    ],
    dogBlock: [
      "Not with him watching, mate!",
      'He is staring right at me! Awkward!',
      "Bark off, ya mutt! I'm busy here!",
      'Hold it, hold it... the dog is back!',
    ],
    hurry: ['Hurry up, ya numpty! Clock is ticking!', 'Five seconds left! Pee faster, mate!', 'Tick tock, tick tock, move it!'],
    lowWater: [
      'Running on fumes here, mate!',
      'Tank is nearly dry... cheers, bladder.',
      'Strewth, I am almost out of juice!',
      'Pressure is dropping! Almost empty — need a drink!',
      'Barely a trickle left — losing range fast!',
    ],
    leak: ['Ha! A lucky trickle, that counts!', 'Off the rim and in! Pure luck, mate!', 'Cheeky bounce! I will take it!', 'Splash-back saves the day!'],
    mop: [
      'Sigh... who is cleaning this mess? Oh, me.',
      'This is what happens when you miss, champ...',
      'Scrub, scrub, scrub. Never again, I swear.',
      'Why me? Why always me?!',
    ],
    selfHead: [
      'Ew, so gross! Straight to the shower!',
      'Not my face! I need soap and a hot shower RIGHT NOW!',
      'Disgusting!! Get me a towel and bleach!',
      'Ugh, it got in my hair! Definitely taking a long shower!',
      'I am NOT the toilet! So gross, I feel filthy!',
      'Ewwwww! That is foul! Wash it off, wash it off!',
      'My face! My pride! I need three showers after this!',
      'Bro, seriously?! I gotta scrub my whole head now!',
      'Gross! Five-star biohazard right here — shower time!',
    ],
    selfBody: [
      'Ew, so gross! My shirt is ruined — I need a shower!',
      'Disgusting! Straight into the washing machine AND shower!',
      'Ugh, it is all over me! Gotta go wash off immediately!',
      'Seriously?! Right on my chest?! So nasty!',
      'Ew ew ew! I need a hot shower and a fresh outfit!',
      'Get it off me! Soap, scrub, repeat — I feel disgusting!',
      'That is foul! Nobody come near me till I shower!',
      'Warm and gross. Definitely burning this shirt.',
      'I am literally begging you, aim at the bowl, not me!',
    ],
    selfLeg: [
      'Ew, on my shoes! So gross, straight to the shower!',
      'Not my socks! Disgusting — gotta wash my feet NOW!',
      'Ugh, wet socks! I need a shower and brand-new boots!',
      'Gross! Right on my pants! I feel nasty!',
      'Eww, aim at the toilet, not my ankles! Shower time!',
      'Oh no, it splashed up my legs! Soap, please!',
      'Disgusting! My shoes are ruined forever!',
      'Warm puddles on my sneakers — so gross, I hate it!',
      'Gotta hose off my whole lower half after this!',
    ],
    revive: ['Back from the dead, with a mop!', 'Second chance, mate. Do not waste it!'],
  },
  es: {
    confused: ['Bueno, qué situación.', 'Un momento, ¿adónde fue eso?'],
    accurate: ['Bien, bien. Excelente.', 'Así se hace.'],
    boss: ['Es el jefe. Actúa con naturalidad.', 'Buenos días, jefe. Qué bonitos azulejos.'],
    bossBlock: ['Nada que ver aquí, jefe.', 'Mire al frente, por favor.'],
    pest: [
      'Ugh, cucarachas voladoras... ¡15 segundos para acabar!',
      '¡Espera a que se vayan los bichos! ¡Corre el reloj!',
      '¡Qué asco de baño! ¡Dispara rápido cuando esté despejado!',
      '¿Arañas y cucarachas voladoras? ¡Hazlo rápido!',
    ],
    pestBlock: [
      '¡¡AAAH!! ¡Cucaracha voladora! ¡No puedo hasta que se vaya!',
      '¡Puaj! ¡Un bicho volando! ¡Que se aleje de mí!',
      '¡Ni hablar! Hay bichos — chorro en pausa.',
      '¡Me congelo cuando entran bichos aquí!',
      '¡¡Fuera!! ¡Vete para que pueda terminar!',
    ],
    hard: [
      '¡Ojo, este mapa pinta feo, colega!',
      'Madre mía, este está difícil de verdad.',
      'Esto se pone peliagudo. ¡Concentración!',
      'Uy... aquí es donde todo se tuerce.',
      'Abróchate el cinturón, campeón.',
    ],
    drunk: [
      '¡Hip! Uy, el suelo se mueve, tío...',
      'Solo me tomé una... hip... o doce.',
      '¿Por qué hay dos váteres?',
      'Estoy como una cuba, apunta tú por mí.',
      '¡La sala da volteretas!',
    ],
    drunkHeavy: ['¡Estoy para el arrastre, hip!', '¡Todo gira como una lavadora!', '¿Quién es ese con tres cabezas? ¡Ah, soy yo!'],
    dog: [
      '¡Hay un perro de guardia! Espera a que se vaya.',
      'Buen chico... no me muerdas, por favor.',
      'Quince segundos y un perro enfadado. Genial.',
      '¡Sí, sí, ya te oí, portero peludo!',
    ],
    dogBlock: ['¡Con él mirando no puedo!', '¡Me está mirando fijamente! Qué corte.', '¡Largo, chucho! ¡Estoy ocupado!', 'Aguanta... ¡el perro volvió!'],
    hurry: ['¡Date prisa, merluzo! ¡Corre el reloj!', '¡Cinco segundos! ¡Más rápido!', 'Tic tac, tic tac, ¡muévete!'],
    lowWater: [
      'Voy con el depósito en reserva.',
      'Casi sin agua... gracias, vejiga.',
      '¡Estoy a punto de quedarme sin chorro!',
      '¡Cae la presión! Necesito beber agua.',
      'Apenas queda un hilito... pierde alcance.',
    ],
    leak: ['¡Ja! Un chorrito con suerte, ¡cuenta!', '¡Rebotó en el borde y entró!', '¡Rebote descarado! Lo acepto.', '¡Las salpicaduras me salvan!'],
    mop: [
      'Suspiro... ¿quién limpia este desastre? Yo.',
      'Esto pasa cuando fallas, campeón...',
      'Fregar, fregar, fregar. Nunca más.',
      '¿Por qué siempre yo?',
    ],
    selfHead: [
      '¡Puaj, qué asco! ¡Directo a la ducha!',
      '¡En la cara no! ¡Necesito jabón y ducha caliente YA!',
      '¡¡Qué asco!! ¡Traigan una toalla y lejía!',
      '¡Ugh, en el pelo! ¡Me toca ducharme un buen rato!',
      '¡Yo NO soy el váter! ¡Qué asco, me siento sucio!',
      '¡Puajjjj! ¡Qué horror! ¡A lavar esto ya mismo!',
      '¡Mi cara! ¡Necesito tres duchas seguidas!',
      '¿En serio? ¡Me tengo que frotar toda la cabeza!',
      '¡Qué asco total! ¡Hora de una ducha urgente!',
    ],
    selfBody: [
      '¡Puaj, qué asco! ¡Camiseta arruinada, necesito ducharme!',
      '¡Qué asco! ¡A la lavadora y directo a la ducha!',
      '¡Ugh, estoy todo salpicado! ¡Tengo que lavarme ya!',
      '¿En serio? ¿Justo en el pecho? ¡Qué desagradable!',
      '¡Puaj puaj puaj! ¡Ducha caliente y ropa limpia YA!',
      '¡Quítenme esto! ¡Jabón, esponja y a frotar!',
      '¡Qué horror! Que nadie se me acerque hasta ducharme.',
      'Calentito y asqueroso. Tiro esta camiseta hoy.',
      '¡Apunta a la taza, no a mí, por favor!',
    ],
    selfLeg: [
      '¡Puaj, en mis zapatos! ¡Qué asco, a la ducha!',
      '¡En los calcetines no! ¡A lavarme los pies YA!',
      '¡Ugh, calcetines mojados! ¡Ducha y zapatillas nuevas!',
      '¡Qué asco! ¡Directo al pantalón!',
      '¡Puaj, apunta al váter, no a mis tobillos! ¡A la ducha!',
      '¡Nooo, me salpicó las piernas! ¡Jabón por favor!',
      '¡Qué asco! ¡Mis zapatos están arruinados!',
      'Charquito tibio en las deportivas... ¡qué horror!',
      '¡Me toca ducharme de cintura para abajo!',
    ],
    revive: ['¡Vuelvo de entre los muertos... con fregona!', 'Segunda oportunidad. ¡No la desperdicies!'],
  },
}

const lastPicked = new Map()

// A random in-stage line of `category` that is never the one picked last time.
export function pickChatter(category, lang = 'en', rand = Math.random) {
  const code = normalizeLang(lang)
  const dict = CHATTER[code] || CHATTER.en
  const pool = dict[category] || CHATTER.en[category]
  if (!pool?.length) return ''
  const key = 'chat:' + code + ':' + category
  const prev = lastPicked.get(key)
  let idx = Math.floor(rand() * pool.length) % pool.length
  if (pool.length > 1 && idx === prev) idx = (idx + 1 + Math.floor(rand() * (pool.length - 1))) % pool.length
  lastPicked.set(key, idx)
  return pool[idx]
}
export const CHATTER_CATEGORIES = Object.keys(CHATTER.en)
export { CHATTER }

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
