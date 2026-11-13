import ts from 'typescript'

function flatten(value, prefix = '', result = {}) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof child === 'string') result[path] = child
    else flatten(child, path, result)
  }
  return result
}

function group(resource) {
  const result = new Map()
  for (const [key, text] of Object.entries(flatten(resource))) {
    const match = /_(zero|one|two|few|many|other)$/.exec(key)
    const base = match ? key.slice(0, match.index) : key
    const entries = result.get(base) ?? []
    entries.push({ key, text, plural: match?.[1] })
    result.set(base, entries)
  }
  return result
}

function variables(text) {
  return [...text.matchAll(/{{\s*([^},\s]+)[^}]*}}/g)]
    .map((match) => match[1])
    .sort()
    .join(',')
}

export function validateResources(resources) {
  const reference = group(resources['zh-CN'])
  const errors = []
  for (const [locale, resource] of Object.entries(resources)) {
    const groups = group(resource)
    for (const key of new Set([...reference.keys(), ...groups.keys()])) {
      const entries = groups.get(key)
      const originals = reference.get(key)
      if (!entries || !originals) {
        errors.push(`${locale}: missing or extra key ${key}`)
        continue
      }
      if (entries.some((entry) => entry.plural) !== originals.some((entry) => entry.plural)) {
        errors.push(`${locale}: plural mismatch ${key}`)
      }
      if (entries.some((entry) => entry.plural)) {
        for (const category of new Intl.PluralRules(locale).resolvedOptions().pluralCategories) {
          if (!entries.some((entry) => entry.plural === category))
            errors.push(`${locale}: missing ${key}_${category}`)
        }
      }
      for (const entry of entries) {
        if (!entry.text.trim()) errors.push(`${locale}: empty ${entry.key}`)
        if (variables(entry.text) !== variables(originals[0].text))
          errors.push(`${locale}: interpolation ${entry.key}`)
      }
    }
  }
  return errors
}

// i18next validates interpolation options when present, but permits omitting the entire options argument.
export function validateInterpolationCalls(source, resources) {
  const file = ts.createSourceFile(
    'component.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let namespace
  const errors = []

  function visit(node) {
    if (ts.isCallExpression(node) && node.expression.getText(file) === 'useTranslation') {
      const first = node.arguments[0]
      if (first && ts.isStringLiteral(first)) namespace = first.text
    }
    if (
      namespace &&
      ts.isCallExpression(node) &&
      node.expression.getText(file) === 't' &&
      node.arguments.length === 1
    ) {
      const selector = node.arguments[0]
      if (ts.isArrowFunction(selector)) {
        const path = selector.body.getText(file).replace(/^\$\./, '')
        const message = path.split('.').reduce((value, key) => value?.[key], resources[namespace])
        if (typeof message === 'string' && variables(message))
          errors.push(`Missing interpolation options: ${namespace}.${path}`)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(file)
  return errors
}
