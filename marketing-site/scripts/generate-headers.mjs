/**
 * scripts/generate-headers.mjs
 * Generates build-time X-Robots-Tag headers from NOINDEX / POS_PAGE_INDEXABLE
 * so toggling NOINDEX=false requires only a single environment variable change.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const distClientDir = path.join(projectRoot, 'dist', 'client');
const vercelConfigPath = path.join(projectRoot, '.vercel', 'output', 'config.json');

const noindexOn = (process.env.NOINDEX ?? 'true') !== 'false';
const posIndexable = process.env.POS_PAGE_INDEXABLE === 'true';
const globalTag = noindexOn ? 'noindex, nofollow' : 'index, follow';

// 1. Emit dist/client/_headers
if (fs.existsSync(distClientDir)) {
  const lines = [
    '/*',
    `  X-Robots-Tag: ${globalTag}`,
    '',
    '/privacy/*',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/terms/*',
    '  X-Robots-Tag: noindex, nofollow',
    '',
    '/restaurant-pos/*',
    `  X-Robots-Tag: ${!noindexOn && posIndexable ? 'index, follow' : 'noindex, nofollow'}`,
    '',
  ];
  fs.writeFileSync(path.join(distClientDir, '_headers'), lines.join('\n'), 'utf-8');
}

// 2. Inject X-Robots-Tag header rules into .vercel/output/config.json when present
if (fs.existsSync(vercelConfigPath)) {
  try {
    const config = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf-8'));
    const headerRules = [
      { src: '/(.*)', headers: { 'X-Robots-Tag': globalTag }, continue: true },
      { src: '/(privacy|terms)(/.*)?', headers: { 'X-Robots-Tag': 'noindex, nofollow' }, continue: true },
    ];
    if (noindexOn || !posIndexable) {
      headerRules.push({
        src: '/restaurant-pos(/.*)?',
        headers: { 'X-Robots-Tag': 'noindex, nofollow' },
        continue: true,
      });
    }
    config.routes = [...headerRules, ...(Array.isArray(config.routes) ? config.routes : [])];
    fs.writeFileSync(vercelConfigPath, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.warn(`Could not update .vercel/output/config.json headers: ${err.message}`);
  }
}

console.log(`Generated X-Robots-Tag headers (NOINDEX=${noindexOn} -> ${globalTag}).`);

