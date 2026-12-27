import { createForm, each } from '@react-formflow/core'
import { useField, useForm } from '@react-formflow/react'
import { required } from '@react-formflow/validators'
import { Inspect, TextField } from './ui'

// Made without React. A test or a plain script could use it the same way.
const profile = createForm({
  initialValues: { name: 'Ada', tags: ['maths', 'engines'] },
  rules: (f) => {
    required(f.name, { message: 'Enter a name' })
    each(f.tags, (tag) => required(tag, { message: 'Name the tag' }))
  },
})

function loadGrace() {
  // Becomes the new initial value, so the form isn't dirty afterwards.
  profile.reset(profile.fields, { name: 'Grace', tags: ['compilers'] })
}

export default function Profile() {
  const form = useForm(profile)
  const tags = useField(form.fields.tags)

  return (
    <form onSubmit={form.handleSubmit((value) => form.reset(form.fields, value))} noValidate>
      <TextField label="Name" field={form.fields.name} />
      {/* Rows can be plain values, not only objects. */}
      {tags.rows.map((row, i) => (
        <div key={row.key} className="with-action">
          <TextField label={`Tag ${i + 1}`} field={row.field} />
          <button type="button" aria-label={`Remove tag ${i + 1}`} onClick={() => tags.remove(i)}>
            Remove
          </button>
        </div>
      ))}
      <div className="actions">
        <button type="button" onClick={() => tags.append('')}>Add tag</button>
        <button type="button" onClick={loadGrace}>Load Grace</button>
        <button type="submit">Save</button>
      </div>
      <Inspect form={form} />
    </form>
  )
}
