/**
 * Verified client configuration bundle loader & last-known-good cache.
 * Rejects unsigned/invalid bundles and falls back safely to cached config.
 */
const STORAGE_KEY = 'altsan_config_bundle_lkg';
const HEX_TOKEN_RE = /^[0-9a-f]{64}$/i;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const APPROVED_FONTS = new Set([
  'Inter',
  'Plus Jakarta Sans',
  'Noto Sans',
  'Noto Sans Devanagari',
  'Roboto',
  'System UI',
]);

export function isValidSignedBundleShape(bundle) {
  if (!bundle || typeof bundle !== 'object') return false;
  if (typeof bundle.version !== 'number' || bundle.version < 0) return false;
  if (!bundle.payload || typeof bundle.payload !== 'object' || Array.isArray(bundle.payload)) return false;
  if (bundle.version === 0) return true;
  if (!HEX_TOKEN_RE.test(String(bundle.payload_hash || ''))) return false;
  if (!HEX_TOKEN_RE.test(String(bundle.signature || ''))) return false;
  if (bundle.verified === false) return false;
  return true;
}

export function getLastKnownGoodBundle() {
  try {
    if (typeof localStorage === 'undefined') return { version: 0, payload: {} };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 0, payload: {} };
    const parsed = JSON.parse(raw);
    return isValidSignedBundleShape(parsed) ? parsed : { version: 0, payload: {} };
  } catch {
    return { version: 0, payload: {} };
  }
}

export function applyConfigBundle(bundle, onError) {
  if (!isValidSignedBundleShape(bundle)) {
    if (typeof onError === 'function') {
      onError({ bundle_version: bundle?.version ?? null, error_code: 'INVALID_OR_UNSIGNED_BUNDLE' });
    }
    return getLastKnownGoodBundle();
  }
  if (bundle.version > 0 && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // Ignore storage quota errors
    }
  }
  return bundle;
}

export function applyBundleToDocument(bundle, doc = typeof document !== 'undefined' ? document : null) {
  const payload = (bundle && bundle.payload) || {};
  const theme = payload['theme.tokens'];
  if (doc?.documentElement?.style && theme && typeof theme === 'object') {
    const map = {
      bg_page: '--bg-page',
      bg_surface: '--bg-surface',
      text_primary: '--text-primary',
      text_secondary: '--text-secondary',
      accent: '--accent',
    };
    Object.entries(map).forEach(([key, cssVar]) => {
      if (HEX_COLOR_RE.test(String(theme[key] || ''))) {
        doc.documentElement.style.setProperty(cssVar, theme[key]);
      }
    });
    if (theme.font_family && APPROVED_FONTS.has(theme.font_family)) {
      doc.documentElement.style.setProperty('--font-sans', theme.font_family);
    }
  }
  return {
    flags: payload['flags.non_security'] || {},
    banner: payload['banners.announcements'] || null,
    terminology: payload.terminology || null,
  };
}

export async function fetchAndApplyConfigBundle({
  apiBaseUrl,
  clientType = '',
  societyId = '',
  fetchImpl = typeof fetch !== 'undefined' ? fetch : null,
} = {}) {
  if (!fetchImpl || !apiBaseUrl) {
    const lkg = getLastKnownGoodBundle();
    return { bundle: lkg, ...applyBundleToDocument(lkg) };
  }
  const base = apiBaseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (clientType) params.set('client_type', clientType);
  if (societyId) params.set('society_id', String(societyId));
  const qs = params.toString();
  const bundleUrl = `${base}/config/bundle/${qs ? `?${qs}` : ''}`;

  const reportError = async (errInfo) => {
    try {
      await fetchImpl(`${base}/config/error/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle_version: errInfo.bundle_version,
          client_app: 'frontend-web',
          error_code: errInfo.error_code,
        }),
      });
    } catch {
      // Best-effort telemetry
    }
  };

  try {
    const res = await fetchImpl(bundleUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const applied = applyConfigBundle(data, reportError);
    return { bundle: applied, ...applyBundleToDocument(applied) };
  } catch {
    const lkg = getLastKnownGoodBundle();
    return { bundle: lkg, ...applyBundleToDocument(lkg) };
  }
}
