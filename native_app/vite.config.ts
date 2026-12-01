import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiOrigin = 'http://192.168.1.142:8080'
const mediaOrigin = 'http://192.168.1.142:9000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
    proxy: {
      '/api': { target: apiOrigin, changeOrigin: true },
      '/s3': { target: mediaOrigin, changeOrigin: true, rewrite: (path) => path.replace(/^\/s3/, '') },
    },
  },
})
