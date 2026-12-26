import { FormControl, FormGroup } from "@react-formflow/core"


// Basic sync validators
const required = (value: string) =>
  !value ? { required: true } : null

const minLength = (min: number) => (value: string) =>
  value.length < min ? { minLength: true } : null

// Create form instance OUTSIDE component
const form = new FormGroup({
  email: new FormControl('', [required]),
  password: new FormControl('', [required, minLength(6)]),
})

export default function App() {
  const { handleSubmit, formState } = useForm({ form })

  const email = useControl(form.get('email'))
  const password = useControl(form.get('password'))

  return (
    <div style={styles.container}>
      <h2>Hybrid Form Engine Demo</h2>

      <form onSubmit={handleSubmit(console.log)} style={styles.form}>
        <div style={styles.field}>
          <label>Email</label>
          <input {...email} placeholder="Enter email" />
          {email.errors?.required && (
            <span style={styles.error}>Email is required</span>
          )}
        </div>

        <div style={styles.field}>
          <label>Password</label>
          <input
            type="password"
            {...password}
            placeholder="Enter password"
          />
          {password.errors?.required && (
            <span style={styles.error}>
              Password is required
            </span>
          )}
          {password.errors?.minLength && (
            <span style={styles.error}>
              Minimum 6 characters
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={!formState.valid}
          style={{
            ...styles.button,
            opacity: formState.valid ? 1 : 0.6,
          }}
        >
          Submit
        </button>
      </form>

      <div style={styles.debug}>
        <h3>Form State</h3>
        <pre>
          {JSON.stringify(formState, null, 2)}
        </pre>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 500,
    margin: '50px auto',
    fontFamily: 'sans-serif',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  button: {
    padding: 10,
    cursor: 'pointer',
  },
  error: {
    color: 'red',
    fontSize: 12,
  },
  debug: {
    marginTop: 30,
    background: '#f5f5f5',
    padding: 15,
    fontSize: 12,
  },
}