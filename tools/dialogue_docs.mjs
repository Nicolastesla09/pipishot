// Phase 04: Build 36 standalone Markdown pages, canonical dialogue-index.json,
// and self-contained offline HTML viewer (docs/dialogue-viewer.html) from one source of truth.
// Run: npm run dialogue:docs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHATTER, SPEECH, VISIT } from '../src/character.js'
import { SCARE_LINES, REPLIES as SCARE_REPLIES } from '../src/scare-lines.js'
import { TRIAL_TEXT } from '../src/trial-i18n.js'
import { LANGS } from '../src/i18n.js'
import { CATEGORY_SPEAKER, emotionForCategory, voiceIdOf } from '../src/voice-profiles.js'
import { ALL_NEW_LINES, NEW_BY_LANG, TOPICS } from '../src/dialogue-new/index.js'

const OUT_DOCS = 'docs'
const OUT_PAGES = join(OUT_DOCS, 'dialogue')
mkdirSync(OUT_PAGES, { recursive: true })

// Optional manifest lookup so viewer reflects real rendered audio status & duration.
const manifestPath = join('art', 'voices', 'manifest.json')
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).entries || {} : {}

const allLines = []
const legacy = []

function pushLegacy(table, source, lang) {
  for (const [group, list] of Object.entries(table[lang] || {})) {
    if (!Array.isArray(list)) continue
    const speaker = CATEGORY_SPEAKER[group] || 'stickman'
    const emotion = emotionForCategory(group)
    const voice = voiceIdOf(speaker, emotion)
    list.forEach((text, i) => {
      const id = `legacy.${lang}.${source}.${group}.${String(i + 1).padStart(3, '0')}`
      const audio = manifest[id] || null
      legacy.push({
        id,
        source: 'legacy',
        lang,
        topic: source,
        region: 'STD',
        speaker,
        event: group,
        emotion,
        humor: 'author',
        intensity: 1,
        idea: `${group}_${i + 1}`,
        text: String(text),
        replyTo: null,
        voice,
        slang: false,
        reviewed: lang === 'en',
        audio: audio ? { status: 'ready', url: audio.url, dur: audio.dur || null } : { status: 'pending', url: null, dur: null },
      })
    })
  }
}

for (const lang of LANGS) {
  pushLegacy(CHATTER, 'chatter', lang)
  pushLegacy(SPEECH, 'speech', lang)
  pushLegacy(VISIT, 'visit', lang)
  ;(SCARE_LINES[lang] || []).forEach((text, i) => {
    const id = `legacy.${lang}.scare.${String(i + 1).padStart(3, '0')}`
    const audio = manifest[id] || null
    legacy.push({
      id,
      source: 'legacy',
      lang,
      topic: 'horror',
      region: 'STD',
      speaker: 'voice.dark',
      event: i < SCARE_REPLIES ? 'scareReply' : 'scare',
      emotion: 'horror',
      humor: 'absurd',
      intensity: 3,
      idea: `scare_${i + 1}`,
      text,
      replyTo: null,
      voice: 'voice.dark',
      slang: false,
      reviewed: lang === 'en',
      audio: audio ? { status: 'ready', url: audio.url, dur: audio.dur || null } : { status: 'pending', url: null, dur: null },
    })
  })
  if (TRIAL_TEXT[lang]?.bossFinal) {
    const id = `legacy.${lang}.trial.bossFinal.001`
    const audio = manifest[id] || null
    legacy.push({
      id,
      source: 'legacy',
      lang,
      topic: 'boss',
      region: 'STD',
      speaker: 'boss.0',
      event: 'bossFinal',
      emotion: 'normal',
      humor: 'deadpan',
      intensity: 3,
      idea: 'boss_final',
      text: TRIAL_TEXT[lang].bossFinal,
      replyTo: null,
      voice: 'boss.0',
      slang: false,
      reviewed: lang === 'en',
      audio: audio ? { status: 'ready', url: audio.url, dur: audio.dur || null } : { status: 'pending', url: null, dur: null },
    })
  }
}

for (const row of ALL_NEW_LINES) {
  const audio = manifest[row.id] || null
  allLines.push({
    ...row,
    source: 'new',
    audio: audio ? { status: 'ready', url: audio.url, dur: audio.dur || null } : { status: 'pending', url: null, dur: null },
  })
}
allLines.push(...legacy)

// Write canonical JSON index (used by tools/voice_pipeline.py).
const indexObj = {
  generatedAt: new Date().toISOString(),
  languages: LANGS,
  totals: {
    all: allLines.length,
    new: ALL_NEW_LINES.length,
    legacy: legacy.length,
    pages: LANGS.length * TOPICS.length,
  },
  lines: allLines,
}
writeFileSync(join(OUT_DOCS, 'dialogue-index.json'), JSON.stringify(indexObj, null, 2))

// Generate 36 standalone Markdown pages (6 languages x 6 topics).
const mdCell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' / ')
let pageCount = 0
for (const lang of LANGS) {
  const langDir = join(OUT_PAGES, lang)
  mkdirSync(langDir, { recursive: true })
  const rows = NEW_BY_LANG[lang] || []
  for (const topic of TOPICS) {
    const items = rows.filter((r) => r.topic === topic.id)
    const lines = [
      `# ${topic.title} — \`${lang.toUpperCase()}\``,
      '',
      `Lines: **${items.length}** · Source: \`src/dialogue-new/${lang}.js\` · Topic: \`${topic.id}\``,
      '',
      '| ID | Speaker | Event | Emotion | Humor | Region | Slang | Reply To | Line |',
      '|---|---|---|---|---|---|---:|---|---|',
      ...items.map((r) =>
        `| \`${r.id}\` | \`${r.speaker}\` | \`${r.event}\` | \`${r.emotion}\` | \`${r.humor}\` | \`${r.region}\` | ${r.slang ? 'yes' : 'no'} | ${r.replyTo ? '`' + r.replyTo + '`' : '—'} | ${mdCell(r.text)} |`),
      '',
    ]
    writeFileSync(join(langDir, topic.file + '.md'), lines.join('\n'))
    pageCount++
  }
}

// Self-contained offline HTML viewer with instant search, filters, Web Speech preview, copy, reply threads, and print PDF support.
const viewerHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PipiShot — Dialogue &amp; Voice Library Viewer</title>
<style>
  :root { color-scheme: dark; --bg: #0c131a; --card: #131f2a; --line: #23384a; --fg: #edf6fa; --muted: #90adc0; --acc: #ffd45c; --ok: #6fe0ae; --warn: #ffb86b; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: var(--bg); color: var(--fg); line-height: 1.4; }
  header { position: sticky; top: 0; z-index: 10; padding: 12px 16px; background: #0e1821f2; border-bottom: 1px solid var(--line); backdrop-filter: blur(8px); }
  h1 { margin: 0 0 8px; font-size: 18px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; }
  h1 small { color: var(--muted); font-weight: 600; font-size: 13px; }
  .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(125px, 1fr)); gap: 8px; }
  input, select, button { font: inherit; font-size: 13px; color: var(--fg); background: #0b141c; border: 1px solid var(--line); border-radius: 8px; padding: 7px 9px; }
  input[type=search] { grid-column: span 2; }
  button { cursor: pointer; background: #193142; font-weight: 700; }
  button:hover { border-color: var(--acc); }
  .meta { margin-top: 8px; font-size: 12px; color: var(--muted); display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }
  main { padding: 12px 16px 40px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 8px 7px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { color: var(--acc); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; background: #101b25; position: sticky; top: 106px; }
  tr:hover td { background: #13212e; }
  .tag { display: inline-block; padding: 1px 6px; border-radius: 99px; font-size: 11px; border: 1px solid var(--line); color: var(--muted); }
  .tag.new { color: var(--ok); border-color: #2c6d52; }
  .tag.slang { color: var(--warn); border-color: #7c582b; }
  .tag.pending { color: #b9c9d4; }
  .tag.ready { color: var(--ok); }
  .id { font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: var(--muted); }
  .actions { display: flex; gap: 4px; flex-wrap: nowrap; }
  .actions button { padding: 3px 7px; font-size: 12px; }
  .reply-link { color: var(--acc); cursor: pointer; text-decoration: underline; font-size: 11px; }
  .pager { display: flex; gap: 8px; justify-content: center; margin-top: 14px; align-items: center; }
  @media print {
    header { position: static; background: #fff; color: #000; border: 0; }
    body, table, th, td { background: #fff !important; color: #000 !important; }
    .filters, .actions, .pager, #printBtn { display: none !important; }
    th { position: static; border-bottom: 2px solid #000; }
    td { border-bottom: 1px solid #ccc; }
  }
</style>
</head>
<body>
<header>
  <h1>PipiShot Dialogue &amp; Voice Library <small id="stats"></small></h1>
  <div class="filters">
    <input id="q" type="search" placeholder="Search text or ID...">
    <select id="fLang"><option value="">All languages</option></select>
    <select id="fSource"><option value="">All sources</option><option value="new">New (900)</option><option value="legacy">Legacy</option></select>
    <select id="fSpeaker"><option value="">All speakers</option></select>
    <select id="fRegion"><option value="">All regions</option></select>
    <select id="fEmotion"><option value="">All emotions</option></select>
    <select id="fHumor"><option value="">All humor</option></select>
    <select id="fEvent"><option value="">All events</option></select>
    <select id="fAudio"><option value="">All audio</option><option value="ready">Audio ready</option><option value="pending">Pending TTS</option></select>
    <button id="resetBtn" type="button">Reset</button>
    <button id="printBtn" type="button" onclick="window.print()">Print / PDF</button>
  </div>
  <div class="meta"><span id="count"></span><span>Offline local viewer · Speech button plays rendered MP3 or browser TTS fallback.</span></div>
</header>
<main>
  <table>
    <thead><tr><th>ID / Source</th><th>Lang / Region</th><th>Speaker / Voice</th><th>Event / Emotion / Humor</th><th>Line</th><th>Audio / Review</th><th>Actions</th></tr></thead>
    <tbody id="rows"></tbody>
  </table>
  <div class="pager"><button id="prev">Prev</button><span id="pageInfo"></span><button id="next">Next</button></div>
</main>
<script>
const DATA = ${JSON.stringify(allLines).replace(/</g, '\\u003c')};
const BY_ID = new Map(DATA.map(r => [r.id, r]));
const PAGE = 100;
let page = 0;
let filtered = DATA;
const $ = id => document.getElementById(id);
const uniq = k => [...new Set(DATA.map(r => r[k]).filter(Boolean))].sort();
function fillSelect(id, values) {
  const el = $(id);
  values.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = v; el.appendChild(o); });
}
fillSelect('fLang', uniq('lang'));
fillSelect('fSpeaker', uniq('speaker'));
fillSelect('fRegion', uniq('region'));
fillSelect('fEmotion', uniq('emotion'));
fillSelect('fHumor', uniq('humor'));
fillSelect('fEvent', uniq('event'));
$('stats').textContent = DATA.length + ' total · ' + DATA.filter(r => r.source === 'new').length + ' new · ' + DATA.filter(r => r.audio.status === 'ready').length + ' audio ready';

function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
const speechLang = { en: 'en-US', es: 'es-ES', zh: 'zh-CN', ja: 'ja-JP', pt: 'pt-BR', id: 'id-ID' };

function speak(row) {
  if (row.audio?.url) {
    new Audio('..' + row.audio.url).play().catch(() => {});
    return;
  }
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(row.text);
    u.lang = speechLang[row.lang] || 'en-US';
    speechSynthesis.speak(u);
  }
}

function apply() {
  const q = $('q').value.trim().toLowerCase();
  const lang = $('fLang').value, src = $('fSource').value, sp = $('fSpeaker').value, reg = $('fRegion').value,
        emo = $('fEmotion').value, hum = $('fHumor').value, ev = $('fEvent').value, aud = $('fAudio').value;
  filtered = DATA.filter(r =>
    (!lang || r.lang === lang) &&
    (!src || r.source === src) &&
    (!sp || r.speaker === sp) &&
    (!reg || r.region === reg) &&
    (!emo || r.emotion === emo) &&
    (!hum || r.humor === hum) &&
    (!ev || r.event === ev) &&
    (!aud || r.audio.status === aud) &&
    (!q || r.id.toLowerCase().includes(q) || r.text.toLowerCase().includes(q) || r.idea.toLowerCase().includes(q))
  );
  page = 0;
  render();
}

function render() {
  const start = page * PAGE;
  const slice = filtered.slice(start, start + PAGE);
  $('count').textContent = 'Showing ' + (filtered.length ? start + 1 : 0) + '–' + Math.min(filtered.length, start + PAGE) + ' of ' + filtered.length;
  $('pageInfo').textContent = 'Page ' + (page + 1) + ' / ' + Math.max(1, Math.ceil(filtered.length / PAGE));
  $('prev').disabled = page === 0;
  $('next').disabled = start + PAGE >= filtered.length;
  $('rows').innerHTML = slice.map(r => {
    const parent = r.replyTo ? BY_ID.get(r.replyTo) : null;
    const replyHtml = parent ? '<br><span class="reply-link" data-jump="' + esc(parent.id) + '">↳ reply to: ' + esc(parent.text) + '</span>' : '';
    return '<tr>' +
      '<td><div class="id">' + esc(r.id) + '</div><span class="tag ' + (r.source === 'new' ? 'new' : '') + '">' + esc(r.source) + '</span></td>' +
      '<td><b>' + esc(r.lang.toUpperCase()) + '</b> · ' + esc(r.region) + (r.slang ? ' <span class="tag slang">slang</span>' : '') + '</td>' +
      '<td><b>' + esc(r.speaker) + '</b><div class="id">' + esc(r.voice) + '</div></td>' +
      '<td>' + esc(r.event) + '<div class="id">' + esc(r.emotion) + ' · ' + esc(r.humor) + '</div></td>' +
      '<td>' + esc(r.text) + replyHtml + '</td>' +
      '<td><span class="tag ' + esc(r.audio.status) + '">' + esc(r.audio.status) + (r.audio.dur ? ' ' + r.audio.dur + 's' : '') + '</span><div class="id">' + (r.reviewed ? 'reviewed' : 'needs review') + '</div></td>' +
      '<td><div class="actions"><button type="button" data-play="' + esc(r.id) + '">Listen</button><button type="button" data-copy="' + esc(r.id) + '">Copy</button></div></td>' +
    '</tr>';
  }).join('');
}

$('rows').addEventListener('click', e => {
  const playId = e.target.dataset.play;
  const copyId = e.target.dataset.copy;
  const jumpId = e.target.dataset.jump;
  if (playId) speak(BY_ID.get(playId));
  if (copyId) navigator.clipboard?.writeText(BY_ID.get(copyId).text);
  if (jumpId) { $('q').value = jumpId; apply(); }
});
for (const id of ['q','fLang','fSource','fSpeaker','fRegion','fEmotion','fHumor','fEvent','fAudio']) {
  $(id).addEventListener(id === 'q' ? 'input' : 'change', apply);
}
$('resetBtn').addEventListener('click', () => {
  for (const id of ['q','fLang','fSource','fSpeaker','fRegion','fEmotion','fHumor','fEvent','fAudio']) $(id).value = '';
  apply();
});
$('prev').addEventListener('click', () => { if (page > 0) { page--; render(); } });
$('next').addEventListener('click', () => { if ((page + 1) * PAGE < filtered.length) { page++; render(); } });
apply();
</script>
</body>
</html>
`
writeFileSync(join(OUT_DOCS, 'dialogue-viewer.html'), viewerHtml)

console.log(`Dialogue docs complete: ${pageCount} Markdown pages, ${ALL_NEW_LINES.length} new lines, ${legacy.length} legacy lines (${allLines.length} total).`)
console.log('Wrote docs/dialogue/<lang>/<topic>.md, docs/dialogue-index.json, and docs/dialogue-viewer.html')
