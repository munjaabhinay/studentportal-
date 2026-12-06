import { asyncHandler, httpError } from '../lib/validation.js'
import { findUserById } from '../services/user.service.js'

export const regenerateSession = (session) =>
  new Promise((resolve, reject) => session.regenerate((error) => (error ? reject(error) : resolve())))

export const saveSession = (session) =>
  new Promise((resolve, reject) => session.save((error) => (error ? reject(error) : resolve())))

export const destroySession = (session) =>
  new Promise((resolve, reject) => session.destroy((error) => (error ? reject(error) : resolve())))

/** Start a fresh session for a user (prevents session fixation). */
export async function startSession(req, userId) {
  await regenerateSession(req.session)
  req.session.userId = userId
  await saveSession(req.session)
}

/** Loads the signed-in user from the database on every request. */
export const requireUser = asyncHandler(async (req, _res, next) => {
  const userId = req.session?.userId
  if (!userId) throw httpError(401, 'not_authenticated', 'Please sign in to continue.')

  const user = await findUserById(userId)
  if (!user || !user.is_active) {
    await destroySession(req.session).catch(() => {})
    throw httpError(401, 'not_authenticated', user ? 'Your account has been disabled.' : 'Please sign in to continue.')
  }
  req.user = user
  next()
})

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    return next(httpError(403, 'admin_required', 'Administrator access is required.'))
  }
  next()
}
