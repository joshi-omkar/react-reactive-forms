import async from './async.tsx?raw'
import dependent from './dependent.tsx?raw'
import outside from './outside.tsx?raw'
import renders from './renders.tsx?raw'
import rows from './rows.tsx?raw'
import ui from './ui.tsx?raw'

export interface Example {
  id: string
  title: string
  tryThis: string
  code: string
}

export const examples: Example[] = [
  {
    id: 'dependent',
    title: 'Dependent rules',
    tryThis:
      'Fill in both passwords, then change the first one. The second rechecks by itself. Tick the business box to add another required field.',
    code: dependent,
  },
  {
    id: 'async',
    title: 'Async rules',
    tryThis:
      'Type “admin” with short pauses and watch the request log. Outdated requests are cancelled, and their results never show.',
    code: async,
  },
  {
    id: 'rows',
    title: 'Array rows',
    tryThis:
      'Click into the empty item and out again to show its error, then move that line up. The error moves with it.',
    code: rows,
  },
  {
    id: 'renders',
    title: 'Render counts',
    tryThis:
      'Type in one field. Only that field and the whole-form status render again.',
    code: renders,
  },
  {
    id: 'outside',
    title: 'Outside React',
    tryThis:
      'Edit the name, then change it back: the form is no longer dirty. Load Grace to replace the initial values.',
    code: outside,
  },
]

export const helperCode = ui
