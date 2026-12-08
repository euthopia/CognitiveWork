import { defineConfig } from 'vite'

// Served by the desktop app from app://./cw-sheets/, so every asset path is relative.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 8_000 },
})
