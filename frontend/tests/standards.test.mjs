import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import stylelint from 'stylelint'

const root = fileURLToPath(new URL('../', import.meta.url))
const eslint = new ESLint({ cwd: root })

async function messages(code, file = 'src/shared/lib/date.ts') {
  const [result] = await eslint.lintText(code, { filePath: root + file })
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages))
  return result.messages
}

async function rejects(code, rule, file) {
  const result = await messages(code, file)
  assert.ok(
    result.some((message) => message.ruleId === rule),
    JSON.stringify(result),
  )
}

test('shared rejects app and page dependencies, including type imports', async () => {
  await rejects("import { App } from '@/app/App'; export { App }", 'no-restricted-imports')
  await rejects(
    "import type { UserPage } from '@/pages/users/api'; export type { UserPage }",
    'no-restricted-imports',
  )
})

test('pages reject app, sibling route groups and parent-relative bypasses', async () => {
  const file = 'src/pages/home/HomePage.tsx'
  await rejects("import { App } from '@/app/App'; export { App }", 'no-restricted-imports', file)
  await rejects(
    "import { AuthPage } from '@/pages/account/AuthPage'; export { AuthPage }",
    'no-restricted-imports',
    file,
  )
  await rejects(
    "import { AuthPage } from '../account/AuthPage'; export { AuthPage }",
    'no-restricted-imports',
    file,
  )
})

test('page-local imports and shared API imports remain valid', async () => {
  assert.deepEqual(
    await messages(
      "import type { User } from '@/shared/api/account'; export function name(user: User) { return user.username }",
    ),
    [],
  )
  assert.deepEqual(
    await messages(
      "import { getUsers } from './api'; export { getUsers }",
      'src/pages/users/UsersPage.tsx',
    ),
    [],
  )
})

test('requests cannot bypass the client, while handled API calls are valid', async () => {
  await rejects(
    "export async function load() { return fetch('/api/v1/users/me') }",
    'no-restricted-globals',
  )
  await rejects(
    "export async function load() { return window.fetch('/api/v1/users/me') }",
    'no-restricted-properties',
  )
  await rejects(
    "export async function load() { return globalThis.fetch('/api/v1/users/me') }",
    'no-restricted-properties',
  )
  assert.deepEqual(
    await messages(
      "import { getUser } from '@/shared/api/account'; export async function load() { return getUser() }",
    ),
    [],
  )
  const client = await readFile(root + 'src/shared/api/client.ts', 'utf8')
  assert.deepEqual(await messages(client, 'src/shared/api/client.ts'), [])
})

test('type-aware lint detects floating promises', async () => {
  await rejects('Promise.resolve(1)', '@typescript-eslint/no-floating-promises')
  assert.deepEqual(
    await messages('export async function value() { return await Promise.resolve(1) }'),
    [],
  )
})

test('global styles load only in the entry and JSX styles use CSS Modules', async () => {
  await rejects("import '@/styles/index.css'", 'no-restricted-syntax')
  await rejects(
    'export function Example() { return <p style={{ color: "red" }}>text</p> }',
    'no-restricted-syntax',
    'src/pages/home/HomePage.tsx',
  )
  assert.deepEqual(await messages("import './styles/index.css'", 'src/main.tsx'), [])
})

async function cssWarnings(code, file = 'src/pages/home/HomePage.module.css') {
  const result = await stylelint.lint({
    code,
    codeFilename: root + file,
    configFile: root + 'stylelint.config.mjs',
  })
  assert.equal(result.results[0].parseErrors.length, 0)
  return result.results[0].warnings
}

test('component colors use tokens instead of literal colors', async () => {
  for (const [color, rule] of [
    ['#fff', 'color-no-hex'],
    ['red', 'color-named'],
    ['rgb(0 0 0)', 'function-disallowed-list'],
  ]) {
    assert.ok(
      (await cssWarnings(`.example { color: ${color}; }`)).some((warning) => warning.rule === rule),
    )
  }
  for (const color of [
    'var(--ink)',
    'currentColor',
    'transparent',
    'color-mix(in srgb, var(--ink), transparent)',
  ]) {
    // CSS keywords are case-insensitive; the standard config uses lowercase spelling.
    assert.deepEqual(await cssWarnings(`.example { color: ${color.toLowerCase()}; }`), [])
  }
  assert.deepEqual(await cssWarnings(':root { --ink: #fff; }', 'src/styles/tokens.css'), [])
})

test('important declarations are rejected except the documented motion override', async () => {
  assert.ok(
    (await cssWarnings('.example { color: var(--ink) !important; }')).some(
      (warning) => warning.rule === 'declaration-no-important',
    ),
  )
  const controls = await readFile(root + 'src/styles/controls.css', 'utf8')
  assert.deepEqual(await cssWarnings(controls, 'src/styles/controls.css'), [])
})
