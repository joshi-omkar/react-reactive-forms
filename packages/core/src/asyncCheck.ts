import {
  computed,
  effect,
  signal,
  untracked,
  type ReadonlySignal,
} from '@preact/signals-core'
import { segmentsOf, type AsyncRuleEntry, type Segment } from './rules'
import type { FieldError, PathRef, RuleResult } from './types'

export const NO_ERRORS: readonly FieldError[] = Object.freeze([])

export function toErrors(result: RuleResult): readonly FieldError[] {
  if (!result) return NO_ERRORS
  return Array.isArray(result) ? result : [result as FieldError]
}

interface Run {
  inputs: unknown[]
  controller: AbortController
  timer?: ReturnType<typeof setTimeout>
}

interface Outcome {
  inputs: unknown[]
  errors: readonly FieldError[]
  crashed: boolean
}

interface Options {
  entry: AsyncRuleEntry
  /** Whether the rule should run at all. */
  enabled: ReadonlySignal<boolean>
  value: ReadonlySignal<unknown>
  read(segments: readonly Segment[]): unknown
  /** Whether to run without waiting for the debounce time. */
  immediate(): boolean
}

const sameInputs = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((input, i) => Object.is(input, b[i]))

/**
 * One async rule on one field.
 *
 * An outcome is kept with the inputs that produced it (the field's value, plus
 * any fields read through `valueOf`), and counts only while those inputs are
 * current. "Pending" is therefore derived, and a late result can't apply.
 */
export class AsyncCheck {
  private readonly outcome = signal<Outcome | null>(null)
  private readonly dependencies: (readonly Segment[])[] = []
  private readonly dependencyCount = signal(0)
  private run: Run | null = null
  private stopEffect?: () => void

  constructor(private readonly options: Options) {}

  private readonly inputs = computed(() => {
    this.dependencyCount.value
    return [
      this.options.value.value,
      ...this.dependencies.map((segments) => this.options.read(segments)),
    ]
  })

  private readonly current = computed(() => {
    const outcome = this.outcome.value
    return outcome && sameInputs(outcome.inputs, this.inputs.value)
      ? outcome
      : null
  })

  readonly errors = computed(() =>
    this.options.enabled.value ? (this.current.value?.errors ?? NO_ERRORS) : NO_ERRORS
  )

  readonly pending = computed(
    () => this.options.enabled.value && this.current.value === null
  )

  start() {
    this.stopEffect = effect(() => {
      const inputs = this.inputs.value
      if (!this.pending.value) this.cancel()
      else if (!this.run || !sameInputs(this.run.inputs, inputs)) {
        untracked(() => this.begin(inputs))
      }
    })
  }

  stop() {
    this.stopEffect?.()
    this.cancel()
  }

  /** Runs a waiting rule now, and forgets a crash so that it is retried. */
  hurry() {
    if (this.outcome.peek()?.crashed) this.outcome.value = null
    if (this.run?.timer !== undefined) this.execute(this.run)
  }

  private cancel() {
    if (!this.run) return
    clearTimeout(this.run.timer)
    this.run.controller.abort()
    this.run = null
  }

  private begin(inputs: readonly unknown[]) {
    this.cancel()
    const run: Run = { inputs: [...inputs], controller: new AbortController() }
    this.run = run

    const { debounce } = this.options.entry
    if (debounce > 0 && !this.options.immediate()) {
      run.timer = setTimeout(() => this.execute(run), debounce)
    } else {
      this.execute(run)
    }
  }

  private execute(run: Run) {
    clearTimeout(run.timer)
    run.timer = undefined

    const finish = (errors: readonly FieldError[], crashed: boolean) => {
      if (this.run !== run) return
      this.run = null
      this.outcome.value = { inputs: run.inputs, errors, crashed }
    }

    const call = async () =>
      this.options.entry.run({
        value: run.inputs[0],
        signal: run.controller.signal,
        valueOf: <U>(path: PathRef<U>) => this.track(run, segmentsOf(path)) as U,
      })

    call().then(
      (result) => finish(toErrors(result), false),
      (cause) => finish([{ kind: 'asyncValidation', cause }], true)
    )
  }

  /** Reads another field, and makes it one of the inputs from now on. */
  private track(run: Run, segments: readonly Segment[]) {
    const value = untracked(() => this.options.read(segments))
    const known = this.dependencies.some((other) => sameInputs(other, segments))
    if (!known && this.run === run) {
      this.dependencies.push(segments)
      run.inputs.push(value)
      this.dependencyCount.value++
    }
    return value
  }
}
