import { Router } from 'express'
import { pool } from '../db.js'
import { config } from '../config.js'
import { describeDatabaseError } from '../middleware/errors.js'

/**
 * GET /api/health — the first thing to open when login/signup misbehaves.
 * Reports configuration, database reachability and whether the latest
 * migration has been applied, without exposing secrets.
 */
export function healthRoutes() {
  const router = Router()

  router.get('/health', async (_req, res) => {
    const problems = [...config.problems]
    let database = 'not_configured'

    if (pool) {
      try {
        const { rows } = await pool.query(
          `SELECT
             to_regclass('public.users') IS NOT NULL AS users_table,
             to_regclass('public.portal_sessions') IS NOT NULL AS sessions_table,
             to_regclass('public.audit_logs') IS NOT NULL
               AND to_regclass('public.enrollments') IS NOT NULL AS audit_table,
             EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_active') AS latest_columns`
        )
        database = 'connected'
        const schema = rows[0]
        if (!schema.users_table || !schema.sessions_table) {
          problems.push('Database tables are missing. Run the Supabase migrations.')
        } else if (!schema.audit_table || !schema.latest_columns) {
          problems.push('Run the latest migration: supabase/migrations/20261206000000_email_password_auth.sql')
        }
      } catch (error) {
        database = 'error'
        problems.push(describeDatabaseError(error) || 'The database query failed. Check the server logs.')
      }
    }

    res.status(problems.length ? 503 : 200).json({
      status: problems.length ? 'error' : 'ok',
      database,
      problems,
    })
  })

  return router
}
