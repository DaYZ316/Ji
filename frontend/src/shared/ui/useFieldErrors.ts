import { type FormEvent, useState } from 'react'
import { type ErrorDescription, splitFieldErrors } from '@/shared/api/errors'

export function useFieldErrors(names: readonly string[]) {
  const [fields, setFields] = useState<Record<string, ErrorDescription>>({})

  function clear(name?: string) {
    setFields((current) => {
      if (!name) return Object.keys(current).length ? {} : current
      const confirmation = current.confirmPassword
      const clearConfirmation =
        (name === 'password' || name === 'newPassword') &&
        confirmation?.kind === 'local' &&
        confirmation.key === 'passwordMismatch'
      if (!current[name] && !clearConfirmation) return current
      return Object.fromEntries(
        Object.entries(current).filter(
          ([key]) => key !== name && !(clearConfirmation && key === 'confirmPassword'),
        ),
      )
    })
  }

  function set(name: string, error: ErrorDescription) {
    setFields((current) => ({ ...current, [name]: error }))
  }

  function accept(error: unknown) {
    const result = splitFieldErrors(error, names)
    setFields(result.fields)
    return result.error
  }

  function onInput(event: FormEvent<HTMLFormElement>) {
    const input = event.target
    if (
      input instanceof HTMLInputElement ||
      input instanceof HTMLSelectElement ||
      input instanceof HTMLTextAreaElement
    ) {
      if (!names.includes(input.name)) return
      clear(input.name)
    }
  }

  function onInvalid(event: FormEvent<HTMLFormElement>) {
    const input = event.target
    if (
      !(
        input instanceof HTMLInputElement ||
        input instanceof HTMLSelectElement ||
        input instanceof HTMLTextAreaElement
      ) ||
      !names.includes(input.name)
    )
      return
    event.preventDefault()
    const validity = input.validity
    let error: ErrorDescription = { kind: 'local', key: 'format' }
    if (validity.valueMissing) error = { kind: 'local', key: 'required' }
    else if ('minLength' in input && validity.tooShort)
      error = { kind: 'local', key: 'minLength', values: { min: input.minLength } }
    else if ('maxLength' in input && validity.tooLong)
      error = { kind: 'local', key: 'maxLength', values: { max: input.maxLength } }
    else if (input instanceof HTMLInputElement && validity.rangeUnderflow)
      error = { kind: 'local', key: 'minimum', values: { min: input.min } }
    else if (input instanceof HTMLInputElement && validity.rangeOverflow)
      error = { kind: 'local', key: 'maximum', values: { max: input.max } }
    else if (input instanceof HTMLInputElement && validity.stepMismatch)
      error = { kind: 'local', key: 'step', values: { step: input.step } }
    set(input.name, error)
    if (event.currentTarget.querySelector(':invalid') === input) input.focus()
  }

  function props(name: string) {
    return {
      name,
      'aria-invalid': !!fields[name],
      'aria-describedby': fields[name] ? 'field-error-' + name : undefined,
    }
  }

  return { fields, clear, set, accept, onInput, onInvalid, props }
}
