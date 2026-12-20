import { TANK } from './physics.js'
import { icon, starsRow } from './icons.js'
import { rank, total, characterLevel, allEvolutions, characterDrink } from './ranking.js'
import { toiletName } from './toilets.js'
import { LANGS, LANG_NAMES, t, weatherMeta, formatNumber, roomName, materialName } from './i18n.js'

const button = (action, contents, style = '') =>
  '<button class="stepped ' + style + '" data-action="' + action + '">' + contents + '</button>'
const closeBtn = (lang) =>
  '<button class="stepped tool" data-action="resume" aria-label="' +
  t(lang, 'close') +
  '">' +
  icon('close') +
  '</button>'
const retryBtn = (lang, used) =>
  '<button class="stepped retry" data-action="retry"' +
  (used ? ' disabled' : '') +
  '>' +
  icon('again') +
  '<span class="lbl">' +
  t(lang, used ? 'retryUsed' : 'retryStage') +
  (used ? '' : '<small>' + t(lang, 'retryCost') + '</small>') +
  '</span></button>'
const title = (str) => '<h2 id="dialog-title">' + str + '</h2>'
const backBtn = (lang) => button('resume', t(lang, 'back'), 'big')

const toggle = (action, label, on, iconName = '') =>
  '<div class="set-row"><span class="set-label">' +
  (iconName ? icon(iconName) : '') +
  label +
  '</span><button type="button" class="switch" role="switch" aria-checked="' +
  on +
  '" aria-label="' +
  label +
  '" data-action="' +
  action +
  '"><span class="knob"></span></button></div>'
const cell = (key, value, wide = false) =>
  '<div class="kv' +
  (wide ? ' wide' : '') +
  '"><dt>' +
  key +
  '</dt><dd>' +
  value +
  '</dd></div>'

export function pauseMenu(game, hapticsOn = true, lang = game.lang || 'en', data = null, soundOn = true, confirmNew = false) {
  const goals = game.level.goals.join('%, ') + '%'
  const wMeta = weatherMeta(game.level.weather || 'calm', lang)
  const drink = game.drinkInfo || characterDrink(game.rankPoints || 0, lang)
  const runScore = data?.run?.score || 0
  const streak = data?.run?.streak || 0
  const bankNote = game.level.bumpers?.length
    ? '<p class="env-note">' + t(lang, 'bankNote') + '</p>'
    : ''
  const info =
    '<dl class="menu-info" aria-label="' +
    t(lang, 'endlessMode') +
    '">' +
    cell(t(lang, 'score'), '<strong>' + formatNumber(runScore, lang) + '</strong>') +
    cell(t(lang, 'streak'), '<strong>×' + streak + '</strong>') +
    cell(
      t(lang, 'charTitle'),
      t(lang, 'charLevel', { n: game.evolution.level }) + ' · ' + game.evolution.name,
    ) +
    cell(t(lang, 'roomLabel'), game.level.name) +
    cell(
      t(lang, 'weatherLabel'),
      icon(wMeta.icon) + wMeta.label + '<small>' + wMeta.effect + '</small>',
    ) +
    cell(
      t(lang, 'toiletLabel'),
      toiletName(game.toilet, lang) + '<small>' + materialName(game.toilet, lang) + '</small>',
    ) +
    cell(
      t(lang, 'drinkBuff'),
      '<span style="color:' + drink.accent + '">' + drink.name + '</span><small>' + drink.effect + '</small>',
      true,
    ) +
    '</dl>'
  const langSwitch =
    '<div class="set-row lang-set"><span class="set-label">' +
    t(lang, 'language') +
    '</span><div class="seg" role="group" aria-label="' +
    t(lang, 'language') +
    '">' +
    LANGS.map(
      (code) =>
        '<button type="button" data-action="lang:' +
        code +
        '" lang="' +
        code +
        '" aria-pressed="' +
        (code === lang) +
        '">' +
        LANG_NAMES[code] +
        '</button>',
    ).join('') +
    '</div></div>'
  return (
    '<div class="menu-col">' +
    '<div class="menu-head">' +
    title(t(lang, 'menu')) +
    closeBtn(lang) +
    '</div>' +
    button('resume', t(lang, 'resume'), 'big') +
    '<div class="menu-actions">' +
    (game.ended ? '' : retryBtn(lang, !!data?.run?.retried)) +
    '<button class="stepped newrun' +
    (confirmNew ? ' confirm' : '') +
    '" data-action="newrun">' +
    (confirmNew
      ? '<span class="lbl">' + t(lang, 'newRunConfirm') + '</span>'
      : '<span class="lbl">' + t(lang, 'newRun') + '</span>') +
    '</button></div>' +
    '<section class="menu-settings" aria-label="' +
    t(lang, 'settings') +
    '">' +
    langSwitch +
    toggle('sound', t(lang, 'sound'), soundOn, soundOn ? 'sound' : 'mute') +
    toggle('haptics', t(lang, 'haptics'), hapticsOn, 'vibrate') +
    '</section></div><div class="menu-col">' +
    info +
    '<details class="howto"><summary>' +
    t(lang, 'howToPlay') +
    '</summary>' +
    bankNote +
    '<p>' +
    t(lang, 'pauseControls') +
    '</p><p>' +
    t(lang, 'pauseGoals', { goals, acc: game.accuracy }) +
    '</p><p class="env-note">' +
    t(lang, 'itemsCarryNote') +
    '</p></details>' +
    button('ranking', icon('trophy') + t(lang, 'ranking'), 'menu-rank') +
    '</div>'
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
        '<br><small class="evo-drink" style="color:' +
        e.drink.accent +
        '">' +
        e.drink.name +
        ' · ' +
        e.drink.effect +
        '</small></span><small>' +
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
      const where = run.room !== null && run.room !== undefined ? roomName(run.room, lang) : '—'
      return (
        '<tr><td>' +
        (place + 1) +
        '</td><td>' +
        where +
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
    '<div class="stats run-summary"><span>' +
    t(lang, 'bestScore') +
    '<strong>' +
    formatNumber(data.bestScore || 0, lang) +
    '</strong></span><span>' +
    t(lang, 'streak') +
    '<strong>×' +
    (data.bestStreak || 0) +
    '</strong></span></div>' +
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
  const summary = won ? t(lang, 'sum' + game.rating) : t(lang, 'runOver')
  const quote = game.endQuote ? '<p class="quote">“' + game.endQuote + '”</p>' : ''
  const bankStat = game.bankHits
    ? '<p class="bank-note">' + t(lang, 'bankStat', { n: game.bankHits }) + '</p>'
    : ''
  const evoBanner =
    won && score?.evolved
      ? '<p class="evo-banner">' +
        t(lang, 'charEvolved', { n: score.evolution.level, name: score.evolution.name }) +
        '</p>'
      : ''
  const giftBanner =
    won && score?.gift
      ? '<p class="gift-banner">' +
        (score.gift.type === 'drink'
          ? t(lang, 'bonusDrink', { name: score.gift.name })
          : t(lang, 'bonusSupport')) +
        '</p>'
      : ''
  const text = won
    ? evoBanner +
      giftBanner +
      '<p><strong>' +
      t(lang, 'roundPts', { n: formatNumber(score.points, lang) }) +
      '</strong> · ' +
      t(lang, 'seconds', { n: formatNumber(score.time, lang) }) +
      '<br><small>' +
      t(lang, 'carryItems', { drinks: score.bottles, supports: score.supports }) +
      '</small></p>' +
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
  const statsHtml = won
    ? '<div class="stats"><span>' +
      t(lang, 'totalRunPts') +
      '<strong>' +
      formatNumber(score.runScore, lang) +
      '</strong></span><span>' +
      t(lang, 'streak') +
      '<strong>×' +
      score.streak +
      '</strong></span><span>' +
      t(lang, 'colHit') +
      '<strong>' +
      game.accuracy +
      '%</strong></span></div>'
    : '<div class="stats"><span>' +
      t(lang, 'score') +
      '<strong>' +
      formatNumber(data.run?.score || 0, lang) +
      '</strong></span><span>' +
      t(lang, 'bestScore') +
      '<strong>' +
      formatNumber(data.bestScore || 0, lang) +
      '</strong></span><span>' +
      t(lang, 'streak') +
      '<strong>×' +
      (data.run?.streak || 0) +
      '</strong></span></div>'
  return (
    title(summary) +
    quote +
    '<div class="stars" role="img" aria-label="' +
    game.rating +
    '">' +
    starsRow(game.rating) +
    '</div>' +
    statsHtml +
    text +
    (won
      ? button('next', t(lang, 'nextChallenge'), 'big') +
        '<div class="secondary">' +
        button('ranking', t(lang, 'ranking')) +
        button('newrun', t(lang, 'newRun')) +
        '</div>'
      : button('newrun', t(lang, 'newRun'), 'big') +
        '<div class="secondary">' +
        button('ranking', t(lang, 'ranking')) +
        '</div>')
  )
}
