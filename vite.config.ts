import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'
import { BACKEND_PREFIX } from './src/shared/api/backend.ts'

function backendProxy(apiUrl: string): Record<string, ProxyOptions> {
  if (!URL.canParse(apiUrl) || !/^https?:$/.test(new URL(apiUrl).protocol))
    throw new Error(
      `API_URL must be an http or https URL, such as http://localhost:3000. Got "${apiUrl}".`
    )
  return {
    [`^${BACKEND_PREFIX}/`]: {
      target: apiUrl,
      changeOrigin: true,
      rewrite: (path) => path.slice(BACKEND_PREFIX.length),
      configure: (proxy) => {
        proxy.on('error', () => {
          console.error(
            `No backend answered at ${apiUrl}. Start it, or run with API_URL=<its URL>.`
          )
        })
      }
    }
  }
}

export default defineConfig(({ command, mode }) => {
  const proxy =
    command === 'serve' && mode !== 'test'
      ? backendProxy(process.env['API_URL'] ?? 'http://localhost:3000')
      : {}
  return {
    plugins: [
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss()
    ],
    server: { proxy },
    preview: { proxy }
  }
})
