/**
 * Pure client-side routing helpers driven by server /api/auth/context/ payload.
 * Never authoritative on security; used for UX navigation and route guards only.
 */

export function sanitizeNextUrl(rawNext, allowedRoutes = []) {
  if (!rawNext || typeof rawNext !== 'string') return null;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(trimmed)) return null;
  const pathOnly = trimmed.split('?')[0].split('#')[0];
  if (Array.isArray(allowedRoutes) && allowedRoutes.includes(pathOnly)) {
    return trimmed;
  }
  return null;
}

export function resolvePostLoginRoute(contextPayload, rawNext = '') {
  if (!contextPayload || !Array.isArray(contextPayload.memberships)) {
    return '/no-access';
  }
  const memberships = contextPayload.memberships;
  if (memberships.length === 0) {
    return '/no-access';
  }
  if (memberships.length === 1) {
    const only = memberships[0];
    const safeNext = sanitizeNextUrl(rawNext, only.allowed_routes || []);
    return safeNext || only.home_route || '/';
  }
  // Multi-client user: honor ?next= only if allowed on default client, else show chooser
  const defaultClient = memberships.find((m) => m.client_id === contextPayload.default_client_id) || memberships[0];
  const safeNext = sanitizeNextUrl(rawNext, defaultClient?.allowed_routes || []);
  if (safeNext && rawNext) {
    return safeNext;
  }
  return '/choose-workspace';
}

export function isRouteAllowed(pathname, activeMembership) {
  if (['/no-access', '/choose-workspace', '/not-available', '/director'].includes(pathname)) {
    return true;
  }
  if (!activeMembership) return false;
  const allowed = activeMembership.allowed_routes || [];
  return allowed.includes(pathname);
}
