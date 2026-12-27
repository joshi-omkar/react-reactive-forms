import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { compile } from './compile'

class Catch extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    const { error } = this.state
    return error ? <Problem error={error} /> : this.props.children
  }
}

function Problem({ error }: { error: Error }) {
  return (
    <pre className="problem" role="alert">
      {error.message}
    </pre>
  )
}

interface Result {
  Component?: ComponentType
  error?: Error
  version: number
}

function run(code: string, previous?: Result): Result {
  try {
    return { Component: compile(code), version: (previous?.version ?? 0) + 1 }
  } catch (error) {
    // Keep showing the last version that worked.
    return {
      Component: previous?.Component,
      version: previous?.version ?? 0,
      error: error instanceof Error ? error : new Error(String(error)),
    }
  }
}

/** Runs the code, and again shortly after each edit. */
export function Preview({ code }: { code: string }) {
  const [ran, setRan] = useState(() => ({ code, result: run(code) }))

  useEffect(() => {
    if (code === ran.code) return
    const timer = setTimeout(
      () => setRan((last) => ({ code, result: run(code, last.result) })),
      400
    )
    return () => clearTimeout(timer)
  }, [code, ran.code])

  const { Component, error, version } = ran.result
  return (
    <>
      {error && <Problem error={error} />}
      {Component && (
        <Catch key={version}>
          <Component />
        </Catch>
      )}
    </>
  )
}
