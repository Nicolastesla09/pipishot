export const LANGS = ['en', 'es']

export const LANG_NAMES = { en: 'English', es: 'Español' }

export function normalizeLang(code) {
  return LANGS.includes(code) ? code : 'en'
}

// First browser-preferred language we ship (by prefix), else English.
export function detectLang(preferred) {
  const list =
    preferred ?? (typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [])
  for (const tag of list || []) {
    const prefix = String(tag || '').toLowerCase().slice(0, 2)
    if (LANGS.includes(prefix)) return prefix
  }
  return 'en'
}

export const ROOM_NAMES = {
  en: [
    'Tropical Garden',
    'Rainy Tokyo Night',
    'Autumn Maple Dusk',
    'Aquarium Hall',
    'Sandstorm Desert',
    'Misty Alpine Peak',
    'Arctic Ice Chamber',
    'Volcanic Sauna',
    'Gale Rooftop',
    'Underground Pool Hall',
  ],
  es: [
    'Jardín Tropical',
    'Tokio bajo la lluvia',
    'Atardecer de Otoño',
    'Salón Acuario',
    'Desierto de Arena',
    'Cima Neblinosa',
    'Cámara de Hielo Ártico',
    'Sauna Volcánica',
    'Azotea Ventosa',
    'Sala de Billar',
  ],
}

export const WEATHER_I18N = {
  en: {
    calm: { label: 'Clear', effect: 'Standard conditions' },
    wind: { label: 'Windy', effect: 'Gusts curve the arc & sway aim' },
    sandstorm: { label: 'Sandstorm', effect: 'Heavy drag, lower speed & jitter' },
    fog: { label: 'Fog', effect: 'Blurs the bowl & adds humid drag' },
    cold: { label: 'Freezing', effect: 'Shaking hands, lower speed & drain' },
    heat: { label: 'Heatwave', effect: 'Updraft lift, faster jet & fatigue' },
  },
  es: {
    calm: { label: 'Despejado', effect: 'Condiciones normales' },
    wind: { label: 'Viento', effect: 'Ráfagas desvían el chorro y la mira' },
    sandstorm: { label: 'Tormenta de arena', effect: 'Frena el chorro y agita el ángulo' },
    fog: { label: 'Niebla', effect: 'Oculta la taza y suma resistencia' },
    cold: { label: 'Frío helado', effect: 'Manos temblando y menos velocidad' },
    heat: { label: 'Calor intenso', effect: 'Aire caliente eleva el chorro y cansa' },
  },
}

export const TOILET_NAMES = {
  en: {
    stone: 'Prehistoric Stone',
    roman: 'Roman Marble Bench',
    victorian: 'Victorian Pull-Chain',
    classic: 'Modern Porcelain',
    smart: 'Tankless Smart Bidet',
    hover: 'Anti-Grav Hover Pod 2150',
    portal: 'Quantum Wormhole 3000',
  },
  es: {
    stone: 'Piedra Prehistórica',
    roman: 'Mármol Romano',
    victorian: 'Cadena Victoriana 1880',
    classic: 'Porcelana Moderna',
    smart: 'Bidet Inteligente',
    hover: 'Antigravedad 2150',
    portal: 'Agujero Cuántico 3000',
  },
}

export const RANK_NAMES = {
  en: ['Rookie', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Legend'],
  es: ['Novato', 'Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Maestro', 'Leyenda'],
}

export const EVOLUTION_NAMES = {
  en: {
    rookie: 'Scrawny Recruit',
    brawler: 'Iron Trainee',
    ninja: 'Shadow Striker',
    paladin: 'Golden Paladin',
    warlord: 'Storm Warlord',
    prehistoric: 'Prehistoric Apex',
  },
  es: {
    rookie: 'Recluta flaco',
    brawler: 'Aprendiz de hierro',
    ninja: 'Ninja sombrío',
    paladin: 'Paladín dorado',
    warlord: 'Señor de la tormenta',
    prehistoric: 'Titán Prehistórico',
  },
}

export const DRINK_NAMES = {
  en: {
    rookie: 'Mineral Water',
    brawler: 'Electrolyte Sports Drink',
    ninja: 'Matcha Shinobi Elixir',
    paladin: 'Royal Golden Mead',
    warlord: 'Thunder Plasma Volt',
    prehistoric: 'Primal Mammoth Brew',
  },
  es: {
    rookie: 'Agua mineral',
    brawler: 'Bebida electrolítica',
    ninja: 'Elixir Matcha Shinobi',
    paladin: 'Hidromiel dorado real',
    warlord: 'Plasma Trueno Volt',
    prehistoric: 'Brebaje de Mamut',
  },
}

export const DRINK_EFFECTS = {
  en: {
    rookie: '+35% water refill',
    brawler: '+38% water · +6% power boost',
    ninja: '+35% water · Steady Zen aim',
    paladin: '+42% water · Wind shield',
    warlord: '+40% water · +10% speed & +15% score',
    prehistoric: '+50% water · Apex power, Zen aim & +25% score',
  },
  es: {
    rookie: '+35% agua',
    brawler: '+38% agua · +6% potencia',
    ninja: '+35% agua · Mira Zen estable',
    paladin: '+42% agua · Escudo antiviento',
    warlord: '+40% agua · +10% velocidad y +15% pts',
    prehistoric: '+50% agua · Poder total, Zen y +25% pts',
  },
}

export const MATERIAL_NAMES = {
  en: {
    stone: 'Rough Stone (Absorbs)',
    roman: 'Marble (Medium Bounce)',
    victorian: 'Mahogany & Porcelain',
    classic: 'Glazed Porcelain',
    smart: 'Nano Ceramic (High Splash)',
    hover: 'Titanium Energy Shield',
    portal: 'Quantum Field (Wild Scatter)',
  },
  es: {
    stone: 'Piedra rugosa (Absorbe)',
    roman: 'Mármol (Rebote medio)',
    victorian: 'Caoba y porcelana',
    classic: 'Porcelana esmaltada',
    smart: 'Nanocerámica (Alto rebote)',
    hover: 'Titanio antigravedad',
    portal: 'Campo cuántico (Dispersión total)',
  },
}

export const LOCALE = {
  en: 'en-US',
  es: 'es-ES',
}

export const UI = {
  en: {
    pageTitle: 'Pipi Shot · Precision Aim Game',
    stage: 'Stage',
    angle: 'Angle',
    power: 'Power',
    fire: 'Hold to Fire',
    dragHint: 'Drag to aim',
    holdHint: 'Hold',
    fireKeyHint: 'to fire',
    drinkKeyHint: 'drink',
    supportKeyHint: 'assist',
    supportAria: 'Unlimited-time billiards aim assist, {n} left',
    supportUsed: 'Billiards aim ON — aim freely!',
    supportAlready: 'Billiards aim already ON',
    supportEmpty: 'No supports left',
    close: 'Close',
    back: 'Back',
    resume: 'Resume',
    retry: 'Retry',
    retryStage: 'Retry stage',
    retryCost: 'Streak → ×0',
    retryUsed: 'Retry used',
    retryUsedNote: 'Retry already used on this stage!',
    retryEndedNote: 'Stage is over — no retry',
    reloadRetryNote: 'Reload counted as a retry',
    reloadLostNote: 'Run lost: reloaded after retry',
    newRunConfirm: 'Tap again to confirm',
    selectStage: 'Stages',
    ranking: 'Ranking',
    sound: 'Sound',
    pause: 'Pause',
    menu: 'Menu',
    settings: 'Settings',
    howToPlay: 'How to play',
    roomLabel: 'Room',
    weatherLabel: 'Weather',
    prev: '← Prev',
    nextPage: 'Next →',
    nextStage: 'Next Stage',
    waterLeft: 'Water left',
    stamina: 'Stamina',
    drinkAria: '{name}, {n} left ({effect})',
    drinkTitle: '{name} (B) · {effect} · {n} left (no refill)',
    drinkGain: '{name}! {effect}',
    drinkFull: 'Water is full',
    drinkEmpty: 'No drinks left this run',
    supportTitle: 'Billiards Aim (H) · No time limit · {n} left (no refill)',
    tipTitle: 'Water landed in the bowl vs challenge goal',
    tipAria: 'Landed {acc}%, goal {goal}%',
    starsAria: '{n} of 3 stars',
    selectAria: 'Run score {score}, streak {streak}. Open ranking',
    runBadge: '{score} pts',
    streakShort: '×{n}',
    score: 'Run Score',
    bestScore: 'Best Score',
    streak: 'Streak',
    runOver: 'Run Over!',
    newRun: 'New Run (3/3)',
    nextChallenge: 'Next Challenge',
    endlessMode: 'Endless Mode',
    bonusDrink: 'Bonus Gift: +1 {name}!',
    bonusSupport: 'Bonus Gift: +1 Aim Support!',
    materialLabel: 'Material',
    drinkBuff: 'Drink Buff',
    itemsCarryNote: 'Drinks & supports <strong>do not refill</strong> between challenges. Only a New Run resets to 3/3!',
    roundPts: '+{n} pts',
    totalRunPts: 'Run Total',
    carryItems: 'Carried over: {drinks} drinks · {supports} assists',
    angleTitle: 'Launch angle from -180° to 180° (360°)',
    angleUnit: '{n} degrees',
    powerUnit: '{n} percent',
    physicsTitle: 'Live velocity (v) and acceleration (a)',
    bankNote: '<strong>Billiards Cushion:</strong> Bank your stream off ceilings, backwalls, or bumpers!',
    toiletLabel: 'Toilet',
    pauseControls: 'Drag vertically for 360° (-180°–180°) angle, horizontally for power.',
    pauseGoals: 'Press <strong>B</strong> for your rank signature drink (no auto-refill). Press <strong>H</strong> for billiards aim assist (no auto-refill). Reach <strong>{goals}</strong> to clear (now <strong>{acc}%</strong>).',
    haptics: 'Vibrate',
    on: 'On',
    off: 'Off',
    starsEarned: '<strong>{n} stars</strong> earned',
    playing: '{room} · {weather}',
    points: '{n} pts',
    toNextRank: '<strong>{n}</strong> pts to reach {name}',
    rankTableCaption: 'Best endless runs on this device',
    colRank: '#',
    colStage: 'Room',
    colHit: 'Hit',
    colPts: 'Points',
    legacy: 'Legacy',
    noRecords: 'Clear your first challenge to appear on this device leaderboard.',
    rankHelp: 'Endless score rewards accuracy, speed, bank shots, streaks, and evolution rank. Excellent shots can grant a random +1 bonus drink or aim support!',
    noSave: 'Storage is blocked by your browser. Scores last for this session only.',
    sum0: 'Missed!',
    sum1: 'Cleared!',
    sum2: 'Awesome!',
    sum3: 'Perfect!',
    bankStat: 'Bank shots: <strong>{n}</strong>',
    rankGain: '+{n} rank pts',
    keptRecord: 'Kept best record',
    seconds: '{n}s',
    rankUp: 'Ranked up: {name} · {pts} pts',
    rankStay: '{name} · {pts} pts',
    needGoal: 'Land at least <strong>{goal}%</strong> in the bowl. {advice}',
    statRecord: 'Best',
    adviceSelf: 'Lower the angle below 90° to stop hitting yourself.',
    adviceWall: 'Aim higher to clear the barrier, then add power.',
    adviceFar: 'Overshot the bowl. Lower the power a bit.',
    adviceShort: 'Too short. Add power and fire in bursts to recover stamina.',
    language: 'Language',
    fieldAria: 'Bathroom',
    sceneAria: 'Stickman on the left, toilet on the right. Drag horizontally for power and vertically for angle.',
    controlsAria: 'Controls',
    charTitle: 'Fighter',
    charLevel: 'Lv.{n}',
    charEvolved: 'Character evolved: Lv.{n} · {name}!',
    charNext: 'Next evolution at {pts} pts',
    charMax: 'Prehistoric Apex · Strongest form!',
    charLadder: 'Character Evolution',
    strongestBadge: 'STRONGEST',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomFit: 'Fit',
    zoomAria: 'Zoom controls',
  },
  es: {
    pageTitle: 'Pipi Shot · Juego de puntería',
    stage: 'Nivel',
    angle: 'Ángulo',
    power: 'Potencia',
    fire: 'Mantén disparo',
    dragHint: 'Arrastra para apuntar',
    holdHint: 'Mantén',
    fireKeyHint: 'disparar',
    drinkKeyHint: 'beber',
    supportKeyHint: 'ayuda',
    supportAria: 'Mira de billar sin límite de tiempo, quedan {n}',
    supportUsed: '¡Mira de billar activa — apunta sin límite!',
    supportAlready: 'La mira de billar ya está activa',
    supportEmpty: 'Sin ayudas restantes',
    close: 'Cerrar',
    back: 'Volver',
    resume: 'Seguir',
    retry: 'Reintentar',
    retryStage: 'Reintentar nivel',
    retryCost: 'Pierdes la racha',
    retryUsed: 'Reintento usado',
    retryUsedNote: '¡Ya usaste el reintento en este nivel!',
    retryEndedNote: 'El nivel terminó — sin reintento',
    reloadRetryNote: 'Recargar cuenta como reintento',
    reloadLostNote: 'Partida perdida: recargaste tras reintentar',
    newRunConfirm: 'Toca otra vez para confirmar',
    selectStage: 'Niveles',
    ranking: 'Ránking',
    sound: 'Sonido',
    pause: 'Pausa',
    menu: 'Menú',
    settings: 'Ajustes',
    howToPlay: 'Cómo jugar',
    roomLabel: 'Sala',
    weatherLabel: 'Clima',
    prev: '← Ant.',
    nextPage: 'Sig. →',
    nextStage: 'Siguiente nivel',
    waterLeft: 'Agua restante',
    stamina: 'Aguante',
    drinkAria: '{name}, quedan {n} ({effect})',
    drinkTitle: '{name} (B) · {effect} · Quedan {n} (sin recarga)',
    drinkGain: '¡{name}! {effect}',
    drinkFull: 'Agua llena',
    drinkEmpty: 'Sin bebidas en esta partida',
    supportTitle: 'Mira de billar (H) · Sin límite · Quedan {n} (sin recarga)',
    tipTitle: 'Agua en la taza frente al objetivo',
    tipAria: 'Acertado {acc}%, meta {goal}%',
    starsAria: '{n} de 3 estrellas',
    selectAria: 'Puntaje {score}, racha {streak}. Abrir ranking',
    runBadge: '{score} pts',
    streakShort: '×{n}',
    score: 'Puntaje',
    bestScore: 'Mejor puntaje',
    streak: 'Racha',
    runOver: '¡Fin de partida!',
    newRun: 'Nueva partida (3/3)',
    nextChallenge: 'Siguiente reto',
    endlessMode: 'Modo Infinito',
    bonusDrink: '¡Regalo extra: +1 {name}!',
    bonusSupport: '¡Regalo extra: +1 Ayuda de mira!',
    materialLabel: 'Material',
    drinkBuff: 'Efecto bebida',
    itemsCarryNote: 'Bebidas y ayudas <strong>no se recargan</strong> entre retos. ¡Solo una Nueva partida reinicia 3/3!',
    roundPts: '+{n} pts',
    totalRunPts: 'Total',
    carryItems: 'Quedan: {drinks} bebidas · {supports} ayudas',
    angleTitle: 'Ángulo de 360° de -180° a 180°',
    angleUnit: '{n} grados',
    powerUnit: '{n} por ciento',
    physicsTitle: 'Velocidad (v) y aceleración (a) en vivo',
    bankNote: '<strong>Rebote de billar:</strong> ¡Rebota el chorro en techos, paredes o bandas!',
    toiletLabel: 'Inodoro',
    pauseControls: 'Arrastra en vertical 360° (-180°–180°) y horizontal (potencia).',
    pauseGoals: 'Pulsa <strong>B</strong> para beber tu bebida de rango (sin recarga). Pulsa <strong>H</strong> para mira de billar (sin recarga). Logra <strong>{goals}</strong> para superar (ahora <strong>{acc}%</strong>).',
    haptics: 'Vibrar',
    on: 'Sí',
    off: 'No',
    starsEarned: '<strong>{n} estrellas</strong> ganadas',
    playing: '{room} · {weather}',
    points: '{n} pts',
    toNextRank: 'Faltan <strong>{n}</strong> pts para {name}',
    rankTableCaption: 'Mejores partidas en este dispositivo',
    colRank: '#',
    colStage: 'Sala',
    colHit: 'Aciertos',
    colPts: 'Puntos',
    legacy: 'Antiguo',
    noRecords: 'Supera el primer reto para entrar en la tabla local.',
    rankHelp: 'El modo infinito premia precisión, rapidez, rebotes, racha y rango. ¡Los tiros excelentes pueden regalar +1 bebida o ayuda!',
    noSave: 'El navegador bloquea el guardado. Los datos solo duran esta sesión.',
    sum0: '¡Fallaste!',
    sum1: '¡Superado!',
    sum2: '¡Genial!',
    sum3: '¡Perfecto!',
    bankStat: 'Rebotes de billar: <strong>{n}</strong>',
    rankGain: '+{n} pts de rango',
    keptRecord: 'Récord mantenido',
    seconds: '{n} s',
    rankUp: 'Nuevo rango: {name} · {pts} pts',
    rankStay: '{name} · {pts} pts',
    needGoal: 'Mete al menos <strong>{goal}%</strong> en la taza. {advice}',
    statRecord: 'Récord',
    adviceSelf: 'Baja el ángulo de 90° para no mojarte.',
    adviceWall: 'Sube el ángulo para pasar la barrera y aumenta potencia.',
    adviceFar: 'Demasiado lejos. Baja un poco la potencia.',
    adviceShort: 'Se quedó corto. Sube potencia y dispara en ráfagas.',
    language: 'Idioma',
    fieldAria: 'Baño',
    sceneAria: 'Muñeco a la izquierda, inodoro a la derecha. Arrastra para ajustar potencia y ángulo.',
    controlsAria: 'Controles',
    charTitle: 'Forma',
    charLevel: 'Niv.{n}',
    charEvolved: '¡Nueva evolución: Niv.{n} · {name}!',
    charNext: 'Próxima evolución a {pts} pts',
    charMax: '¡Titán Prehistórico · El más fuerte!',
    charLadder: 'Evolución del personaje',
    strongestBadge: 'MÁS FUERTE',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    zoomFit: 'Ajustar',
    zoomAria: 'Control de zoom',
  },
}

export function t(lang, key, vars = {}) {
  const code = normalizeLang(lang)
  let str = UI[code]?.[key] ?? UI.en[key] ?? key
  for (const [k, v] of Object.entries(vars)) str = str.replaceAll('{' + k + '}', String(v))
  return str
}

export function roomName(room, lang = 'en') {
  const list = ROOM_NAMES[normalizeLang(lang)]
  return list[room % list.length] || list[0]
}

export function drinkMeta(evoId, lang = 'en') {
  const code = normalizeLang(lang)
  const names = DRINK_NAMES[code] || DRINK_NAMES.en
  const effects = DRINK_EFFECTS[code] || DRINK_EFFECTS.en
  return {
    name: names[evoId] || names.rookie,
    effect: effects[evoId] || effects.rookie,
  }
}

export function materialName(toiletId, lang = 'en') {
  const dict = MATERIAL_NAMES[normalizeLang(lang)] || MATERIAL_NAMES.en
  return dict[toiletId] || dict.classic
}

export function weatherMeta(weather, lang = 'en') {
  const dict = WEATHER_I18N[normalizeLang(lang)]
  const icons = {
    calm: 'target',
    wind: 'wind',
    sandstorm: 'sandstorm',
    fog: 'fog',
    cold: 'cold',
    heat: 'heat',
  }
  const key = dict[weather] ? weather : 'calm'
  return { ...dict[key], icon: icons[key] }
}

export function formatNumber(n, lang = 'en') {
  return n.toLocaleString(LOCALE[normalizeLang(lang)])
}
