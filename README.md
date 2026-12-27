# Reactive Formify

A typed form library for React. A form is plain data plus rules, and everything else, such as whether it's valid or has unsaved changes, is worked out from them.

The design follows [Angular signal forms](https://angular.dev/guide/forms/signals/overview), but nothing here depends on Angular.

- Typed fields, including nested objects and arrays, with no string paths
- Rules that can depend on other fields, or run asynchronously
- Components re-render only when their own field changes
- Works without React too
- One small runtime dependency, [`@preact/signals-core`](https://github.com/preactjs/signals)

[**Try the live examples**](https://joshi-omkar.github.io/react-reactive-forms/)

## Install

```bash
npm install reactive-formify
```

It needs React 18 or later. Code that doesn't use React can import from `reactive-formify/core`, which leaves out the hooks.

> **Upgrading from 0.1?** Version 0.2 is a new design, and code written for 0.1 won't work with it. `useReactiveForm` is replaced by `useForm`, and rules are now attached to fields.

## Quick start

```tsx
import {
  email,
  minLength,
  required,
  useField,
  useForm,
  type Field,
} from 'reactive-formify'

function LoginForm() {
  const form = useForm({
    initialValues: { email: '', password: '' },
    rules: (f) => {
      required(f.email, { message: 'Email is required' })
      email(f.email, { message: 'Enter a valid email' })
      minLength(f.password, 6, { message: 'Minimum 6 characters' })
    },
  })

  return (
    <form onSubmit={form.handleSubmit((value) => console.log(value))}>
      <TextField label="Email" field={form.fields.email} />
      <TextField label="Password" field={form.fields.password} />
      <button type="submit">Log in</button>
    </form>
  )
}

function TextField({ label, field }: { label: string; field: Field<string> }) {
  const { input, touched, errors } = useField(field)
  return (
    <label>
      {label}
      <input {...input} />
      {touched && errors[0] && <p>{errors[0].message}</p>}
    </label>
  )
}
```

`rules` runs once, when the form is created. If a rule depends on something that changes, put that value in the form.

## Reading state

`useField(field)` returns the state of one field, and `useFormState(form)` that of the whole form.

| Property | Meaning |
|---|---|
| `value` | The current value |
| `errors` | A list of `{ kind, message? }` from this field's own rules |
| `valid` | Every rule passes, here and in all child fields |
| `invalid` | A rule fails, here or in a child field |
| `pending` | Nothing has failed, but an async rule is still running |
| `dirty` | The value differs from the initial value. Changing it back makes the field clean again |
| `touched` | The field, or one inside it, lost focus or was submitted |
| `rows` | The rows of an array field |
| `submitting` | The form is being submitted (`useFormState` only) |

`useField` also returns `setValue`, `touch` and `reset`. For fields that hold a string, `input` has the props for a text input. For anything else, use `setValue`:

```tsx
const terms = useField(form.fields.terms)

<input
  type="checkbox"
  checked={terms.value}
  onChange={(e) => terms.setValue(e.target.checked)}
/>
```

## Rules

Built-in rules take a `message`, and a `when` condition:

```ts
required(f.company, {
  message: 'Company is required',
  when: ({ valueOf }) => valueOf(f.accountType) === 'business',
})
```

`required` rejects empty text, empty arrays, `null`, `undefined`, `NaN` and `false`. The other rules accept empty values, so add `required` if a value must be given.

Write your own with `validate`. A rule runs again when any field it reads with `valueOf` changes:

```ts
validate(f.confirm, ({ value, valueOf }) =>
  value === valueOf(f.password) ? null : { kind: 'mismatch' }
)
```

### Async rules

```ts
validateAsync(
  f.username,
  async ({ value, signal }) => {
    const response = await fetch(`/api/users/${encodeURIComponent(value)}`, { signal })
    return response.ok ? { kind: 'taken', message: 'Already taken' } : null
  },
  { debounce: 300 }
)
```

- An async rule runs only once the field's other rules pass.
- When the value changes, `signal` is aborted and the old result is ignored.
- If the rule throws, the field gets an `asyncValidation` error with the `cause`. Submitting tries again.

## Arrays

```tsx
const form = useForm({
  initialValues: { phones: [{ number: '' }] },
  rules: (f) => each(f.phones, (phone) => required(phone.number)),
})
const phones = useField(form.fields.phones)

{phones.rows.map((row, index) => (
  <div key={row.key}>
    <TextField label="Phone" field={row.field.number} />
    <button type="button" onClick={() => phones.remove(index)}>Remove</button>
  </div>
))}
<button type="button" onClick={() => phones.append({ number: '' })}>Add</button>
```

There is also `insert(index, value)` and `move(from, to)`. A row's state and `key` stay with it when other rows change.

## Submitting and resetting

`form.handleSubmit(onValid, onInvalid?)` touches every field, waits for async rules, then calls one of the two. `onInvalid` receives every error with the `path` of its field. Submitting again is ignored until `onValid` has finished, including any promise it returns.

`form.reset()` restores the initial values. To make saved data the new starting point, pass it in:

```ts
form.reset(form.fields, savedValues)
```

## Sharing a form

```tsx
<FormProvider form={form}>
  <Address />
</FormProvider>

const form = useFormContext<MyFormValues>()
```

A form can also be made outside React and passed to `useForm`:

```ts
import { createForm } from 'reactive-formify/core'

const form = createForm({ initialValues: { name: '' } })

form.setValue(form.fields.name, 'Ada')
form.getState(form.fields.name).dirty // true
const unsubscribe = form.subscribe(() => console.log(form.getState().value))
```

## Development

```bash
pnpm install
pnpm dev        # build the library and start the playground
pnpm test
pnpm typecheck
pnpm build
```

Terms are defined in [GLOSSARY.md](https://github.com/joshi-omkar/react-reactive-forms/blob/master/GLOSSARY.md), and design decisions in [docs/adr](https://github.com/joshi-omkar/react-reactive-forms/tree/master/docs/adr).

## License

[MIT](https://github.com/joshi-omkar/react-reactive-forms/blob/master/LICENSE)
