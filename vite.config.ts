/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  base: './',
  // Todo en un único index.html: así se publica como una página de Claude.
  plugins: [react(), tailwindcss(), viteSingleFile()],
  test: {
    environment: 'node',
  },
})
