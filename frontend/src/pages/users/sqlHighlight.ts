export type SqlTokenKind =
  'keyword' | 'type' | 'function' | 'string' | 'number' | 'comment' | 'operator'

export type SqlToken = { text: string; kind?: SqlTokenKind }
export type SqlLine = SqlToken[]

type Scan = { end: number; kind?: SqlTokenKind }

const KEYWORDS = new Set(
  `add all alter analyze and any array as asc at attach begin between by cache call cascade case cast
  check column comment commit concurrently conflict constraint create cycle deallocate declare default
  deferrable deferred delete desc detach distinct do drop each else enable end except exclude execute
  exists extension false fetch filter first for foreign freeze from full function generated always grant
  group hash having if identity immediate in include index initially inner insert intersect into is join
  key language last lateral left like limit list local lock materialized no not nothing null nulls offset
  on only or order outer over owned owner partition primary procedure range recursive references refresh
  rename replace return returns revoke right rollback row rows schema select sequence set show stored
  table temp temporary then to transaction trigger true truncate type union unique unlogged update using
  vacuum valid values view when where window with within without current_date current_time
  current_timestamp`
    .trim()
    .split(/\s+/),
)

const TYPES = new Set(
  `bigint bigserial bit boolean bool box bytea char character cidr circle date decimal double float inet
  int integer interval json jsonb line lseg macaddr macaddr8 money numeric path point polygon real serial
  smallint smallserial text time timestamp timestamptz timetz tsquery tsvector uuid varbit varchar xml`
    .trim()
    .split(/\s+/),
)

const FUNCTIONS = new Set(
  `abs age array_agg array_length array_position avg btrim cardinality ceil char_length coalesce concat
  concat_ws count current_setting date_part date_trunc floor format gen_random_uuid greatest
  has_table_privilege json_agg json_build_array json_build_object json_object_agg jsonb_array_elements
  jsonb_array_elements_text jsonb_array_length jsonb_build_array jsonb_build_object jsonb_each
  jsonb_each_text jsonb_object_agg jsonb_path_query jsonb_populate_record jsonb_set jsonb_to_record
  jsonb_typeof left length lower lpad ltrim make_interval max md5 min now nullif pg_advisory_lock
  pg_advisory_xact_lock pg_sleep pg_try_advisory_lock position power random regexp_matches regexp_replace
  replace right round row_number rpad rtrim set_config split_part sqrt stddev string_agg substring sum
  to_char to_date to_json to_jsonb to_timestamp translate trim trunc uuid_generate_v4 variance`
    .trim()
    .split(/\s+/),
)

const OPERATORS = '+-*/<>=~!@#%^&|`?:'

function isDigit(char: string | undefined) {
  return char !== undefined && char >= '0' && char <= '9'
}

function isLetter(char: string | undefined) {
  return char !== undefined && ((char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z'))
}

function isIdentifierStart(char: string | undefined) {
  return char !== undefined && (isLetter(char) || char === '_')
}

function isIdentifierPart(char: string | undefined) {
  return char !== undefined && (isLetter(char) || isDigit(char) || char === '_' || char === '$')
}

function appendToken(lines: SqlLine[], value: string, kind?: SqlTokenKind) {
  if (!value) return
  const parts = value.split('\n')
  for (let index = 0; index < parts.length; index += 1) {
    if (index > 0) lines.push([])
    const part = parts[index]
    if (!part) continue
    const line = lines[lines.length - 1]
    const last = line[line.length - 1]
    if (kind === undefined && last !== undefined && last.kind === undefined) {
      last.text += part
    } else {
      line.push(kind === undefined ? { text: part } : { text: part, kind })
    }
  }
}

/**
 * Turns a PostgreSQL script into per-line tokens for display only. The source is never
 * executed or injected as HTML; copy actions keep using the original script.
 */
export function highlightSql(source: string): SqlLine[] {
  const text = source.replace(/\r\n?/g, '\n')
  const lines: SqlLine[] = [[]]

  const dollarTag = (start: number) => {
    if (text[start + 1] === '$') return '$$'
    let cursor = start + 1
    if (!isIdentifierStart(text[cursor])) return undefined
    cursor += 1
    while (
      cursor < text.length &&
      (isLetter(text[cursor]) || isDigit(text[cursor]) || text[cursor] === '_')
    ) {
      cursor += 1
    }
    if (text[cursor] !== '$') return undefined
    return text.slice(start, cursor + 1)
  }

  const scan = (start: number): Scan | undefined => {
    const char = text[start]
    if (char === '-' && text[start + 1] === '-') {
      const end = text.indexOf('\n', start)
      return { end: end < 0 ? text.length : end, kind: 'comment' }
    }
    if (char === '/' && text[start + 1] === '*') {
      let cursor = start + 2
      let depth = 1
      while (cursor < text.length) {
        if (text[cursor] === '/' && text[cursor + 1] === '*') {
          depth += 1
          cursor += 2
        } else if (text[cursor] === '*' && text[cursor + 1] === '/') {
          depth -= 1
          cursor += 2
          if (!depth) break
        } else {
          cursor += 1
        }
      }
      return { end: cursor, kind: 'comment' }
    }
    if (char === "'") {
      let cursor = start + 1
      while (cursor < text.length) {
        if (text[cursor] !== "'") {
          cursor += 1
          continue
        }
        if (text[cursor + 1] === "'") {
          cursor += 2
          continue
        }
        cursor += 1
        break
      }
      return { end: cursor, kind: 'string' }
    }
    if (char === '"') {
      let cursor = start + 1
      while (cursor < text.length) {
        if (text[cursor] !== '"') {
          cursor += 1
          continue
        }
        if (text[cursor + 1] === '"') {
          cursor += 2
          continue
        }
        cursor += 1
        break
      }
      return { end: cursor }
    }
    if (char === '$') {
      const tag = dollarTag(start)
      if (!tag) return undefined
      const close = text.indexOf(tag, start + tag.length)
      return { end: close < 0 ? text.length : close + tag.length, kind: 'string' }
    }
    if (isDigit(char)) {
      let cursor = start + 1
      while (isDigit(text[cursor])) cursor += 1
      if (text[cursor] === '.' && isDigit(text[cursor + 1])) {
        cursor += 1
        while (isDigit(text[cursor])) cursor += 1
      }
      if (text[cursor] === 'e' || text[cursor] === 'E') {
        let exponent = cursor + 1
        if (text[exponent] === '+' || text[exponent] === '-') exponent += 1
        if (isDigit(text[exponent])) {
          cursor = exponent + 1
          while (isDigit(text[cursor])) cursor += 1
        }
      }
      return { end: cursor, kind: 'number' }
    }
    if (isIdentifierStart(char)) {
      let cursor = start + 1
      while (isIdentifierPart(text[cursor])) cursor += 1
      const word = text.slice(start, cursor)
      const lower = word.toLowerCase()
      const kind = KEYWORDS.has(lower)
        ? 'keyword'
        : TYPES.has(lower)
          ? 'type'
          : FUNCTIONS.has(lower)
            ? 'function'
            : undefined
      return { end: cursor, kind }
    }
    if (OPERATORS.includes(char)) {
      let cursor = start + 1
      while (cursor < text.length && OPERATORS.includes(text[cursor])) cursor += 1
      return { end: cursor, kind: 'operator' }
    }
    return undefined
  }

  let plainStart = 0
  let index = 0
  while (index < text.length) {
    const token = scan(index)
    if (!token) {
      index += 1
      continue
    }
    appendToken(lines, text.slice(plainStart, index))
    appendToken(lines, text.slice(index, token.end), token.kind)
    index = token.end
    plainStart = index
  }
  appendToken(lines, text.slice(plainStart))
  return lines
}
