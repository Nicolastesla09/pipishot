import test from 'node:test'
import assert from 'node:assert/strict'
import { CHATTER, SPEECH, pickChatter } from '../src/character.js'
import { createPicker } from '../src/picker.js'
import { Game } from '../src/game.js'
import { wrapSpeech } from '../src/wrap.js'
import { LANGS } from '../src/i18n.js'

const BIG = ['win', 'lose', 'perfect']
const NEEDED = ['win', 'lose', 'perfect', 'barely', 'nearMiss', 'streak', 'bank', 'bossBeaten',
  'revive', 'drink', 'bossBlock', 'dog', 'pest', 'quake', 'lid', 'ghost', 'lowWater', 'hurry',
  'tauntAim', 'tauntSelf', 'idle']

const memory = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

test('every category has a large pool of distinct lines in every language', () => {
  const keys = Object.keys({ ...CHATTER.en, ...SPEECH.en }).sort()
  for (const key of NEEDED) assert.ok(keys.includes(key), key)
  for (const lang of LANGS) {
    const all = { ...CHATTER[lang], ...SPEECH[lang] }
    assert.deepEqual(Object.keys(all).sort(), keys, lang)
    for (const key of keys) {
      assert.equal(new Set(all[key]).size, all[key].length, `${lang}.${key} has duplicates`)
      assert.ok(all[key].length >= (BIG.includes(key) ? 30 : 20), `${lang}.${key}: ${all[key].length}`)
    }
  }
})

// The end-of-stage lines lean on figures everyone knows: these are the ones each language calls on.
const END = ['win', 'lose', 'perfect', 'barely', 'nearMiss', 'streak', 'bank', 'bossBeaten']
const NAMES = {
  en: 'Einstein|Newton|Tesla|Galileo|Pythagoras|Archimedes|Golden ratio|Olympic|Nobel|Louvre|Hawkeye|Coriolis|Da Vinci|Bernoulli|Euclid|Caesar|Napoleon|Mozart|Beethoven|Michelangelo|Darwin|Curie|Shakespeare|Sun Tzu|Cleopatra|Crapper|Magellan|Robin Hood|William Tell|Van Gogh|Kepler|Pascal|Zeus|Houdini|Edison|Waterloo|Columbus|Pisa|Schubert|Murphy|Hannibal|Picasso|Freud|Sisyphus|Achilles|Descartes|Schrodinger|Mona Lisa|Reynolds|Vermeer|Stradivari|Gauss|Sherlock|Hokusai|Euler|Sistine|Swan Lake|Wellington|Pyrrhus|Phileas|Apollo|Odysseus|Cinderella|Icarus|Nelson|Zeno|Hamlet|Tantalus|Atalanta|Gatsby|Alexander|pharaoh|Hercules|Marco Polo|Bach|Halley|King Arthur|Escher|Spartacus|Machiavelli|Trojan|Ali Baba|Argus|Sphinx',
  es: 'Einstein|Newton|Tesla|Galileo|Pitágoras|Arquímedes|áurea|Nobel|Louvre|Halcón|Coriolis|Da Vinci|Bernoulli|Euclides|César|Napoleón|Mozart|Beethoven|Miguel Ángel|Darwin|Cervantes|Velázquez|Quijote|Sancho|Guillermo Tell|Van Gogh|Kepler|Pascal|Zeus|Houdini|Edison|Cleopatra|Colón|Pisa|Schubert|Murphy|Shakespeare|Sun Tzu|Descartes|Aníbal|Picasso|Freud|Sísifo|Aquiles|Dalí|Mona Lisa|Reynolds|Vermeer|Stradivari|Gauss|Sherlock|Hokusai|Goya|Wellington|Pirro|Phileas|Apolo|Ulises|Cid|Nelson|Zenón|Ícaro|Hamlet|Tántalo|Atalanta|Gatsby|Alejandro|pirámide|Hércules|Lope|Halley|Arturo|Marco Polo|Magallanes|Escher|Robin Hood|Maquiavelo|Espartaco|Troya|Lazarillo|Argos|Esfinge|Alí Babá',
  zh: '牛顿|伽利略|阿基米德|达·芬奇|特斯拉|伯努利|毕达哥拉斯|欧几里得|拿破仑|莫扎特|贝多芬|米开朗基罗|达尔文|居里|莎士比亚|孙子|鲁班|诸葛亮|张飞|李白|苏东坡|吕布|华佗|祖冲之|张衡|孙悟空|王羲之|曹操|愚公|爱迪生|李时珍|开普勒|宙斯|胡迪尼|哥伦布|比萨|梵高|舒伯特|墨菲|笛卡尔|汉尼拔|弗洛伊德|西西弗斯|阿喀琉斯|刘备|周瑜|大禹|守株|曹冲|蒙娜丽莎|雷诺|威廉·退尔|维米尔|庖丁|养由基|卖油翁|高斯|福尔摩斯|北斋|威灵顿|恺撒|皮洛士|福格|阿波罗|赵|韩信|纳尔逊|芝诺|伊卡洛斯|哈姆雷特|夸父|项羽|画龙|亚历山大|金字塔|哈雷|台球|麦哲伦|埃舍尔|草船|罗宾汉|马基雅维利|斯巴达克斯|特洛伊|陈仓|荆轲|三十六计|马超|孙武',
  ja: 'アインシュタイン|ニュートン|ピタゴラス|アルキメデス|ガリレオ|ダ・ヴィンチ|テスラ|ベルヌーイ|ユークリッド|ナポレオン|モーツァルト|ベートーヴェン|第九|ミケランジェロ|ダーウィン|キュリー|シェイクスピア|孫子|武蔵|信長|秀吉|家康|北斎|芭蕉|龍馬|那須与一|与一|一休|弁慶|紫式部|清少納言|エジソン|ケプラー|パスカル|ゼウス|フーディーニ|ゴッホ|コロンブス|ピサ|シューベルト|マーフィー|デカルト|ハンニバル|フロイト|シーシュポス|アキレス|小次郎|関ヶ原|光源氏|モナ・リザ|レイノルズ|ウィリアム・テル|フェルメール|利休|伊能|関孝和|小野小町|ガウス|ホームズ|ショパン|左甚五郎|雪舟|世阿弥|ワーテルロー|カエサル|ピュロス|フォッグ|アポロ|オデュッセウス|義経|ネルソン|ゼノン|イカロス|ハムレット|明智|幸村|画竜|アレクサンドロス|ピラミッド|ヘラクレス|ハレー|アーサー王|マゼラン|エッシャー|忍者|服部半蔵|ロビン・フッド|マキャヴェッリ|スパルタクス|トロイ|本能寺|五右衛門|光秀|諸葛亮|アルゴス',
  pt: 'Einstein|Newton|Pitágoras|Arquimedes|Olimpíada|Nobel|museu|Galileu|Da Vinci|Tesla|Bernoulli|Euclides|César|Napoleão|Mozart|Beethoven|Michelangelo|Darwin|Camões|Lusíadas|Santos Dumont|Machado|Pessoa|Quixote|Van Gogh|Guilherme Tell|Kepler|Pascal|Zeus|Houdini|Cleópatra|Coriolis|Edison|Colombo|Pisa|Schubert|Murphy|Shakespeare|Sun Tzu|Descartes|Aníbal|Picasso|Freud|Sísifo|Aquiles|Cabral|Mona Lisa|Reynolds|Vermeer|Stradivarius|Tarsila|Gauss|Sherlock|Hokusai|Portinari|Villa-Lobos|Wellington|Pirro|Phileas|Apollo|Ulisses|Ícaro|Nelson|Vasco da Gama|Zenão|Hamlet|Tântalo|Atalanta|Alexandre|pirâmide|Hércules|Marco Polo|Halley|Arthur|Magalhães|Escher|Robin Hood|Maquiavel|Espártaco|Troia|Malasartes|Argos|Esfinge|Ali Babá',
  id: 'Einstein|Newton|Pythagoras|Archimedes|Olimpiade|Nobel|museum|Galileo|Da Vinci|Tesla|Bernoulli|Euclid|Caesar|Napoleon|Mozart|Simfoni|Michelangelo|Darwin|Gajah Mada|Pitung|Gatotkaca|Kartini|Sangkuriang|Kancil|Chairil|Van Gogh|Robin Hood|Kepler|Zeus|Houdini|Coriolis|Edison|Columbus|Pisa|Schubert|Murphy|Shakespeare|Sun Tzu|Descartes|Hannibal|Picasso|Freud|Sisifus|Achilles|Malin Kundang|Seribu candi|Mona Lisa|Reynolds|William Tell|Vermeer|Stradivari|Joko Tingkir|Roro Jonggrang|Raden Saleh|Affandi|Gauss|Sherlock|Hokusai|Wellington|Pyrrhus|Phileas|Apollo|Odiseus|Bondowoso|Nelson|Zeno|Icarus|Hamlet|Tantalus|Atalanta|Alexander|Piramida|Hercules|Sriwijaya|Halley|Arthur|Marco Polo|Magellan|Escher|Battuta|Machiavelli|Spartacus|Troya|Ken Arok|Argus|Ali Baba',
}

test('end-of-stage lines are short enough for the bubble and mostly name someone', () => {
  for (const lang of LANGS) {
    const max = lang === 'zh' || lang === 'ja' ? 22 : 52
    const named = new RegExp(NAMES[lang])
    for (const key of END) {
      const pool = SPEECH[lang][key]
      for (const line of pool) assert.ok([...line].length <= max, `${lang}.${key} too long: ${line}`)
      const share = pool.filter((line) => named.test(line)).length / pool.length
      assert.ok(share >= 0.6, `${lang}.${key}: ${Math.round(share * 100)}% name someone`)
    }
  }
})

test('shuffle bag: no repeat inside a cycle, nor across its boundary', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  const pick = createPicker(memory())
  const rand = seeded(7)
  let previous
  for (let cycle = 0; cycle < 30; cycle++) {
    const seen = pool.map(() => pick('k', pool, rand))
    assert.equal(new Set(seen).size, pool.length, 'cycle ' + cycle)
    assert.notEqual(seen[0], previous)
    previous = seen.at(-1)
  }
})

test('shuffle bag: persists across a reload and is deterministic with an injected RNG', () => {
  const pool = Array.from({ length: 30 }, (_, i) => 'line ' + i)
  const storage = memory()
  const before = createPicker(storage)
  const rand = seeded(3)
  const first = Array.from({ length: 18 }, () => before('k', pool, rand))
  const after = createPicker(storage)
  const rest = Array.from({ length: 12 }, () => after('k', pool, rand))
  assert.equal(new Set([...first, ...rest]).size, 30)
  const run = () => {
    const pick = createPicker(memory()), r = seeded(11)
    return Array.from({ length: 40 }, () => pick('k', pool, r))
  }
  assert.deepEqual(run(), run())
})

test('shuffle bag: survives blocked or corrupt storage', () => {
  const broken = { getItem: () => '{nonsense', setItem: () => { throw new Error('quota') } }
  const pick = createPicker(broken)
  assert.notEqual(pick('k', ['a', 'b'], () => 0), pick('k', ['a', 'b'], () => 0))
  assert.equal(createPicker(null)('k', ['only']), 'only')
})

test('in-game lines come from the bag of their language', () => {
  const seen = new Set()
  for (let i = 0; i < CHATTER.zh.idle.length; i++) seen.add(pickChatter('idle', 'zh'))
  assert.equal(seen.size, CHATTER.zh.idle.length)
})

test('end-of-stage quote follows how the stage went', () => {
  const g = new Game(0, false, null, { lang: 'zh' })
  g.bursts = 3
  g.spent = 40
  assert.equal(g.winKind, 'win')
  g.spent = 180
  assert.equal(g.winKind, 'barely')
  g.streak = 2
  assert.equal(g.winKind, 'streak')
  g.bursts = 1
  assert.equal(g.winKind, 'perfect')
  g.bankHits = 1
  assert.equal(g.winKind, 'bank')
  g.level.boss = {}
  assert.equal(g.winKind, 'bossBeaten')
  g.hits = 0
  assert.equal(g.loseKind, 'lose')
  g.hits = g.level.goals[0] * 2 - 2
  assert.equal(g.loseKind, 'nearMiss')
  g.endSpeech(g.loseKind)
  assert.ok(SPEECH.zh.nearMiss.includes(g.endQuote))
})

test('speech bubbles wrap words and Chinese characters instead of squeezing', () => {
  const measure = (s) => [...s].length * 10
  for (const text of ['The quick brown stickman jumps over the lazy porcelain bowl today',
    '马桶表示我在这儿呢你到底在看哪里啊兄弟，醒醒。', 'ちょっと待って、「便器」がこっちを見ている気がする。ヒャッ！']) {
    const rows = wrapSpeech(text, 120, measure)
    assert.ok(rows.length > 1)
    for (const row of rows) assert.ok(measure(row) <= 130 && !/^[，。！？、」ッャっょ]|「$/.test(row), row)
    assert.equal(rows.join('').replace(/\s/g, ''), text.replace(/\s/g, ''))
  }
  assert.deepEqual(wrapSpeech('稳了！', 120, measure), ['稳了！'])
})
