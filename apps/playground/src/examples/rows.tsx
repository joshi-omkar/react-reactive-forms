import { each, validate } from '@react-formflow/core'
import { useField, useForm } from '@react-formflow/react'
import { required } from '@react-formflow/validators'
import { Inspect, NumberField, TextField } from './ui'

interface Order {
  lines: { item: string; price: number | null }[]
}

const BUDGET = 100

export default function OrderForm() {
  const form = useForm<Order>({
    initialValues: {
      lines: [
        { item: 'Keyboard', price: 60 },
        { item: '', price: 25 },
      ],
    },
    rules: (f) => {
      each(f.lines, (line) => {
        required(line.item, { message: 'Name the item' })
        required(line.price, { message: 'Enter a price' })
      })

      // A rule on the whole array.
      validate(f.lines, ({ value }) => {
        const total = value.reduce((sum, line) => sum + (line.price ?? 0), 0)
        return total > BUDGET
          ? { kind: 'budget', message: `${total} is over the ${BUDGET} budget` }
          : null
      })
    },
  })
  const lines = useField(form.fields.lines)

  return (
    <form onSubmit={form.handleSubmit(() => alert('Ordered'))} noValidate>
      {lines.rows.map((row, i) => (
        // The key and the field's state stay with the row when it moves.
        <fieldset key={row.key}>
          <legend>Line {i + 1}</legend>
          <div className="columns">
            <TextField label="Item" field={row.field.item} />
            <NumberField label="Price" field={row.field.price} />
          </div>
          <div className="actions">
            <button type="button" disabled={i === 0} onClick={() => lines.move(i, i - 1)}>
              Move up
            </button>
            <button type="button" onClick={() => lines.remove(i)}>
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      {lines.errors[0] && <p className="note error">{lines.errors[0].message}</p>}
      <div className="actions">
        <button type="button" onClick={() => lines.append({ item: '', price: null })}>
          Add line
        </button>
        <button type="button" onClick={() => form.reset()}>Reset</button>
        <button type="submit">Order</button>
      </div>
      <Inspect form={form} />
    </form>
  )
}
