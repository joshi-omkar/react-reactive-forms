import { validate } from '@react-formflow/core'
import { useField, useForm } from '@react-formflow/react'
import { email, minLength, required } from '@react-formflow/validators'
import { Checkbox, Inspect, TextField } from './ui'

export default function SignUp() {
  const form = useForm({
    initialValues: {
      email: '',
      password: '',
      confirm: '',
      business: false,
      company: '',
    },
    rules: (f) => {
      required(f.email, { message: 'Enter your email' })
      email(f.email, { message: 'That email looks incomplete' })
      required(f.password, { message: 'Choose a password' })
      minLength(f.password, 8, { message: 'Use at least 8 characters' })

      // Reruns when either password changes.
      validate(f.confirm, ({ value, valueOf }) =>
        value === valueOf(f.password)
          ? null
          : { kind: 'mismatch', message: "Passwords don't match" }
      )

      // Applies only to business accounts.
      required(f.company, {
        message: 'Enter your company name',
        when: ({ valueOf }) => valueOf(f.business),
      })
    },
  })
  const { fields } = form
  const business = useField(fields.business)

  return (
    <form onSubmit={form.handleSubmit((value) => alert(`Welcome, ${value.email}`))} noValidate>
      <TextField label="Email" field={fields.email} />
      <TextField label="Password" type="password" field={fields.password} />
      <TextField label="Confirm password" type="password" field={fields.confirm} />
      <Checkbox label="This is a business account" field={fields.business} />
      {business.value && <TextField label="Company" field={fields.company} />}
      <button type="submit">Create account</button>
      <Inspect form={form} />
    </form>
  )
}
