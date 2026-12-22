// Shuffle-bag line picker: a line does not come back until the rest of its pool has been used.
// The bags are kept in localStorage, so this holds across stages and reloads.
export const BAG_KEY = 'pipi-lines-1'

const browserStorage = () => {
  try {
    return globalThis.localStorage || null
  } catch {
    return null
  }
}

export function createPicker(storage = browserStorage) {
  let bags = null
  const store = () => (typeof storage === 'function' ? storage() : storage)
  const load = () => {
    if (bags) return bags
    try {
      bags = JSON.parse(store()?.getItem(BAG_KEY)) || {}
    } catch {
      bags = {}
    }
    return bags
  }
  return function pick(key, pool, rand = Math.random) {
    if (!pool?.length) return ''
    const all = load()
    const bag = all[key] || {}
    let used = new Set((Array.isArray(bag.used) ? bag.used : []).filter((i) => i >= 0 && i < pool.length))
    if (used.size >= pool.length) used = new Set()
    let left = pool.map((_, i) => i).filter((i) => !used.has(i))
    // A fresh bag must not open with the line that closed the previous one.
    if (left.length > 1) left = left.filter((i) => i !== bag.last)
    const index = left[Math.floor(rand() * left.length) % left.length]
    used.add(index)
    all[key] = { used: [...used], last: index }
    try {
      store()?.setItem(BAG_KEY, JSON.stringify(all))
    } catch {
      // Storage blocked: the bags last for this session only.
    }
    return pool[index]
  }
}
