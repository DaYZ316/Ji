export type StructureKind = 'table' | 'math' | 'code'
export type PendingStructure = { kind: StructureKind; inline: boolean }
export type PreparedMarkdown = { text: string; pending: ReadonlyMap<string, PendingStructure> }
export const escapedCaret = '\uE000ji-caret\uE001'
export const escapedTilde = '\uE000ji-tilde\uE001'

function container(line: string) {
  const match = /^((?:[ \t]*> ?)*[ \t]*(?:(?:[-+*]|\d+[.)])[ \t]+)?)(.*)$/.exec(line)
  const prefix = match?.[1] ?? ''
  return {
    prefix,
    body: match?.[2] ?? line,
    continuation: prefix.replace(/(?:[-+*]|\d+[.)])[ \t]+/g, (part) => ' '.repeat(part.length)),
  }
}

function lineAt(source: string, start: number) {
  const newline = source.indexOf('\n', start)
  const end = newline < 0 ? source.length : newline + 1
  return {
    end,
    complete: newline >= 0,
    ...container(source.slice(start, newline < 0 ? end : newline).replace(/\r$/, '')),
  }
}

function literal(text: string, block = false, prefix = '') {
  const longest = Math.max(0, ...Array.from(text.matchAll(/`+/g), (match) => match[0].length))
  const fence = '`'.repeat(Math.max(block ? 3 : 1, longest + 1))
  if (!block) return `${fence} ${text.replace(/\n/g, ' ')} ${fence}`
  const continuation = container(prefix).continuation
  return `${prefix}${fence}text\n${text
    .split('\n')
    .map((line) => continuation + line)
    .join('\n')}\n${continuation}${fence}\n`
}

function cells(line: string) {
  // Escaped pipes and pipes inside inline code do not create table columns.
  const result: string[] = []
  let part = ''
  let ticks = 0
  for (let index = 0; index < line.length; index++) {
    const char = line[index]
    if (char === '\\' && index + 1 < line.length) {
      part += char + line[++index]
      continue
    }
    if (char === '`') {
      let end = index + 1
      while (line[end] === '`') end++
      const count = end - index
      ticks = ticks === count ? 0 : ticks || count
      part += line.slice(index, end)
      index = end - 1
    } else if (char === '|' && !ticks) {
      result.push(part.trim())
      part = ''
    } else part += char
  }
  result.push(part.trim())
  if (!result[0]) result.shift()
  if (!result.at(-1)) result.pop()
  return result
}

function isTable(header: string, separator: string) {
  const columns = cells(header)
  const separators = cells(separator)
  return (
    header.includes('|') &&
    columns.length > 0 &&
    columns.length === separators.length &&
    separators.every((cell) => /^:?-{3,}:?$/.test(cell))
  )
}

function closingMath(source: string, start: number, close: string) {
  for (let index = start; index < source.length; index++) {
    if (source.startsWith(close, index)) return index
    if (source[index] === '\\') index++
  }
  return -1
}

/** Parse structure boundaries before remend sees the text. Nothing synthetic completes a block. */
function scanMarkdown(source: string, streaming: boolean, offset = 0) {
  const pending = new Map<string, PendingStructure>()
  let output = ''
  let cursor = 0
  let checkpoint = { source: 0, rendered: 0 }
  const placeholder = (kind: StructureKind, start: number, inline: boolean, prefix = '') => {
    const key = `ji-pending-${kind}-${start + offset}`
    pending.set(key, { kind, inline })
    const continuation = container(prefix).continuation
    return inline
      ? '`' + key + '`'
      : `${prefix}\`\`\`ji-pending\n${continuation}${key}\n${continuation}\`\`\`\n`
  }
  while (cursor < source.length) {
    const line = lineAt(source, cursor)
    const fence = /^(`{3,}|~{3,})([^\n]*)$/.exec(line.body)
    if (fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
      const closingFence = new RegExp('^' + fence[1][0] + '{' + fence[1].length + ',}[ \\t]*$')
      let end = line.end
      let closed = false
      while (end < source.length) {
        const candidate = lineAt(source, end)
        const nested = line.prefix !== line.continuation || line.prefix.includes('>')
        const sameContainer =
          candidate.prefix === candidate.continuation &&
          (nested
            ? candidate.prefix.startsWith(line.continuation) &&
              candidate.prefix.slice(line.continuation.length).length <= 3
            : !candidate.prefix.includes('>') && candidate.prefix.length <= 3)
        if (
          sameContainer &&
          closingFence.test(candidate.body) &&
          (candidate.complete || !streaming)
        ) {
          end = candidate.end
          closed = true
          break
        }
        end = candidate.end
      }
      if (closed) output += source.slice(cursor, end)
      else if (streaming) output += placeholder('code', cursor, false, line.prefix)
      else output += literal(source.slice(cursor), true, line.prefix)
      cursor = end
      continue
    }

    // Blank lines at safe HTML container boundaries let remark parse their body
    // as Markdown too. Fenced/inline code is left literal by the scanner.
    if (/^\s*<\/?(?:details|summary)\b/i.test(line.body)) {
      const continuation = line.continuation
      const normalized = line.body.replace(
        /(<details\b(?:"[^"]*"|'[^']*'|[^'">])*?>|<\/summary\s*>|<\/details\s*>)/gi,
        (tag) =>
          /^<\/details/i.test(tag)
            ? '\n\n' + continuation + tag + '\n\n' + continuation
            : tag + '\n\n' + continuation,
      )
      output += line.prefix + normalized + (line.complete ? '\n' : '')
      cursor = line.end
      continue
    }

    const next = lineAt(source, line.end)
    if (line.complete && isTable(line.body, next.body)) {
      let end = next.end
      let closed = !streaming
      while (end < source.length) {
        const row = lineAt(source, end)
        if (row.complete && (!row.body.trim() || !row.body.includes('|'))) {
          closed = true
          break
        }
        if (!row.complete && streaming) {
          end = source.length
          break
        }
        end = row.end
      }
      output += closed
        ? source
            .slice(cursor, end)
            .split('\n')
            .map((row) => scanMarkdown(row, false).text)
            .join('\n')
        : placeholder('table', cursor, false, line.prefix)
      cursor = end
      continue
    }
    // Hold a possible trailing table header until the separator line is known.
    if (
      streaming &&
      line.body.trimStart().startsWith('|') &&
      (!line.complete ||
        (next.end === source.length && !next.complete && /^[\s|:-]*$/.test(next.body)))
    ) {
      output += placeholder('table', cursor, false, line.prefix)
      cursor = source.length
      continue
    }

    let index = cursor
    while (index < line.end) {
      const char = source[index]
      if (char === '(' && source[index - 1] === ']') {
        let end = index + 1
        let depth = 1
        while (end < source.length && depth) {
          if (source[end] === '\\') end += 2
          else {
            if (source[end] === '(') depth++
            if (source[end] === ')') depth--
            end++
          }
        }
        output += source.slice(index, end)
        index = end
        continue
      }
      if (
        (source.startsWith('https://', index) || source.startsWith('http://', index)) &&
        (index === 0 || /[\s<]/.test(source[index - 1]))
      ) {
        let end = index
        while (end < source.length && !/[\s>]/.test(source[end])) end++
        output += source.slice(index, end)
        index = end
        continue
      }
      if (char === '`') {
        let end = index + 1
        while (source[end] === '`') end++
        const delimiter = source.slice(index, end)
        let close = source.indexOf(delimiter, end)
        while (
          close >= 0 &&
          (source[close - 1] === '`' || source[close + delimiter.length] === '`')
        )
          close = source.indexOf(delimiter, close + delimiter.length)
        const until = close < 0 ? source.length : close + delimiter.length
        output += source.slice(index, until)
        index = until
        continue
      }
      const bracket = source.startsWith('\\[', index)
      const paren = source.startsWith('\\(', index)
      const dollar = char === '$' && source[index - 1] !== '$'
      const nextDollar = dollar ? closingMath(source, index + 1, '$') : -1
      const currency =
        dollar &&
        /^\$\d+(?:[.,]\d+)?(?:\s|$)/.test(source.slice(index)) &&
        (nextDollar < 0 || /\d/.test(source[nextDollar + 1] ?? ''))
      if (currency) {
        output += '\\$'
        index++
        continue
      }
      if (bracket || paren || (dollar && !currency && !/\s/.test(source[index + 1] ?? ''))) {
        const double = source.startsWith('$$', index)
        const open = bracket ? '\\[' : paren ? '\\(' : double ? '$$' : '$'
        const close = bracket ? '\\]' : paren ? '\\)' : open
        const end = closingMath(source, index + open.length, close)
        const block =
          (bracket || double) && !source.slice(cursor + line.prefix.length, index).trim()
        if (end < 0) {
          if (block) {
            output = output.slice(0, output.length - line.prefix.length)
            output += streaming
              ? placeholder('math', index, false, line.prefix)
              : literal(source.slice(index), true, line.prefix)
          } else
            output += streaming ? placeholder('math', index, true) : literal(source.slice(index))
          index = source.length
        } else {
          const value = source.slice(index + open.length, end)
          if (bracket && block) {
            const continuation = line.continuation
            const rows = value
              .split('\n')
              .map((row, rowIndex) =>
                rowIndex && continuation && row.startsWith(continuation)
                  ? row.slice(continuation.length)
                  : row,
              )
            output +=
              '$$\n' +
              rows
                .join('\n')
                .trim()
                .split('\n')
                .map((row) => continuation + row)
                .join('\n') +
              '\n' +
              continuation +
              '$$'
          } else
            output += bracket
              ? `$$${value}$$`
              : paren
                ? `$${value}$`
                : source.slice(index, end + close.length)
          index = end + close.length
        }
        continue
      }
      if (char === '\\' && index + 1 < source.length) {
        output +=
          source[index + 1] === '^'
            ? escapedCaret
            : source[index + 1] === '~'
              ? escapedTilde
              : source.slice(index, index + 2)
        index += 2
      } else {
        output += char
        index++
      }
    }
    cursor = index
    if (!line.body.trim() && line.complete) checkpoint = { source: cursor, rendered: output.length }
  }
  return { text: output, pending, checkpoint }
}

export function prepareMarkdown(source: string, streaming: boolean): PreparedMarkdown {
  const { text, pending } = scanMarkdown(source, streaming)
  return { text, pending }
}

/** Cache the stable prefix at blank-line boundaries; only the active tail is scanned again. */
export function createMarkdownBuffer() {
  let previous = ''
  let boundary = 0
  let prefix = ''
  return (source: string, streaming: boolean): PreparedMarkdown => {
    if (!source.startsWith(previous)) {
      boundary = 0
      prefix = ''
    }
    previous = source
    const tail = source.slice(boundary)
    const prepared = scanMarkdown(tail, streaming, boundary)
    const result = { text: prefix + prepared.text, pending: prepared.pending }
    // The scanner records only blank lines outside structures. A long completed
    // code block is never rescanned once for every blank line inside it.
    if (streaming && prepared.checkpoint.source) {
      prefix += prepared.text.slice(0, prepared.checkpoint.rendered)
      boundary += prepared.checkpoint.source
    }
    return result
  }
}
