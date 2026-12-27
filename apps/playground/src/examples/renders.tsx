import type { Field } from '@react-formflow/core'
import { useField, useForm, useFormState } from '@react-formflow/react'
import { useRef } from 'react'

const names = ['first', 'second', 'third', 'fourth'] as const

export default function Renders() {
  const form = useForm({
    initialValues: { first: '', second: '', third: '', fourth: '' },
  })
  const renders = useRenderCount()

  return (
    <form onSubmit={form.handleSubmit(() => {})}>
      <p>
        This form component: <Count value={renders} />
      </p>
      {names.map((name) => (
        <CountedField key={name} label={name} field={form.fields[name]} />
      ))}
      <Status form={form} />
    </form>
  )
}

// Re-renders only when its own field changes.
function CountedField({ label, field }: { label: string; field: Field<string> }) {
  const { input } = useField(field)
  const renders = useRenderCount()
  return (
    <label className="field">
      <span>
        {label}: <Count value={renders} />
      </span>
      <input {...input} />
    </label>
  )
}

// Reads the whole form, so it re-renders on every change.
function Status({ form }: { form: Parameters<typeof useFormState>[0] }) {
  const { dirty } = useFormState(form)
  const renders = useRenderCount()
  return (
    <p>
      Whole-form state ({dirty ? 'dirty' : 'not dirty'}): <Count value={renders} />
    </p>
  )
}

function useRenderCount() {
  const count = useRef(0)
  return ++count.current
}

function Count({ value }: { value: number }) {
  // The new key restarts the flash animation.
  return (
    <strong key={value} className="count">
      {value} {value === 1 ? 'render' : 'renders'}
    </strong>
  )
}
