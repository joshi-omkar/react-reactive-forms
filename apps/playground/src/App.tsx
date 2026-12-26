import { each, validate, validateAsync, type Field } from '@react-formflow/core'
import { useField, useForm, useFormState } from '@react-formflow/react'
import { email, minLength, required } from '@react-formflow/validators'
import { useState, type CSSProperties } from 'react'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function App() {
  const [saved, setSaved] = useState<unknown>(null)

  const form = useForm({
    initialValues: {
      username: '',
      email: '',
      password: '',
      confirm: '',
      phones: [{ number: '' }],
    },
    rules: (f) => {
      required(f.username, { message: 'Username is required' })
      validateAsync(
        f.username,
        async ({ value }) => {
          await wait(500)
          return value === 'admin'
            ? { kind: 'taken', message: 'That username is taken' }
            : null
        },
        { debounce: 300 }
      )
      required(f.email, { message: 'Email is required' })
      email(f.email, { message: 'Enter a valid email' })
      required(f.password, { message: 'Password is required' })
      minLength(f.password, 6, { message: 'Minimum 6 characters' })
      validate(f.confirm, ({ value, valueOf }) =>
        value === valueOf(f.password)
          ? null
          : { kind: 'mismatch', message: "Passwords don't match" }
      )
      each(f.phones, (phone) =>
        required(phone.number, { message: 'Number is required' })
      )
    },
  })

  const { fields } = form
  const phones = useField(fields.phones)
  const state = useFormState(form)

  const save = async (value: unknown) => {
    await wait(500)
    setSaved(value)
  }

  return (
    <div style={styles.container}>
      <h1>React Formflow playground</h1>

      <form onSubmit={form.handleSubmit(save)} style={styles.form} noValidate>
        <TextField label="Username (try “admin”)" field={fields.username} />
        <TextField label="Email" field={fields.email} />
        <TextField label="Password" type="password" field={fields.password} />
        <TextField label="Confirm password" type="password" field={fields.confirm} />

        {phones.rows.map((row, index) => (
          <div key={row.key} style={styles.row}>
            <TextField label={`Phone ${index + 1}`} field={row.field.number} />
            <button type="button" onClick={() => phones.remove(index)}>
              Remove phone {index + 1}
            </button>
          </div>
        ))}
        <button type="button" onClick={() => phones.append({ number: '' })}>
          Add phone
        </button>

        <button type="submit" disabled={state.submitting}>
          {state.submitting ? 'Submitting…' : 'Submit'}
        </button>
        <button type="button" onClick={() => form.reset()} disabled={!state.dirty && !state.touched}>
          Reset
        </button>
      </form>

      {saved !== null && <p role="status">Saved: {JSON.stringify(saved)}</p>}

      <h2>Form state</h2>
      <pre style={styles.debug}>
        {JSON.stringify({ ...state, rows: undefined }, null, 2)}
      </pre>
    </div>
  )
}

function TextField({
  label,
  field,
  type = 'text',
}: {
  label: string
  field: Field<string>
  type?: string
}) {
  const { input, touched, pending, errors } = useField(field)
  return (
    <label style={styles.field}>
      {label}
      <input type={type} {...input} />
      {pending && <span>Checking…</span>}
      {touched && errors[0] && <span style={styles.error}>{errors[0].message}</span>}
    </label>
  )
}

const styles = {
  container: { maxWidth: 500, margin: '50px auto', fontFamily: 'sans-serif' },
  form: { display: 'flex', flexDirection: 'column', gap: 20 },
  field: { display: 'flex', flexDirection: 'column', gap: 5, flex: 1 },
  row: { display: 'flex', gap: 10, alignItems: 'flex-end' },
  error: { color: '#b00020', fontSize: 14 },
  debug: { background: '#f5f5f5', padding: 15, fontSize: 12 },
} satisfies Record<string, CSSProperties>
