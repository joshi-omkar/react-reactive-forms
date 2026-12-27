import * as React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import * as formify from 'reactive-formify'
import { transform } from 'sucrase'
import * as ui from './examples/ui'

const modules: Record<string, unknown> = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  'reactive-formify': formify,
  './ui': ui,
}

function load(name: string) {
  if (Object.keys(modules).includes(name)) return modules[name]
  const available = Object.keys(modules).filter((m) => m !== 'react/jsx-runtime')
  throw new Error(`Can't import "${name}". Available: ${available.join(', ')}`)
}

/** Runs the visitor's own code in this page and returns its default export. */
export function compile(source: string): React.ComponentType {
  const { code } = transform(source, {
    transforms: ['typescript', 'jsx', 'imports'],
    jsxRuntime: 'automatic',
    production: true,
  })
  const exports: { default?: React.ComponentType } = {}
  new Function('require', 'exports', code)(load, exports)
  if (typeof exports.default !== 'function') {
    throw new Error('Export a component as the default export.')
  }
  return exports.default
}
