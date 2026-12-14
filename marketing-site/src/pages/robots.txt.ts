import type { APIRoute } from 'astro';
import { siteConfig } from '../config/site';

export const GET: APIRoute = () => {
  const noindexOn = (import.meta.env.NOINDEX ?? process.env.NOINDEX ?? 'true') !== 'false';
  const isStaging = import.meta.env.STAGING === 'true' || process.env.STAGING === 'true';

  const robotsContent =
    noindexOn || isStaging
      ? `User-agent: *\nDisallow: /\n`
      : `User-agent: *\nAllow: /\n\nSitemap: ${siteConfig.url}/sitemap-index.xml\n`;

  return new Response(robotsContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': noindexOn || isStaging ? 'noindex, nofollow' : 'index, follow',
    },
  });
};
