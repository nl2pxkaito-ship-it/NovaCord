import react from '@vitejs/plugin-react'
import { randomUUID } from 'node:crypto'
import { defineConfig } from 'vite'

const buildId = randomUUID()

export default defineConfig({
  define: { __APP_BUILD_ID__: JSON.stringify(buildId) },
  plugins: [
    react(),
    {
      name: 'novacord-build-version',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: buildId }) })
      },
    },
  ],
})
