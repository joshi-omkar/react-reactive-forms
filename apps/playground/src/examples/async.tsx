import { validateAsync } from '@react-formflow/core'
import { useForm } from '@react-formflow/react'
import { minLength, required } from '@react-formflow/validators'
import { useState } from 'react'
import { Inspect, TextField } from './ui'

// Stands in for a slow server. "admin" and "react" are taken.
function isTaken(name: string, signal: AbortSignal) {
  return new Promise<boolean>((resolve, reject) => {
    const timer = setTimeout(
      () => resolve(['admin', 'react'].includes(name)),
      1200
    )
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

export default function Username() {
  const [log, setLog] = useState<string[]>([])
  const add = (line: string) => setLog((lines) => [line, ...lines].slice(0, 8))

  const form = useForm({
    initialValues: { username: '' },
    rules: (f) => {
      required(f.username, { message: 'Choose a username' })
      minLength(f.username, 3, { message: 'Use at least 3 characters' })

      // Runs only once the rules above pass.
      validateAsync(
        f.username,
        async ({ value, signal }) => {
          add(`${value}: asking the server`)
          signal.addEventListener('abort', () => add(`${value}: cancelled`))
          const taken = await isTaken(value, signal)
          add(`${value}: ${taken ? 'taken' : 'available'}`)
          return taken
            ? { kind: 'taken', message: `"${value}" is taken` }
            : null
        },
        { debounce: 300 }
      )
    },
  })

  return (
    <form onSubmit={form.handleSubmit((value) => add(`${value.username}: saved`))} noValidate>
      <TextField label="Username" field={form.fields.username} />
      <button type="submit">Save</button>
      <section className="log" aria-label="Request log">
        <h3>Requests</h3>
        {log.length === 0 && <p>None yet</p>}
        <ol>{log.map((line, i) => <li key={log.length - i}>{line}</li>)}</ol>
      </section>
      <Inspect form={form} />
    </form>
  )
}
