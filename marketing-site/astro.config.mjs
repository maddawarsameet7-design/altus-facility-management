import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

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
        // Exclude draft legal pages until lawyer review confirmed
        const url = page.toLowerCase();
        return !url.includes('/privacy') && !url.includes('/terms');
      }
    })
  ]
});

