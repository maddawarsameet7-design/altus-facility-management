import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const noindexOn = (process.env.NOINDEX ?? 'true') !== 'false';
const showPosPage = process.env.SHOW_POS_PAGE === 'true';
const posIndexable = process.env.POS_PAGE_INDEXABLE === 'true';

// https://astro.build/config
export default defineConfig({
  site: 'https://altsan.com',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
  adapter: vercel({
    webAnalytics: { enabled: false },
    speedInsights: { enabled: false }
  }),
  integrations: [
    react(),
    sitemap({
      filter: (page) => {
        if (noindexOn) return false;
        const url = page.toLowerCase();
        if (url.includes('/privacy') || url.includes('/terms')) return false;
        if (url.includes('/restaurant-pos') && (!showPosPage || !posIndexable)) return false;
        return true;
      }
    })
  ]
});

