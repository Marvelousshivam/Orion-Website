import { defineConfig } from 'astro/config';

// Absolute origin for canonical URLs, Open Graph images and the sitemap.
// CI passes the GitHub Pages URL (custom domain included) through SITE_URL.
const site = process.env.SITE_URL || 'http://localhost:4321';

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
