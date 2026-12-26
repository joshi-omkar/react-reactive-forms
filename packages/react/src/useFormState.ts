import type { Form, FormState } from '@react-formflow/core'
import { useSyncExternalStore } from 'react'

/** Reads the state of a whole form, re-rendering whenever it changes. */
export function useFormState<T>(form: Form<T>): FormState<T> {
  const getState = () => form.getState()
  return useSyncExternalStore(form.subscribe, getState, getState)
}
