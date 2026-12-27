import { javascript } from '@codemirror/lang-javascript'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { tags } from '@lezer/highlight'
import { basicSetup, EditorView } from 'codemirror'
import { useEffect, useRef } from 'react'

const highlight = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.operatorKeyword], color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
  { tag: [tags.tagName, tags.typeName], color: 'var(--code-type)' },
])

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'transparent', color: 'var(--ink)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', fontSize: '13px', lineHeight: '1.6' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--line-active)' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
    { backgroundColor: 'var(--selection)' },
})

/** Remount with a new `key` to replace the code from outside. */
export function Editor({
  code,
  label,
  onChange,
}: {
  code: string
  label: string
  /** Leave out to make the editor read-only. */
  onChange?: (code: string) => void
}) {
  const parent = useRef<HTMLDivElement>(null)
  const latest = useRef({ code, onChange })
  latest.current.onChange = onChange

  useEffect(() => {
    const view = new EditorView({
      parent: parent.current!,
      doc: latest.current.code,
      extensions: [
        basicSetup,
        javascript({ jsx: true, typescript: true }),
        syntaxHighlighting(highlight),
        theme,
        EditorState.readOnly.of(!latest.current.onChange),
        EditorView.contentAttributes.of({ 'aria-label': label }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            latest.current.onChange?.(update.state.doc.toString())
          }
        }),
      ],
    })
    return () => view.destroy()
  }, [label])

  return <div className="editor" ref={parent} />
}
