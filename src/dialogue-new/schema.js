// Schema builder for the 18-page / 450-line new dialogue library (EN, ES, ZH).
import { voiceIdOf } from '../voice-profiles.js'

export const TOPICS = [
  { id: 'stickman', file: '01-stickman', title: 'Stickman, Aiming & Self-Hits' },
  { id: 'boss', file: '02-boss', title: 'Bosses, Deadlines & Corporate' },
  { id: 'colleagues', file: '03-colleagues', title: 'Colleagues, IT, Gossip & Snake' },
  { id: 'world', file: '04-world', title: 'Dog, Obstacles, Weather & Drunk' },
  { id: 'horror', file: '05-horror', title: 'Horror, Whispers & Reactions' },
  { id: 'results', file: '06-results', title: 'Wins, Losses, Revives & Self-Deprecation' },
]

// Compact tuple -> full canonical line metadata object.
// tuple: [speaker, event, emotion, humor, intensity, region, idea, text, replyTo?, slang?]
export function expandTopic(lang, topic, rows) {
  return rows.map(([speaker, event, emotion, humor, intensity, region, idea, text, replyTo = null, slang = false], i) => {
    const num = String(i + 1).padStart(3, '0')
    const id = `new.${lang}.${topic}.${num}`
    return {
      id,
      lang,
      topic,
      region,
      speaker,
      event,
      emotion,
      humor,
      intensity,
      idea,
      text,
      replyTo: typeof replyTo === 'number' ? `new.${lang}.${topic}.${String(replyTo).padStart(3, '0')}` : replyTo,
      voice: voiceIdOf(speaker, emotion),
      slang: !!slang,
      reviewed: !slang, // Regional slang variants flagged for native-speaker review.
    }
  })
}
