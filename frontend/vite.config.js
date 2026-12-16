import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const LOCAL_API = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: LOCAL_API,
        changeOrigin: true,
        secure: true,
      },
      '/uploads': {
        target: LOCAL_API,
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
