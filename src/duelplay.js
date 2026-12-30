// Crossing Streams on the screen: a dialog of its own over the hub, with its own clock. The campaign
// underneath stays paused and is never touched.
import { AIM, DROPS, Duel, DuelTape, KEYS, lidAt, matchOf, POWER, ROUND_TIME, ROUNDS, share, winnerOf } from './duel.js'
import { DuelView } from './duelart.js'
import { duo } from './duo-i18n.js'
import { icon } from './icons.js'
import { t } from './i18n.js'
import { STEP, clamp } from './physics.js'
import { rt } from './replay-i18n.js'
import { tt } from './trial-i18n.js'

// By place on the keyboard, not by letter. "More" is towards the bowl for both.
const BINDS = {
  KeyW: [0, KEYS.up], KeyS: [0, KEYS.down], KeyD: [0, KEYS.more], KeyA: [0, KEYS.less], KeyF: [0, KEYS.fire], Space: [0, KEYS.fire],
  ArrowUp: [1, KEYS.up], ArrowDown: [1, KEYS.down], ArrowLeft: [1, KEYS.more], ArrowRight: [1, KEYS.less], Enter: [1, KEYS.fire], NumpadEnter: [1, KEYS.fire],
}
const COUNT = 3 // beats of 0.6 s before a round
const BEAT = 0.6
const swatch = (i) => '<i class="duel-mark m' + i + '" aria-hidden="true"></i>'
const kbd = (...keys) => keys.map((k) => '<kbd>' + k + '</kbd>').join('')

// `sounds`: { play, flow, toggle, on } of the game's own.
export function openDuel({ lang, sounds, motion = true, onClose }) {
  const el = document.createElement('dialog')
  el.id = 'duel'
  el.setAttribute('aria-label', duo(lang, 'crossing'))
  const side = (i) => '<div class="duel-side s' + i + '"><b>' + swatch(i) + '<span>' + duo(lang, 'p' + (i + 1)) + '</span></b>' +
    '<div class="duel-stat"><strong>0%</strong><small class="duel-aim"></small></div>' +
    '<span class="duel-tank" role="meter" aria-valuemin="0" aria-valuemax="100" aria-label="' + t(lang, 'waterLeft') + '"><i></i></span></div>'
  const keys = (i) => '<div class="duel-keys s' + i + '"><span>' + (i ? kbd('↑', '↓') : kbd('W', 'S')) + duo(lang, 'kAim') + '</span><span>' +
    (i ? kbd('←', '→') : kbd('A', 'D')) + duo(lang, 'kPower') + '</span><span>' + kbd(i ? 'Enter' : 'F') + duo(lang, 'kFire') + '</span></div>'
  el.innerHTML = '<canvas class="duel-room" aria-hidden="true"></canvas><canvas class="duel-scene" aria-hidden="true"></canvas>' +
    '<div class="duel-hud">' + side(0) + '<div class="duel-mid"><b></b><span class="duel-clock" role="timer">' + ROUND_TIME + '</span><span class="duel-wins" aria-hidden="true"></span></div>' + side(1) + '</div>' +
    '<div class="duel-tools"><button type="button" class="tool" data-do="sound"></button><button type="button" class="tool" data-do="pause" aria-label="' + t(lang, 'menu') + '">' + icon('menu') + '</button></div>' +
    '<div class="duel-foot">' + keys(0) + keys(1) + '</div><div class="duel-count" aria-hidden="true" hidden></div>' +
    '<button type="button" class="duel-skip" data-do="skip" hidden>' + icon('again') + rt(lang, 'watch') + ' · ' + rt(lang, 'back') + '</button>' +
    '<div class="duel-card"></div><p class="duel-said" role="status"></p>'
  document.body.append(el)
  document.body.classList.add('dueling') // the game and the hub are not painted under it
  const $ = (s) => el.querySelector(s)
  const canvas = $('.duel-scene'),
    card = $('.duel-card'),
    foot = $('.duel-foot'),
    view = new DuelView(canvas, $('.duel-room'))

  let phase = 'intro', // intro, count, play, between, over, paused
    before = 'play',
    rounds = [],
    clashes = 0,
    totals = [0, 0],
    duel = new Duel(0),
    tape = new DuelTape(),
    replay = null,
    mood = null,
    held = [new Set(), new Set()],
    raf = 0,
    last = 0,
    rest = 0,
    count = 0,
    dripAt = 0,
    shut = false
  const touches = new Map()

  const say = (text) => ($('.duel-said').textContent = text)
  const name = (i) => duo(lang, 'p' + (i + 1))
  function soundButton() {
    const b = el.querySelector('[data-do=sound]')
    b.innerHTML = icon(sounds.on ? 'sound' : 'mute')
    b.setAttribute('aria-label', t(lang, 'sound'))
    b.setAttribute('aria-pressed', sounds.on)
  }
  const btn = (act, ic, text, style = '') => '<button type="button" data-do="' + act + '" class="stepped ' + style + '">' + icon(ic) + '<span class="lbl">' + text + '</span></button>'
  function showCard(html) {
    card.innerHTML = html
    card.hidden = !html
    el.classList.toggle('carded', !!html)
    card.querySelector('.big')?.focus({ preventScroll: true })
    if (html) measure()
  }
  const tally = () => '<p class="duel-tally">' + [0, 1].map((i) => '<span>' + swatch(i) + duo(lang, 'inBowlOf', { name: name(i), n: share(duel.sides[i]) }) + '</span>').join('') + '</p>'
  const title = (text) => '<h2>' + text + '</h2>'
  function intro() {
    phase = 'intro'
    const controls = matchMedia('(pointer: coarse)').matches ? duo(lang, 'crossTouch')
      : 'W A S D + F &nbsp; · &nbsp; ↑ ← ↓ → + Enter'
    showCard(title(duo(lang, 'crossing')) + '<p>' + duo(lang, 'crossRules') + '</p><p class="duel-touch">' + controls + '</p>' +
      btn('start', 'play', duo(lang, 'startDuel'), 'big') + btn('close', 'menu', tt(lang, 'allModes')))
  }
  function newMatch() {
    rounds = []
    totals = [0, 0]
    clashes = 0
    newRound()
  }
  function newRound() {
    duel = new Duel(rounds.length)
    tape = new DuelTape()
    mood = null
    view.reset()
    letGo()
    showCard('')
    phase = 'count'
    count = 0
    rest = 0
    $('.duel-count').textContent = COUNT
    $('.duel-count').hidden = false
    say(duo(lang, 'roundN', { n: rounds.length + 1 }) + '. ' + duo(lang, 'rd_' + duel.rule.id))
    hud()
    go()
  }
  function endRound() {
    const w = winnerOf(duel)
    rounds.push(w)
    clashes += duel.sides[0].clashed
    duel.sides.forEach((s, i) => (totals[i] += share(s)))
    mood = [0, 1].map((i) => (w < 0 ? '' : w === i ? 'smug' : duel.sides[i].clashed ? 'angry' : 'crying'))
    letGo()
    sounds.flow(0)
    const match = matchOf(rounds)
    phase = match.done ? 'over' : 'between'
    hud()
    const watchLast = tape.end ? btn('replay', 'again', rt(lang, 'watch')) : ''
    if (match.done) {
      sounds.play('win')
      const text = match.winner < 0 ? duo(lang, 'duelDraw') : duo(lang, 'duelWon', { name: name(match.winner) })
      say(text)
      showCard(title(text) + '<p class="duel-score">' + swatch(0) + match.wins[0] + ' : ' + match.wins[1] + swatch(1) + '</p>' + tally() +
        '<p class="duel-touch">' + duo(lang, 'knocked', { n: clashes }) + '</p>' +
        btn('start', 'again', duo(lang, 'rematch'), 'big') + watchLast + btn('close', 'menu', tt(lang, 'allModes')))
    } else {
      sounds.play('star')
      const text = w < 0 ? duo(lang, 'roundDraw') : duo(lang, 'roundWon', { name: name(w) })
      say(text)
      showCard(title(text) + tally() + btn('next', 'play', duo(lang, 'nextRound'), 'big') + watchLast)
    }
    settle()
  }
  // A key still held from the round must not press the button that has just come up.
  function settle() {
    card.classList.add('settling')
    setTimeout(() => card.classList.remove('settling'), 700)
  }
  function watchReplay() {
    if (phase !== 'between' && phase !== 'over') return
    before = phase
    phase = 'replay'
    replay = tape.replay(rounds.length - 1)
    view.reset()
    rest = 0
    card.hidden = true
    el.classList.remove('carded')
    $('.duel-tools').hidden = true
    $('.duel-skip').hidden = false
    $('.duel-skip').focus({ preventScroll: true })
    say(rt(lang, 'watch'))
    go()
  }
  function endReplay() {
    if (!replay) return
    replay = null
    phase = before
    view.reset()
    $('.duel-tools').hidden = false
    $('.duel-skip').hidden = true
    card.hidden = false
    el.classList.add('carded')
    card.querySelector('.big').focus({ preventScroll: true })
    say(card.querySelector('h2').textContent)
    hud()
    measure()
  }
  function pause() {
    if (replay) return endReplay()
    if (phase === 'play') tape.cut()
    if (phase !== 'play' && phase !== 'count') return
    before = phase
    phase = 'paused'
    letGo()
    sounds.flow(0)
    showCard(title(duo(lang, 'pausedT')) + btn('resume', 'play', t(lang, 'resume'), 'big') + btn('close', 'menu', tt(lang, 'allModes')))
  }
  function resume() {
    if (phase !== 'paused') return
    phase = before
    rest = 0
    showCard('')
    go()
  }
  function close() {
    cancelAnimationFrame(raf)
    raf = 0
    sounds.flow(0)
    watch.disconnect()
    window.removeEventListener('blur', pause)
    document.removeEventListener('visibilitychange', hidden)
    document.removeEventListener('keydown', keydown)
    document.removeEventListener('keyup', keyup)
    document.body.classList.remove('dueling')
    el.close()
    el.remove()
    onClose?.()
  }
  const act = { replay: watchReplay, skip: endReplay, start: newMatch, next: newRound, resume, pause, close, sound: () => (sounds.toggle(), soundButton()) }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]')
    if (!b || b.closest('.settling')) return
    sounds.play('click')
    act[b.dataset.do]()
  })
  el.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (replay) endReplay()
    else if (phase === 'paused') resume()
    else if (phase === 'play' || phase === 'count') pause()
    else close()
  })

  // ---- Hands
  const inPlay = () => phase === 'play' || phase === 'count'
  function letGo() {
    held.forEach((set) => set.clear())
    touches.clear()
    duel.press(0, 0)
    duel.press(1, 0)
    duel.halt()
  }
  // On the document: the button that had the focus is gone once a round is on.
  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyM' && !e.repeat) return act.sound()
    if (e.code === 'KeyP' && !e.repeat) return phase === 'paused' ? resume() : pause()
    const bind = BINDS[e.code]
    // A held key does not press a button either.
    if (!inPlay()) return void (bind && e.repeat && e.preventDefault())
    if (!bind) return
    e.preventDefault()
    held[bind[0]].add(e.code)
  }
  function keyup(e) {
    const bind = BINDS[e.code]
    if (!bind) return
    if (inPlay()) e.preventDefault()
    held[bind[0]].delete(e.code)
  }
  // A finger on a half of the screen fires for that side, and its way from where it landed sets the aim.
  canvas.addEventListener('pointerdown', (e) => {
    if (!inPlay()) return
    const i = e.clientX < innerWidth / 2 ? 0 : 1
    if ([...touches.values()].some((f) => f.i === i)) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { i, x: e.clientX, y: e.clientY, angle: duel.sides[i].angle, power: duel.sides[i].power, wantA: duel.sides[i].angle, wantP: duel.sides[i].power })
  })
  canvas.addEventListener('pointermove', (e) => {
    const f = touches.get(e.pointerId)
    if (!f) return
    f.wantA = clamp(f.angle + (f.y - e.clientY) * 0.22, AIM.min, AIM.max)
    f.wantP = clamp(f.power + (f.i ? f.x - e.clientX : e.clientX - f.x) * 0.3, POWER.min, POWER.max)
  })
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => touches.delete(e.pointerId))
  // Fingers are turned into the same keys, so a touch screen is no quicker than a keyboard.
  function hands(i) {
    let keys = 0
    for (const code of held[i]) keys |= BINDS[code][1]
    for (const f of touches.values()) {
      if (f.i !== i) continue
      const s = duel.sides[i]
      keys |= KEYS.fire
      if (Math.abs(f.wantA - s.angle) > 0.5) keys |= f.wantA > s.angle ? KEYS.up : KEYS.down
      if (Math.abs(f.wantP - s.power) > 0.6) keys |= f.wantP > s.power ? KEYS.more : KEYS.less
    }
    return keys
  }

  // ---- Clock
  function go() {
    last = performance.now()
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function frame(now) {
    raf = 0
    if (phase === 'play') view.sampleFrame(now, last)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (replay) {
      const slow = motion && Math.abs(replay.time - tape.clash) < 0.24
      const elapsed = dt * (slow ? 0.4 : 1)
      rest += elapsed
      while (rest >= STEP && replay.steps < tape.end) {
        tape.advance(replay)
        view.note(replay.events, replay.time)
        rest -= STEP
      }
      hud(replay)
      view.draw(replay, { motion, dt: elapsed })
      if (replay.steps >= tape.end) endReplay()
      raf = requestAnimationFrame(frame)
      return
    }
    if (phase === 'count') {
      count += dt
      const left = COUNT - Math.floor(count / BEAT)
      $('.duel-count').hidden = left <= 0
      if ($('.duel-count').textContent !== String(left) && left > 0) {
        $('.duel-count').textContent = left
        sounds.play('click')
      }
      if (left <= 0) phase = 'play'
    } else if (phase === 'play') {
      rest += dt
      while (rest >= STEP && !duel.over) {
        tape.record(duel, hands(0), hands(1))
        view.note(duel.events, duel.time)
        hear(now)
        rest -= STEP
      }
      sounds.flow(duel.sides.some((s) => s.firing) ? Math.round(Math.max(...duel.sides.map((s) => (s.firing ? s.power : 0)))) : 0)
      hud()
      if (duel.over) endRound()
    }
    view.draw(duel, { motion, dt, mood })
    if (phase !== 'paused' && phase !== 'intro') raf = requestAnimationFrame(frame)
  }
  function hear(now) {
    const lid = !!duel.rule.lid && lidAt(duel.rule, duel.time).shut
    if (lid !== shut) sounds.play('lid')
    shut = lid
    if (now < dripAt || !duel.events.length) return
    const type = ['clash', 'self', 'wet', 'in', 'lid', 'rim', 'floor'].find((name) => duel.events.some((e) => e.type === name))
    if (!type) return
    if (type === 'self' || type === 'wet') {
      const hit = duel.events.find((e) => e.type === type)
      sounds.play(hit?.zone || 'body')
    } else {
      sounds.play(type === 'clash' ? 'bounce' : type === 'in' ? 'splash' : 'miss')
    }
    dripAt = now + 130
  }
  function hud(duelState = duel) {
    duelState.sides.forEach((s, i) => {
      const box = $('.duel-side.s' + i),
        n = share(s) + '%',
        left = Math.ceil((100 * s.left) / DROPS),
        aimText = Math.round(s.angle) + '° · ' + Math.round(s.power) + '%'
      const big = box.querySelector('strong')
      if (big.textContent !== n) big.textContent = n
      const aim = box.querySelector('.duel-aim')
      if (aim && aim.textContent !== aimText) aim.textContent = aimText
      const tank = box.querySelector('.duel-tank')
      if (tank.getAttribute('aria-valuenow') !== String(left)) {
        tank.setAttribute('aria-valuenow', left)
        tank.firstChild.style.transform = 'scaleX(' + left / 100 + ')'
      }
      box.classList.toggle('ahead', winnerOf(duelState) === i)
    })
    const n = Math.min(rounds.length + (phase === 'between' || phase === 'over' || replay ? 0 : 1), ROUNDS.length)
    const head = duo(lang, 'roundN', { n }) + ' \u00b7 ' + duo(lang, 'rd_' + duelState.rule.id)
    if ($('.duel-mid b').textContent !== head) $('.duel-mid b').textContent = head
    const clock = String(Math.max(0, Math.ceil(ROUND_TIME - duelState.time)))
    if ($('.duel-clock').textContent !== clock) $('.duel-clock').textContent = clock
    const { wins } = matchOf(rounds)
    const pips = [0, 1].map((i) => '<span>' + [0, 1].map((k) => '<i class="' + (wins[i] > k ? 'on m' + i : '') + '"></i>').join('') + '</span>').join('')
    if ($('.duel-wins').dataset.at !== wins.join()) {
      $('.duel-wins').dataset.at = wins.join()
      $('.duel-wins').innerHTML = pips
    }
  }
  function measure() {
    view.resize(foot.offsetHeight)
    view.draw(replay || duel, { motion, mood: replay ? null : mood })
  }
  const hidden = () => document.hidden && pause()
  const watch = new ResizeObserver(measure)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', hidden)
  document.addEventListener('keydown', keydown)
  document.addEventListener('keyup', keyup)
  soundButton()
  el.showModal()
  watch.observe(canvas)
  hud()
  intro()
  return { close }
}
