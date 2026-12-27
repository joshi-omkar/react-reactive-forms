import { computed, signal, type ReadonlySignal } from '@preact/signals-core'
import { getKey, withKey } from './data'

/**
 * Where a field's value and initial value live. The whole form's data is held
 * once, at the root; every other slot reads from and writes through its parent.
 */
export interface Slot {
  readonly value: ReadonlySignal<unknown>
  readonly initial: ReadonlySignal<unknown>
  write(value: unknown): void
  writeInitial(value: unknown): void
}

export function rootSlot(initialValue: unknown): Slot {
  const value = signal(initialValue)
  const initial = signal(initialValue)
  return {
    value,
    initial,
    write: (next) => void (value.value = next),
    writeInitial: (next) => void (initial.value = next),
  }
}

export function propertySlot(parent: Slot, key: string): Slot {
  return {
    value: computed(() => getKey(parent.value.value, key)),
    initial: computed(() => getKey(parent.initial.value, key)),
    write: (next) => parent.write(withKey(parent.value.peek(), key, next)),
    writeInitial: (next) =>
      parent.writeInitial(withKey(parent.initial.peek(), key, next)),
  }
}

/**
 * A row's slot follows the row when it moves. A row that isn't part of the
 * array's initial value (it was appended, say) has an initial value of its own.
 */
export class RowSlot implements Slot {
  /** Position in the array, or -1 once removed. */
  readonly index = signal(-1)
  /** Position in the array's initial value, or -1. */
  readonly initialIndex = signal(-1)

  private readonly lastValue = signal<unknown>(undefined)
  private readonly ownInitial = signal<unknown>(undefined)

  constructor(
    private readonly parent: Slot,
    ownInitial: unknown
  ) {
    this.ownInitial.value = ownInitial
  }

  readonly value = computed(() =>
    this.index.value < 0
      ? this.lastValue.value
      : getKey(this.parent.value.value, this.index.value)
  )

  readonly initial = computed(() =>
    this.initialIndex.value < 0
      ? this.ownInitial.value
      : getKey(this.parent.initial.value, this.initialIndex.value)
  )

  write(next: unknown) {
    const index = this.index.peek()
    if (index < 0) this.lastValue.value = next
    else this.parent.write(withKey(this.parent.value.peek(), index, next))
  }

  writeInitial(next: unknown) {
    const index = this.initialIndex.peek()
    if (index < 0) this.ownInitial.value = next
    else {
      this.parent.writeInitial(withKey(this.parent.initial.peek(), index, next))
    }
  }

  /** Keeps the current value, but stops being part of the array. */
  detach() {
    const { value, initial } = this
    const [last, own] = [value.peek(), initial.peek()]
    this.lastValue.value = last
    this.ownInitial.value = own
    this.index.value = -1
    this.initialIndex.value = -1
  }
}
