import {
  getFieldHandle,
  type FieldHandle,
  type FieldRef,
  type FieldState,
} from '@react-formflow/core'
import { useMemo, useSyncExternalStore } from 'react'

export interface InputProps {
  value: string
  onChange(event: { target: { value: string } }): void
  onBlur(): void
}

export type FieldBinding<T> = FieldState<T> &
  Omit<FieldHandle<T>, 'getState' | 'subscribe'> & {
    /** Props for a text-like input. Only for fields that hold a string. */
    readonly input: [NonNullable<T>] extends [string] ? InputProps : never
  }

/** Reads and changes one field, re-rendering only when that field changes. */
export function useField<T>(field: FieldRef<T>): FieldBinding<T> {
  const handle = getFieldHandle(field)
  const state = useSyncExternalStore(
    handle.subscribe,
    handle.getState,
    handle.getState
  )

  return useMemo(() => {
    const { getState, subscribe, ...actions } = handle
    const input: InputProps = {
      value: (state.value as string | null | undefined) ?? '',
      onChange: (event) => handle.setValue(event.target.value as T),
      onBlur: handle.touch,
    }
    return { ...state, ...actions, input } as FieldBinding<T>
  }, [handle, state])
}
