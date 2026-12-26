import { createContext, useContext, type ReactNode } from 'react'
import type { ReactForm } from './useForm'

const FormContext = createContext<ReactForm<any> | null>(null)

export function FormProvider<T>({
  form,
  children,
}: {
  form: ReactForm<T>
  children?: ReactNode
}) {
  return <FormContext.Provider value={form}>{children}</FormContext.Provider>
}

/** The form from the nearest `FormProvider`. Its type must be given. */
export function useFormContext<T>(): ReactForm<T> {
  const form = useContext(FormContext)
  if (!form) {
    throw new Error('useFormContext must be used inside FormProvider')
  }
  return form as ReactForm<T>
}
