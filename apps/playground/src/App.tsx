import { useEffect, useState } from 'react'
import { Editor } from './Editor'
import { examples, helperCode } from './examples'
import { Preview } from './Preview'

const REPOSITORY = 'https://github.com/joshi-omkar/react-reactive-forms'

function exampleFromUrl() {
  const id = window.location.hash.slice(1)
  return examples.find((example) => example.id === id) ?? examples[0]
}

export default function App() {
  const [example, setExample] = useState(exampleFromUrl)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [restarts, setRestarts] = useState(0)
  const [file, setFile] = useState<'example' | 'ui'>('example')

  useEffect(() => {
    const onHashChange = () => {
      setExample(exampleFromUrl())
      setFile('example')
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const code = edits[example.id] ?? example.code
  const instance = `${example.id}-${restarts}`

  const restart = () => {
    setEdits(({ [example.id]: _, ...others }) => others)
    setRestarts((count) => count + 1)
    setFile('example')
  }

  return (
    <>
      <header>
        <div>
          <h1>Reactive Formify</h1>
          <p>
            Typed React forms where rules rerun when the fields they read change.
            Edit any example to see its form update.
          </p>
        </div>
        <a className="source" href={REPOSITORY}>
          Source on GitHub
        </a>
      </header>

      <nav aria-label="Examples">
        {examples.map(({ id, title }) => (
          <a key={id} href={`#${id}`} aria-current={id === example.id ? 'page' : undefined}>
            {title}
          </a>
        ))}
      </nav>

      <main>
        <p className="try">
          <strong>Try this</strong> {example.tryThis}
        </p>

        <section className="pane code" aria-label="Code">
          <div className="bar">
            <button aria-pressed={file === 'example'} onClick={() => setFile('example')}>
              {example.id}.tsx
            </button>
            <button aria-pressed={file === 'ui'} onClick={() => setFile('ui')}>
              ui.tsx (read-only)
            </button>
            <button className="restart" onClick={restart}>
              Start over
            </button>
          </div>
          {file === 'example' ? (
            <Editor
              key={instance}
              label="Example code"
              code={code}
              onChange={(next) => setEdits((all) => ({ ...all, [example.id]: next }))}
            />
          ) : (
            <Editor key="ui" label="Helper code" code={helperCode} />
          )}
        </section>

        <section className="pane preview" aria-label="Running form">
          <div className="bar">
            <span>Running form</span>
          </div>
          <div className="stage">
            <Preview key={instance} code={code} />
          </div>
        </section>
      </main>

      <footer>
        Install it with <code>npm install reactive-formify</code>. The README has the
        full guide.
      </footer>
    </>
  )
}
