import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**/*.js', 'src/hooks/**/*.js', 'api/_lib/**/*.js'],
      exclude: ['src/lib/supabase.js', 'src/lib/bpmn-templates.js', 'src/lib/bpmn-defaults.js'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          globals: true,
          environment: 'happy-dom',
          setupFiles: ['./tests/setup/vitest.setup.js'],
          include: ['tests/unit/**/*.test.{js,jsx}'],
          env: {
            VITE_SUPABASE_URL: 'http://127.0.0.1:57321',
            VITE_SUPABASE_ANON_KEY: 'test-anon-key',
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          globals: true,
          environment: 'node',
          include: ['tests/integration/**/*.test.js'],
          testTimeout: 30000,
          fileParallelism: false,
        },
      },
    ],
  },
})
