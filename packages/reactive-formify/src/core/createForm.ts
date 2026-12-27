import { batch, computed, effect, signal, untracked } from '@preact/signals-core'
import type { AsyncCheck } from './asyncCheck'
import { FieldNode, nodeOf } from './fieldNode'
import { defineRules } from './rules'
import { rootSlot } from './slot'
import type {
  Field,
  FieldHandle,
  FieldRef,
  Form,
  FormOptions,
  FormState,
  OnInvalid,
  OnValid,
} from './types'

function listen(read: () => unknown, listener: () => void): () => void {
  let started = false
  return effect(() => {
    read()
    if (started) untracked(listener)
    started = true
  })
}

const handles = new WeakMap<FieldNode, FieldHandle<any>>()

/** The operations of a single field, for binding it to a UI. */
export function getFieldHandle<T>(field: FieldRef<T>): FieldHandle<T> {
  const node = nodeOf(field)
  let handle: FieldHandle<any> | undefined = handles.get(node)
  if (!handle) {
    handle = {
      getState: () => node.state.peek(),
      subscribe: (listener) => listen(() => node.state.value, listener),
      setValue: (value) => node.setValue(value),
      touch: () => node.touch(),
      reset: (...value) =>
        value.length > 0 ? node.resetTo(value[0]) : node.reset(),
      append: (value) => node.append(value),
      insert: (index, value) => node.insert(index, value),
      remove: (index) => node.remove(index),
      move: (from, to) => node.move(from, to),
    }
    handles.set(node, handle)
  }
  return handle as FieldHandle<T>
}

export function createForm<T extends object>({
  initialValues,
  rules,
}: FormOptions<T>): Form<T> {
  const submitting = signal(false)
  let hurrying = false
  let depth = 0
  let queue: AsyncCheck[] = []

  const host = {
    mutate(change: () => void) {
      batch(() => {
        depth++
        try {
          change()
        } finally {
          depth--
        }
        if (depth > 0) return
        const checks = queue
        queue = []
        checks.forEach((check) => check.start())
      })
    },
    enqueue: (check: AsyncCheck) => void queue.push(check),
    hurrying: () => hurrying,
  }

  let root!: FieldNode
  host.mutate(() => {
    const slot = rootSlot(initialValues)
    root = new FieldNode(host, null, '', slot, defineRules(rules), initialValues)
  })

  const state = computed(
    (): FormState<any> => ({ ...root.state.value, submitting: submitting.value })
  )

  function handleOf<U>(field: FieldRef<U>): FieldHandle<U> {
    if (nodeOf(field).host !== host) {
      throw new Error('This field belongs to a different form.')
    }
    return getFieldHandle(field)
  }

  /** Waits until no rule is pending, however often values change meanwhile. */
  async function settle() {
    hurrying = true
    try {
      host.mutate(() => root.hurry())
      while (root.pending.peek()) {
        await new Promise<void>((resolve) => {
          const stop = listen(() => root.pending.value, () => {
            resolve()
            queueMicrotask(() => stop())
          })
        })
      }
    } finally {
      hurrying = false
    }
  }

  async function submit(onValid: OnValid<T>, onInvalid?: OnInvalid) {
    if (submitting.peek()) return false
    host.mutate(() => {
      submitting.value = true
      root.touchAll()
    })
    try {
      await settle()
      const { valid, value } = root.state.peek()
      if (valid) await onValid(value)
      else await onInvalid?.(root.collectErrors())
      return valid
    } finally {
      submitting.value = false
    }
  }

  return {
    fields: root.ref as Field<T>,
    getState: (field?: FieldRef<any>) =>
      field ? handleOf(field).getState() : (state.peek() as any),
    subscribe: (listener, field) =>
      field
        ? handleOf(field).subscribe(listener)
        : listen(() => state.value, listener),
    setValue: (field, value) => handleOf(field).setValue(value),
    touch: (field) => handleOf(field).touch(),
    reset: (field?: FieldRef<any>, ...value: [any?]) =>
      field ? handleOf(field).reset(...value) : root.reset(),
    append: (field, value) => handleOf(field).append(value),
    insert: (field, index, value) => handleOf(field).insert(index, value),
    remove: (field, index) => handleOf(field).remove(index),
    move: (field, from, to) => handleOf(field).move(from, to),
    submit,
  }
}
