import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createForm,
  each,
  validate,
  validateAsync,
  type AsyncRuleContext,
  type RuleResult,
} from '../src/core'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** An async rule whose calls are settled by hand. */
function manualRule() {
  const calls: {
    value: string
    signal: AbortSignal
    resolve: (result: RuleResult) => void
    reject: (cause: unknown) => void
  }[] = []
  const rule = ({ value, signal }: AsyncRuleContext<string>) =>
    new Promise<RuleResult>((resolve, reject) => {
      calls.push({ value, signal, resolve, reject })
    })
  return { calls, rule }
}
const flush = () => vi.advanceTimersByTimeAsync(0)

describe('validateAsync', () => {
  it('is pending until the rule settles, notifying once per step', async () => {
    const { calls, rule } = manualRule()
    const form = createForm({
      initialValues: { name: '' },
      rules: (f) => {
        validate(f.name, ({ value }) => (value ? null : { kind: 'required' }))
        validateAsync(f.name, rule)
      },
    })
    expect(calls).toHaveLength(0)
    const listener = vi.fn()
    form.subscribe(listener)

    form.setValue(form.fields.name, 'a')
    expect(form.getState()).toMatchObject({ pending: true, valid: false, invalid: false })
    expect(listener).toHaveBeenCalledTimes(1)

    calls[0].resolve({ kind: 'taken' })
    await flush()
    expect(form.getState(form.fields.name)).toMatchObject({
      invalid: true,
      errors: [{ kind: 'taken' }],
    })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('aborts and ignores an outdated run', async () => {
    const { calls, rule } = manualRule()
    const form = createForm({
      initialValues: { name: 'bad' },
      rules: (f) => validateAsync(f.name, rule),
    })
    form.setValue(form.fields.name, 'good')
    expect(calls[0].signal.aborted).toBe(true)
    calls[1].resolve(null)
    await flush()
    calls[0].resolve({ kind: 'taken' })
    await flush()
    expect(form.getState()).toMatchObject({ valid: true, value: { name: 'good' } })
  })

  it('reports invalid, not pending, when another field is invalid', () => {
    const { rule } = manualRule()
    const form = createForm({
      initialValues: { a: 'x', b: '' },
      rules: (f) => {
        validateAsync(f.a, rule)
        validate(f.b, () => ({ kind: 'bad' }))
      },
    })
    expect(form.getState()).toMatchObject({ invalid: true, pending: false })
    expect(form.getState(form.fields.a).pending).toBe(true)
  })

  it('waits for the debounce time', async () => {
    const rule = vi.fn(async () => null)
    const form = createForm({
      initialValues: { name: '' },
      rules: (f) => validateAsync(f.name, rule, { debounce: 300 }),
    })
    await vi.advanceTimersByTimeAsync(200)
    form.setValue(form.fields.name, 'a')
    await vi.advanceTimersByTimeAsync(299)
    expect(rule).not.toHaveBeenCalled()
    expect(form.getState().pending).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(rule).toHaveBeenCalledTimes(1)
    expect(form.getState().valid).toBe(true)
  })

  it('reruns when a field read after an await changes, and only then', async () => {
    const rule = vi.fn()
    const form = createForm({
      initialValues: { name: 'n', team: 'red', other: '' },
      rules: (f) =>
        validateAsync(f.name, async ({ valueOf }) => {
          await Promise.resolve()
          const team = valueOf(f.team)
          rule(team)
          return team === 'blue' ? { kind: 'taken' } : null
        }),
    })
    await flush()
    form.setValue(form.fields.other, 'x')
    await flush()
    expect(rule).toHaveBeenCalledTimes(1)
    form.setValue(form.fields.team, 'blue')
    expect(form.getState().pending).toBe(true)
    await flush()
    expect(rule).toHaveBeenCalledTimes(2)
    expect(form.getState().valid).toBe(false)
  })

  it('stops for a removed row', () => {
    const { calls, rule } = manualRule()
    const form = createForm({
      initialValues: { items: [{ name: 'a' }, { name: 'b' }] },
      rules: (f) => each(f.items, (item) => validateAsync(item.name, rule)),
    })
    form.remove(form.fields.items, 0)
    expect(calls.map((call) => call.value)).toEqual(['a', 'b'])
    expect(calls.map((call) => call.signal.aborted)).toEqual([true, false])
  })
})

describe('submit', () => {
  it('accepts a valid form with its value', async () => {
    const form = createForm({ initialValues: { a: '1' } })
    const onValid = vi.fn()
    await expect(form.submit(onValid)).resolves.toBe(true)
    expect(onValid).toHaveBeenCalledWith({ a: '1' })
  })

  it('rejects an invalid form, touching every field and naming the failures', async () => {
    const form = createForm({
      initialValues: { items: [{ name: '' }], note: '' },
      rules: (f) => validate(f.note, () => ({ kind: 'bad' })),
    })
    const [onValid, onInvalid] = [vi.fn(), vi.fn()]
    await expect(form.submit(onValid, onInvalid)).resolves.toBe(false)
    expect(onValid).not.toHaveBeenCalled()
    expect(onInvalid).toHaveBeenCalledWith([{ kind: 'bad', path: 'note' }])
    expect(form.getState(form.fields.items[0]!.name).touched).toBe(true)
  })

  it('skips the debounce, and waits for the latest value', async () => {
    const { calls, rule } = manualRule()
    const form = createForm({
      initialValues: { name: 'a' },
      rules: (f) => validateAsync(f.name, rule, { debounce: 10_000 }),
    })
    const onValid = vi.fn()
    const result = form.submit(onValid)
    expect(calls.map((c) => c.value)).toEqual(['a'])
    form.setValue(form.fields.name, 'b')
    expect(calls.map((c) => c.value)).toEqual(['a', 'b'])
    calls[0].resolve(null)
    await flush()
    expect(onValid).not.toHaveBeenCalled()
    calls[1].resolve(null)
    await expect(result).resolves.toBe(true)
    expect(onValid).toHaveBeenCalledExactlyOnceWith({ name: 'b' })
  })

  it('ignores a second submit until onValid has finished', async () => {
    const form = createForm({ initialValues: {} })
    let finish!: () => void
    const onValid = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const first = form.submit(onValid)
    await flush()
    expect(form.getState().submitting).toBe(true)
    await expect(form.submit(onValid)).resolves.toBe(false)
    finish()
    await first
    expect(onValid).toHaveBeenCalledTimes(1)
    expect(form.getState().submitting).toBe(false)
  })

  it('passes on an error from onValid, and can be submitted again', async () => {
    const form = createForm({ initialValues: {} })
    const error = new Error('offline')
    await expect(form.submit(() => Promise.reject(error))).rejects.toBe(error)
    expect(form.getState().submitting).toBe(false)
  })

  it('reports a crashed rule as an error, and retries it', async () => {
    const { calls, rule } = manualRule()
    const form = createForm({
      initialValues: { name: 'a' },
      rules: (f) => validateAsync(f.name, rule),
    })
    const cause = new Error('offline')
    calls[0].reject(cause)
    await flush()
    expect(form.getState(form.fields.name).errors).toEqual([
      { kind: 'asyncValidation', cause },
    ])
    const result = form.submit(() => {})
    expect(calls).toHaveLength(2)
    calls[1].resolve(null)
    await expect(result).resolves.toBe(true)
  })
})
