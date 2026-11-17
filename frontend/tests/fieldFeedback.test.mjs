import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as React from 'react'
import { ApiError } from '../src/shared/api/errors.ts'

let state
mock.module('react', {
  namedExports: {
    ...React,
    useState: (initial) => [
      (state ??= initial),
      (value) => {
        state = typeof value === 'function' ? value(state) : value
      },
    ],
  },
})
const { useFieldErrors } = await import('../src/shared/ui/useFieldErrors.ts')

class Input {
  name = 'heightCm'
  min = '0.1'
  max = '300'
  step = '0.1'
  minLength = 1
  maxLength = 32
  validity = {}
  focused = false

  focus() {
    this.focused = true
  }
}

class Select extends Input {}

class Textarea extends Input {}

function setup(t) {
  state = undefined
  for (const [key, value] of Object.entries({
    HTMLInputElement: Input,
    HTMLSelectElement: Select,
    HTMLTextAreaElement: Textarea,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else delete globalThis[key]
    })
  }
}

test('native constraints store semantic keys, connect feedback and clear edited fields', (t) => {
  setup(t)
  const input = new Input()
  for (const [flag, key] of [
    ['valueMissing', 'required'],
    ['rangeUnderflow', 'minimum'],
    ['rangeOverflow', 'maximum'],
    ['stepMismatch', 'step'],
    ['tooLong', 'maxLength'],
    ['tooShort', 'minLength'],
    ['patternMismatch', 'format'],
  ]) {
    input.validity = { [flag]: true }
    let prevented = false
    useFieldErrors(['heightCm']).onInvalid({
      target: input,
      currentTarget: { querySelector: () => input },
      preventDefault() {
        prevented = true
      },
    })
    const feedback = useFieldErrors(['heightCm'])
    assert.equal(feedback.fields.heightCm.key, key)
    assert.equal(feedback.props('heightCm')['aria-describedby'], 'field-error-heightCm')
    assert.equal(prevented, true)
    assert.equal(input.focused, false)
    feedback.onInput({ target: input })
    assert.equal(useFieldErrors(['heightCm']).fields.heightCm, undefined)
  }
})

test('handled server fields stay inline and unexpected fields retain a notification fallback', (t) => {
  setup(t)
  const known = new ApiError(
    400,
    { detail: 'Check the form.', fields: { heightCm: 'Use up to 300 cm.' } },
    'en',
  )
  assert.equal(useFieldErrors(['heightCm']).accept(known), undefined)
  assert.equal(useFieldErrors(['heightCm']).fields.heightCm.locale, 'en')
  const mixed = new ApiError(
    400,
    { detail: 'Check the form.', fields: { heightCm: 'Use up to 300 cm.', other: 'Required.' } },
    'en',
  )
  assert.equal(useFieldErrors(['heightCm']).accept(mixed).message, 'Check the form.')
  useFieldErrors(['heightCm']).clear()
  assert.deepEqual(useFieldErrors(['heightCm']).fields, {})
})

test('editing either password clears the shared mismatch feedback', (t) => {
  setup(t)
  const input = new Input()
  input.name = 'password'
  const names = ['password', 'confirmPassword']
  useFieldErrors(names).set('confirmPassword', { kind: 'local', key: 'passwordMismatch' })
  assert.equal(useFieldErrors(names).fields.confirmPassword.key, 'passwordMismatch')
  useFieldErrors(names).onInput({ target: input })
  assert.equal(useFieldErrors(names).fields.confirmPassword, undefined)
})
