import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos garantem funcionamento em qualquer subpasta (incluindo GitHub Pages) e no vite preview.
  base: './',
  assetsInclude: ['**/*.glb'],
  server: { open: false },
  preview: { open: false },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1500,
  },
});
