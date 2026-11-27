import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 화면에서 부르는 /api 는 Node 서버(4000번)로 넘겨요.
    proxy: { '/api': 'http://localhost:4000' },
  },
})
