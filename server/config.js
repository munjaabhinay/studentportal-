import 'dotenv/config'
import { createHash, randomBytes } from 'node:crypto'

// Configuration is read once. Problems are collected instead of thrown, so the
// API can still start and explain the problem through /api/health instead of
// crashing the Vercel function with an opaque 500.

const env = process.env
const isProduction = env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production'
const problems = []

// DATABASE_URL, or one of the names Vercel's Supabase integration sets for you.
const DATABASE_URL_NAMES = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'SUPABASE_DB_URL',
  'POSTGRES_URL_NON_POOLING',
]
const databaseUrlName = DATABASE_URL_NAMES.find((name) => env[name])
const databaseUrl = databaseUrlName ? env[databaseUrlName] : null

if (!databaseUrl) {
  problems.push(
    'No database connection string found. In Vercel, add DATABASE_URL (Supabase -> Connect -> ' +
    '"Transaction pooler") or connect the Supabase integration, then redeploy.'
  )
}

// SESSION_SECRET is optional. Without it the secret is derived from the
// database connection string, which already contains the database password
// and is identical on every server instance.
function resolveSessionSecret() {
  const explicit = env.SESSION_SECRET
  if (explicit && explicit.length >= 32) return explicit
  if (databaseUrl) {
    return createHash('sha256').update(`courseportal-session:${databaseUrl}`).digest('hex')
  }
  return randomBytes(32).toString('hex')
}

const sessionSecret = resolveSessionSecret()

const extraOrigins = (env.APP_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean)

export const config = Object.freeze({
  isProduction,
  port: Number(env.PORT || 3001),
  databaseUrl,
  databaseUrlName,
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
