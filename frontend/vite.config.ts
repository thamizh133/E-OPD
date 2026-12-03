import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const openEmrTarget = process.env.VITE_OPENEMR_TARGET || 'http://localhost:8300';
const eopdApiTarget = process.env.VITE_EOPD_API_TARGET || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/openemr-proxy': {
        target: openEmrTarget,
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/openemr-proxy/, ''),
      },
      '/eopd-api': {
        target: eopdApiTarget,
        changeOrigin: true,
      },
    },
  },
});
