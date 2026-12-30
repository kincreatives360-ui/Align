import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is a pure static bundle — no backend, no server functions.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three',
              test: /[/\\]node_modules[/\\]three[/\\]/,
            },
            {
              name: 'surface-catalog',
              test: /[/\\]src[/\\]templates[/\\]catalog[/\\]surfaceData/,
            },
            {
              name: 'templates-catalog',
              test: /[/\\]src[/\\]templates[/\\]catalog[/\\]/,
            },
            {
              name: 'engine',
              test: /[/\\]src[/\\]engine[/\\](buildFrame|camera|export|flare|layout|math|timing)\.ts/,
            },
          ],
        },
      },
    },
  },
});
