import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const n = id.split('\\').join('/');
          if (
            n.includes('/node_modules/react/') ||
            n.includes('/node_modules/react-dom/') ||
            n.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (
            n.includes('/node_modules/three/') ||
            n.includes('/src/graphics/') ||
            n.includes('/src/components/CompensationPavilion3DStage') ||
            n.includes('/src/engines/pavilionActivityDirector') ||
            n.includes('/src/engines/payroll2026') ||
            n.includes('/src/engines/esopVestingEngine') ||
            n.includes('/src/engines/globalEorEngine') ||
            n.includes('/src/engines/globalPayroll3dEngine') ||
            n.includes('/src/engines/pricing') ||
            n.includes('/src/i18n/')
          ) {
            return 'pavilion-stage';
          }
          if (
            n.includes('/src/components/ProjectDocsDrawer') ||
            n.includes('/docs/')
          ) {
            return 'project-docs';
          }
          if (
            n.includes('/node_modules/qrcode/') ||
            n.includes('/src/components/') ||
            n.includes('/src/engines/')
          ) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
