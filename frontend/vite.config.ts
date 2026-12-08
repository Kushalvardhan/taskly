import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load every variable (not only VITE_*) so the proxy target can stay private.
  const env = loadEnv(mode, process.cwd(), '')

  // In development the browser calls /api on the Vite origin and Vite
  // forwards it to the Spring Boot backend, so no CORS is involved.
  const apiProxy = {
    '/api': {
      target: env.API_PROXY_TARGET || 'http://localhost:8080',
      changeOrigin: true,
    },
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: apiProxy,
    },
    // `npm run preview` serves the production build with the same proxy,
    // so the built app can be tested locally against the backend.
    preview: {
      port: 4173,
      strictPort: true,
      proxy: apiProxy,
    },
  }
})
