declare const VALUE: unique symbol
declare const PATH: unique symbol

type Leaf =
  | string
  | number
  | bigint
  | boolean
  | symbol
  | null
  | undefined
  | Date
  | Blob
  | ((...args: never[]) => unknown)

/** The type of one row, when `T` is an array. */
export type Row<T> = [NonNullable<T>] extends [readonly (infer U)[]] ? U : never

// -----------------------------
// Fields
// -----------------------------

/** Points to a position in a form's data. Holds no value itself. */
export interface FieldRef<T> {
  readonly [VALUE]: T
}

type ChildFields<T> = T extends Leaf
  ? unknown
  : T extends readonly (infer U)[]
    ? { readonly [index: number]: Field<U> | undefined }
    : { readonly [K in keyof T]-?: Field<T[K]> }

/** A field, with its child fields available as properties. */
export type Field<T> = FieldRef<T> & ChildFields<NonNullable<T>>

export interface FieldRow<T> {
  /** Stays the same when other rows are added, removed or moved. */
  readonly key: string
  readonly field: Field<T>
}

export interface FieldState<T> {
  readonly value: T
  /** Failures of this field's own rules. Never includes those of child fields. */
  readonly errors: readonly FieldError[]
  readonly valid: boolean
  readonly invalid: boolean
  readonly pending: boolean
  /** Whether the value differs from the initial value. */
  readonly dirty: boolean
  readonly touched: boolean
  /** The rows of an array field. Empty for any other field. */
  readonly rows: readonly FieldRow<Row<T>>[]
}

// -----------------------------
// Rules
// -----------------------------

/** Points to a field while rules are being defined. */
export interface PathRef<T> {
  readonly [PATH]: T
}

type ChildPaths<T> = T extends Leaf | readonly unknown[]
  ? unknown
  : { readonly [K in keyof T]-?: FieldPath<T[K]> }

export type FieldPath<T> = PathRef<T> & ChildPaths<NonNullable<T>>

export interface FieldError {
  readonly kind: string
  readonly message?: string
  readonly [detail: string]: unknown
}

export type RuleResult = FieldError | readonly FieldError[] | null | undefined

export interface RuleContext<T> {
  readonly value: T
  /** Reads another field. The rule runs again when that field changes. */
  valueOf<U>(path: PathRef<U>): U
}

export interface AsyncRuleContext<T> extends RuleContext<T> {
  /** Aborted when the result is no longer needed. */
  readonly signal: AbortSignal
}

export type Rule<T> = (context: RuleContext<T>) => RuleResult
export type AsyncRule<T> = (context: AsyncRuleContext<T>) => Promise<RuleResult>

export interface AsyncRuleOptions {
  /** Milliseconds to wait for the value to stop changing. */
  debounce?: number
}

// -----------------------------
// Form
// -----------------------------

export interface FormOptions<T> {
  initialValues: T
  /** Called once, when the form is created. */
  rules?: (fields: FieldPath<T>) => void
}

export interface FormState<T> extends FieldState<T> {
  readonly submitting: boolean
}

export interface SubmissionError extends FieldError {
  /** The position of the failing field, such as `items.0.name`. */
  readonly path: string
}

export type OnValid<T> = (value: T) => unknown
export type OnInvalid = (errors: readonly SubmissionError[]) => unknown

/** Everything that can be read from or done to one field. */
export interface FieldHandle<T> {
  getState(): FieldState<T>
  subscribe(listener: () => void): () => void
  setValue(value: T): void
  touch(): void
  /** Restores the initial value, or makes `value` the new initial value. */
  reset(...value: [value?: T]): void
  append(value: Row<T>): void
  insert(index: number, value: Row<T>): void
  remove(index: number): void
  move(from: number, to: number): void
}

export interface Form<T> {
  /** The root field. Child fields are its properties. */
  readonly fields: Field<T>

  getState(): FormState<T>
  getState<U>(field: FieldRef<U>): FieldState<U>
  /** Calls `listener` once per change to the form, or to `field` if given. */
  subscribe(listener: () => void, field?: FieldRef<unknown>): () => void

  setValue<U>(field: FieldRef<U>, value: NoInfer<U>): void
  touch(field: FieldRef<unknown>): void

  /** Restores every initial value. */
  reset(): void
  /** Restores a field, or makes `value` its new initial value. */
  reset<U>(field: FieldRef<U>, ...value: [value?: NoInfer<U>]): void

  append<U>(field: FieldRef<U>, value: NoInfer<Row<U>>): void
  insert<U>(field: FieldRef<U>, index: number, value: NoInfer<Row<U>>): void
  remove(field: FieldRef<unknown>, index: number): void
  move(field: FieldRef<unknown>, from: number, to: number): void

  /**
   * Touches every field, waits for pending rules, then calls one callback.
   * Resolves to whether the form was accepted. Ignored while already submitting.
   */
  submit(onValid: OnValid<T>, onInvalid?: OnInvalid): Promise<boolean>
}
