import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { devApi } from './tools/vite-dev-api.js'

export default defineConfig({
  plugins: [react(), devApi()],
  server: { port: 5173, strictPort: true },
  // bpmn-js lives in its own lazy chunk (~600 kB); the warning would only flag that.
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 700 },
})
