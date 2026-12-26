import {
  validate,
  type FieldError,
  type PathRef,
  type RuleContext,
} from '@react-formflow/core'

export interface RuleOptions<T = any> {
  message?: string
  /** Applies the rule only while this returns true. */
  when?: (context: RuleContext<T>) => boolean
}

type Text = string | null | undefined
type Sized = string | readonly unknown[] | null | undefined

/** `fails` returns the details of the failure, or null if there is none. */
function addRule<T>(
  path: PathRef<T>,
  kind: string,
  { message, when }: RuleOptions<any>,
  fails: (value: T) => object | null
) {
  validate(path, (context): FieldError | null => {
    if (when && !when(context)) return null
    const details = fails(context.value)
    if (!details) return null
    return { kind, ...(message !== undefined && { message }), ...details }
  })
}

function isEmpty(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    value === false ||
    Number.isNaN(value) ||
    (Array.isArray(value) && value.length === 0)
  )
}

/** Fails for null, undefined, NaN, false, an empty string or an empty array. */
export function required<T>(
  path: PathRef<T>,
  options: RuleOptions<NoInfer<T>> = {}
): void {
  addRule(path, 'required', options, (value) => (isEmpty(value) ? {} : null))
}

// The rules below pass for empty values. Add `required` to reject those.

/** Limits the length of a string or an array. */
export function minLength<T extends Sized>(
  path: PathRef<T>,
  requiredLength: number,
  options: RuleOptions<NoInfer<T>> = {}
): void {
  addRule<Sized>(path, 'minLength', options, (value) =>
    value && value.length > 0 && value.length < requiredLength
      ? { requiredLength, actualLength: value.length }
      : null
  )
}

/** Limits the length of a string or an array. */
export function maxLength<T extends Sized>(
  path: PathRef<T>,
  requiredLength: number,
  options: RuleOptions<NoInfer<T>> = {}
): void {
  addRule<Sized>(path, 'maxLength', options, (value) =>
    value && value.length > requiredLength
      ? { requiredLength, actualLength: value.length }
      : null
  )
}

export function pattern<T extends Text>(
  path: PathRef<T>,
  regex: RegExp,
  options: RuleOptions<NoInfer<T>> = {}
): void {
  // `search` ignores `lastIndex`, so global and sticky patterns are safe.
  addRule<Text>(path, 'pattern', options, (value) =>
    value && value.search(regex) < 0 ? { pattern: String(regex) } : null
  )
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function email<T extends Text>(
  path: PathRef<T>,
  options: RuleOptions<NoInfer<T>> = {}
): void {
  addRule<Text>(path, 'email', options, (value) =>
    value && !EMAIL.test(value) ? {} : null
  )
}
