// The font of everything drawn on a canvas. Chinese and Japanese share characters drawn differently, so
// the system fonts asked for depend on the language.
const own = '"Be Vietnam Pro", '
const chinese = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
const japanese = '"Hiragino Sans", "Yu Gothic UI", "Yu Gothic", Meiryo, "Noto Sans CJK JP", "Noto Sans JP", sans-serif'

export let FONT = own + chinese

export function setFont(lang) {
  FONT = own + (lang === 'ja' ? japanese : chinese)
  // A canvas does not wait for a font: fetch the Vietnamese part before anything is drawn with it.
  if (lang === 'vi') for (const weight of [500, 700, 900]) document.fonts.load(weight + ' 16px "Be Vietnam Pro"', 'ệơđ').catch(() => {})
}
