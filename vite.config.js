import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' faz o site funcionar em qualquer caminho (GitHub Pages ou Vercel).
export default defineConfig({
  plugins: [react()],
  base: './',
})
