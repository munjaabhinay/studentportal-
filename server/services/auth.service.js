import { pool, withTransaction } from '../db.js'
import { config } from '../config.js'
import { hashPassword, verifyPassword } from '../lib/password.js'
import { httpError } from '../lib/validation.js'
import { audit } from './audit.service.js'
import { USER_COLUMNS, revokeSessions } from './user.service.js'

/** "jane.doe@x.com" -> "Jane Doe". Used until the user sets a real name. */
export function nameFromEmail(email) {
  const local = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\d+/g, ' ').trim()
  const name = local.split(/\s+/).filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
  return name.slice(0, 120) || 'Student'
}

/**
 * Sign up with email + password. The account is usable immediately.
 *
 * Rows copied over from the old Supabase Auth setup have no password; signing
 * up with that email simply gives the row a password. Such rows always come
 * back as students, so an old admin role can't be picked up by whoever signs
 * up first (an admin can promote them again).
 */
export async function register({ email, password, fullName, ip }) {
  const passwordHash = await hashPassword(password)

  const user = await withTransaction(async (client) => {
    const { rows: existing } = await client.query(
      'SELECT id, password_hash FROM public.users WHERE lower(email) = $1 FOR UPDATE',
      [email]
    )

    if (existing[0]?.password_hash) {
      throw httpError(409, 'email_taken', 'An account with this email already exists. Please sign in instead.')
    }

    if (existing[0]) {
      const { rows } = await client.query(
        `UPDATE public.users
         SET password_hash = $1, full_name = $2, email = $3, role = 'student', is_active = TRUE,
             password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL,
             last_login_at = NOW(), updated_at = NOW()
         WHERE id = $4 RETURNING ${USER_COLUMNS}`,
        [passwordHash, fullName || nameFromEmail(email), email, existing[0].id]
      )
      return rows[0]
    }

    const { rows } = await client.query(
      `INSERT INTO public.users (full_name, email, password_hash, role, password_changed_at, last_login_at)
       VALUES ($1, $2, $3, 'student', NOW(), NOW())
       RETURNING ${USER_COLUMNS}`,
      [fullName || nameFromEmail(email), email, passwordHash]
    )
    return rows[0]
  }).catch((error) => {
    // Two simultaneous signups for the same email.
    if (error?.code === '23505') {
      throw httpError(409, 'email_taken', 'An account with this email already exists. Please sign in instead.')
    }
    throw error
  })

  await audit({ actorId: user.id, action: 'auth.registered', targetId: user.id, ip })
  return user
}

const invalidCredentials = () => httpError(401, 'invalid_credentials', 'Incorrect email or password.')

/** Verify email + password, with per-account lockout after repeated failures. */
export async function login({ email, password, ip }) {
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}, password_hash, failed_login_attempts, locked_until
     FROM public.users WHERE lower(email) = $1`,
    [email]
  )
  const row = rows[0]

  if (row?.locked_until && new Date(row.locked_until) > new Date()) {
    const minutes = Math.max(1, Math.ceil((new Date(row.locked_until) - Date.now()) / 60000))
    throw httpError(423, 'account_locked', `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`)
  }

  const passwordMatches = await verifyPassword(password, row?.password_hash)
  if (!row || !row.password_hash) throw invalidCredentials()

  if (!passwordMatches) {
    const { rows: updated } = await pool.query(
      `UPDATE public.users
       SET failed_login_attempts = CASE WHEN locked_until <= NOW() THEN 1 ELSE failed_login_attempts + 1 END,
           locked_until = CASE
             WHEN (CASE WHEN locked_until <= NOW() THEN 1 ELSE failed_login_attempts + 1 END) >= $2
               THEN NOW() + ($3 * INTERVAL '1 minute')
             ELSE NULL END
       WHERE id = $1 RETURNING failed_login_attempts`,
      [row.id, config.maxFailedLogins, config.lockoutMinutes]
    )
    const locked = updated[0]?.failed_login_attempts >= config.maxFailedLogins
    await audit({ actorId: row.id, action: locked ? 'auth.account_locked' : 'auth.login_failed', targetId: row.id, ip })
    if (locked) {
      throw httpError(423, 'account_locked', `Too many failed attempts. Try again in ${config.lockoutMinutes} minutes.`)
    }
    throw invalidCredentials()
  }

  if (!row.is_active) {
    throw httpError(403, 'account_disabled', 'Your account has been disabled. Contact an administrator.')
  }

  const { rows: updated } = await pool.query(
    `UPDATE public.users
     SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
     WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [row.id]
  )
  await audit({ actorId: row.id, action: 'auth.login', targetId: row.id, ip })
  return updated[0]
}

/** Change own password; signs out every other session. */
export async function changePassword({ userId, currentPassword, newPassword, keepSid, ip }) {
  const { rows } = await pool.query('SELECT password_hash FROM public.users WHERE id = $1', [userId])
  if (!(await verifyPassword(currentPassword, rows[0]?.password_hash))) {
    throw httpError(400, 'wrong_password', 'Your current password is incorrect.')
  }
  const passwordHash = await hashPassword(newPassword)
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE public.users SET password_hash = $1, password_changed_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, userId]
    )
    await revokeSessions(client, userId, keepSid)
  })
  await audit({ actorId: userId, action: 'auth.password_changed', targetId: userId, ip })
}
