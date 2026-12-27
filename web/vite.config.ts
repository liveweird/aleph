import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

function git(args: string): string {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

// Build stamp shown by src/components/VersionStamp.tsx. Env vars win so an image build or CI can
// inject exact values; otherwise git is asked, marking uncommitted state with "+dirty". The node
// tool container has no git, so its builds read "unknown". Tests get a fixed stamp.
function buildStamp(mode: string): { commit: string; commitTime: string } {
  if (mode === 'test') return { commit: 'abc1234', commitTime: '2026-01-02T03:04:05+00:00' }
  const sha = git('rev-parse --short HEAD')
  return {
    commit: process.env.GIT_SHA || (sha ? (git('status --porcelain') ? `${sha}+dirty` : sha) : 'unknown'),
    commitTime: process.env.GIT_COMMIT_TIME || git('log -1 --format=%cI'),
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { commit, commitTime } = buildStamp(mode)
  return {
    plugins: [react()],
    define: {
      __APP_COMMIT__: JSON.stringify(commit),
      __APP_COMMIT_TIME__: JSON.stringify(commitTime),
    },
    server: {
      // Listens on every interface because it runs in a container; Compose publishes the port on
      // 127.0.0.1 only.
      host: '0.0.0.0',
      port: 5184,
      // Vite would let any page on this machine read the API through the proxy.
      cors: false,
      proxy: {
        '/api': 'http://127.0.0.1:8098',
      },
    },
    // The dagre layout worker (src/utils/graphLayoutWorker.ts) is a same-origin ES-module chunk, which the
    // server's `script-src 'self'` allows; an inline or `blob:` worker (`?worker&inline`) it would not.
    worker: {
      format: 'es' as const,
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              // Groups capture their transitive deps too; keeping React (+scheduler) in its own
              // high-priority chunk stops lazy-loaded feature chunks from swallowing it and
              // importing it eagerly everywhere.
              {
                name: 'react',
                test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
                priority: 10,
              },
            ],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'happy-dom',
      setupFiles: ['./src/test/setup.ts'],
      css: true,
      coverage: {
        provider: 'v8' as const,
        reporter: ['text', 'html', 'json-summary'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/api/schema.ts',
          'src/**/*.test.{ts,tsx}',
          'src/test/**',
          'src/main.tsx',
          'src/vite-env.d.ts',
          '**/*.d.ts',
        ],
        // Floors sit just below measured coverage so they gate regressions without blocking
        // unrelated work. Raise them as coverage improves; never lower them below 90/90/90/85.
        // (2026-12-27 measured: lines 100 / statements 99.45 / functions 99.75 / branches 97.76)
        thresholds: {
          lines: 99,
          statements: 99,
          functions: 99,
          branches: 96,
        },
      },
    },
  }
})
