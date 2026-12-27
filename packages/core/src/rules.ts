import type {
  AsyncRule,
  AsyncRuleOptions,
  FieldPath,
  PathRef,
  Rule,
} from './types'

/** Stands for "every row" in a path. */
export const ROW = Symbol('row')
export type Segment = string | typeof ROW

export interface AsyncRuleEntry {
  readonly run: AsyncRule<any>
  readonly debounce: number
}

/** The rules for one field, and for the fields inside it. */
export class RuleSet {
  readonly children = new Map<Segment, RuleSet>()
  readonly sync: Rule<any>[] = []
  readonly async: AsyncRuleEntry[] = []

  child(segment: Segment): RuleSet {
    let child = this.children.get(segment)
    if (!child) this.children.set(segment, (child = new RuleSet()))
    return child
  }
}

class Definition {
  readonly root = new RuleSet()
  open = true
}

interface PathInfo {
  definition: Definition
  segments: readonly Segment[]
}

const paths = new WeakMap<object, PathInfo>()

function createPath(
  definition: Definition,
  segments: readonly Segment[]
): PathRef<any> {
  const path = new Proxy(Object.freeze({}), {
    get: (_, key) =>
      typeof key === 'string'
        ? createPath(definition, [...segments, key])
        : undefined,
  })
  paths.set(path, { definition, segments })
  return path as PathRef<any>
}

export function defineRules<T>(rules?: (fields: FieldPath<T>) => void): RuleSet {
  const definition = new Definition()
  rules?.(createPath(definition, []) as FieldPath<T>)
  definition.open = false
  return definition.root
}

export function segmentsOf(path: PathRef<any>): readonly Segment[] {
  const info = paths.get(path)
  if (!info) {
    throw new Error('Expected a field from the `rules` callback.')
  }
  return info.segments
}

function ruleSetOf(path: PathRef<any>): RuleSet {
  const segments = segmentsOf(path)
  const { definition } = paths.get(path)!
  if (!definition.open) {
    throw new Error('Rules can only be added inside the `rules` callback.')
  }
  return segments.reduce((set, segment) => set.child(segment), definition.root)
}

/** Attaches a rule to a field. */
export function validate<T>(path: PathRef<T>, rule: Rule<NoInfer<T>>): void {
  ruleSetOf(path).sync.push(rule)
}

/**
 * Attaches an async rule to a field. It runs only once the field's other rules
 * pass and nothing inside the field is invalid.
 */
export function validateAsync<T>(
  path: PathRef<T>,
  rule: AsyncRule<NoInfer<T>>,
  { debounce = 0 }: AsyncRuleOptions = {}
): void {
  ruleSetOf(path).async.push({ run: rule, debounce })
}

/** Defines rules for every row of an array field. */
export function each<T>(
  path: PathRef<readonly T[] | null | undefined>,
  rules: (row: FieldPath<T>) => void
): void {
  ruleSetOf(path)
  const { definition, segments } = paths.get(path)!
  rules(createPath(definition, [...segments, ROW]) as FieldPath<T>)
}
