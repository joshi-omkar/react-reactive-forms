import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const src = (name: string) =>
  fileURLToPath(new URL(`./packages/${name}/src/index.ts`, import.meta.url))

export default defineConfig({
  // Test the source, so tests never run against a stale build.
  resolve: {
    alias: {
      '@react-formflow/core': src('core'),
      '@react-formflow/react': src('react'),
      '@react-formflow/validators': src('validators'),
    },
  },
  test: { include: ['packages/*/tests/**/*.test.{ts,tsx}'] },
})
