import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const openEmrTarget = process.env.VITE_OPENEMR_TARGET || 'https://localhost:8443';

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
    },
  },
});
