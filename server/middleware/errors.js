// Maps low-level database errors to messages an operator can act on.
function describeDatabaseError(error) {
  if (error?.code === '42P01') return 'Database tables are missing. Run the Supabase migrations.'
  if (error?.code === '42703') return 'Database columns are missing. Run the latest Supabase migration.'
  if (error?.code === '42501') return 'The database user does not have permission. Check DATABASE_URL.'
  if (error?.code === '28P01') return 'Database login failed. Check the password in DATABASE_URL.'
  if (['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET'].includes(error?.code)) {
    return 'The database could not be reached. Check DATABASE_URL.'
  }
  if (/certificate|SSL|TLS/i.test(error?.message || '')) {
    return 'Secure database connection failed. Check DATABASE_SSL / DATABASE_CA_CERT.'
  }
  return null
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: { code: 'not_found', message: 'API endpoint not found.' } })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, _req, res, _next) {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'invalid_json', message: 'Request body must be valid JSON.' } })
  }

  const status = Number.isInteger(error?.status) ? error.status : 500
  if (status >= 500) {
    console.error('[api] request failed:', error?.code || '', error?.message || error)
  }
  if (status === 429 && error.retryAfter) res.set('Retry-After', String(error.retryAfter))

  // 4xx messages and errors marked `expose` are written for users; other 5xx
  // details stay in the server log.
  if (status < 500 || error.expose) {
    return res.status(status).json({ error: { code: error.code, message: error.message } })
  }
  const databaseHint = describeDatabaseError(error)
  res.status(status).json({
    error: {
      code: databaseHint ? 'database_error' : 'internal_error',
      message: databaseHint || 'Something went wrong on the server. Please try again.',
    },
  })
}

export { describeDatabaseError }
