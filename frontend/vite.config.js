import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const RAILWAY_API = 'https://happy-liberation-production-35fd68ae.up.railway.app';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: RAILWAY_API,
        changeOrigin: true,
        secure: true,
      },
      '/uploads': {
        target: RAILWAY_API,
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
