import { defineConfig } from 'tsup'

export default defineConfig({
  entry: { index: 'src/index.ts', core: 'src/withoutReact.ts' },
  format: ['cjs', 'esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  // Both entry points must share one copy of the core, in either format:
  // a field is only recognised by the copy that made it.
  splitting: true,
  target: 'es2020',
})
