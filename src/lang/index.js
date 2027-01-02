// Languages that come as one file each. i18n.js, share-i18n.js, replay-i18n.js, trial-i18n.js and the
// account dialogs read their part from here; the spoken lines are in lines-<code>.js.
// Only EN, ES and ZH ship now; keep PACKS exported for compatibility.
export const PACKS = {}
export const part = (name) => Object.fromEntries(Object.entries(PACKS).map(([code, pack]) => [code, pack[name]]))
