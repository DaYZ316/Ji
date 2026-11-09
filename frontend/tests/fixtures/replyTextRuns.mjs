// Historical batch-renderer model retained only for the 2026-11-09 comparison replay.
const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
export const replyFadeDuration = 160

export function initialTextRun(text, writing) {
  let tail = 0
  if (writing) for (const part of segmenter.segment(text)) tail = part.index
  return { text, writing, tail, chunks: [] }
}

export function updateTextRun(previous, text, writing, now) {
  if (!writing || !previous.writing || !text.startsWith(previous.text))
    return initialTextRun(text, writing)
  if (previous.text === text) return previous
  // Reconsider only the previous final grapheme and the new suffix (ZWJ / combining marks).
  const suffix = segmenter.segment(text.slice(previous.tail))
  const start =
    previous.tail + (suffix.containing(previous.text.length - previous.tail)?.index ?? 0)
  let tail = previous.tail
  for (const part of suffix) tail = previous.tail + part.index
  const chunks = previous.chunks
    .filter((chunk) => chunk.start < start && now - chunk.at < replyFadeDuration)
    .map((chunk) => (chunk.end > start ? { ...chunk, end: start } : chunk))
  return {
    text,
    writing,
    tail,
    chunks: [...chunks, { start, end: text.length, at: now }].slice(-4),
  }
}

export function expireTextRun(run, now) {
  const chunks = run.chunks.filter((chunk) => now - chunk.at < replyFadeDuration)
  return chunks.length === run.chunks.length ? run : { ...run, chunks }
}
