// Voice casting profiles for PipiShot (all 21 cast roles + 17 Stickman emotional variants).
// Shared single source of truth across runtime, Adaptive Comedy Director, audit, docs, and VoxCPM2 pipeline.

export const VOICE_CAST = {
  stickman: {
    id: 'stickman',
    label: 'Stickman',
    age: 'young-adult',
    gender: 'male',
    tone: 'midrange, expressive, flexible',
    pace: 1.0,
    pause: 'short-beat',
    quirks: 'unreasonable confidence, excuses after misses, occasional 4th-wall break',
    humor: 'author',
    prompt: 'Young adult male voice, warm bright midrange, conversational slightly cheeky comedic timing, flexible delivery.',
    spatial: { x: -0.35, y: 0, z: -0.1 },
    variants: {
      normal: { label: 'Normal', pace: 1.0, gain: 1.0, note: 'natural, slightly cheeky, talking to the player' },
      accurate: { label: 'Sharp Shot', pace: 0.92, gain: 0.95, note: 'overly calm, like greatness is effortless' },
      miss: { label: 'Missed', pace: 0.95, gain: 0.98, note: 'one-beat pause then absurd excuse' },
      hurt: { label: 'Self-Hit', pace: 1.15, gain: 1.05, note: 'short yelp then questioning the player' },
      lowWater: { label: 'Low Tank', pace: 1.18, gain: 1.0, note: 'urgent, clipped words' },
      hurry: { label: 'Under 5s', pace: 1.28, gain: 1.08, note: 'fast, panicking' },
      bossMeet: { label: 'With Boss', pace: 1.05, gain: 0.92, note: 'fake politeness, tight smile' },
      bossGone: { label: 'Boss Gone', pace: 0.9, gain: 0.78, note: 'lowered volume, muttering sarcasm' },
      dog: { label: 'With Dog', pace: 0.96, gain: 0.94, note: 'soothing, negotiating, barely calm' },
      drunkLight: { label: 'Tipsy', pace: 0.92, gain: 1.02, note: 'cheerful, slightly slurred consonants' },
      drunkHeavy: { label: 'Wasted', pace: 0.8, gain: 1.04, note: 'erratic pauses, absurd overconfidence' },
      cold: { label: 'Freezing', pace: 0.94, gain: 0.95, note: 'trembling, subtle teeth chatter' },
      heat: { label: 'Hot', pace: 1.08, gain: 0.96, note: 'heavy breath, impatient' },
      horror: { label: 'Horror', pace: 0.82, gain: 0.74, note: 'hushed, hesitant, swallowed syllables' },
      selfDeprecate: { label: 'Loss Streak', pace: 0.88, gain: 0.9, note: 'self-deprecating, taking the blame' },
      relieved: { label: 'Close Win', pace: 0.95, gain: 0.96, note: 'big exhale before speaking' },
      mop: { label: 'Mopping', pace: 0.86, gain: 0.9, note: 'exhausted, fed up with life' },
    },
  },
  'boss.0': {
    id: 'boss.0',
    label: 'Boss 0',
    age: 'middle-aged',
    gender: 'male',
    tone: 'deep, slow, crisp articulation',
    pace: 0.88,
    pause: 'commanding',
    quirks: 'asks work questions at the worst possible moment',
    humor: 'deadpan',
    prompt: 'Deep authoritative male boss voice, slow crisp articulation, calm corporate intimidation.',
    spatial: { x: 0.45, y: 0, z: -0.25 },
  },
  'boss.1': {
    id: 'boss.1',
    label: 'Boss 1',
    age: 'middle-aged',
    gender: 'male',
    tone: 'dry, slightly nasal',
    pace: 0.96,
    pause: 'clipped',
    quirks: 'obsessed with reports, tickets, and process',
    humor: 'deadpan',
    prompt: 'Dry slightly nasal bureaucratic male voice, clipped phrasing, obsessed with procedures and forms.',
    spatial: { x: 0.45, y: 0, z: -0.25 },
  },
  'boss.2': {
    id: 'boss.2',
    label: 'Boss 2 — Curly',
    age: 'middle-aged',
    gender: 'male',
    tone: 'brisk, stressed final syllable',
    pace: 1.12,
    pause: 'punchy',
    quirks: 'always thinks he is right; keeps signature catchphrases',
    humor: 'author',
    prompt: 'Fast punchy male manager voice, emphasizes the final word of sentences, smug self-assurance.',
    spatial: { x: 0.45, y: 0, z: -0.25 },
  },
  'boss.3': {
    id: 'boss.3',
    label: 'Boss 3',
    age: 'older-middle',
    gender: 'male',
    tone: 'low, raspy, sparse',
    pace: 0.82,
    pause: 'heavy-silence',
    quirks: 'asks softly but creates huge tension',
    humor: 'deadpan',
    prompt: 'Low raspy quiet male voice, very few words, long pauses, heavy quiet menace.',
    spatial: { x: 0.45, y: 0, z: -0.25 },
  },
  'colleague.4': {
    id: 'colleague.4',
    label: 'Colleague 4',
    age: 'young-adult',
    gender: 'male',
    tone: 'fake-friendly, bright',
    pace: 1.08,
    pause: 'gossipy',
    quirks: 'enthusiastic in front of the boss, loves gossip',
    humor: 'deadpan',
    prompt: 'Overly friendly gossipy office coworker voice, bright eager tone that flips to sly whispering.',
    spatial: { x: 0.55, y: 0, z: 0.35 },
  },
  'caretaker.5': {
    id: 'caretaker.5',
    label: 'Caretaker 5',
    age: 'older',
    gender: 'male',
    tone: 'lightly hoarse, tired',
    pace: 0.88,
    pause: 'weary-sigh',
    quirks: 'has seen way too much in this building',
    humor: 'deadpan',
    prompt: 'Tired lightly hoarse older male janitor voice, dry sighs, unshockable wisdom.',
    spatial: { x: 0.5, y: 0, z: 0.2 },
  },
  'idead.6': {
    id: 'idead.6',
    label: 'Mr. Idead 6',
    age: 'adult',
    gender: 'male',
    tone: 'hyper-enthusiastic, rising pitch',
    pace: 1.16,
    pause: 'breathless',
    quirks: 'pitches awful ideas like world-changing inventions',
    humor: 'absurd',
    prompt: 'Overly enthusiastic startup-bro male voice, rising intonation, pitching terrible ideas like genius breakthroughs.',
    spatial: { x: 0.4, y: 0, z: -0.15 },
  },
  'it.7': {
    id: 'it.7',
    label: 'IT Man 7',
    age: 'adult',
    gender: 'male',
    tone: 'flat, cold, nearly emotionless',
    pace: 0.9,
    pause: 'dead-beat',
    quirks: 'silence before speaking, short decisive wording',
    humor: 'deadpan',
    prompt: 'Flat monotone cold male IT technician voice, zero emotion, crisp short sentences after a pause.',
    spatial: { x: 0.35, y: 0, z: -0.3 },
  },
  'dev.8': {
    id: 'dev.8',
    label: 'Developer 8',
    age: 'young-adult',
    gender: 'male',
    tone: 'sleep-deprived, sighing',
    pace: 0.9,
    pause: 'sigh',
    quirks: 'pessimistic about deadlines',
    humor: 'self',
    prompt: 'Exhausted sleep-deprived male software developer voice, gentle sighs, pessimistic deadpan delivery.',
    spatial: { x: -0.6, y: 0, z: 0.55 },
  },
  'dev.9': {
    id: 'dev.9',
    label: 'Developer 9',
    age: 'young-adult',
    gender: 'male',
    tone: 'fast, high energy',
    pace: 1.2,
    pause: 'minimal',
    quirks: 'confident even when clueless',
    humor: 'absurd',
    prompt: 'Fast energetic young male developer voice, overly confident despite misunderstanding the problem.',
    spatial: { x: 0.05, y: 0, z: 0.6 },
  },
  'dev.10': {
    id: 'dev.10',
    label: 'Developer 10',
    age: 'young-adult',
    gender: 'male',
    tone: 'quiet, dry, deadpan',
    pace: 0.88,
    pause: 'pre-punchline',
    quirks: 'ends conversations with one brutal sentence',
    humor: 'deadpan',
    prompt: 'Quiet dry deadpan male voice, minimalist delivery that lands sharp closing zingers.',
    spatial: { x: 0.6, y: 0, z: 0.5 },
  },
  'sleeper.11': {
    id: 'sleeper.11',
    label: 'Sleeper 11',
    age: 'adult',
    gender: 'male',
    tone: 'drowsy, drawn-out vowels',
    pace: 0.72,
    pause: 'yawn-drift',
    quirks: 'might fall asleep mid-sentence',
    humor: 'absurd',
    prompt: 'Very sleepy drowsy male voice, dragged vowels, sounds about to fall asleep mid-sentence.',
    spatial: { x: 0.45, y: 0, z: -0.2 },
  },
  'kind.12': {
    id: 'kind.12',
    label: 'Kind Manager 12',
    age: 'middle-aged',
    gender: 'male',
    tone: 'warm, calm, reassuring',
    pace: 0.94,
    pause: 'gentle',
    quirks: 'genuinely wants to help the player',
    humor: 'author',
    prompt: 'Warm calm genuinely supportive male mentor voice, gentle steady pacing.',
    spatial: { x: 0.42, y: 0, z: -0.15 },
  },
  'elder.13': {
    id: 'elder.13',
    label: 'Elder 13',
    age: 'senior',
    gender: 'male',
    tone: 'older, warm, slightly gravelly',
    pace: 0.84,
    pause: 'reflective',
    quirks: 'experienced, light-hearted advice',
    humor: 'author',
    prompt: 'Warm wise older male voice, slight gravelly texture, gentle humorous advice.',
    spatial: { x: 0.45, y: 0, z: 0.05 },
  },
  'ideas.14': {
    id: 'ideas.14',
    label: 'Ideas Man 14',
    age: 'adult',
    gender: 'male',
    tone: 'fast, pitch-deck energy',
    pace: 1.24,
    pause: 'snappy',
    quirks: 'wants to monetize literally everything',
    humor: 'absurd',
    prompt: 'Fast glossy pitchman male voice, upbeat buzzword cadence trying to monetize everything.',
    spatial: { x: 0.4, y: 0, z: -0.15 },
  },
  'snake.15': {
    id: 'snake.15',
    label: 'Snake Boss 15',
    age: 'middle-aged',
    gender: 'male',
    tone: 'low, close-mic, stretched sibilants',
    pace: 0.86,
    pause: 'coiled',
    quirks: 'threatens politely with elongated s-sounds',
    humor: 'deadpan',
    prompt: 'Low intimate close-mic male voice with subtly stretched sibilant s-sounds, menacingly polite corporate snake.',
    spatial: { x: 0.12, y: 0.05, z: -0.02 },
  },
  ghost: {
    id: 'ghost',
    label: 'Ghost',
    age: 'young-adult',
    gender: 'female',
    tone: 'distant, breathy, airy',
    pace: 0.78,
    pause: 'haunting',
    quirks: 'shifts from far away to ear-close whisper',
    humor: 'absurd',
    prompt: 'Distant breathy ethereal female whisper, airy reverb tail shifting toward intimate ear-close whisper.',
    spatial: { x: 0.0, y: 0.25, z: 0.8 },
  },
  'voice.dark': {
    id: 'voice.dark',
    label: 'Voice in the Dark',
    age: 'ageless',
    gender: 'neutral',
    tone: 'neutral, cold, slow',
    pace: 0.76,
    pause: 'eerily-calm',
    quirks: 'occasionally answers what Stickman just said',
    humor: 'absurd',
    prompt: 'Calm gender-neutral cold slow voice emerging from darkness, eerily intimate and clear.',
    spatial: { x: -0.15, y: 0.1, z: 0.7 },
  },
  'family.3am': {
    id: 'family.3am',
    label: '3 AM Family',
    age: 'adult',
    gender: 'mixed',
    tone: 'groggy, just-woken-up',
    pace: 0.9,
    pause: 'sleepy-grumble',
    quirks: 'only speaks when woken up by noise',
    humor: 'author',
    prompt: 'Groggy half-asleep adult voice behind a bedroom door, annoyed and muffled.',
    spatial: { x: 0.0, y: 0.15, z: 1.0 },
  },
  dog: {
    id: 'dog',
    label: 'Dog',
    age: 'adult',
    gender: 'animal',
    tone: 'real dog vocals (CC0/synth)',
    pace: 1.0,
    pause: 'reactive',
    quirks: 'alert, curious, threatening, annoyed — Stickman translates/replies',
    humor: 'author',
    prompt: null, // Non-TTS: real CC0 samples + procedural audio fallback.
    spatial: { x: 0.7, y: -0.25, z: 0.2 },
  },
}

// Single source of truth mapping every legacy dialogue category to its speaker ID.
export const CATEGORY_SPEAKER = {
  // Chatter - Stickman
  moodComic: 'stickman', moodHorror: 'stickman', moodSad: 'stickman', moodOld: 'stickman', moodCalm: 'stickman',
  intro: 'stickman', introHard: 'stickman', introBoss: 'stickman', introDog: 'stickman',
  introPest: 'stickman', introGhost: 'stickman', introQuake: 'stickman', introLid: 'stickman',
  boss: 'stickman', bossBlock: 'stickman', pest: 'stickman', hard: 'stickman',
  drunk: 'stickman', drunkHeavy: 'stickman', dog: 'stickman',
  accurate: 'stickman', confused: 'stickman', leak: 'stickman', lowWater: 'stickman',
  hurry: 'stickman', drink: 'stickman', idle: 'stickman', mop: 'stickman', revive: 'stickman',
  selfHead: 'stickman', selfBody: 'stickman', selfLeg: 'stickman',
  dogAppear: 'stickman', dogBlock: 'stickman', dogLeave: 'stickman',
  pestBlock: 'stickman', quake: 'stickman', lid: 'stickman', ghost: 'stickman',
  tauntAim: 'stickman', tauntMiss: 'stickman', tauntShort: 'stickman', tauntFar: 'stickman', tauntSelf: 'stickman',
  // Boss / Visitor greetings & replies (Stickman)
  greetBoss: 'stickman', greetColleague: 'stickman', greetCaretaker: 'stickman',
  greetIdead: 'stickman', greetIt: 'stickman', greetSleeper: 'stickman',
  greetKind: 'stickman', greetElder: 'stickman', greetIdeas: 'stickman',
  greetDevs: 'stickman', greetFlat: 'stickman', greetSnake: 'stickman',
  visitReply: 'stickman', ideadReply: 'stickman', kindReply: 'stickman',
  elderReply: 'stickman', ideasReply: 'stickman', devsReply: 'stickman',
  flatReply: 'stickman', gossipReply: 'stickman', snakeReply: 'stickman',
  // Bosses & Visitors
  bossAsk: 'boss.0', visitBossAsk: 'boss.0', visitBye: 'boss.0', bossFinal: 'boss.0',
  curlyAsk: 'boss.2', curlyBye: 'boss.2',
  visitColleagueAsk: 'colleague.4',
  ideadAsk: 'idead.6', ideadBye: 'idead.6', ideadFamily: 'idead.6',
  itSet: 'it.7',
  devsAsk: 'dev.8', devsMeet: 'dev.9',
  flatLeader: 'boss.2', flatColleague: 'colleague.4',
  plotAsk: 'boss.2', plotYes: 'colleague.4', plotNo: 'colleague.4', plotCalm: 'boss.2', plotOT: 'boss.2',
  sleeperAsk: 'sleeper.11',
  kindAsk: 'kind.12', kindBye: 'kind.12',
  elderAsk: 'elder.13', elderBye: 'elder.13',
  ideasAsk: 'ideas.14', ideasBye: 'ideas.14',
  // Office gossip & Snake
  gossipPlain: 'dev.8', gossipTold: 'dev.10', gossipFlatter: 'colleague.4',
  gossipWait: 'dev.9', gossipSnake: 'dev.8',
  snakeAsk: 'snake.15', snakeBye: 'snake.15',
}

export const speakerOfRole = (person) => {
  if (person === 15) return 'snake.15'
  if (person === 14) return 'ideas.14'
  if (person === 13) return 'elder.13'
  if (person === 12) return 'kind.12'
  if (person === 11) return 'sleeper.11'
  if (person === 10) return 'dev.10'
  if (person === 9) return 'dev.9'
  if (person === 8) return 'dev.8'
  if (person === 7) return 'it.7'
  if (person === 6) return 'idead.6'
  if (person === 5) return 'caretaker.5'
  if (person === 4) return 'colleague.4'
  if (person >= 0 && person <= 3) return 'boss.' + person
  return 'boss.0'
}

export function speakerForCategory(category, context = {}) {
  if (context.person !== undefined && /^(bossAsk|visitBossAsk|visitBye|visitColleagueAsk|curlyAsk|curlyBye|ideadAsk|ideadBye|ideadFamily|itSet|sleeperAsk|kindAsk|kindBye|elderAsk|elderBye|ideasAsk|ideasBye|snakeAsk|snakeBye)$/.test(category)) {
    return speakerOfRole(context.person)
  }
  if (context.speaker && VOICE_CAST[context.speaker]) return context.speaker
  return CATEGORY_SPEAKER[category] || 'stickman'
}

export function voiceIdOf(speaker, emotion = 'normal') {
  const profile = VOICE_CAST[speaker] || VOICE_CAST.stickman
  if (profile.variants?.[emotion]) return speaker + '.' + emotion
  return speaker
}

export function emotionForCategory(category) {
  if (/self(Head|Body|Leg)|tauntSelf/.test(category)) return 'hurt'
  if (/hurry/.test(category)) return 'hurry'
  if (/lowWater/.test(category)) return 'lowWater'
  if (/accurate/.test(category)) return 'accurate'
  if (/confused|taunt(Miss|Short|Far|Aim)|leak/.test(category)) return 'miss'
  if (/^greet(Boss|It|Idead|Snake)/.test(category)) return 'bossMeet'
  if (/gossipReply|snakeReply|visitReply/.test(category)) return 'bossGone'
  if (/dog/.test(category)) return 'dog'
  if (/drunkHeavy/.test(category)) return 'drunkHeavy'
  if (/drunk/.test(category)) return 'drunkLight'
  if (/horror|ghost|moodHorror/i.test(category)) return 'horror'
  if (/mop/.test(category)) return 'mop'
  if (/loss|fail|sad|moodSad/i.test(category)) return 'selfDeprecate'
  return 'normal'
}
