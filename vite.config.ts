/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Rutas relativas: la app funciona servida desde cualquier carpeta (GitHub Pages incluido).
  base: './',
  plugins: [react(), tailwindcss()],
  // PGlite trae su propio WASM; Vite no debe pre-empaquetarlo.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  test: {
    environment: 'node',
  },
})
