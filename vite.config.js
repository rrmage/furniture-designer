import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    hmr: false
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) {
            return 'react-vendor';
          }
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/node_modules/three/examples/') || id.includes('/node_modules/three/addons/')) {
            return 'three-addons';
          }
          if (id.includes('/node_modules/three/')) {
            return 'three-core';
          }
          if (id.includes('/node_modules/pdfjs-dist/')) {
            return 'pdfjs-vendor';
          }
          if (
            id.includes('/node_modules/jspdf/') ||
            id.includes('/node_modules/html2canvas/') ||
            id.includes('/node_modules/dompurify/')
          ) {
            return 'export-vendor';
          }
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('/node_modules/zustand/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        }
      }
    }
  }
})
