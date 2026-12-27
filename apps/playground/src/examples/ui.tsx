import type { Field, FieldError, Form } from '@react-formflow/core'
import { useField, useFormState } from '@react-formflow/react'
import { useId, type ReactNode } from 'react'

interface FieldProps<T> {
  label: string
  field: Field<T>
}

export function TextField({
  label,
  field,
  type = 'text',
}: FieldProps<string> & { type?: string }) {
  const id = useId()
  const { input, errors, touched, pending } = useField(field)
  const error = touched ? errors[0] : undefined
  return (
    <FieldLayout id={id} label={label} error={error} pending={pending}>
      <input
        id={id}
        type={type}
        aria-invalid={!!error}
        aria-describedby={`${id}-note`}
        {...input}
      />
    </FieldLayout>
  )
}

export function NumberField({ label, field }: FieldProps<number | null>) {
  const id = useId()
  const { value, setValue, touch, errors, touched, pending } = useField(field)
  const error = touched ? errors[0] : undefined
  return (
    <FieldLayout id={id} label={label} error={error} pending={pending}>
      <input
        id={id}
        type="number"
        aria-invalid={!!error}
        aria-describedby={`${id}-note`}
        value={value ?? ''}
        onChange={(e) =>
          setValue(e.target.value === '' ? null : Number(e.target.value))
        }
        onBlur={touch}
      />
    </FieldLayout>
  )
}

export function Checkbox({ label, field }: FieldProps<boolean>) {
  const { value, setValue, touch } = useField(field)
  return (
    <label className="checkbox">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => setValue(e.target.checked)}
        onBlur={touch}
      />
      {label}
    </label>
  )
}

function FieldLayout({ id, label, error, pending, children }: {
  id: string
  label: string
  error?: FieldError
  pending: boolean
  children: ReactNode
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      <p id={`${id}-note`} className={error ? 'note error' : 'note'}>
        {error ? error.message : pending ? 'Checking…' : ''}
      </p>
    </div>
  )
}

/** Shows the live state of a form. */
export function Inspect<T>({ form }: { form: Form<T> }) {
  const state = useFormState(form)
  const status = state.invalid ? 'invalid' : state.pending ? 'pending' : 'valid'
  return (
    <section className="inspect" aria-label="Form state">
      <p className="chips">
        <span className={`chip ${status}`}>{status}</span>
        <span className="chip">{state.dirty ? 'dirty' : 'not dirty'}</span>
        <span className="chip">{state.touched ? 'touched' : 'untouched'}</span>
        {state.submitting && <span className="chip">submitting</span>}
      </p>
      <pre>{JSON.stringify(state.value, null, 1).replace(/\n\s*/g, ' ')}</pre>
    </section>
  )
}
