// Greedy wrap: between words for Latin text, between characters for Chinese and Japanese. A line never
// starts with closing punctuation or a small kana, nor ends with an opening bracket.
export function wrapSpeech(text, max, measure) {
  if (measure(text) <= max) return [text]
  const tokens = text.match(/[「『（“]*[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”…][，。！？、：；”…）～」』ーぁぃぅぇぉっゃゅょァィゥェォッャュョ]*|[^\s\u2e80-\u9fff\uff00-\uffef\u3000-\u303f“”…]+[，。！？、：；”…）～]*\s*|\s+/g) || [text]
  // Aim for rows of even width rather than one long row and a stub.
  const even = Math.min(max, Math.max(max * 0.5, measure(text) / Math.ceil(measure(text) / max) + 14))
  for (const limit of [even, max]) {
    const rows = ['']
    for (const token of tokens) {
      const next = rows[rows.length - 1] + token
      if (rows[rows.length - 1] && measure(next.trimEnd()) > limit) rows.push(token.trimStart())
      else rows[rows.length - 1] = next
    }
    if (limit === max || rows.length <= Math.ceil(measure(text) / max)) return rows.map((r) => r.trimEnd())
  }
}
