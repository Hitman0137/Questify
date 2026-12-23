import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

function apiPreconnectPlugin(mode) {
  const env = loadEnv(mode, process.cwd(), '')
  let apiOrigin = ''
  try {
    if (env.VITE_API_URL) {
      const parsed = new URL(env.VITE_API_URL)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        apiOrigin = parsed.origin
      }
    }
  } catch {
    apiOrigin = ''
  }

  return {
    name: 'questify-api-preconnect',
    transformIndexHtml() {
      if (!apiOrigin) return []
      return [
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: apiOrigin, crossorigin: '' },
          injectTo: 'head',
        },
        {
          tag: 'link',
          attrs: { rel: 'dns-prefetch', href: apiOrigin },
          injectTo: 'head',
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), tailwindcss(), apiPreconnectPlugin(mode)],
}))
