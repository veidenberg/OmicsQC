import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl';
import fs from 'fs';
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),],
  server: {
    // port: 5174,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    },
    proxy: {
      '/modelapi': {
        target: 'http://cvdlink-mock-model-api:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/modelapi/, ''),
      }
    }
  },
})
