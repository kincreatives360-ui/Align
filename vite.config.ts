import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is a pure static bundle — no backend, no server functions.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/src/templates/catalog/')) {
            return 'templates-catalog';
          }
          if (
            normalized.includes('/src/engine/buildFrame.ts') ||
            normalized.includes('/src/engine/camera.ts') ||
            normalized.includes('/src/engine/export.ts') ||
            normalized.includes('/src/engine/flare.ts') ||
            normalized.includes('/src/engine/layout.ts') ||
            normalized.includes('/src/engine/math.ts') ||
            normalized.includes('/src/engine/timing.ts')
          ) {
            return 'engine';
          }
        },
      },
    },
  },
});
