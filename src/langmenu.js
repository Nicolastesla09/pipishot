// Language picker: one compact button that opens a small listbox. The HUD, the title screen and
// the pause menu share it; the choice itself is handled by the caller's onSelect.
import { icon } from './icons.js'
import { part } from './lang/index.js'
import { HTML_LANG, LANGS, LANG_NAMES, SHORT_CODES, t } from './i18n.js'

const OPTION_NAMES = { ...LANG_NAMES, zh: '简体中文', ...part('full') }
const EDGE = 8
// Taps here would shoot or start an aim drag, so the tap that closes the list stops short of them.
const GAME_INPUTS = '#fire, #scene'
let count = 0

// onSelect(code) may return a replacement button when choosing a language re-renders the menu.
export function langMenu(root, onSelect) {
  const listId = 'langList' + ++count
  root.classList.add('lang-menu')
  root.innerHTML =
    '<button type="button" class="lang-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="' + listId + '">' +
    icon('globe') + '<span class="lang-name"></span><span class="lang-code"></span><span class="lang-more"></span>' +
    icon('down') + '</button>' +
    '<ul class="lang-list" id="' + listId + '" role="listbox">' +
    LANGS.map((code) =>
      '<li role="option" tabindex="-1" data-lang="' + code + '" lang="' + HTML_LANG[code] + '">' +
      '<span>' + OPTION_NAMES[code] + '</span>' + icon('check') + '</li>').join('') +
    '</ul>'
  const button = root.querySelector('.lang-btn')
  const list = root.querySelector('.lang-list')
  const options = [...list.children]
  let current = LANGS[0]
  const isOpen = () => root.classList.contains('open')

  function open() {
    // Open towards whichever side has room, so the list always stays on screen.
    const box = button.getBoundingClientRect()
    // Closed dialog lists use display:none and have no measurable size.
    root.classList.add('open')
    list.style.maxHeight = ''
    const width = list.offsetWidth
    const height = list.offsetHeight
    const towardsEnd = box.left + box.width / 2 > innerWidth / 2 || box.left + width > innerWidth - EDGE
    root.dataset.align = towardsEnd && box.right - width >= EDGE ? 'end' : 'start'
    // Inside a dialog card the card clips the list, so measure the room against it.
    const card = root.closest('dialog')
    const bounds = card?.getBoundingClientRect()
    const below = Math.min(bounds?.bottom ?? innerHeight, innerHeight) - box.bottom
    const above = box.top - Math.max(bounds?.top ?? 0, 0)
    // A card can scroll down to reveal the list, but never up past its own top.
    const fitsAbove = above >= height + EDGE * 2
    root.dataset.side = below < height + EDGE * 2 && fitsAbove ? 'up' : 'down'
    // Over the game nothing scrolls but the list itself.
    if (!card && root.dataset.side === 'down') list.style.maxHeight = Math.max(110, below - EDGE * 2) + 'px'
    button.setAttribute('aria-expanded', 'true')
    options[LANGS.indexOf(current)].focus({ preventScroll: true })
    options[LANGS.indexOf(current)].scrollIntoView({ block: 'nearest' })
    if (card && root.dataset.side === 'down') list.scrollIntoView({ block: 'nearest' })
    document.addEventListener('pointerdown', onOutside, true)
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', dismiss)
    window.addEventListener('blur', dismiss)
  }

  function close() {
    root.classList.remove('open')
    button.setAttribute('aria-expanded', 'false')
    document.removeEventListener('pointerdown', onOutside, true)
    document.removeEventListener('keydown', onKey, true)
    window.removeEventListener('resize', dismiss)
    window.removeEventListener('blur', dismiss)
  }

  // Closed without a keyboard: in the HUD leave nothing focused, so Space and Enter go back to the
  // game. A dialog keeps its focus.
  function dismiss() {
    if (root.contains(document.activeElement)) {
      if (root.closest('dialog')) button.focus({ preventScroll: true })
      else document.activeElement.blur()
    }
    close()
  }

  function choose(code, keyboard) {
    // Read before onSelect: a re-render detaches this menu from its dialog.
    const inDialog = !!root.closest('dialog')
    close()
    const next = onSelect(code) || button
    if (keyboard || inDialog) next.focus({ preventScroll: true })
    else document.activeElement?.blur()
  }

  const swallow = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  function onOutside(e) {
    if (!root.isConnected) return close()
    if (root.contains(e.target)) return
    dismiss()
    if (!e.target.closest(GAME_INPUTS)) return
    swallow(e)
    // The touchstart of this same tap follows its pointerdown.
    if (e.pointerType === 'touch')
      document.addEventListener('touchstart', swallow, { capture: true, once: true, passive: false })
  }

  // While open the list owns the keyboard: game hotkeys and dialog Esc must not also react.
  function onKey(e) {
    if (!root.isConnected) return close()
    if (root.closest('[inert]')) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Tab') {
      button.focus()
      close()
      return
    }
    e.stopPropagation()
    const focused = options.indexOf(document.activeElement)
    const at = focused < 0 ? LANGS.indexOf(current) : focused
    const up = focused < 0 ? options.length - 1 : at - 1
    const move = { ArrowDown: at + 1, ArrowUp: up, Home: 0, End: options.length - 1 }[e.key]
    if (move !== undefined) {
      e.preventDefault()
      options[(move + options.length) % options.length].focus({ preventScroll: true })
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
      button.focus({ preventScroll: true })
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) choose(options[at].dataset.lang, true)
    }
  }

  button.onclick = (e) => {
    if (isOpen()) {
      close()
      if (e.detail && !root.closest('dialog')) button.blur()
    } else open()
  }
  button.onkeydown = (e) => {
    // Space on a button that was merely tapped still belongs to the game.
    if (e.key === ' ' && !button.matches(':focus-visible')) return
    if (!['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) open()
  }
  list.onclick = (e) => {
    const option = e.target.closest('[role="option"]')
    if (option) choose(option.dataset.lang, false)
  }

  return {
    close,
    sync(lang) {
      current = lang
      const label = t(lang, 'language')
      // Read after the visible name or code, so the accessible name starts with what is shown.
      button.querySelector('.lang-more').textContent = ' – ' + label + ': ' + LANG_NAMES[lang]
      button.title = label
      list.setAttribute('aria-label', label)
      const name = button.querySelector('.lang-name')
      const code = button.querySelector('.lang-code')
      name.textContent = LANG_NAMES[lang]
      code.textContent = SHORT_CODES[lang]
      name.lang = code.lang = HTML_LANG[lang]
      for (const option of options) option.setAttribute('aria-selected', option.dataset.lang === lang)
    },
  }
}
