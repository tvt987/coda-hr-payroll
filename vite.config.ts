import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const EAGER_EXCLUDED_CHUNK_TOKENS = [
  'three-core',
  'pavilion-stage',
  'project-docs',
  'qrcode-vendor',
  'coda-engines',
  'WorkbenchDeep',
  'PayrollCalculatorView',
  'PitFinalizationView',
  'BatchPayrollView',
  'SalaryBandHeatmap',
  'GlobalEorLab',
  'EsopVestingPanel',
  'AtsKanbanBoard',
  'AttendanceOtView',
  'PricingVietQrView',
  'PayslipPrintModal',
  'PayslipModal',
  'VietQrCheckoutModal',
  'StudioShortcutLegend',
] as const;

export function filterModulePreloadDeps(
  deps: string[],
  hostType: 'html' | 'js' = 'html'
): string[] {
  return deps.filter((dep) => {
    // Never preload docs, QR generator, or payslip print modal anywhere
    if (
      dep.includes('project-docs') ||
      dep.includes('qrcode-vendor') ||
      dep.includes('Payslip') ||
      dep.includes('VietQrCheckout')
    ) {
      return false;
    }
    // At T=0 (index.html), exclude 3D/Three.js, engines, and all secondary workbenches
    if (hostType === 'html') {
      return !EAGER_EXCLUDED_CHUNK_TOKENS.some((token) => dep.includes(token));
    }
    return true;
  });
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 750,
    modulePreload: {
      polyfill: true,
      resolveDependencies(_filename, deps, { hostType }) {
        return filterModulePreloadDeps(deps, hostType);
      },
    },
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
          if (n.includes('/node_modules/three/')) {
            return 'three-core';
          }
          if (n.includes('/node_modules/qrcode/')) {
            return 'qrcode-vendor';
          }
          if (
            n.includes('/src/components/ProjectDocsDrawer') ||
            n.includes('/docs/')
          ) {
            return 'project-docs';
          }
          if (
            n.includes('/src/graphics/') ||
            n.includes('/src/components/CompensationPavilion3DStage') ||
            n.includes('/src/engines/pavilionActivityDirector') ||
            n.includes('/src/engines/pavilionGuidedTour') ||
            n.includes('/src/engines/codaAudioFoley')
          ) {
            return 'pavilion-stage';
          }
          if (
            n.includes('/src/engines/payroll2026') ||
            n.includes('/src/engines/esopVestingEngine') ||
            n.includes('/src/engines/globalEorEngine') ||
            n.includes('/src/engines/globalPayroll3dEngine') ||
            n.includes('/src/engines/pricing') ||
            n.includes('/src/i18n/')
          ) {
            return 'coda-engines';
          }
          return undefined;
        },
      },
    },
  },
});
