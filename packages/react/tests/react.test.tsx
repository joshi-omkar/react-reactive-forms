// @vitest-environment jsdom
import { createForm, each, type Field } from '@react-formflow/core'
import { required } from '@react-formflow/validators'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { FormProvider, useField, useForm, useFormContext, useFormState } from '../src'

const consoleError = vi.spyOn(console, 'error')
beforeEach(() => void consoleError.mockClear())
afterEach(() => {
  cleanup()
  expect(consoleError).not.toHaveBeenCalled()
})

interface Login {
  email: string
  password: string
}

function TextField({ label, field, onRender }: {
  label: string
  field: Field<string>
  onRender?: () => void
}) {
  onRender?.()
  const { input, touched, errors } = useField(field)
  return (
    <>
      <input aria-label={label} {...input} />
      {touched && errors[0] && <p>{`${label}: ${errors[0].kind}`}</p>}
    </>
  )
}

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const type = (label: string, value: string) =>
  fireEvent.change(input(label), { target: { value } })

function LoginForm({ onValid, onRender }: {
  onValid?: (value: Login) => void
  onRender?: (name: string) => void
}) {
  onRender?.('form')
  const form = useForm<Login>({
    initialValues: { email: '', password: '' },
    rules: (f) => required(f.email),
  })
  return (
    <form aria-label="login" onSubmit={form.handleSubmit(onValid ?? (() => {}))}>
      <TextField label="email" field={form.fields.email} onRender={() => onRender?.('email')} />
      <TextField label="password" field={form.fields.password} onRender={() => onRender?.('password')} />
    </form>
  )
}

it('mounts, edits and submits in strict mode', async () => {
  const onValid = vi.fn()
  render(<StrictMode><LoginForm onValid={onValid} /></StrictMode>)

  await act(async () => void fireEvent.submit(screen.getByRole('form')))
  expect(onValid).not.toHaveBeenCalled()
  expect(screen.getByText('email: required')).toBeTruthy()

  type('email', 'a@b.c')
  expect(input('email').value).toBe('a@b.c')
  expect(screen.queryByText('email: required')).toBeNull()
  await act(async () => void fireEvent.submit(screen.getByRole('form')))
  expect(onValid).toHaveBeenCalledWith({ email: 'a@b.c', password: '' })
})

it('shows an error once the field loses focus', () => {
  render(<LoginForm />)
  expect(screen.queryByText('email: required')).toBeNull()
  fireEvent.blur(input('email'))
  expect(screen.getByText('email: required')).toBeTruthy()
})

it('re-renders only the field that changed', () => {
  const onRender = vi.fn()
  render(<LoginForm onRender={onRender} />)
  onRender.mockClear()
  type('email', 'a')
  expect(onRender.mock.calls).toEqual([['email']])
})

it('keeps the DOM input of a row when an earlier row is removed', () => {
  function List() {
    const form = useForm({
      initialValues: { items: [{ name: 'a' }, { name: 'b' }] },
      rules: (f) => each(f.items, (item) => required(item.name)),
    })
    const items = useField(form.fields.items)
    return (
      <>
        {items.rows.map((row, i) => (
          <TextField key={row.key} label={`row ${i}`} field={row.field.name} />
        ))}
        <button onClick={() => items.remove(0)}>remove</button>
        <button onClick={() => items.append({ name: 'new' })}>append</button>
      </>
    )
  }
  render(<List />)
  const second = input('row 1')
  fireEvent.click(screen.getByText('remove'))
  expect(input('row 0')).toBe(second)
  expect(second.value).toBe('b')
  fireEvent.click(screen.getByText('append'))
  expect(input('row 1').value).toBe('new')
})

it('shares a form made outside React through context', () => {
  const shared = createForm<Login>({ initialValues: { email: 'x', password: '' } })
  function Status() {
    const form = useFormContext<Login>()
    return <output>{useFormState(form).dirty ? 'dirty' : 'clean'}</output>
  }
  function App() {
    const form = useForm(shared)
    return <FormProvider form={form}><Status /></FormProvider>
  }
  render(<App />)
  expect(screen.getByRole('status').textContent).toBe('clean')
  act(() => shared.setValue(shared.fields.email, 'y'))
  expect(screen.getByRole('status').textContent).toBe('dirty')
})

it('renders on the server', () => {
  expect(renderToString(<LoginForm />)).toContain('aria-label="email"')
})
