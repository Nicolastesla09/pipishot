// Phase 03/06/07: VoiceCue schema + on-demand voice pack manifest & buffer cache.
// Never auto-downloads all 6 languages. Falls back cleanly to subtitles when audio is absent.
import { VOICE_CAST, emotionForCategory, speakerForCategory, voiceIdOf } from './voice-profiles.js'

export const VOICE_MANIFEST_URL = '/voices/manifest.json'
export const VOICE_PREFS_KEY = 'pipi-audio-prefs-1'

export function makeVoiceCue({
  id = '',
  lang = 'en',
  region = 'STD',
  speaker = 'stickman',
  emotion = 'normal',
  humor = 'author',
  text = '',
  at = 0,
  duration = 0,
  priority = 2,
  pos = null,
  replyTo = null,
} = {}) {
  const profile = VOICE_CAST[speaker] || VOICE_CAST.stickman
  return {
    id,
    lang,
    region,
    speaker,
    voice: voiceIdOf(speaker, emotion),
    emotion,
    humor,
    text,
    at,
    duration,
    priority,
    pos: pos || profile.spatial || { x: 0, y: 0, z: 0 },
    replyTo,
  }
}

export function cueForCategory(category, text, lang, opts = {}) {
  const speaker = speakerForCategory(category, opts)
  const emotion = opts.emotion || emotionForCategory(category)
  return makeVoiceCue({
    id: opts.id || `${lang}.${category}`,
    lang,
    region: opts.region || 'STD',
    speaker,
    emotion,
    humor: opts.humor || 'author',
    text,
    at: opts.at ?? 0,
    duration: opts.duration ?? 0,
    priority: opts.priority ?? 2,
    pos: opts.pos || null,
    replyTo: opts.replyTo || null,
  })
}

export function loadAudioPrefs(storage) {
  const def = { voice: 1.0, env: 0.75, sfx: 0.85 }
  try {
    const raw = JSON.parse((storage || globalThis.localStorage)?.getItem(VOICE_PREFS_KEY))
    if (!raw || typeof raw !== 'object') return def
    const unit = (v, fallback) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback)
    return { voice: unit(raw.voice, def.voice), env: unit(raw.env, def.env), sfx: unit(raw.sfx, def.sfx) }
  } catch {
    return def
  }
}

export function saveAudioPrefs(prefs, storage) {
  try {
    ;(storage || globalThis.localStorage)?.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs))
  } catch {}
}

// On-demand voice pack & AudioBuffer cache.
export class VoiceBank {
  constructor({ fetcher = (...a) => fetch(...a) } = {}) {
    this.fetcher = fetcher
    this.manifest = null
    this.manifestPromise = null
    this.buffers = new Map() // id -> AudioBuffer
    this.failed = new Set()
  }

  async loadManifest() {
    if (this.manifest) return this.manifest
    if (this.manifestPromise) return this.manifestPromise
    this.manifestPromise = Promise.resolve()
      .then(() => this.fetcher(VOICE_MANIFEST_URL, { cache: 'no-cache' }))
      .then((res) => (res && res.ok ? res.json() : null))
      .then((data) => {
        this.manifest = data?.entries ? data : { version: 1, languages: {}, entries: {} }
        return this.manifest
      })
      .catch(() => {
        this.manifest = { version: 1, languages: {}, entries: {} }
        return this.manifest
      })
    return this.manifestPromise
  }

  entryFor(id) {
    return this.manifest?.entries?.[id] || null
  }

  async getBuffer(id, ctx) {
    if (!id || !ctx || this.failed.has(id)) return null
    if (this.buffers.has(id)) return this.buffers.get(id)
    const manifest = await this.loadManifest()
    const entry = manifest.entries?.[id]
    if (!entry?.url) return null
    try {
      const res = await this.fetcher(entry.url)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.arrayBuffer()
      const buffer = await new Promise((done, fail) => ctx.decodeAudioData(data, done, fail)?.catch?.(fail))
      this.buffers.set(id, buffer)
      return buffer
    } catch {
      this.failed.add(id)
      return null
    }
  }

  // Explicit single-language offline download (never downloads all 6 languages at once).
  async preloadLanguage(lang, onProgress) {
    const manifest = await this.loadManifest()
    const prefix = '/' + lang + '/'
    const urls = Object.values(manifest.entries || {})
      .map((e) => e.url)
      .filter((u) => typeof u === 'string' && u.includes(prefix))
    let done = 0
    for (const url of urls) {
      try {
        await this.fetcher(url)
      } catch {}
      done++
      onProgress?.(done, urls.length)
    }
    return { lang, total: urls.length, done }
  }

  clear() {
    this.buffers.clear()
    this.failed.clear()
  }
}
