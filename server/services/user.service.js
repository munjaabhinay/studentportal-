import { pool, withTransaction } from '../db.js'
import { hashPassword } from '../lib/password.js'
import { httpError } from '../lib/validation.js'
import { audit } from './audit.service.js'

export const USER_COLUMNS = 'id, full_name, email, role, is_active, last_login_at, created_at'

export async function findUserById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${USER_COLUMNS} FROM public.users WHERE id = $1`, [id])
  return rows[0] || null
}

/** Sign a user out everywhere, optionally keeping one session. */
export async function revokeSessions(db, userId, keepSid = null) {
  await db.query(
    `DELETE FROM public.portal_sessions WHERE sess->>'userId' = $1 AND ($2::text IS NULL OR sid <> $2)`,
    [userId, keepSid]
  )
}

export async function updateOwnProfile(userId, fullName) {
  const { rows } = await pool.query(
    `UPDATE public.users SET full_name = $1, updated_at = NOW() WHERE id = $2 RETURNING ${USER_COLUMNS}`,
    [fullName.trim(), userId]
  )
  return rows[0]
}

export async function listUsers({ role, status, search, limit, offset }) {
  const where = []
  const params = []
  if (role) {
    params.push(role)
    where.push(`role = $${params.length}`)
  }
  if (status === 'active' || status === 'disabled') {
    where.push(status === 'active' ? 'is_active' : 'NOT is_active')
  }
  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`)
    where.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`)
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

  const [{ rows }, { rows: countRows }] = await Promise.all([
    pool.query(
      `SELECT ${USER_COLUMNS}, (password_hash IS NULL) AS needs_password
       FROM public.users ${whereSql}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    pool.query(`SELECT count(*)::int AS total FROM public.users ${whereSql}`, params),
  ])
  return { users: rows, total: countRows[0].total }
}

/** Serialises role changes so two admins cannot remove the last admin together. */
async function lockAdminChanges(client) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('portal_admin_roles'))")
}

async function assertNotLastAdmin(client, target, message) {
  if (target.role !== 'admin' || !target.is_active) return
  const { rows } = await client.query(
    "SELECT count(*)::int AS count FROM public.users WHERE role = 'admin' AND is_active"
  )
  if (rows[0].count <= 1) throw httpError(409, 'last_admin', message)
}

export async function adminUpdateUser(actor, targetId, updates, ip) {
  if (targetId === actor.id && (updates.role === 'student' || updates.is_active === false)) {
    throw httpError(409, 'cannot_change_self', 'You cannot demote or disable your own account.')
  }

  const user = await withTransaction(async (client) => {
    await lockAdminChanges(client)
    const { rows } = await client.query(
      `SELECT ${USER_COLUMNS} FROM public.users WHERE id = $1 FOR UPDATE`,
      [targetId]
    )
    if (updates.email) {
      const { rows: taken } = await client.query(
        'SELECT 1 FROM public.users WHERE lower(email) = $1 AND id <> $2',
        [updates.email, targetId]
      )
      if (taken[0]) throw httpError(409, 'email_taken', 'Another account already uses this email.')
    }
    const target = rows[0]
    if (!target) throw httpError(404, 'user_not_found', 'User not found.')
    if (updates.role === 'student') await assertNotLastAdmin(client, target, 'The last administrator cannot be demoted.')
    if (updates.is_active === false) await assertNotLastAdmin(client, target, 'The last administrator cannot be disabled.')

    const fields = Object.keys(updates)
    const assignments = fields.map((field, index) => `${field} = $${index + 1}`)
    const { rows: updated } = await client.query(
      `UPDATE public.users SET ${assignments.join(', ')}, updated_at = NOW()
       WHERE id = $${fields.length + 1} RETURNING ${USER_COLUMNS}`,
      [...fields.map((field) => updates[field]), targetId]
    )
    // Changed access or sign-in email: make them sign in again (but not the
    // admin editing their own details).
    const accessChanged = updates.is_active === false || updates.role !== undefined || updates.email !== undefined
    if (accessChanged && targetId !== actor.id) {
      await revokeSessions(client, targetId)
    }
    return updated[0]
  })
  await audit({ actorId: actor.id, action: 'admin.user_updated', targetId, metadata: updates, ip })
  return user
}

export async function adminSetPassword(actor, targetId, password, ip) {
  const passwordHash = await hashPassword(password)
  const user = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE public.users
       SET password_hash = $1, password_changed_at = NOW(), failed_login_attempts = 0,
           locked_until = NULL, updated_at = NOW()
       WHERE id = $2 RETURNING ${USER_COLUMNS}`,
      [passwordHash, targetId]
    )
    if (!rows[0]) throw httpError(404, 'user_not_found', 'User not found.')
    await revokeSessions(client, targetId)
    return rows[0]
  })
  await audit({ actorId: actor.id, action: 'admin.password_set', targetId, ip })
  return user
}

export async function adminDeleteUser(actor, targetId, ip) {
  if (targetId === actor.id) throw httpError(409, 'cannot_delete_self', 'You cannot delete your own account.')
  const deleted = await withTransaction(async (client) => {
    await lockAdminChanges(client)
    const { rows } = await client.query(
      `SELECT ${USER_COLUMNS} FROM public.users WHERE id = $1 FOR UPDATE`,
      [targetId]
    )
    if (!rows[0]) throw httpError(404, 'user_not_found', 'User not found.')
    await assertNotLastAdmin(client, rows[0], 'The last administrator cannot be deleted.')
    await revokeSessions(client, targetId)
    await client.query('DELETE FROM public.users WHERE id = $1', [targetId])
    return rows[0]
  })
  await audit({ actorId: actor.id, action: 'admin.user_deleted', targetId, metadata: { email: deleted.email }, ip })
}

export async function getStats() {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM public.courses) AS courses,
       (SELECT count(*)::int FROM public.enrollments) AS enrollments,
       count(*) FILTER (WHERE role = 'student')::int AS students,
       count(*) FILTER (WHERE role = 'admin')::int AS admins,
       count(*) FILTER (WHERE NOT is_active)::int AS disabled,
       count(*) FILTER (WHERE last_login_at > NOW() - INTERVAL '7 days')::int AS active_last_7_days
     FROM public.users`
  )
  return rows[0]
}
