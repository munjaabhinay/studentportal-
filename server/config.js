import 'dotenv/config'
import { randomBytes } from 'node:crypto'

// Configuration is read once. Problems are collected instead of thrown, so the
// API can still start and explain the problem through /api/health instead of
// crashing the Vercel function with an opaque 500.

const env = process.env
const isProduction = env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production'
const problems = []

function secret(name) {
  const value = env[name]
  if (value && value.length >= 32 && !/replace|example|placeholder/i.test(value)) return value
  if (isProduction || env.VERCEL) {
    problems.push(`${name} must be set to a random value of at least 32 characters.`)
    return null
  }
  // Local development only: a throwaway secret (sessions reset on restart).
  console.warn(`[config] ${name} is not set; using a temporary development secret.`)
  return randomBytes(32).toString('hex')
}

const sessionSecret = secret('SESSION_SECRET')

if (!env.DATABASE_URL) {
  problems.push('DATABASE_URL is not set. Use the Supabase "Transaction pooler" connection string.')
}

const extraOrigins = (env.APP_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean)

export const config = Object.freeze({
  isProduction,
  port: Number(env.PORT || 3001),
  databaseUrl: env.DATABASE_URL || null,
  // TLS is on unless explicitly disabled (local Postgres without TLS).
  databaseSsl: env.DATABASE_SSL !== 'false',
  // Optional Supabase CA certificate (PEM) for full certificate verification.
  databaseCaCert: env.DATABASE_CA_CERT ? env.DATABASE_CA_CERT.replace(/\\n/g, '\n') : null,
  poolMax: Number(env.PG_POOL_MAX || 3),
  sessionSecret,
  rateLimitSecret: env.RATE_LIMIT_SECRET || sessionSecret,
  sessionMaxAgeMs: 1000 * 60 * 60 * 24 * 7,
  cookieName: 'portal.sid',
  // Same-origin requests are always allowed; these are extra allowed origins.
  allowedOrigins: new Set([
    ...extraOrigins,
    ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
  ]),
  bcryptRounds: 12,
  maxFailedLogins: 5,
  lockoutMinutes: 15,
  problems: Object.freeze(problems),
})
