import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (normalized.includes('/node_modules/three/')) {
            return 'three';
          }
          if (normalized.includes('/node_modules/qrcode/')) {
            return 'vietqr-vendor';
          }
          if (normalized.includes('/src/i18n/')) {
            return 'i18n';
          }
          if (
            normalized.includes('globalEorEngine') ||
            normalized.includes('esopVestingEngine')
          ) {
            return 'global-eor-engines';
          }
          if (normalized.includes('/src/engines/')) {
            return 'engines';
          }
          return undefined;
        },
      },
    },
  },
});
