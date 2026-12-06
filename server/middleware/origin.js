import { httpError } from '../lib/validation.js'

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** True when the browser Origin is this same site, or explicitly allowed. */
export function isAllowedOrigin(origin, req, allowedOrigins) {
  if (!origin) return false
  const normalized = origin.replace(/\/+$/, '')
  if (allowedOrigins.has(normalized)) return true
  let originHost
  try {
    originHost = new URL(normalized).host
  } catch {
    return false
  }
  const hosts = [req.get('x-forwarded-host'), req.get('host')]
    .filter(Boolean)
    .flatMap((value) => value.split(',').map((part) => part.trim()))
  return hosts.includes(originHost)
}

/**
 * CSRF defence for cookie sessions: state-changing requests must come from
 * this site. Same-origin works automatically on every Vercel URL (including
 * previews), so APP_ORIGINS is only needed for extra front-end hosts.
 */
export function requireSameOrigin(allowedOrigins) {
  return (req, _res, next) => {
    if (!UNSAFE_METHODS.has(req.method)) return next()
    const origin = req.get('origin') || refererOrigin(req.get('referer'))
    if (isAllowedOrigin(origin, req, allowedOrigins)) return next()
    next(httpError(403, 'origin_not_allowed', 'This request was blocked because it did not come from the portal website.'))
  }
}

function refererOrigin(referer) {
  if (!referer) return null
  try {
    return new URL(referer).origin
  } catch {
    return null
  }
}
