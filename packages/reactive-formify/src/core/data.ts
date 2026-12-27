export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Compares arrays, plain objects and dates by content, and anything else by
 * identity. A missing property equals one that is `undefined`.
 */
export function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => isEqual(item, b[i]))
  }
  if (a instanceof Date && b instanceof Date) {
    return Object.is(a.getTime(), b.getTime())
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].every((key) => isEqual(a[key], b[key]))
  }
  return false
}

export function getKey(container: unknown, key: string | number): unknown {
  return container == null
    ? undefined
    : (container as Record<string | number, unknown>)[key]
}

/** Returns a copy of `container` with one key replaced. */
export function withKey(
  container: unknown,
  key: string | number,
  value: unknown
): unknown {
  if (Array.isArray(container)) {
    const copy = container.slice()
    copy[key as number] = value
    return copy
  }
  return { ...(container as object | null | undefined), [key]: value }
}
