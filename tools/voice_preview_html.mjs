// Build self-contained docs/voice-preview.html with all rendered preview MP3s embedded as base64.
// Works directly via file://, preview panes, browsers, and phones with zero server required.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const cfg = JSON.parse(readFileSync('tools/voice_config.json', 'utf8'))
const names = { stickman: 'Stickman', 'boss.0': 'Boss 0', 'it.7': 'IT Man 7', 'snake.15': 'Snake Boss 15', ghost: 'Ghost' }
const data = {}
let count = 0

for (const [lang, items] of Object.entries(cfg.previewSamples)) {
  data[lang] = []
  for (const [sp, text] of Object.entries(items)) {
    const p = `art/voices/preview/${lang}/${sp}.mp3`
    if (!existsSync(p)) continue
    const b64 = readFileSync(p).toString('base64')
    data[lang].push({ sp, name: names[sp] || sp, text, src: 'data:audio/mpeg;base64,' + b64 })
    count++
  }
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PipiShot — Phase 02 Voice Preview (VoxCPM2)</title>
<style>
  :root { color-scheme: dark; --bg: #0c131a; --card: #13202c; --line: #23384a; --fg: #edf6fa; --muted: #90adc0; --acc: #ffd45c; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 20px; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: var(--bg); color: var(--fg); }
  h1 { margin: 0 0 6px; font-size: 20px; }
  p.sub { margin: 0 0 18px; color: var(--muted); font-size: 13px; }
  .lang { margin-bottom: 22px; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
  .lang-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
  .lang h2 { margin: 0; font-size: 15px; color: var(--acc); text-transform: uppercase; letter-spacing: 0.05em; }
  .lang button { font: inherit; font-size: 12px; font-weight: 700; color: #0c131a; background: var(--acc); border: 0; border-radius: 8px; padding: 6px 12px; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
  .clip { background: #0d161f; border: 1px solid var(--line); border-radius: 10px; padding: 10px; }
  .clip.playing { border-color: var(--acc); }
  .clip b { font-size: 13px; display: block; margin-bottom: 4px; }
  .clip p { margin: 0 0 8px; font-size: 12.5px; color: var(--muted); min-height: 32px; }
  audio { width: 100%; height: 34px; }
  .err { color: #ff8e8e; font-size: 11px; margin-top: 4px; }
</style>
</head>
<body>
  <h1>PipiShot — Phase 02 VoxCPM2 Voice Preview</h1>
  <p class="sub">${count} clip nhúng sẵn trực tiếp trong file HTML (mở file:// hoặc offline đều nghe được ngay) · openbmb/VoxCPM2 · Mono 24 kHz 64 kbps MP3 · −18 LUFS / −1 dBTP</p>
  <div id="root"></div>
<script>
const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};
const root = document.getElementById('root');
for (const [lang, items] of Object.entries(DATA)) {
  const sec = document.createElement('section');
  sec.className = 'lang';
  sec.innerHTML = '<div class="lang-head"><h2>' + lang.toUpperCase() + '</h2><button type="button" data-play-lang="' + lang + '">Play all ' + lang.toUpperCase() + '</button></div><div class="grid">' +
    items.map(it =>
      '<div class="clip"><b>' + it.name + ' (' + it.sp + ')</b><p>' + it.text + '</p>' +
      '<audio controls preload="auto" data-lang="' + lang + '" src="' + it.src + '"></audio><div class="err"></div></div>'
    ).join('') + '</div>';
  root.appendChild(sec);
}
document.addEventListener('error', e => {
  if (e.target.tagName === 'AUDIO') {
    const err = e.target.parentNode.querySelector('.err');
    if (err) err.textContent = 'Audio load error';
  }
}, true);
document.addEventListener('play', e => {
  if (e.target.tagName !== 'AUDIO') return;
  document.querySelectorAll('audio').forEach(a => { if (a !== e.target) a.pause(); });
  document.querySelectorAll('.clip').forEach(c => c.classList.remove('playing'));
  e.target.closest('.clip')?.classList.add('playing');
}, true);
document.addEventListener('ended', e => {
  if (e.target.tagName === 'AUDIO') e.target.closest('.clip')?.classList.remove('playing');
}, true);
root.addEventListener('click', e => {
  const lang = e.target.dataset.playLang;
  if (!lang) return;
  const list = [...document.querySelectorAll('audio[data-lang="' + lang + '"]')];
  let i = 0;
  const next = () => {
    if (i >= list.length) return;
    const a = list[i++];
    a.currentTime = 0;
    a.onended = () => { a.onended = null; next(); };
    a.play().catch(err => {
      const box = a.parentNode.querySelector('.err');
      if (box) box.textContent = String(err);
    });
  };
  next();
});
</script>
</body>
</html>
`

writeFileSync('docs/voice-preview.html', html)
console.log(`Wrote self-contained docs/voice-preview.html: ${count} clips, ${Math.round(Buffer.byteLength(html) / 1024)} KB`)
