import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'
import { BACKEND_PREFIX } from './src/shared/api/backend.ts'

const API_URL = process.env['API_URL'] ?? 'http://localhost:3000'

if (!URL.canParse(API_URL) || !/^https?:$/.test(new URL(API_URL).protocol))
  throw new Error(
    `API_URL must be an http or https URL, such as http://localhost:3000. Got "${API_URL}".`
  )

const backendProxy: Record<string, ProxyOptions> = {
  [`^${BACKEND_PREFIX}/`]: {
    target: API_URL,
    changeOrigin: true,
    rewrite: (path) => path.slice(BACKEND_PREFIX.length)
  }
}

export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss()
  ],
  server: { proxy: backendProxy },
  preview: { proxy: backendProxy }
})
