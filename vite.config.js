import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'
import { parse } from 'yaml'

const yaml = {
  name: 'yaml',
  transform(code, id) {
    if (id.endsWith('.yaml')) return { code: `export default ${JSON.stringify(parse(code))}`, map: null }
  },
}

export default defineConfig({
  plugins: [yaml, react(), viteSingleFile()],
  test: { environment: 'jsdom', globals: true },
})
