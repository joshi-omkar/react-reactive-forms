import { createForm, type FieldPath } from '../src/core'
import { describe, expect, it } from 'vitest'
import { email, maxLength, minLength, pattern, required } from '../src/validators'

function errorsFor<T>(value: T, rule: (path: FieldPath<T>) => void) {
  const form = createForm<{ field: T }>({
    initialValues: { field: value },
    rules: (f) => rule(f.field as FieldPath<T>),
  })
  return form.getState((form.fields as any).field).errors
}

describe('required', () => {
  it.each([[''], [null], [undefined], [[]], [false], [NaN]])('rejects %j', (value) => {
    expect(errorsFor<unknown>(value, (f) => required(f))).toEqual([{ kind: 'required' }])
  })
  it.each([['a'], [0], [['a']], [true]])('accepts %j', (value) => {
    expect(errorsFor<unknown>(value, (f) => required(f))).toEqual([])
  })
})

it('includes the message, and says how long the value should be', () => {
  expect(errorsFor('ab', (f) => minLength(f, 3, { message: 'Too short' }))).toEqual([
    { kind: 'minLength', message: 'Too short', requiredLength: 3, actualLength: 2 },
  ])
  expect(errorsFor(['a', 'b'], (f) => maxLength(f, 1))).toEqual([
    { kind: 'maxLength', requiredLength: 1, actualLength: 2 },
  ])
})

it('checks patterns and emails', () => {
  expect(errorsFor('abc', (f) => pattern(f, /^\d+$/))).toEqual([
    { kind: 'pattern', pattern: '/^\\d+$/' },
  ])
  expect(errorsFor('a@b', (f) => email(f))).toEqual([{ kind: 'email' }])
  expect(errorsFor('a@b.c', (f) => email(f))).toEqual([])
})

it('gives the same answer every time for a global pattern', () => {
  const regex = /\d/g
  for (let i = 0; i < 3; i++) {
    expect(errorsFor('1', (f) => pattern(f, regex))).toEqual([])
  }
})

it('leaves empty values to `required`', () => {
  const all = (f: FieldPath<string>) => {
    minLength(f, 3)
    pattern(f, /x/)
    email(f)
  }
  expect(errorsFor('', all)).toEqual([])
})

it('applies a conditional rule only while its condition holds', () => {
  const form = createForm({
    initialValues: { business: false, company: '' },
    rules: (f) =>
      required(f.company, { when: ({ valueOf }) => valueOf(f.business) }),
  })
  expect(form.getState().valid).toBe(true)
  form.setValue(form.fields.business, true)
  expect(form.getState().valid).toBe(false)
})
