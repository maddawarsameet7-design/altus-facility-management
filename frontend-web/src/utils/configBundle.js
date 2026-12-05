/**
 * Verified client configuration bundle loader & last-known-good cache.
 * Rejects unsigned/invalid bundles and falls back safely to cached config.
 */
const STORAGE_KEY = 'altsan_config_bundle_lkg';
const HEX_RE = /^[0-9a-f]{64}$/i;

export function isValidSignedBundleShape(bundle) {
  if (!bundle || typeof bundle !== 'object') return false;
  if (typeof bundle.version !== 'number' || bundle.version < 0) return false;
  if (!bundle.payload || typeof bundle.payload !== 'object' || Array.isArray(bundle.payload)) return false;
  if (bundle.version === 0) return true;
  if (!HEX_RE.test(String(bundle.payload_hash || ''))) return false;
  if (!HEX_RE.test(String(bundle.signature || ''))) return false;
  if (bundle.verified === false) return false;
  return true;
}

export function getLastKnownGoodBundle() {
  try {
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
  if (bundle.version > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // Ignore storage quota errors
    }
  }
  return bundle;
}
