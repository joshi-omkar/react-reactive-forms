import {
  createForm,
  type Form,
  type FormOptions,
  type OnInvalid,
  type OnValid,
} from '@react-formflow/core'
import { useState } from 'react'

export interface ReactForm<T> extends Form<T> {
  /** Creates a handler for a form element's `onSubmit`. */
  handleSubmit(
    onValid: OnValid<T>,
    onInvalid?: OnInvalid
  ): (event?: { preventDefault(): void }) => Promise<boolean>
}

const bound = new WeakMap<object, ReactForm<any>>()

function bind<T>(form: Form<T>): ReactForm<T> {
  let result = bound.get(form)
  if (!result) {
    result = {
      ...form,
      handleSubmit: (onValid, onInvalid) => (event) => {
        event?.preventDefault()
        return form.submit(onValid, onInvalid)
      },
    }
    bound.set(form, result)
    bound.set(result, result)
  }
  return result as ReactForm<T>
}

function isForm<T>(source: Form<T> | FormOptions<T>): source is Form<T> {
  return 'submit' in source
}

/**
 * Creates a form that lasts as long as the component, or binds one made with
 * `createForm`. Options are read only on the first render.
 *
 * This doesn't re-render the component when the form changes. Use `useField`
 * or `useFormState` to read its state.
 */
export function useForm<T extends object>(
  source: FormOptions<T> | Form<T>
): ReactForm<T> {
  const [first] = useState(() => (isForm(source) ? source : createForm(source)))
  return bind(isForm(source) ? source : first)
}
