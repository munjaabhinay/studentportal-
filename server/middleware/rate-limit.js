import { createHmac } from 'node:crypto'
import { config } from '../config.js'
import { httpError } from '../lib/validation.js'

// Identifiers (IP, email) are stored only as HMACs, never in plain text.
const digest = (value) =>
  createHmac('sha256', config.rateLimitSecret || 'unset').update(value).digest('hex')

const normalizeLimitedEmail = (email) => email.trim().toLowerCase().slice(0, 254) || 'invalid'

/** Fixed-window rate limit backed by public.portal_rate_limits. */
export function databaseRateLimit(pool, { scope, max, windowSeconds, includeEmail = false }) {
  return async (req, _res, next) => {
    try {
      const identifiers = [`${scope}:ip:${req.ip || 'unknown'}`]
      if (includeEmail && typeof req.body?.email === 'string') {
        identifiers.push(`${scope}:email:${normalizeLimitedEmail(req.body.email)}`)
      }

      for (const identifier of identifiers) {
        const { rows } = await pool.query(
          `INSERT INTO public.portal_rate_limits (bucket_key, window_started_at, hit_count)
           VALUES ($1, NOW(), 1)
           ON CONFLICT (bucket_key) DO UPDATE SET
             hit_count = CASE
               WHEN portal_rate_limits.window_started_at <= NOW() - ($2 * INTERVAL '1 second') THEN 1
               ELSE portal_rate_limits.hit_count + 1 END,
             window_started_at = CASE
               WHEN portal_rate_limits.window_started_at <= NOW() - ($2 * INTERVAL '1 second') THEN NOW()
               ELSE portal_rate_limits.window_started_at END
           RETURNING hit_count`,
          [digest(identifier), windowSeconds]
        )
        if (rows[0].hit_count > max) {
          throw httpError(429, 'rate_limit_exceeded', 'Too many attempts. Please wait a few minutes and try again.', {
            retryAfter: windowSeconds,
          })
        }
      }

      // Occasional housekeeping instead of a background timer (serverless-safe).
      if (Math.random() < 0.02) {
        await pool.query("DELETE FROM public.portal_rate_limits WHERE window_started_at < NOW() - INTERVAL '2 days'")
        await pool.query('DELETE FROM public.portal_sessions WHERE expire < NOW()')
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
