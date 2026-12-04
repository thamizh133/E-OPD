import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const eopdApiTarget = process.env.VITE_EOPD_API_TARGET || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/eopd-api': {
        target: eopdApiTarget,
        changeOrigin: true,
      },
    },
  },
});
