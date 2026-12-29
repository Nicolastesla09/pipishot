import { API, newPid, validPid, cleanName } from './world.js'
import { trialOf, isTrialVersion } from './trial.js'
import { trialName } from './modes.js'
import { stageImage } from './challenge-scenes.js'
import { duo } from './duo-i18n.js'
import { rt } from './replay-i18n.js'
import { t, formatNumber, LOCALE } from './i18n.js'
import { icon } from './icons.js'
import { button, title, closeBtn } from './dialogs.js'

const prefix = 'pipishot-party-'
function load(key) {
  try { return JSON.parse(localStorage.getItem(prefix + key)) } catch { return null }
}
function save(key, data) {
  try { localStorage.setItem(prefix + key, JSON.stringify(data)) } catch {}
}
export const lastParty = () => {
  const last = load('last')
  return validPid(last?.id) && last.expires > Date.now() ? last.id : null
}
export async function partyAvailable() {
  try {
    const res = await fetch(API + '/api/party', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    return res.ok && (await res.json()).ready === true
  } catch { return false }
}

export class Party {
  constructor(id = '') {
    this.id = id
    const kept = validPid(id) && load(id)
    this.secret = kept?.secret || newPid()
    this.pending = kept?.pending
    this.name = ''
  }
  get me() { return this.data?.board.find(row => row.me) }
  get query() { return '?party=' + this.id + '&play=' + this.data.mode }
  remember() {
    if (!this.me) return
    save(this.id, { secret: this.secret, pending: this.pending })
    save('last', { id: this.id, expires: this.data.expires })
  }
  async request(action) {
    this.error = null
    this.busy = true
    try {
      if (this.id && !validPid(this.id)) return this.error = 'gone'
      if (action === 'start') this.turn ||= newPid()
      const body = { action, secret: this.secret, name: this.name }
      if (action === 'finish') Object.assign(body, this.pending)
      if (action === 'start') body.turn = this.turn
      const res = await fetch(API + '/api/party' + (this.id ? '/' + this.id : ''), {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
      })
      const data = await res.json()
      if (!res.ok) return this.error = data.error || 'offline'
      if (!isTrialVersion(data.v) || !trialOf(data.mode, data.v)) return this.error = 'version'
      this.data = data
      this.id = data.id
      if (action === 'finish') {
        this.turn = null
        this.pending = null
      }
      this.remember()
    } catch { this.error = 'offline' }
    finally { this.busy = false }
  }
}

export function partyCard(p, lang, stream) {
  const word = (key, vars) => duo(lang, key, vars)
  const card = body => '<div class="met duo-card party-card">' + title(word('party')) + closeBtn(lang) + body + '</div>'
  const small = (action, label) => button('party-' + action, label, 'gate-ghost')
  if (p.busy) return card('<p role="status">' + word('connecting') + '</p>')
  const fresh = small('new', word('partyCreate'))
  if (p.error) {
    const key = ({ full: 'partyFull', limit: 'partyLimit', invalid: 'partyInvalid', gone: 'err_gone',
      version: 'err_version', busy: 'err_busy' })[p.error] || 'err_offline'
    return card('<p class="room-error" role="alert">' + word(key) + '</p>' +
      (['gone','full','version'].includes(p.error) ? '' : small('retry', t(lang, 'retry'))) + fresh)
  }
  const { data, me } = p
  const header = (data ? '<img class="stage-scene" alt="" src="' + stageImage(trialOf(data.mode, data.v).level) +
    '"><b>' + trialName(data.mode, lang) + '</b>' : '') + '<p class="rules">' + word('partyIntro') + '</p>'
  if (!me) return card(header + (data?.board.length >= 16 ? '<p>' + word('partyFull') + '</p>' + fresh :
    '<form id="partyForm"><label for="partyName">' + t(lang, 'worldName') + '</label>' +
    '<input id="partyName" maxlength="16" required minlength="2" autocomplete="off" value="' + cleanName(p.name) + '">' +
    '<button type="submit" class="stepped big">' + icon('play') + word(data ? 'roomJoin' : 'partyCreate') + '</button></form>' +
    (!data && lastParty() ? small('last', word('partyResume')) : '')))
  const rows = data.board.map((row, i) => '<li data-rank="' + row.rank + '"' + (row.me ? ' class="mine"' : '') + '><b>' +
    (row.rank && row.rank <= 3 ? icon('trophy') : '') + (row.rank ? '#' + row.rank : '–') + '</b><span>' + (stream ? word('anon') + ' ' + (i + 1) : cleanName(row.name)) +
    '</span><small>' + row.used + '/3</small><strong>' + (row.best === null ? '–' :
      row.best < 1000 ? row.best + '%' : formatNumber(row.best, lang)) + '</strong></li>').join('')
  const roast = me.rank ? '<p class="party-quip">#' + me.rank + ' · ' +
    word(me.best < 1000 ? 'partyMiss' : me.rank === 1 ? 'partyLead' : 'partyChase') + '</p>' : ''
  return card(header + (me.used < 3 ? button('party-play', icon('play') + word('partyTry', { n: me.used + 1 }), 'big') +
    '<p class="rules">' + word('partyCost') + '</p>' : '<p>' + word('partyLimit') + '</p>') +
    '<div class="party-actions">' + small('copy', word('roomLinkCopy')) + (navigator.share ? small('share', rt(lang, 'shareLink')) : '') +
    '</div><p class="share-toast" role="status"></p>' + roast + '<ol class="party-board">' + rows + '</ol>' +
    '<p class="rules">' + word('partyEnd', { time: new Date(data.expires).toLocaleString(LOCALE[lang], { dateStyle: 'short', timeStyle: 'short' }) }) + '</p>' +
    '<div class="party-actions">' + small('refresh', word('partyRefresh')) + fresh + '</div>')
}
