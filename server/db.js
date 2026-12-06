import pg from 'pg'
import { config } from './config.js'

const { Pool } = pg

// node-postgres treats `sslmode=require` in the URL as full verification, which
// fails against Supabase's certificate chain ("self-signed certificate in
// certificate chain"). TLS settings are therefore taken from config instead.
function stripSslParams(connectionString) {
  try {
    const url = new URL(connectionString)
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'ssl']) {
      url.searchParams.delete(key)
    }
    return url.toString()
  } catch {
    return connectionString
  }
}

function sslOptions() {
  if (!config.databaseSsl) return undefined
  if (config.databaseCaCert) return { ca: config.databaseCaCert, rejectUnauthorized: true }
  // Encrypted connection without CA pinning (Supabase default for prototypes).
  return { rejectUnauthorized: false }
}

export const pool = config.databaseUrl
  ? new Pool({
      connectionString: stripSslParams(config.databaseUrl),
      ssl: sslOptions(),
      max: config.poolMax,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    })
  : null

pool?.on('error', (error) => {
  console.error('[db] idle client error:', error.message)
})

/** Run `work(client)` inside a transaction. */
export async function withTransaction(work) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
