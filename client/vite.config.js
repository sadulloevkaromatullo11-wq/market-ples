import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export default defineConfig({
  envDir: root,
  plugins: [
    react(),
    {
      name: 'site-index',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/site' || req.url === '/site/') req.url = '/site/index.html'
          next()
        })
      },
    },
  ],
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
})
