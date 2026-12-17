import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    proxy: {
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/share/property': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: (path) => path.replace('/share/property', '/api/v1/public/share'),
      },
      '/sitemap.xml': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: () => '/api/v1/public/sitemap.xml',
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('@tanstack')) return 'query';
            // Loaded only when needed, so they stay out of the first download.
            if (/signalr|sentry|maplibre|jspdf|html2canvas|dompurify|canvg|core-js|fflate|fast-png|iobuffer|pako/.test(id)) return;
            return 'vendor';
          }
        },
      },
    },
  },
})
