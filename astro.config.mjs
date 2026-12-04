import { defineConfig } from 'astro/config';

const site = process.env.SITE_URL || 'https://marvelousshivam.github.io';

export default defineConfig({
  site,
  output: 'static',
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    build: {
      cssCodeSplit: true,
      chunkSizeWarningLimit: 620,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three')) return 'three-vendor';
          },
        },
      },
    },
  },
});
