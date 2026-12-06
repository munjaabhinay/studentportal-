import { Router } from 'express'
import { pool } from '../db.js'
import { config } from '../config.js'
import { databaseRateLimit } from '../middleware/rate-limit.js'
import { destroySession, requireUser, startSession } from '../middleware/auth.js'
import {
  PASSWORD_RULES,
  asyncHandler,
  httpError,
  isValidEmail,
  normalizeEmail,
  publicUser,
  validateFullName,
  validatePassword,
} from '../lib/validation.js'
import { changePassword, login, register } from '../services/auth.service.js'
import { updateOwnProfile } from '../services/user.service.js'

export function authRoutes() {
  const router = Router()

  router.post('/auth/register',
    databaseRateLimit(pool, { scope: 'register', max: 10, windowSeconds: 3600 }),
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(req.body?.email)
      const password = req.body?.password
      // Name is optional at signup; it defaults to something based on the email.
      const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : ''

      if (fullName && !validateFullName(fullName)) throw httpError(400, 'invalid_name', 'Name must be at most 120 characters.')
      if (!isValidEmail(email)) throw httpError(400, 'invalid_email', 'Please enter a valid email address.')
      if (!validatePassword(password)) throw httpError(400, 'weak_password', PASSWORD_RULES)

      const user = await register({ email, password, fullName, ip: req.ip })
      await startSession(req, user.id)
      res.status(201).json({ user: publicUser(user) })
    })
  )

  router.post('/auth/login',
    databaseRateLimit(pool, { scope: 'login', max: 20, windowSeconds: 900, includeEmail: true }),
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(req.body?.email)
      const password = req.body?.password
      if (!isValidEmail(email) || typeof password !== 'string' || !password || password.length > 256) {
        throw httpError(401, 'invalid_credentials', 'Incorrect email or password.')
      }
      const user = await login({ email, password, ip: req.ip })
      await startSession(req, user.id)
      res.json({ user: publicUser(user) })
    })
  )

  router.post('/auth/logout', asyncHandler(async (req, res) => {
    if (req.session) await destroySession(req.session).catch(() => {})
    res.clearCookie(config.cookieName, { httpOnly: true, secure: config.isProduction, sameSite: 'lax', path: '/' })
    res.status(204).end()
  }))

  router.get('/auth/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }))

  router.patch('/auth/me', requireUser, asyncHandler(async (req, res) => {
    if (!validateFullName(req.body?.full_name)) {
      throw httpError(400, 'invalid_name', 'Full name must be between 1 and 120 characters.')
    }
    const user = await updateOwnProfile(req.user.id, req.body.full_name)
    res.json({ user: publicUser(user) })
  }))

  router.post('/auth/change-password', requireUser,
    databaseRateLimit(pool, { scope: 'change-password', max: 10, windowSeconds: 900 }),
    asyncHandler(async (req, res) => {
      const { current_password: currentPassword, new_password: newPassword } = req.body || {}
      if (typeof currentPassword !== 'string' || !currentPassword) {
        throw httpError(400, 'wrong_password', 'Your current password is incorrect.')
      }
      if (!validatePassword(newPassword)) throw httpError(400, 'weak_password', PASSWORD_RULES)
      if (newPassword === currentPassword) {
        throw httpError(400, 'same_password', 'The new password must be different from the current one.')
      }
      await changePassword({
        userId: req.user.id,
        currentPassword,
        newPassword,
        keepSid: req.sessionID,
        ip: req.ip,
      })
      res.status(204).end()
    })
  )

  return router
}
