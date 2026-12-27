import { computed, signal } from '@preact/signals-core'
import { AsyncCheck, NO_ERRORS, toErrors } from './asyncCheck'
import { getKey, isEqual, isPlainObject } from './data'
import { ROW, segmentsOf, type RuleSet, type Segment } from './rules'
import { propertySlot, RowSlot, type Slot } from './slot'
import type {
  Field,
  FieldError,
  FieldRow,
  FieldState,
  PathRef,
  SubmissionError,
} from './types'

/** What a field node needs from the form it belongs to. */
export interface NodeHost {
  /** Groups changes, so that listeners hear about them once. */
  mutate(change: () => void): void
  /** Starts a check once the current group of changes is complete. */
  enqueue(check: AsyncCheck): void
  /** Whether async rules should skip their debounce time. */
  hurrying(): boolean
}

const nodes = new WeakMap<object, FieldNode>()

export function nodeOf(field: unknown): FieldNode {
  const node = nodes.get(field as object)
  if (!node) throw new Error('Expected a field from `form.fields`.')
  return node
}

const INDEX = /^\d+$/
let nextKey = 0

/**
 * The state of one field. Nodes are created for fields that have rules, for
 * rows, and for any field that has been asked for.
 */
export class FieldNode {
  readonly ref: Field<any>
  private readonly properties = new Map<string, FieldNode>()
  private readonly propertyCount = signal(0)
  private readonly rows = signal<readonly FieldNode[]>([])
  private readonly ownTouched = signal(false)
  private readonly checks: AsyncCheck[]
  private readonly row: FieldRow<any>
  private stopped: boolean

  constructor(
    readonly host: NodeHost,
    private readonly parent: FieldNode | null,
    private readonly segment: Segment,
    private readonly slot: Slot,
    private readonly rules: RuleSet | undefined,
    /** The value this field is about to have, if it isn't written yet. */
    value: unknown
  ) {
    this.stopped = parent?.stopped ?? false
    this.ref = this.createRef()
    this.row = { key: `row-${++nextKey}`, field: this.ref }
    this.checks = (rules?.async ?? []).map(
      (entry) =>
        new AsyncCheck({
          entry,
          enabled: this.asyncEnabled,
          value: slot.value,
          read: (segments) => this.read(segments),
          immediate: () => host.hurrying(),
        })
    )
    rules?.children.forEach((_, key) => {
      if (key !== ROW) this.addProperty(key, getKey(value, key))
    })
    this.fitRows(value)
    if (!this.stopped) this.checks.forEach((check) => host.enqueue(check))
  }

  private createRef(): Field<any> {
    const ref = new Proxy(Object.freeze({}), {
      get: (_, key) => {
        if (typeof key !== 'string') return undefined
        if (Array.isArray(this.slot.value.peek())) {
          return INDEX.test(key) ? this.rows.peek()[Number(key)]?.ref : undefined
        }
        return this.property(key).ref
      },
    })
    nodes.set(ref, this)
    return ref as Field<any>
  }

  // -----------------------------
  // Derived state
  // -----------------------------

  /** Rules inside a missing object don't apply. */
  private readonly exists = computed(
    () => !this.parent || this.parent.slot.value.value != null
  )

  private lastErrors = NO_ERRORS
  private readonly syncErrors = computed(() => {
    const rules = this.rules?.sync ?? []
    if (!this.exists.value || rules.length === 0) return NO_ERRORS

    const context = {
      value: this.slot.value.value,
      valueOf: <U>(path: PathRef<U>) => this.read(segmentsOf(path)) as U,
    }
    const errors = rules.flatMap((rule) => toErrors(rule(context)))
    // Reuse equal errors, so that a rerun alone doesn't count as a change.
    if (!isEqual(errors, this.lastErrors)) this.lastErrors = errors
    return this.lastErrors
  })

  private readonly asyncEnabled = computed(
    () =>
      this.exists.value &&
      this.syncErrors.value.length === 0 &&
      !this.children().some((child) => child.invalid.value)
  )

  private readonly errors = computed((): readonly FieldError[] => {
    if (this.syncErrors.value.length > 0) return this.syncErrors.value
    const failed = this.checks.filter((check) => check.errors.value.length > 0)
    if (failed.length === 0) return NO_ERRORS
    return failed.flatMap((check) => check.errors.value)
  })

  private readonly invalid = computed(
    (): boolean =>
      this.errors.value.length > 0 ||
      this.children().some((child) => child.invalid.value)
  )

  readonly pending = computed(
    (): boolean =>
      !this.invalid.value &&
      (this.checks.some((check) => check.pending.value) ||
        this.children().some((child) => child.pending.value))
  )

  private readonly touched = computed(
    (): boolean =>
      this.ownTouched.value || this.children().some((child) => child.touched.value)
  )

  private readonly dirty = computed(
    () => !isEqual(this.slot.value.value, this.slot.initial.value)
  )

  private readonly fieldRows = computed(() =>
    this.rows.value.map((node) => node.row)
  )

  readonly state = computed(
    (): FieldState<any> => ({
      value: this.slot.value.value,
      errors: this.errors.value,
      valid: !this.invalid.value && !this.pending.value,
      invalid: this.invalid.value,
      pending: this.pending.value,
      dirty: this.dirty.value,
      touched: this.touched.value,
      rows: this.fieldRows.value,
    })
  )

  // -----------------------------
  // Changes
  // -----------------------------

  setValue(value: unknown) {
    this.host.mutate(() => {
      this.fit(value)
      this.slot.write(value)
    })
  }

  touch() {
    this.ownTouched.value = true
  }

  /** Touches this field and everything in it. */
  touchAll() {
    this.touch()
    const value = this.slot.value.peek()
    if (isPlainObject(value)) {
      Object.keys(value).forEach((key) => this.property(key))
    }
    this.currentChildren().forEach((child) => child.touchAll())
  }

  reset() {
    this.host.mutate(() => {
      const value = this.slot.initial.peek()
      this.restore(value)
      this.slot.write(value)
    })
  }

  resetTo(value: unknown) {
    this.host.mutate(() => {
      this.slot.writeInitial(value)
      this.fit(value)
      this.slot.write(value)
      this.rebase()
    })
  }

  insert(index: number, value: unknown) {
    this.changeRows((rows) => {
      assertIndex(index, rows.length)
      rows.splice(index, 0, this.createRow(value))
    }, value)
  }

  append(value: unknown) {
    this.insert(this.rows.peek().length, value)
  }

  remove(index: number) {
    this.changeRows((rows) => {
      assertIndex(index, rows.length - 1)
      rows.splice(index, 1)
    })
  }

  move(from: number, to: number) {
    this.changeRows((rows) => {
      assertIndex(from, rows.length - 1)
      assertIndex(to, rows.length - 1)
      rows.splice(to, 0, ...rows.splice(from, 1))
    })
  }

  hurry() {
    this.checks.forEach((check) => check.hurry())
    this.currentChildren().forEach((child) => child.hurry())
  }

  collectErrors(path: readonly (string | number)[] = []): SubmissionError[] {
    const own = this.errors.peek().map((e) => ({ ...e, path: path.join('.') }))
    const inProperties = [...this.properties].flatMap(([key, child]) =>
      child.collectErrors([...path, key])
    )
    const inRows = this.rows
      .peek()
      .flatMap((row, index) => row.collectErrors([...path, index]))
    return [...own, ...inProperties, ...inRows]
  }

  // -----------------------------
  // Tree
  // -----------------------------

  private children(): FieldNode[] {
    this.propertyCount.value
    return [...this.properties.values(), ...this.rows.value]
  }

  private currentChildren(): FieldNode[] {
    return [...this.properties.values(), ...this.rows.peek()]
  }

  private property(key: string): FieldNode {
    const existing = this.properties.get(key)
    if (existing) return existing
    this.host.mutate(() =>
      this.addProperty(key, getKey(this.slot.value.peek(), key))
    )
    return this.properties.get(key)!
  }

  private addProperty(key: string, value: unknown) {
    const slot = propertySlot(this.slot, key)
    const rules = this.rules?.children.get(key)
    const node = new FieldNode(this.host, this, key, slot, rules, value)
    this.properties.set(key, node)
    this.propertyCount.value = this.properties.size
  }

  private createRow(value: unknown): FieldNode {
    const slot = new RowSlot(this.slot, value)
    const rules = this.rules?.children.get(ROW)
    return new FieldNode(this.host, this, ROW, slot, rules, value)
  }

  /** Changes the rows, then makes the array's value match them. */
  private changeRows(change: (rows: FieldNode[]) => void, added?: unknown) {
    this.host.mutate(() => {
      const before = this.rows.peek()
      const rows = [...before]
      change(rows)
      const value = rows.map((row) =>
        before.includes(row) ? row.slot.value.peek() : added
      )
      this.setRows(rows)
      this.slot.write(value)
    })
  }

  private setRows(rows: readonly FieldNode[]) {
    this.rows.peek().forEach((row) => {
      if (!rows.includes(row)) row.detach()
    })
    rows.forEach((row, index) => {
      ;(row.slot as RowSlot).index.value = index
    })
    this.rows.value = rows
  }

  private detach() {
    ;(this.slot as RowSlot).detach()
    this.stop()
  }

  private stop() {
    this.stopped = true
    this.checks.forEach((check) => check.stop())
    this.currentChildren().forEach((child) => child.stop())
  }

  /** Makes the rows in this field match a value that is about to be written. */
  private fit(value: unknown) {
    this.fitRows(value)
    this.properties.forEach((child, key) => child.fit(getKey(value, key)))
    this.rows.peek().forEach((row, index) => row.fit(getKey(value, index)))
  }

  /** Matches rows by position, adding or removing them at the end. */
  private fitRows(value: unknown) {
    const values = Array.isArray(value) ? value : []
    const rows = this.rows.peek()
    if (rows.length === values.length) return

    const initial = this.slot.initial.peek()
    const initialLength = Array.isArray(initial) ? initial.length : 0
    const used = new Set(rows.map((row) => (row.slot as RowSlot).initialIndex.peek()))

    const next = rows.slice(0, values.length)
    for (let i = next.length; i < values.length; i++) {
      const row = this.createRow(values[i])
      if (i < initialLength && !used.has(i)) row.setInitialIndex(i)
      next.push(row)
    }
    this.setRows(next)
  }

  /** Brings back the rows of the initial value, and clears touched. */
  private restore(value: unknown) {
    this.ownTouched.value = false
    const values = Array.isArray(value) ? value : []
    if (values.length > 0 || this.rows.peek().length > 0) {
      const byInitialIndex = new Map(
        this.rows
          .peek()
          .map((row) => [(row.slot as RowSlot).initialIndex.peek(), row])
      )
      this.setRows(
        values.map((rowValue, index) => {
          const existing = byInitialIndex.get(index)
          if (existing) return existing
          const row = this.createRow(rowValue)
          row.setInitialIndex(index)
          return row
        })
      )
    }
    this.properties.forEach((child, key) => child.restore(getKey(value, key)))
    this.rows.peek().forEach((row, index) => row.restore(getKey(value, index)))
  }

  /** Treats the current rows as the initial ones, and clears touched. */
  private rebase() {
    this.ownTouched.value = false
    this.rows.peek().forEach((row, index) => row.setInitialIndex(index))
    this.currentChildren().forEach((child) => child.rebase())
  }

  private setInitialIndex(index: number) {
    ;(this.slot as RowSlot).initialIndex.value = index
  }

  /** Reads another field, staying within the same row where paths overlap. */
  private read(segments: readonly Segment[]): unknown {
    const ancestors: FieldNode[] = []
    for (let node: FieldNode | null = this; node; node = node.parent) {
      ancestors.unshift(node)
    }

    let depth = 0
    while (
      depth < segments.length &&
      ancestors[depth + 1]?.segment === segments[depth]
    ) {
      depth++
    }

    return segments.slice(depth).reduce<unknown>((value, segment) => {
      if (segment === ROW) {
        throw new Error(
          "A rule can't read a field of another array's row. Read the array instead."
        )
      }
      return getKey(value, segment)
    }, ancestors[depth].slot.value.value)
  }
}

function assertIndex(index: number, max: number) {
  if (!Number.isInteger(index) || index < 0 || index > max) {
    throw new RangeError(`There is no row at index ${index}.`)
  }
}
