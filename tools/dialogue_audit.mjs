// Phase 01: Full inventory audit of all PipiShot dialogue sources, speakers, events, and coverage.
// Run: npm run dialogue:audit
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHATTER, SPEECH, VISIT } from '../src/character.js'
import { SCARE_LINES, REPLIES as SCARE_REPLIES } from '../src/scare-lines.js'
import { TRIAL_TEXT } from '../src/trial-i18n.js'
import { LANGS } from '../src/i18n.js'
import { CATEGORY_SPEAKER } from '../src/voice-profiles.js'

const OUT_DIR = 'docs'
mkdirSync(OUT_DIR, { recursive: true })

function countTable(tableMap, sourceName) {
  const byGroup = {}
  const byLang = Object.fromEntries(LANGS.map((l) => [l, 0]))
  const bySpeaker = {}
  let total = 0
  const groups = new Set()
  for (const lang of LANGS) {
    for (const k of Object.keys(tableMap[lang] || {})) groups.add(k)
  }
  for (const group of [...groups].sort()) {
    const speaker = CATEGORY_SPEAKER[group] || 'stickman'
    const counts = {}
    let groupSum = 0
    for (const lang of LANGS) {
      const list = tableMap[lang]?.[group]
      const n = Array.isArray(list) ? list.length : 0
      counts[lang] = n
      byLang[lang] += n
      groupSum += n
    }
    byGroup[group] = { source: sourceName, speaker, counts, total: groupSum }
    bySpeaker[speaker] = (bySpeaker[speaker] || 0) + groupSum
    total += groupSum
  }
  return { total, byLang, bySpeaker, groups: byGroup }
}

const chatterAudit = countTable(CHATTER, 'chatter')
const speechAudit = countTable(SPEECH, 'speech')
const visitAudit = countTable(VISIT, 'visit')

const scareCounts = {}
let scareTotal = 0
for (const lang of LANGS) {
  const n = (SCARE_LINES[lang] || []).length
  scareCounts[lang] = n
  scareTotal += n
}

const specialCounts = {}
let specialTotal = 0
for (const lang of LANGS) {
  const has = !!TRIAL_TEXT[lang]?.bossFinal
  specialCounts[lang] = has ? 1 : 0
  specialTotal += has ? 1 : 0
}

const allSpeakers = {}
for (const part of [chatterAudit, speechAudit, visitAudit]) {
  for (const [sp, n] of Object.entries(part.bySpeaker)) {
    allSpeakers[sp] = (allSpeakers[sp] || 0) + n
  }
}
allSpeakers['voice.dark'] = scareTotal
allSpeakers['boss.0'] = (allSpeakers['boss.0'] || 0) + specialTotal

const byLangTotal = Object.fromEntries(
  LANGS.map((l) => [l, chatterAudit.byLang[l] + speechAudit.byLang[l] + visitAudit.byLang[l] + scareCounts[l] + specialCounts[l]]),
)

const grandTotal = chatterAudit.total + speechAudit.total + visitAudit.total + scareTotal + specialTotal
const allGroups = {
  ...chatterAudit.groups,
  ...Object.fromEntries(Object.entries(speechAudit.groups).map(([k, v]) => ['speech.' + k, v])),
  ...Object.fromEntries(Object.entries(visitAudit.groups).map(([k, v]) => ['visit.' + k, v])),
  'scare.lines': { source: 'scare', speaker: 'voice.dark', counts: scareCounts, total: scareTotal, repliesCount: SCARE_REPLIES },
  'trial.bossFinal': { source: 'trial', speaker: 'boss.0', counts: specialCounts, total: specialTotal },
}

const unmapped = Object.keys({ ...CHATTER.en, ...VISIT.en }).filter((k) => !CATEGORY_SPEAKER[k])

const report = {
  generatedAt: new Date().toISOString(),
  languages: LANGS,
  totals: {
    baseCore: chatterAudit.total + speechAudit.total + visitAudit.total,
    chatter: chatterAudit.total,
    speech: speechAudit.total,
    visit: visitAudit.total,
    scareLines: scareTotal,
    specialLines: specialTotal,
    grandTotal,
    groupCount: Object.keys(allGroups).length,
    chatterGroupCount: Object.keys(chatterAudit.groups).length,
    speechGroupCount: Object.keys(speechAudit.groups).length,
    visitGroupCount: Object.keys(visitAudit.groups).length,
  },
  byLang: byLangTotal,
  bySpeaker: Object.fromEntries(Object.entries(allSpeakers).sort((a, b) => b[1] - a[1])),
  unmappedCategories: unmapped,
  groups: allGroups,
}

writeFileSync(join(OUT_DIR, 'voice-audit.json'), JSON.stringify(report, null, 2))

const md = [
  '# PipiShot — Dialogue & Voice Audit Report (Phase 01)',
  '',
  `Generated: \`${report.generatedAt}\``,
  '',
  '## Totals',
  '',
  '| Source | Groups | Total entries (6 langs) |',
  '|---|---:|---:|',
  `| \`CHATTER\` | ${report.totals.chatterGroupCount} | ${report.totals.chatter} |`,
  `| \`SPEECH\` | ${report.totals.speechGroupCount} | ${report.totals.speech} |`,
  `| \`VISIT\` (incl. \`OFFICE_LINES\`) | ${report.totals.visitGroupCount} | ${report.totals.visit} |`,
  `| \`SCARE_LINES\` (replies: ${SCARE_REPLIES}/lang) | 1 | ${report.totals.scareLines} |`,
  `| \`trial.bossFinal\` | 1 | ${report.totals.specialLines} |`,
  `| **Grand Total** | **${report.totals.groupCount}** | **${report.totals.grandTotal}** |`,
  '',
  '## Coverage by Language',
  '',
  '| Lang | Total Lines |',
  '|---|---:|',
  ...LANGS.map((l) => `| \`${l}\` | ${byLangTotal[l]} |`),
  '',
  '## Coverage by Speaker',
  '',
  '| Speaker | Lines (6 langs) |',
  '|---|---:|',
  ...Object.entries(report.bySpeaker).map(([sp, n]) => `| \`${sp}\` | ${n} |`),
  '',
  '## Unmapped Categories',
  '',
  unmapped.length ? unmapped.map((u) => `- \`${u}\``).join('\n') : '_None — every category is mapped to a speaker._',
  '',
  '## Notes & Special Timing Constraints',
  '',
  '- **IT Man (`it.7`)**: 4 lines separated by `|` emitted one by one with `IT_SILENCE = 1s`, `IT_STEP = 0.9s`.',
  '- **Group visits (`devs`, `flatter`)**: speaker IDs assigned per script beat (`by` index in `CASTS`).',
  '- **Win / Perfect speech**: `endSpeech()` may upgrade to `perfect` once airborne drops settle — audio must play only once on final verdict.',
  '- **Ghost / Voice in the dark (`scare-lines.js`)**: selected deterministically per scare `h.from`, must fire once per event, never per render frame.',
  '- **3 AM Silent Mode**: intentionally silent except when family wakes up; preserve intentional silence.',
  '- **Starter Coach**: `COACH_SECONDS` window suppresses low-priority chatter.',
  '- **Game physics/timers**: voice playback must never delay timers, boss block duration, or physics.',
  '',
  '## Groups Inventory',
  '',
  '| Group | Source | Speaker | ' + LANGS.join(' | ') + ' | Total |',
  '|---|---|---|' + LANGS.map(() => '---:').join('|') + '|---:|',
  ...Object.entries(allGroups).map(([k, g]) => `| \`${k}\` | ${g.source} | \`${g.speaker}\` | ${LANGS.map((l) => g.counts[l]).join(' | ')} | ${g.total} |`),
  '',
].join('\n')

writeFileSync(join(OUT_DIR, 'voice-audit.md'), md)
console.log(`Audit complete: ${report.totals.grandTotal} total lines across ${report.totals.groupCount} groups (${unmapped.length} unmapped).`)
console.log(`Wrote docs/voice-audit.json and docs/voice-audit.md`)
