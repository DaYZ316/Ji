import { LocalizedText } from '../src/shared/ui/LocalizedText.tsx'
import accountFeedbackZh from '../src/pages/account/locales/feedback.zh-CN.ts'
import accountFeedbackEn from '../src/pages/account/locales/feedback.en.ts'
import usersFeedbackZh from '../src/pages/users/locales/feedback.zh-CN.ts'
import usersFeedbackEn from '../src/pages/users/locales/feedback.en.ts'
import exercisesFeedbackZh from '../src/pages/exercises/locales/feedback.zh-CN.ts'
import exercisesFeedbackEn from '../src/pages/exercises/locales/feedback.en.ts'
import exercisesZh from '../src/pages/exercises/locales/zh-CN.ts'
import exercisesEn from '../src/pages/exercises/locales/en.ts'
import accountZh from '../src/pages/account/locales/zh-CN.ts'
import accountEn from '../src/pages/account/locales/en.ts'
import usersZh from '../src/pages/users/locales/zh-CN.ts'
import usersEn from '../src/pages/users/locales/en.ts'
import startupZh from '../src/shared/ui/startup/locales/zh-CN.ts'
import startupEn from '../src/shared/ui/startup/locales/en.ts'
import aiZh from '../src/pages/account/locales/ai.zh-CN.ts'
import aiEn from '../src/pages/account/locales/ai.en.ts'
import welcomeEn from '../src/pages/account/locales/welcome.en.ts'
import authZh from '../src/pages/account/locales/auth.zh-CN.ts'
import authEn from '../src/pages/account/locales/auth.en.ts'
import homeZh from '../src/pages/home/locales/zh-CN.ts'
import homeEn from '../src/pages/home/locales/en.ts'
import jioZh from '../src/pages/training/locales/jio.zh-CN.ts'
import jioEn from '../src/pages/training/locales/jio.en.ts'
import glossaryZh from '../src/shared/ui/glossary/locales/zh-CN.ts'
import glossaryEn from '../src/shared/ui/glossary/locales/en.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createInstance } from 'i18next'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import commonZh from '../src/shared/i18n/locales/zh-CN.ts'
import commonEn from '../src/shared/i18n/locales/en.ts'
import notFoundZh from '../src/pages/not-found/locales/zh-CN.ts'
import notFoundEn from '../src/pages/not-found/locales/en.ts'
import {
  bindLocalePersistence,
  getLocale,
  initializeI18n,
  setLocale,
} from '../src/shared/i18n/i18n.ts'
import { normalizeLocale, readLocale } from '../src/shared/i18n/locale.ts'
import { formatDate, formatNumber } from '../src/shared/i18n/format.ts'
import {
  ApiError,
  describeError,
  errorTone,
  parseProblem,
  RequestFailure,
  splitFieldErrors,
} from '../src/shared/api/errors.ts'
import { ErrorText } from '../src/shared/ui/ErrorText.tsx'
import { validateInterpolationCalls, validateResources } from './resourceValidation.mjs'

const resources = {
  'zh-CN': {
    account: accountZh,
    users: usersZh,
    startup: startupZh,
    ai: aiZh,
    common: commonZh,
    notFound: notFoundZh,
    home: homeZh,
    jio: jioZh,
    auth: authZh,
    welcome: { welcome: accountZh.welcome, oauth: accountZh.oauth },
    accountFeedback: accountFeedbackZh,
    usersFeedback: usersFeedbackZh,
    exercisesFeedback: exercisesFeedbackZh,
    exercises: exercisesZh,
    glossary: glossaryZh,
  },
  en: {
    account: accountEn,
    users: usersEn,
    startup: startupEn,
    ai: aiEn,
    common: commonEn,
    notFound: notFoundEn,
    home: homeEn,
    jio: jioEn,
    auth: authEn,
    welcome: welcomeEn,
    accountFeedback: accountFeedbackEn,
    usersFeedback: usersFeedbackEn,
    exercisesFeedback: exercisesFeedbackEn,
    exercises: exercisesEn,
    glossary: glossaryEn,
  },
}

test('all migrated resources have complete keys, messages and interpolation', () => {
  assert.deepEqual(validateResources(resources), [])
  const valid = {
    'zh-CN': { rows_other: '{{count}} 行' },
    en: { rows_one: '{{count}} row', rows_other: '{{count}} rows' },
  }
  assert.deepEqual(validateResources(valid), [])
  for (const broken of [
    {},
    { rows_one: '' },
    { rows_one: '{{wrong}} row', rows_other: '{{count}} rows' },
  ]) {
    assert.ok(validateResources({ ...valid, en: broken }).length > 0)
  }
})

test('real i18next handles interpolation, plural forms and Chinese fallback', async () => {
  const instance = createInstance()
  await instance.init({
    lng: 'en',
    fallbackLng: 'zh-CN',
    resources: {
      'zh-CN': { translation: { onlyChinese: '中文回退', rows_other: '{{count}} 行' } },
      en: { translation: { rows_one: '{{count}} row', rows_other: '{{count}} rows' } },
    },
  })
  assert.equal(instance.t('rows', { count: 1 }), '1 row')
  assert.equal(instance.t('rows', { count: 2 }), '2 rows')
  assert.equal(instance.t('onlyChinese'), '中文回退')
  await instance.changeLanguage('zh-CN')
  assert.equal(instance.t('rows', { count: 2 }), '2 行')
})

test('preference, document language and stored server errors survive language changes', async () => {
  const saved = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
    },
  })
  globalThis.document = { documentElement: { lang: '' } }
  assert.equal(readLocale(), 'zh-CN')
  saved.set('ji.locale', 'invalid')
  assert.equal(readLocale(), 'zh-CN')
  await initializeI18n(resources)
  assert.equal(globalThis.document.documentElement.lang, 'zh-CN')
  const server = describeError(
    new ApiError(
      400,
      { code: 'VALIDATION_ERROR', detail: '请检查填写内容。', fields: { username: '不能为空' } },
      'zh-CN',
    ),
  )
  const local = describeError(new RequestFailure('network'))
  await setLocale('en')
  assert.equal(getLocale(), 'en')
  assert.equal(saved.get('ji.locale'), 'en')
  assert.equal(readLocale(), 'en')
  saved.set('ji.locale', 'en-US')
  assert.equal(readLocale(), 'en')
  assert.equal(globalThis.document.documentElement.lang, 'en')
  assert.match(
    renderToStaticMarkup(createElement(ErrorText, { error: server })),
    /lang="zh-CN">请检查填写内容。/,
  )
  assert.match(
    renderToStaticMarkup(createElement(ErrorText, { error: local })),
    /lang="en">Couldn’t connect/,
  )
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  assert.equal(readLocale(), 'zh-CN')
  await setLocale('zh-CN')
  assert.equal(getLocale(), 'zh-CN')
  assert.match(
    renderToStaticMarkup(createElement(ErrorText, { error: local })),
    /lang="zh-CN">暂时无法连接/,
  )
  assert.equal(normalizeLocale('en-US'), 'en')
  assert.equal(normalizeLocale('zh-Hans-CN'), 'zh-CN')
})

test('account preference hydration does not write back and user switches persist once', async () => {
  const writes = []
  const unbind = bindLocalePersistence((locale) => writes.push(locale))
  await setLocale('en', false)
  assert.deepEqual(writes, [])
  await setLocale('zh-CN')
  assert.deepEqual(writes, ['zh-CN'])
  unbind()
  await setLocale('en')
  assert.deepEqual(writes, ['zh-CN'])
})

test('Intl formatters use the selected locale and preserve the browser time zone', () => {
  const value = '2026-10-25T04:30:00Z'
  for (const locale of ['zh-CN', 'en']) {
    assert.equal(
      formatDate(value, locale),
      new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(
        new Date(value),
      ),
    )
    assert.equal(formatNumber(12345.6, locale), new Intl.NumberFormat(locale).format(12345.6))
  }
})

test('selector types reject unknown keys and missing interpolation arguments', () => {
  const file = new URL('../node_modules/.tmp/i18n-types.ts', import.meta.url).pathname.replace(
    /^\/(\w:)/,
    '$1',
  )
  const source = `import i18next from 'i18next';
    const resources = { greeting: 'Hello {{name}}' } as const;
    declare module 'i18next' { interface CustomTypeOptions { resources: { translation: typeof resources }; enableSelector: true } }
    i18next.t($ => $.greeting, { name: 'Ji' });
    // @ts-expect-error unknown translation key
    i18next.t($ => $.missing);
    // @ts-expect-error missing interpolation
    i18next.t($ => $.greeting, {});
    // @ts-expect-error wrong interpolation name
    i18next.t($ => $.greeting, { wrong: 'Ji' });`
  const options = {
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  }
  const host = ts.createCompilerHost(options)
  const originalRead = host.readFile.bind(host)
  host.readFile = (path) =>
    path.replaceAll('\\', '/') === file.replaceAll('\\', '/') ? source : originalRead(path)
  const program = ts.createProgram([file], options, host)
  assert.deepEqual(
    ts
      .getPreEmitDiagnostics(program)
      .map(
        (d) =>
          `${d.file?.getLineAndCharacterOfPosition(d.start ?? 0).line}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
      ),
    [],
  )
})

test('CI rejects omitted interpolation options in selector calls', () => {
  const sample = `const { t } = useTranslation('sample'); t($ => $.greeting)`
  assert.equal(
    validateInterpolationCalls(sample, { sample: { greeting: 'Hello {{name}}' } }).length,
    1,
  )
  assert.deepEqual(
    validateInterpolationCalls(
      sample.replace('t($ => $.greeting)', "t($ => $.greeting, { name: 'Ji' })"),
      { sample: { greeting: 'Hello {{name}}' } },
    ),
    [],
  )
  const root = new URL('../src/', import.meta.url)
  for (const file of readdirSync(root, { recursive: true }).filter((file) =>
    /\.tsx?$/.test(file),
  )) {
    assert.deepEqual(
      validateInterpolationCalls(
        readFileSync(new URL(file.replaceAll('\\', '/'), root), 'utf8'),
        resources['zh-CN'],
      ),
      [],
      file,
    )
  }
})

test('requests, refresh retries and in-flight errors use the correct language', async () => {
  globalThis.BroadcastChannel = undefined
  const client = await import('../src/shared/api/client.ts')
  const calls = []
  let release
  globalThis.fetch = async (url, options) => {
    calls.push({ url, locale: options.headers.get('Accept-Language') })
    if (url.endsWith('/csrf'))
      return Response.json({ token: 'test-csrf', headerName: 'X-CSRF-TOKEN' })
    if (url.endsWith('/refresh'))
      return Response.json({ accessToken: 'test-access', expiresAt: '2026-10-25T00:00:00Z' })
    return new Promise((resolve) => {
      release = () =>
        resolve(
          Response.json(
            { code: 'FORBIDDEN', detail: '请求被拒绝。' },
            {
              status: 403,
              headers: { 'Content-Language': 'zh-CN', 'Content-Type': 'application/problem+json' },
            },
          ),
        )
    })
  }
  await setLocale('zh-CN')
  await client.restoreSession()
  const pending = client.requestJson('/api/v1/users/me')
  await setLocale('en')
  const before = calls.length
  release()
  await assert.rejects(pending, (error) => error.locale === 'zh-CN' && error.code === 'FORBIDDEN')
  assert.equal(calls.length, before, 'language changes must not trigger requests')
  globalThis.fetch = async (url, options) => {
    calls.push({ url, locale: options.headers.get('Accept-Language') })
    if (url.endsWith('/csrf'))
      return Response.json({ token: 'test-csrf', headerName: 'X-CSRF-TOKEN' })
    if (url.endsWith('/refresh'))
      return Response.json({ accessToken: 'test-access', expiresAt: '2026-10-25T00:00:00Z' })
    return calls.filter((call) => call.url === url && call.locale === 'en').length === 1
      ? Response.json(
          { code: 'UNAUTHENTICATED', detail: 'Please sign in.' },
          {
            status: 401,
            headers: { 'Content-Language': 'en', 'Content-Type': 'application/problem+json' },
          },
        )
      : Response.json({ id: 'test' })
  }
  assert.deepEqual(await client.requestJson('/api/v1/users/me'), { id: 'test' })
  assert.ok(calls.slice(before).every((call) => call.locale === 'en'))
  assert.equal(describeError(new ApiError(502, {})).key, 'unavailable')
})

test('feedback distinguishes transport failures, uncertain writes and application errors', () => {
  assert.equal(describeError(new RequestFailure('network')).key, 'network')
  assert.equal(describeError(new RequestFailure('timeout')).key, 'timeout')
  assert.equal(describeError(new RequestFailure('invalidResponse')).key, 'invalidResponse')
  assert.equal(describeError(new RequestFailure('network', true)).key, 'unknownOutcome')
  assert.equal(describeError(new RequestFailure('timeout', true)).key, 'unknownOutcome')
  assert.equal(describeError(new TypeError('private implementation detail')).key, 'request')
  assert.equal(errorTone(describeError(new RequestFailure('timeout', true))), 'warning')
  assert.equal(
    errorTone(
      describeError(new ApiError(401, { code: 'UNAUTHENTICATED', detail: 'Log in again.' }, 'en')),
    ),
    'warning',
  )
  assert.equal(
    errorTone(
      describeError(
        new ApiError(
          401,
          { code: 'INVALID_CREDENTIALS', detail: 'Incorrect username or password.' },
          'en',
        ),
      ),
    ),
    'error',
  )
})

test('only valid problem documents become user-facing server text', () => {
  for (const value of [
    null,
    [],
    'private stack',
    { error: 'stack' },
    { detail: 42 },
    { detail: 'Invalid', fields: ['private'] },
    { detail: 'Invalid', fields: { name: {} } },
  ]) {
    assert.equal(parseProblem(value), undefined)
  }
  const valid = {
    detail: 'Check your username.',
    code: 'VALIDATION_ERROR',
    fields: { username: 'Use 6–32 characters.' },
  }
  assert.equal(parseProblem(valid).fields.username, valid.fields.username)
})

test('field errors retain their response language and unknown fields get one fallback', () => {
  const failure = new ApiError(
    400,
    { detail: 'Check your information.', fields: { nickname: 'Use 32 characters or fewer.' } },
    'en',
  )
  const known = splitFieldErrors(failure, ['nickname'])
  assert.equal(known.error, undefined)
  assert.deepEqual(known.fields.nickname, {
    kind: 'server',
    message: 'Use 32 characters or fewer.',
    locale: 'en',
  })
  const mixed = splitFieldErrors(
    new ApiError(
      400,
      { detail: 'Check your information.', fields: { nickname: 'Too long.', other: 'Invalid.' } },
      'en',
    ),
    ['nickname'],
  )
  assert.ok(mixed.fields.nickname)
  assert.equal(mixed.error.message, 'Check your information.')
  assert.ok(splitFieldErrors(failure, []).error)
  assert.ok(
    splitFieldErrors(
      new ApiError(409, { code: 'USERNAME_TAKEN', detail: 'Choose another username.' }, 'en'),
      ['username'],
    ).fields.username,
  )
  assert.ok(
    splitFieldErrors(
      new ApiError(400, { code: 'WRONG_PASSWORD', detail: 'Check your current password.' }, 'en'),
      ['currentPassword'],
    ).fields.currentPassword,
  )
})

test('existing local success messages translate at render time without changing server field text', async () => {
  await setLocale('en')
  const success = createElement(LocalizedText, {
    ns: 'accountFeedback',
    children: (t) => t(($) => $.profileSaved),
  })
  assert.match(renderToStaticMarkup(success), /lang="en">Profile saved<\/span>/)
  const connected = createElement(LocalizedText, {
    ns: 'accountFeedback',
    children: (t) => t(($) => $.connected, { provider: 'GitHub' }),
  })
  assert.match(renderToStaticMarkup(connected), /GitHub account connected/)
  const original = { kind: 'server', message: 'Use fewer characters.', locale: 'en' }
  await setLocale('zh-CN')
  assert.match(renderToStaticMarkup(success), /lang="zh-CN">资料已保存/)
  assert.match(
    renderToStaticMarkup(createElement(ErrorText, { error: original })),
    /lang="en">Use fewer characters/,
  )
  await setLocale('en')
  const uncertain = { kind: 'local', key: 'unknownOutcome' }
  assert.match(
    renderToStaticMarkup(createElement(ErrorText, { error: uncertain, context: 'save' })),
    /whether your changes were saved/,
  )
  assert.doesNotMatch(
    renderToStaticMarkup(createElement(ErrorText, { error: uncertain })),
    /changes were saved/,
  )
})
