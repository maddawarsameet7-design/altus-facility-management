import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const noindexOn = (import.meta.env.NOINDEX ?? process.env.NOINDEX ?? 'true') !== 'false';
  const isStaging = import.meta.env.STAGING === 'true' || process.env.STAGING === 'true';
  const path = context.url.pathname.toLowerCase();
  const posIndexable = process.env.POS_PAGE_INDEXABLE === 'true' || import.meta.env.POS_PAGE_INDEXABLE === 'true';

  const isDraftLegal = path.startsWith('/privacy') || path.startsWith('/terms');
  const isHiddenPos = path.startsWith('/restaurant-pos') && !posIndexable;
  const tag = noindexOn || isStaging || isDraftLegal || isHiddenPos ? 'noindex, nofollow' : 'index, follow';

  response.headers.set('X-Robots-Tag', tag);
  return response;
});

