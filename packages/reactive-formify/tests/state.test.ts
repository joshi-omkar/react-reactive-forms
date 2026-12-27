import { describe, expect, it, vi } from 'vitest'
import { createForm, each, validate, type PathRef } from '../src/core'

const required = (path: PathRef<string>) =>
  validate(path, ({ value }) => (value ? null : { kind: 'required' }))

describe('valid', () => {
  it('is false for a parent with an invalid child, which keeps the error', () => {
    const form = createForm({
      initialValues: { user: { email: '' } },
      rules: (f) => required(f.user.email),
    })
    expect(form.getState()).toMatchObject({ valid: false, invalid: true, errors: [] })
    expect(form.getState(form.fields.user.email).errors).toEqual([{ kind: 'required' }])

    form.setValue(form.fields.user.email, 'a@b.c')
    expect(form.getState().valid).toBe(true)
  })

  it('lists the errors of every failing rule, in order', () => {
    const form = createForm({
      initialValues: { password: '' },
      rules: (f) => {
        required(f.password)
        validate(f.password, ({ value }) =>
          value.length < 6 ? { kind: 'minLength' } : null
        )
      },
    })
    expect(form.getState(form.fields.password).errors).toEqual([
      { kind: 'required' },
      { kind: 'minLength' },
    ])
  })

  it('reruns a rule when another field it reads changes', () => {
    const form = createForm({
      initialValues: { password: 'a', confirm: 'a' },
      rules: (f) =>
        validate(f.confirm, ({ value, valueOf }) =>
          value === valueOf(f.password) ? null : { kind: 'mismatch' }
        ),
    })
    expect(form.getState().valid).toBe(true)
    form.setValue(form.fields.password, 'b')
    expect(form.getState(form.fields.confirm).errors).toEqual([{ kind: 'mismatch' }])
  })

  it('ignores rules inside a missing object', () => {
    const form = createForm<{ address: { city: string } | null }>({
      initialValues: { address: null },
      rules: (f) => required(f.address.city),
    })
    expect(form.getState().valid).toBe(true)
    form.setValue(form.fields.address, { city: '' })
    expect(form.getState().valid).toBe(false)
  })
})

describe('dirty', () => {
  it('means differing from the initial value', () => {
    const form = createForm({ initialValues: { name: 'a' } })
    form.setValue(form.fields.name, 'b')
    expect(form.getState().dirty).toBe(true)
    form.setValue(form.fields.name, 'a')
    expect(form.getState().dirty).toBe(false)
  })

  it('compares arrays, objects and dates by content', () => {
    const form = createForm({
      initialValues: { tags: ['a'], at: new Date(0), o: { x: 1 } },
    })
    form.setValue(form.fields, { tags: ['a'], at: new Date(0), o: { x: 1 } })
    expect(form.getState().dirty).toBe(false)
    form.setValue(form.fields.at, new Date(1))
    expect(form.getState().dirty).toBe(true)
  })
})

describe('reset', () => {
  it('restores initial values and clears dirty and touched everywhere', () => {
    const form = createForm({ initialValues: { user: { name: 'a' } } })
    form.setValue(form.fields.user.name, 'b')
    form.touch(form.fields.user.name)
    form.reset()
    expect(form.getState()).toMatchObject({
      value: { user: { name: 'a' } },
      dirty: false,
      touched: false,
    })
  })

  it('makes a given value the new initial value', () => {
    const form = createForm({ initialValues: { name: 'a' } })
    form.reset(form.fields, { name: 'saved' })
    expect(form.getState()).toMatchObject({ value: { name: 'saved' }, dirty: false })
    form.setValue(form.fields.name, 'x')
    form.reset()
    expect(form.getState().value).toEqual({ name: 'saved' })
  })
})

describe('subscribe', () => {
  it('notifies once per change, at any depth', () => {
    const form = createForm({
      initialValues: { a: { b: { c: '' } } },
      rules: (f) => required(f.a.b.c),
    })
    const listener = vi.fn()
    form.subscribe(listener)
    form.setValue(form.fields.a.b.c, 'x')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('notifies once when one change affects several fields', () => {
    const form = createForm({ initialValues: { a: '', b: '' } })
    const listener = vi.fn()
    form.subscribe(listener)
    form.setValue(form.fields, { a: 'x', b: 'y' })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('notifies about touches, and tells the parent', () => {
    const form = createForm({ initialValues: { a: '' } })
    const listener = vi.fn()
    form.subscribe(listener)
    form.touch(form.fields.a)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(form.getState().touched).toBe(true)
  })

  it('leaves unrelated fields alone and keeps their snapshots', () => {
    const form = createForm({ initialValues: { a: '', b: '' } })
    const listener = vi.fn()
    form.subscribe(listener, form.fields.b)
    const before = form.getState(form.fields.b)
    form.setValue(form.fields.a, 'x')
    expect(listener).not.toHaveBeenCalled()
    expect(form.getState(form.fields.b)).toBe(before)
  })

  it('stops after unsubscribing', () => {
    const form = createForm({ initialValues: { a: '' } })
    const listener = vi.fn()
    form.subscribe(listener)()
    form.setValue(form.fields.a, 'x')
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('rows', () => {
  const create = () =>
    createForm({
      initialValues: { items: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] },
      rules: (f) => each(f.items, (item) => required(item.name)),
    })
  const names = (form: ReturnType<typeof create>) =>
    form.getState().value.items.map((item) => item.name)

  it('keep their key and state when an earlier row is removed', () => {
    const form = create()
    const { items } = form.fields
    form.touch(items[1]!.name)
    form.setValue(items[2]!.name, '')
    const keys = form.getState(items).rows.map((row) => row.key)

    form.remove(items, 0)

    expect(names(form)).toEqual(['b', ''])
    expect(form.getState(items).rows.map((row) => row.key)).toEqual(keys.slice(1))
    expect(form.getState(items[0]!.name)).toMatchObject({ touched: true, valid: true })
    expect(form.getState(items[1]!.name)).toMatchObject({ touched: false, valid: false })
  })

  it('are detached once removed', () => {
    const form = create()
    const removed = form.fields.items[0]!
    form.remove(form.fields.items, 0)
    const listener = vi.fn()
    form.subscribe(listener)

    expect(form.getState(removed.name).value).toBe('a')
    form.setValue(removed.name, '')
    expect(listener).not.toHaveBeenCalled()
    expect(names(form)).toEqual(['b', 'c'])
    expect(form.getState().valid).toBe(true)
  })

  it('can be appended, inserted and moved, notifying once each time', () => {
    const form = create()
    const { items } = form.fields
    const listener = vi.fn()
    form.subscribe(listener)
    form.append(items, { name: 'd' })
    form.insert(items, 0, { name: 'z' })
    form.move(items, 0, 4)
    expect(names(form)).toEqual(['a', 'b', 'c', 'd', 'z'])
    expect(listener).toHaveBeenCalledTimes(3)
    expect(() => form.remove(items, 9)).toThrow(RangeError)
    expect(names(form)).toHaveLength(5)
  })

  it('make the array dirty until the change is undone', () => {
    const form = create()
    form.append(form.fields.items, { name: 'd' })
    expect(form.getState().dirty).toBe(true)
    expect(form.getState(form.fields.items[3]!).dirty).toBe(false)
    form.remove(form.fields.items, 3)
    expect(form.getState().dirty).toBe(false)
  })

  it('follow a whole new value, and obey the rules', () => {
    const form = create()
    form.setValue(form.fields.items, [{ name: 'x' }])
    expect(form.getState(form.fields.items).rows).toHaveLength(1)
    form.setValue(form.fields, { items: [{ name: 'x' }, { name: 'y' }, { name: '' }, { name: 'w' }] })
    expect(form.getState(form.fields.items).rows).toHaveLength(4)
    expect(form.getState(form.fields.items[2]!.name).valid).toBe(false)
  })

  it('return on reset, in their original order', () => {
    const form = create()
    const { items } = form.fields
    form.move(items, 0, 2)
    form.remove(items, 0)
    form.setValue(items[0]!.name, 'changed')
    form.reset()
    expect(names(form)).toEqual(['a', 'b', 'c'])
    expect(form.getState().dirty).toBe(false)
    expect(form.getState(items[2]!.name).value).toBe('c')
  })

  it('keep a dirty row dirty after it moves, and reset it in place', () => {
    const form = create()
    const { items } = form.fields
    form.setValue(items[0]!.name, 'x')
    form.move(items, 0, 1)
    expect(form.getState(items[1]!.name).dirty).toBe(true)
    form.reset(items[1]!.name)
    expect(names(form)).toEqual(['b', 'a', 'c'])
  })

  it('let a rule read another field of the same row', () => {
    const form = createForm({
      initialValues: { ranges: [{ from: 1, to: 2 }, { from: 5, to: 4 }] },
      rules: (f) =>
        each(f.ranges, (r) =>
          validate(r.to, ({ value, valueOf }) =>
            value < valueOf(r.from) ? { kind: 'order' } : null
          )
        ),
    })
    const { ranges } = form.fields
    expect(form.getState(ranges[0]!).valid).toBe(true)
    expect(form.getState(ranges[1]!).valid).toBe(false)
    form.move(ranges, 1, 0)
    expect(form.getState(ranges[0]!).valid).toBe(false)
  })

  it('work in nested arrays', () => {
    const form = createForm({
      initialValues: { groups: [{ tags: ['a'] }] },
      rules: (f) => each(f.groups, (g) => each(g.tags, (t) => required(t))),
    })
    form.append(form.fields.groups, { tags: ['x', ''] })
    expect(form.getState(form.fields.groups[1]!.tags[1]!).valid).toBe(false)
    form.remove(form.fields.groups[1]!.tags, 1)
    expect(form.getState().valid).toBe(true)
    form.reset(form.fields.groups[1]!)
    expect(form.getState().value.groups[1]).toEqual({ tags: ['x', ''] })
  })
})

it('explains misuse', () => {
  const form = createForm({ initialValues: { a: '' } })
  const other = createForm({ initialValues: { a: '' } })
  let leaked!: PathRef<string>
  createForm({ initialValues: { a: '' }, rules: (f) => void (leaked = f.a) })

  expect(() => form.setValue(other.fields.a, 'x')).toThrow('different form')
  expect(() => validate(leaked, () => null)).toThrow('inside the `rules` callback')
  expect(() => form.setValue(leaked as any, 'x')).toThrow('form.fields')
})
