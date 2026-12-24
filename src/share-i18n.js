// Strings for the save/share dialog and the title ladder. Unknown languages fall back to English.
import { part } from './lang/index.js'

const TEXT = {
  en: {
    save: 'Save to ranking', saving: 'Saving…', saved: 'Saved to the ranking', retry: 'Retry',
    failed: 'Not saved. Check your connection and tap Retry.',
    timeout: 'No answer from the server after 8 seconds. Your score is still on this device.',
    seeTop: 'See Global Top 20', close: 'Close',
    share: 'Show it off', copy: 'Copy link', copied: 'Link copied', copyFailed: 'Could not copy. Link: {url}',
    more: 'More…', preparing: 'Preparing your card…',
    imageSaved: 'Card image downloaded. Open Instagram and post it from your gallery.',
    shareFailed: 'Sharing did not work. Try Copy link.',
    topPercent: 'Top {p}%', worldFirst: 'World #1', toNext: '{n} pts to {title}',
    shareText: 'I scored {score} pts in PipiShot, world rank #{rank}. My title: {title}! Can you out-aim me?',
    shareTextUnranked: 'I scored {score} pts in PipiShot. My title: {title}! Can you out-aim me?',
    cardRank: 'World rank', cardDare: 'Can you out-aim me?',
  },
  es: {
    save: 'Guardar en la clasificación', saving: 'Guardando…', saved: 'Guardado en la clasificación', retry: 'Reintentar',
    failed: 'No se guardó. Revisa tu conexión y pulsa Reintentar.',
    timeout: 'El servidor no respondió en 8 segundos. Tu puntuación sigue en este dispositivo.',
    seeTop: 'Ver Top 20 mundial', close: 'Cerrar',
    share: 'Presume de tu marca', copy: 'Copiar enlace', copied: 'Enlace copiado', copyFailed: 'No se pudo copiar. Enlace: {url}',
    more: 'Más…', preparing: 'Preparando tu tarjeta…',
    imageSaved: 'Imagen descargada. Abre Instagram y publícala desde tu galería.',
    shareFailed: 'No se pudo compartir. Prueba con Copiar enlace.',
    topPercent: 'Top {p}%', worldFirst: 'N.º 1 mundial', toNext: 'A {n} pts de {title}',
    shareText: '¡He hecho {score} pts en PipiShot, puesto mundial #{rank}! Mi título: {title}. ¿Apuntas mejor que yo?',
    shareTextUnranked: '¡He hecho {score} pts en PipiShot! Mi título: {title}. ¿Apuntas mejor que yo?',
    cardRank: 'Puesto mundial', cardDare: '¿Apuntas mejor que yo?',
  },
  zh: {
    save: '保存到排行榜', saving: '保存中…', saved: '已保存到排行榜', retry: '重试',
    failed: '保存失败。请检查网络后点“重试”。',
    timeout: '服务器 8 秒内没有响应。你的分数仍保存在本设备上。',
    seeTop: '查看全球前 20 名', close: '关闭',
    share: '炫耀一下', copy: '复制链接', copied: '链接已复制', copyFailed: '复制失败。链接：{url}',
    more: '更多…', preparing: '正在生成卡片…',
    imageSaved: '卡片图片已下载。打开 Instagram 从相册发布即可。',
    shareFailed: '分享失败，请试试复制链接。',
    topPercent: '前 {p}%', worldFirst: '世界第一', toNext: '距“{title}”还差 {n} 分',
    shareText: '我在 PipiShot 拿到 {score} 分，世界排名第 {rank}！称号：{title}。你能瞄得比我准吗？',
    shareTextUnranked: '我在 PipiShot 拿到 {score} 分！称号：{title}。你能瞄得比我准吗？',
    cardRank: '世界排名', cardDare: '你能瞄得比我准吗？',
  },
}

// Same order as TITLES in titles.js.
export const TITLE_NAMES = {
  en: [
    'Rookie Sprinkler', 'Puddle Apprentice', 'Seat Splasher', 'Mop Room Regular', 'Drip Cadet',
    'Flush Trainee', 'Tile Tactician', 'Bowl Scout', 'Steady Streamer', 'Plunger Squire',
    'Porcelain Page', 'Rim Ranger', 'Cistern Corporal', 'Porcelain Knight', 'Arc Artisan',
    'Ricochet Rogue', 'Splash Baron', 'Urinal Viscount', 'Count of the Clean Seat', 'Marquis of Aim',
    'Duke of the Drain', 'Golden Stream', 'Grand Flushmaster', 'Prince of Porcelain', 'Throne Lord',
    'Legend of the Bowl', 'Porcelain Demigod', 'Guardian of the Third Throne', 'Heir to the Golden Throne',
    'The One Who Never Misses',
  ],
  es: [
    'Aspersor Novato', 'Aprendiz de Charcos', 'Salpicatapas', 'Cliente de la Fregona', 'Cadete del Goteo',
    'Becario de la Cisterna', 'Estratega del Azulejo', 'Explorador de la Taza', 'Chorro Firme', 'Escudero del Desatascador',
    'Paje de Porcelana', 'Guardabosques del Borde', 'Cabo de la Cisterna', 'Caballero de Porcelana', 'Artista de la Parábola',
    'Pícaro del Rebote', 'Barón del Chapoteo', 'Vizconde del Urinario', 'Conde de la Tapa Limpia', 'Marqués de la Puntería',
    'Duque del Desagüe', 'Chorro Dorado', 'Gran Maestre de la Descarga', 'Príncipe de Porcelana', 'Señor del Trono',
    'Leyenda de la Taza', 'Semidiós de Porcelana', 'Guardián del Tercer Trono', 'Heredero del Trono Dorado',
    'Quien Nunca Falla',
  ],
  zh: [
    '新手洒水员', '水洼学徒', '马桶圈泼洒者', '拖把间常客', '滴水见习生',
    '冲水练习生', '瓷砖战术家', '便池侦察兵', '稳流射手', '皮搋子侍从',
    '白瓷书童', '桶沿游侠', '水箱下士', '白瓷骑士', '弧线大师',
    '反弹浪客', '水花男爵', '小便斗子爵', '洁净马桶伯爵', '神准侯爵',
    '下水道公爵', '黄金水柱', '冲水宗师', '白瓷亲王', '王座领主',
    '马桶传奇', '白瓷半神', '第三王座守护者', '黄金王座继承人',
    '百发百中之神',
  ],
}

Object.assign(TEXT, part('share'))
Object.assign(TITLE_NAMES, part('titles'))
export const SHARE_TEXT = TEXT

export function st(lang, key, vars = {}) {
  let s = (TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key]
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll('{' + k + '}', () => String(v))
  return s
}
export const titleName = (index, lang) => (TITLE_NAMES[lang] || TITLE_NAMES.en)[index]
