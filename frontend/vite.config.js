import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Proxy API requests to backend
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      // Proxy Webhook simulator requests to backend
      '/webhook': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      // Proxy WebSockets connection to backend
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
        changeOrigin: true
      }
    }
  }
});
