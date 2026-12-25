import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The desktop shell always opens a local file. Keep all asset URLs relative.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'chrome136', assetsInlineLimit: 0, reportCompressedSize: false },
})
