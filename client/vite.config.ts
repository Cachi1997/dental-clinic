import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development the client calls /api/... on its own origin and Vite
    // forwards the request to the API, so the code never hardcodes its URL.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
