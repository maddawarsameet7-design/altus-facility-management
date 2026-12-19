/**
 * scripts/verify-build.mjs — Comprehensive build verification + Claims Guard.
 *
 * Enforces:
 * 1. site.config.ts validation: fails on placeholders, example.com, localhost, empty required fields.
 * 2. In production, fails if mail env vars are missing.
 * 3. robots.txt & sitemap validation respecting NOINDEX (default ON) and SHOW_POS_PAGE / POS_PAGE_INDEXABLE.
 * 4. Page-level SEO & HTML structure across all dist/client HTML files.
 * 5. Claims Guard: fails if any page contains an unapproved percentage, time figure, or banned phrase not in claims.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distClientDir = path.join(projectRoot, 'dist', 'client');

const isStaging = process.env.STAGING === 'true';
const noindexOn = (process.env.NOINDEX ?? 'true') !== 'false';
const showPosPage = process.env.SHOW_POS_PAGE === 'true';
const posIndexable = process.env.POS_PAGE_INDEXABLE === 'true';
const isProduction = process.env.NODE_ENV === 'production' || process.env.PRODUCTION_BUILD === 'true';

console.log('====================================================');
console.log(`Running Altsan Build Verification (NOINDEX=${noindexOn}, SHOW_POS_PAGE=${showPosPage})`);
console.log('====================================================');

const errors = [];
const warnings = [];

// Load claims.json
let approvedClaims = [];
try {
  const claimsPath = path.join(projectRoot, 'claims.json');
  const claimsData = JSON.parse(fs.readFileSync(claimsPath, 'utf-8'));
  approvedClaims = Array.isArray(claimsData.approved) ? claimsData.approved.map((s) => String(s).toLowerCase()) : [];
} catch (err) {
  errors.push(`Failed to load claims.json: ${err.message}`);
}

const BANNED_PHRASES = [
  'pune',
  'pcmc',
  'pimpri-chinchwad',
  'baner',
  'balewadi',
  'wakad',
  'hinjawadi',
  'hinjewadi',
  'aundh',
  'shivajinagar',
  'kharadi',
  'viman nagar',
  'pimple saudagar',
  '99.4',
  '11m 40s',
  'aadhaar',
  'police-verified',
  'police verified',
  'phantom',
  'hardware geofence',
  '4.2m',
  'mathematically impossible',
  'ramesh k.',
  'sunita m.',
  'prakash d.',
  'baner crest',
  'billing vault',
  'epfo ecr',
  'esic',
  'currently deploys facility teams',
  'all workers undergo',
  'maintained by altsan',
  '24x7 sterile',
  'sterile-zone sanitation for icus',
  '6700-0000',
  'main road, baner',
  'petpooja',
  'clone',
  'guaranteed',
  'integrated with swiggy',
  'integrated with zomato',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
];

function stripNonVisibleTags(html) {
  // Keep <meta ...>, <title>, JSON-LD, and visible body text; remove inline <style> and non-JSON-LD <script>
  return html
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, ' ');
}

function extractCheckableText(html) {
  const cleaned = stripNonVisibleTags(html);
  const metaMatches = [...cleaned.matchAll(/content="([^"]*)"/gi)].map((m) => m[1]);
  const textOnly = cleaned
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ');
  return `${metaMatches.join(' ')} ${textOnly}`;
}

function isApprovedMatch(snippet) {
  const lower = snippet.toLowerCase();
  return approvedClaims.some((claim) => lower.includes(claim) || claim.includes(lower));
}

// ── 1. Validate site.config.ts ──────────────────────────────────────────────
async function validateConfig() {
  console.log('\n[1/5] Verifying site.config.ts...');
  try {
    const { siteConfig, validateSiteConfig } = await import('../site.config.ts');
    const configErrors = validateSiteConfig(siteConfig);
    if (configErrors && configErrors.length > 0) {
      configErrors.forEach((err) => errors.push(`siteConfig Error: ${err}`));
    } else {
      console.log('✓ site.config.ts passed all schema and placeholder validations.');
    }
  } catch (err) {
    errors.push(`Failed to load or validate site.config.ts: ${err.message}`);
  }
}

// ── 2. Check Mail Env Vars for Production ────────────────────────────────────
function checkMailEnv() {
  console.log('\n[2/5] Checking Mail Environment Variables...');
  if (isProduction && !process.env.RESEND_API_KEY) {
    errors.push('PRODUCTION BUILD FAILURE: RESEND_API_KEY is missing in production.');
  } else {
    console.log('✓ Mail environment check completed.');
  }
}

// ── 3. Validate robots.txt ──────────────────────────────────────────────────
function checkRobotsTxt() {
  console.log('\n[3/5] Validating robots.txt...');
  const robotsPath = path.join(distClientDir, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    errors.push(`robots.txt missing at ${robotsPath}`);
    return;
  }

  const content = fs.readFileSync(robotsPath, 'utf-8');
  if (content.includes('Disallow: /')) {
    errors.push('ROBOTS FAILURE: robots.txt must NOT disallow / (search engines must recrawl to see noindex tags).');
  }
  if (!content.includes('Allow: /')) {
    errors.push('ROBOTS FAILURE: robots.txt must include Allow: /.');
  }
  if (noindexOn || isStaging) {
    if (content.includes('Sitemap:')) {
      errors.push('NOINDEX FAILURE: robots.txt should omit Sitemap while NOINDEX is on.');
    } else {
      console.log('✓ robots.txt allows crawling (no Disallow: /) and omits Sitemap while NOINDEX is on.');
    }
  } else {
    if (!content.includes('Sitemap:')) {
      errors.push('INDEXABLE FAILURE: robots.txt does not link to sitemap!');
    } else {
      console.log('✓ robots.txt allows indexing and links to sitemap.');
    }
  }
}

// ── 4. Validate Sitemap & Hidden POS Route ──────────────────────────────────
function checkSitemap() {
  console.log('\n[4/5] Validating Sitemap & Route Visibility...');
  const sitemapIndexPath = path.join(distClientDir, 'sitemap-index.xml');
  const sitemap0Path = path.join(distClientDir, 'sitemap-0.xml');

  let sitemapContent = '';
  if (fs.existsSync(sitemap0Path)) sitemapContent += fs.readFileSync(sitemap0Path, 'utf-8');
  if (fs.existsSync(sitemapIndexPath)) sitemapContent += fs.readFileSync(sitemapIndexPath, 'utf-8');

  if (noindexOn) {
    if (sitemapContent.includes('<loc>')) {
      errors.push('NOINDEX FAILURE: sitemap must contain no pages while NOINDEX is on.');
    } else {
      console.log('✓ Sitemap has 0 URLs while NOINDEX is on.');
    }
  } else {
    if (sitemapContent.includes('/privacy') || sitemapContent.includes('/terms')) {
      errors.push('LEGAL EXCLUSION FAILURE: Draft /privacy and /terms must be excluded from sitemap!');
    }
    if (sitemapContent.includes('/restaurant-pos') && (!showPosPage || !posIndexable)) {
      errors.push('POS EXCLUSION FAILURE: /restaurant-pos must be excluded from sitemap unless SHOW_POS_PAGE=true and POS_PAGE_INDEXABLE=true.');
    }
    console.log('✓ Sitemap exclusions verified.');
  }

  const posHtmlPath = path.join(distClientDir, 'restaurant-pos', 'index.html');
  if (!showPosPage && fs.existsSync(posHtmlPath)) {
    errors.push('POS VISIBILITY FAILURE: /restaurant-pos/index.html should not be emitted when SHOW_POS_PAGE=false.');
  }
  if (showPosPage && !fs.existsSync(posHtmlPath)) {
    errors.push('POS VISIBILITY FAILURE: /restaurant-pos/index.html was not emitted when SHOW_POS_PAGE=true.');
  }
}

// ── 5. Page-by-Page HTML, SEO & Claims Guard Inspection ────────────────────
function getAllHtmlFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) results = results.concat(getAllHtmlFiles(fullPath));
    else if (file.endsWith('.html')) results.push(fullPath);
  }
  return results;
}

function checkHtmlPages() {
  console.log('\n[5/5] Inspecting HTML Pages & Running Claims Guard...');
  const htmlFiles = getAllHtmlFiles(distClientDir);
  if (htmlFiles.length === 0) {
    errors.push('No HTML files found in dist/client!');
    return;
  }

  const titles = new Map();
  const descriptions = new Map();

  for (const filePath of htmlFiles) {
    const relPath = path.relative(distClientDir, filePath).replace(/\\/g, '/');
    const html = fs.readFileSync(filePath, 'utf-8');
    const isDraftLegal = relPath.startsWith('privacy/') || relPath.startsWith('terms/');
    const isPosPage = relPath.startsWith('restaurant-pos/');

    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      errors.push(`Page "${relPath}" is missing a <title> tag!`);
    } else {
      const title = titleMatch[1].trim();
      if (titles.has(title)) errors.push(`Duplicate <title> "${title}" on "${relPath}" and "${titles.get(title)}"`);
      else titles.set(title, relPath);
    }

    const descMatch =
      html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) ||
      html.match(/<meta\s+content="([^"]*)"\s+name="description"/i);
    if (!descMatch || !descMatch[1].trim()) {
      errors.push(`Page "${relPath}" is missing <meta name="description">!`);
    } else {
      const desc = descMatch[1].trim();
      if (descriptions.has(desc)) errors.push(`Duplicate description on "${relPath}" and "${descriptions.get(desc)}"`);
      else descriptions.set(desc, relPath);
    }

    const h1Matches = html.match(/<h1[\s>]/gi) || [];
    if (h1Matches.length !== 1) {
      errors.push(`Page "${relPath}" has ${h1Matches.length} <h1> tags (expected 1).`);
    }

    const hasNoindex = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
    if (noindexOn || isStaging || isDraftLegal || (isPosPage && !posIndexable)) {
      if (!hasNoindex) errors.push(`Page "${relPath}" is missing noindex meta tag!`);
    } else if (hasNoindex) {
      errors.push(`Page "${relPath}" has noindex while NOINDEX=false!`);
    }

    // Claims Guard on visible text + meta + JSON-LD
    const checkText = extractCheckableText(html);
    const lowerText = checkText.toLowerCase();

    for (const phrase of BANNED_PHRASES) {
      if (lowerText.includes(phrase) && !isApprovedMatch(phrase)) {
        errors.push(`CLAIMS GUARD (${relPath}): Banned phrase "${phrase}" found.`);
      }
    }

    const pctMatches = checkText.match(/\b\d+(?:\.\d+)?%/g) || [];
    for (const pct of pctMatches) {
      if (!isApprovedMatch(pct)) {
        errors.push(`CLAIMS GUARD (${relPath}): Unapproved percentage "${pct}" found (not in claims.json).`);
      }
    }

    const timeMatches =
      checkText.match(/\b\d+\s*(?:min|mins|minute|minutes|sec|secs|second|seconds|hr|hrs|hour|hours)\b/gi) || [];
    for (const tm of timeMatches) {
      if (!isApprovedMatch(tm)) {
        errors.push(`CLAIMS GUARD (${relPath}): Unapproved time figure "${tm}" found (not in claims.json).`);
      }
    }

    const imgMatches = html.match(/<img\b[^>]*>/gi) || [];
    for (const imgTag of imgMatches) {
      if (!/alt="/i.test(imgTag)) {
        errors.push(`Accessibility Error on "${relPath}": <img> missing alt attribute: ${imgTag}`);
      }
    }
  }

  console.log(`✓ Inspected ${htmlFiles.length} HTML pages (SEO + Claims Guard).`);
}

function getAllSourceFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) results = results.concat(getAllSourceFiles(fullPath));
    else if (/\.(astro|tsx|ts)$/.test(file)) results.push(fullPath);
  }
  return results;
}

function checkSourceFiles() {
  console.log('\n[6/6] Running Claims Guard across src/...');
  const srcDir = path.join(projectRoot, 'src');
  const srcFiles = getAllSourceFiles(srcDir);

  for (const filePath of srcFiles) {
    const relPath = path.relative(projectRoot, filePath).replace(/\\/g, '/');
    let raw = fs.readFileSync(filePath, 'utf-8');
    // Strip JS/TS comments and <style> blocks
    raw = raw
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^\s*\/\/.*$/gm, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');

    // In site.ts, exclude validateSiteConfig's own disallowedTokens list
    if (relPath === 'src/config/site.ts') {
      raw = raw.replace(/export function hasRealAddress[\s\S]*$/m, '');
    }

    const lower = raw.toLowerCase();
    for (const phrase of BANNED_PHRASES) {
      if (lower.includes(phrase) && !isApprovedMatch(phrase)) {
        errors.push(`SOURCE CLAIMS GUARD (${relPath}): Banned phrase "${phrase}" found.`);
      }
    }

    // Strip CSS utility / style strings before checking % and time figures in source
    const textForNums = raw
      .replace(/class(?:Name)?="[^"]*"/g, ' ')
      .replace(/style=\{\{[^}]*\}\}/g, ' ')
      .replace(/linear-gradient\([^)]*\)|radial-gradient\([^)]*\)/g, ' ');

    const timeMatches =
      textForNums.match(/\b\d+\s*(?:min|mins|minute|minutes|sec|secs|second|seconds|hr|hrs|hour|hours)\b/gi) || [];
    for (const tm of timeMatches) {
      if (!isApprovedMatch(tm)) {
        errors.push(`SOURCE CLAIMS GUARD (${relPath}): Unapproved time figure "${tm}" found.`);
      }
    }
  }
  console.log(`✓ Inspected ${srcFiles.length} source files in src/.`);
}

await validateConfig();
checkMailEnv();
checkRobotsTxt();
checkSitemap();
checkHtmlPages();
checkSourceFiles();

console.log('\n====================================================');
if (warnings.length > 0) {
  console.warn(`WARNINGS (${warnings.length}):`);
  warnings.forEach((w) => console.warn(`  - ${w}`));
}
if (errors.length > 0) {
  console.error(`BUILD VERIFICATION FAILED (${errors.length} error(s)):`);
  errors.forEach((e) => console.error(`  x ${e}`));
  console.error('====================================================');
  process.exit(1);
} else {
  console.log('ALL BUILD VERIFICATION & CLAIMS GUARD CHECKS PASSED.');
  console.log('====================================================');
}
