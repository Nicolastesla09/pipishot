import { levelAt } from './levels.js'
import { TANK } from './physics.js'
import { BOOST } from './game.js'
import { icon, starsRow } from './icons.js'
import { rank, total, characterLevel, allEvolutions } from './ranking.js'
import { toiletName } from './toilets.js'
import { LANGS, t, weatherMeta, formatNumber } from './i18n.js'

const twoDigits = (n) => String(n).padStart(2, '0')
const button = (action, contents, style = '') =>
  '<button class="stepped ' + style + '" data-action="' + action + '">' + contents + '</button>'
const closeBtn = (lang) =>
  '<button class="stepped tool" data-action="resume" aria-label="' +
  t(lang, 'close') +
  '">' +
  icon('close') +
  '</button>'
const title = (str) => '<h2 id="dialog-title">' + str + '</h2>'
const backBtn = (lang) => button('resume', t(lang, 'back'), 'big')
const auxBtns = (lang) =>
  '<div class="secondary">' +
  button('reset', t(lang, 'retry')) +
  button('select', t(lang, 'selectStage')) +
  '</div>'

export function pauseMenu(game, hapticsOn = true, lang = game.lang || 'en') {
  const goals = game.level.goals.join('%, ') + '%'
  const wMeta = weatherMeta(game.level.weather || 'calm', lang)
  const bankNote = game.level.bumpers?.length
    ? '<p class="env-note">' + t(lang, 'bankNote') + '</p>'
    : ''
  const envInfo =
    '<div class="env-meta">' +
    '<span class="weather-tag evo-badge">' +
    t(lang, 'charTitle') +
    ': <strong>' +
    t(lang, 'charLevel', { n: game.evolution.level }) +
    ' · ' +
    game.evolution.name +
    '</strong></span>' +
    '<span class="weather-tag">' +
    icon(wMeta.icon) +
    wMeta.label +
    ' · ' +
    wMeta.effect +
    '</span>' +
    '<span class="weather-tag">' +
    t(lang, 'toiletLabel') +
    ': <strong>' +
    toiletName(game.toilet, lang) +
    '</strong></span>' +
    '</div>'
  const langRow =
    '<div class="lang-row" role="group" aria-label="' +
    t(lang, 'language') +
    '">' +
    LANGS.map((code) =>
      button(
        'lang:' + code,
        code.toUpperCase(),
        code === lang ? 'lang-active' : '',
      ),
    ).join('') +
    '</div>'
  return (
    closeBtn(lang) +
    title(t(lang, 'pause')) +
    '<p><strong>' +
    t(lang, 'stage') +
    ' ' +
    twoDigits(game.index + 1) +
    ' · ' +
    game.level.name +
    '</strong></p>' +
    envInfo +
    bankNote +
    '<p>' +
    t(lang, 'pauseControls') +
    '</p>' +
    '<p>' +
    t(lang, 'pauseGoals', { boost: BOOST, goals, acc: game.accuracy }) +
    '</p>' +
    langRow +
    '<div class="secondary">' +
    button(
      'haptics',
      icon('vibrate') + ' ' + t(lang, 'haptics') + ': ' + t(lang, hapticsOn ? 'on' : 'off'),
      hapticsOn ? '' : 'muted',
    ) +
    '</div>' +
    button('resume', t(lang, 'resume'), 'big') +
    auxBtns(lang)
  )
}

export const PAGE_SIZE = 10
export function selectMenu(data, game, page, lang = game.lang || 'en') {
  const { best } = data
  const start = page * PAGE_SIZE
  const unlockedCount = best.length + 1
  let grid = ''
  for (let i = start; i < Math.min(start + PAGE_SIZE, unlockedCount); i++) {
    const current = i === game.index ? 'aria-current="true"' : ''
    const name = levelAt(i, data.seed || game.seed || 0, lang).name
    grid +=
      '<button class="stepped" data-action="' +
      i +
      '" aria-label="' +
      t(lang, 'stageAria', { n: i + 1, name, stars: best[i] || 0 }) +
      '" ' +
      current +
      '>' +
      twoDigits(i + 1) +
      '<span class="stars">' +
      starsRow(best[i] || 0) +
      '</span></button>'
  }
  const nav =
    (page > 0 ? button('previous', t(lang, 'prev')) : '') +
    (start + PAGE_SIZE < unlockedCount ? button('more', t(lang, 'nextPage')) : '')
  return (
    closeBtn(lang) +
    title(t(lang, 'selectStage')) +
    '<div class="picker">' +
    grid +
    '</div>' +
    (nav ? '<div class="secondary">' + nav + '</div>' : '') +
    '<p>' +
    t(lang, 'playing', { stage: t(lang, 'stage'), n: game.index + 1, name: game.level.name }) +
    '<br>' +
    t(lang, 'starsEarned', { n: best.reduce((a, b) => a + b, 0) }) +
    '</p>' +
    backBtn(lang)
  )
}

export function ranking(data, canSave, lang = 'en') {
  const pts = total(data)
  const r = rank(pts, lang)
  const evo = characterLevel(pts, lang)
  const ladder = allEvolutions(lang)
    .map((e) => {
      const cls = e.level === evo.level ? 'current' : e.level < evo.level ? 'unlocked' : 'locked'
      const tag = e.id === 'prehistoric' ? ' <em class="apex">' + t(lang, 'strongestBadge') + '</em>' : ''
      return (
        '<li class="' +
        cls +
        '"><span><strong>' +
        t(lang, 'charLevel', { n: e.level }) +
        '</strong> · ' +
        e.name +
        tag +
        '</span><small>' +
        formatNumber(e.min, lang) +
        '</small></li>'
      )
    })
    .join('')
  const top = data.records
    .map((run, i) => ({ ...run, i }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 5)
  const rows = top
    .map((run, place) => {
      const percent = run.hits ? Math.floor((run.hits * 100) / TANK) + '%' : t(lang, 'legacy')
      return (
        '<tr><td>' +
        (place + 1) +
        '</td><td>' +
        twoDigits(run.i + 1) +
        '</td><td>' +
        percent +
        '</td><td>' +
        formatNumber(run.points, lang) +
        '</td></tr>'
      )
    })
    .join('')
  return (
    closeBtn(lang) +
    title(t(lang, 'ranking')) +
    '<div class="badge">' +
    icon('trophy') +
    r.name +
    ' · ' +
    t(lang, 'points', { n: formatNumber(r.points, lang) }) +
    '</div>' +
    '<div class="rank-bar"><div style="width:' +
    100 * r.progress +
    '%"></div></div>' +
    (r.next
      ? '<p>' + t(lang, 'toNextRank', { n: formatNumber(r.next[0] - r.points, lang), name: r.next[1] }) + '</p>'
      : '') +
    '<div class="evo-box"><div class="evo-head"><strong>' +
    t(lang, 'charLadder') +
    '</strong><span>' +
    (evo.next
      ? t(lang, 'charNext', { pts: formatNumber(evo.next.min, lang) })
      : t(lang, 'charMax')) +
    '</span></div><ul class="evo-list">' +
    ladder +
    '</ul></div>' +
    (top.length
      ? '<table><caption>' +
        t(lang, 'rankTableCaption') +
        '</caption><thead><tr><th>' +
        t(lang, 'colRank') +
        '</th><th>' +
        t(lang, 'colStage') +
        '</th><th>' +
        t(lang, 'colHit') +
        '</th><th>' +
        t(lang, 'colPts') +
        '</th></tr></thead><tbody>' +
        rows +
        '</tbody></table>'
      : '<p>' + t(lang, 'noRecords') + '</p>') +
    '<p>' +
    t(lang, 'rankHelp') +
    '</p>' +
    (canSave ? '' : '<p>' + t(lang, 'noSave') + '</p>') +
    backBtn(lang)
  )
}

function advice(g, lang) {
  const { far, short, wall } = g.misses
  if (g.selfHits >= Math.max(far, short, wall)) return t(lang, 'adviceSelf')
  if (wall >= Math.max(far, short)) return t(lang, 'adviceWall')
  if (far > short) return t(lang, 'adviceFar')
  return t(lang, 'adviceShort')
}

export function results(game, data, lang = game.lang || 'en') {
  const won = game.rating > 0,
    score = game.score
  const summary = t(lang, 'sum' + game.rating)
  const quote = game.endQuote ? '<p class="quote">“' + game.endQuote + '”</p>' : ''
  const bankStat = game.bankHits
    ? '<p class="bank-note">' + t(lang, 'bankStat', { n: game.bankHits }) + '</p>'
    : ''
  const evoBanner =
    won && score.evolved
      ? '<p class="evo-banner">' +
        t(lang, 'charEvolved', { n: score.evolution.level, name: score.evolution.name }) +
        '</p>'
      : ''
  const text = won
    ? evoBanner +
      '<p><strong>' +
      (score.gain ? t(lang, 'rankGain', { n: formatNumber(score.gain, lang) }) : t(lang, 'keptRecord')) +
      '</strong> · ' +
      t(lang, 'seconds', { n: formatNumber(score.time, lang) }) +
      '</p>' +
      bankStat +
      button(
        'ranking',
        icon('trophy') +
          t(lang, score.up ? 'rankUp' : 'rankStay', {
            name: score.updated.name,
            pts: formatNumber(score.updated.points, lang),
          }),
        'rank-link',
      )
    : '<p>' +
      t(lang, 'needGoal', { goal: game.level.goals[0], advice: advice(game, lang) }) +
      '</p>' +
      bankStat
  return (
    title(summary) +
    quote +
    '<div class="stars" role="img" aria-label="' +
    game.rating +
    '">' +
    starsRow(game.rating) +
    '</div>' +
    '<div class="stats"><span>' +
    t(lang, 'stage') +
    '<strong>' +
    twoDigits(game.index + 1) +
    '</strong></span><span>' +
    t(lang, 'colHit') +
    '<strong>' +
    game.accuracy +
    '%</strong></span>' +
    '<span>' +
    t(lang, 'statRecord') +
    '<strong>' +
    (data.best[game.index] || 0) +
    ' / 3</strong></span></div>' +
    text +
    (won
      ? button('next', t(lang, 'nextStage'), 'big') + auxBtns(lang)
      : button('reset', t(lang, 'retry'), 'big') +
        '<div class="secondary">' +
        button('select', t(lang, 'selectStage')) +
        button('ranking', t(lang, 'ranking')) +
        '</div>')
  )
}
