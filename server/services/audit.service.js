import { pool } from '../db.js'

/**
 * Append an audit record. Auditing never breaks the request it describes:
 * failures are logged and swallowed. Always runs on its own connection, so call
 * it after a transaction commits (a failed insert would abort the transaction).
 */
export async function audit({ actorId = null, action, targetId = null, metadata = {}, ip = null }) {
  try {
    await pool.query(
      `INSERT INTO public.audit_logs (actor_id, action, target_id, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [actorId, action, targetId, JSON.stringify(metadata), ip]
    )
  } catch (error) {
    console.error('[audit] could not record', action, '-', error.message)
  }
}

export async function listAuditLogs({ limit, offset }) {
  const { rows } = await pool.query(
    `SELECT a.id, a.action, a.target_id, a.metadata, a.created_at,
            a.actor_id, actor.email AS actor_email, actor.full_name AS actor_name
     FROM public.audit_logs AS a
     LEFT JOIN public.users AS actor ON actor.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  )
  return rows
}
