// Languages that come as one file each. i18n.js, share-i18n.js, replay-i18n.js, trial-i18n.js and the
// account dialogs read their part from here; the spoken lines are in lines-<code>.js.
import vi from './vi.js'
import ja from './ja.js'
import pt from './pt.js'
import id from './id.js'

export const PACKS = { vi, ja, pt, id }
export const part = (name) => Object.fromEntries(Object.entries(PACKS).map(([code, pack]) => [code, pack[name]]))
