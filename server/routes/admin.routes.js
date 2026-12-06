import { Router } from 'express'
import { requireAdmin, requireUser } from '../middleware/auth.js'
import {
  PASSWORD_RULES,
  ROLES,
  asyncHandler,
  httpError,
  isUuid,
  isValidEmail,
  normalizeEmail,
  parsePagination,
  publicUser,
  validateFullName,
  validatePassword,
} from '../lib/validation.js'
import {
  adminDeleteUser,
  adminSetPassword,
  adminUpdateUser,
  getStats,
  listUsers,
} from '../services/user.service.js'
import { listAuditLogs } from '../services/audit.service.js'

const userId = (req) => {
  if (!isUuid(req.params.id)) throw httpError(404, 'user_not_found', 'User not found.')
  return req.params.id
}

export function adminRoutes() {
  const router = Router()
  router.use('/admin', requireUser, requireAdmin)

  router.get('/admin/stats', asyncHandler(async (_req, res) => {
    res.json(await getStats())
  }))

  router.get('/admin/users', asyncHandler(async (req, res) => {
    const { role, status } = req.query
    if (role !== undefined && role !== '' && !ROLES.includes(role)) {
      throw httpError(400, 'invalid_role', 'Role filter is invalid.')
    }
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : ''
    const { limit, offset } = parsePagination(req.query)
    const { users, total } = await listUsers({ role: role || null, status, search, limit, offset })
    res.json({
      users: users.map((user) => ({ ...publicUser(user), needs_password: user.needs_password })),
      total,
      limit,
      offset,
    })
  }))

  router.patch('/admin/users/:id', asyncHandler(async (req, res) => {
    const id = userId(req)
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const updates = {}
    if (body.full_name !== undefined) {
      if (!validateFullName(body.full_name)) {
        throw httpError(400, 'invalid_name', 'Full name must be between 1 and 120 characters.')
      }
      updates.full_name = body.full_name.trim()
    }
    if (body.email !== undefined) {
      const email = normalizeEmail(body.email)
      if (!isValidEmail(email)) throw httpError(400, 'invalid_email', 'Please enter a valid email address.')
      updates.email = email
    }
    if (body.role !== undefined) {
      if (!ROLES.includes(body.role)) throw httpError(400, 'invalid_role', 'Role must be admin or student.')
      updates.role = body.role
    }
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== 'boolean') throw httpError(400, 'invalid_status', 'is_active must be true or false.')
      updates.is_active = body.is_active
    }
    if (Object.keys(updates).length === 0) {
      throw httpError(400, 'invalid_user', 'No supported changes were provided.')
    }
    const user = await adminUpdateUser(req.user, id, updates, req.ip)
    res.json({ user: publicUser(user) })
  }))

  router.post('/admin/users/:id/password', asyncHandler(async (req, res) => {
    const id = userId(req)
    if (!validatePassword(req.body?.password)) throw httpError(400, 'weak_password', PASSWORD_RULES)
    const user = await adminSetPassword(req.user, id, req.body.password, req.ip)
    res.json({ user: publicUser(user) })
  }))

  router.delete('/admin/users/:id', asyncHandler(async (req, res) => {
    await adminDeleteUser(req.user, userId(req), req.ip)
    res.status(204).end()
  }))

  router.get('/admin/audit-logs', asyncHandler(async (req, res) => {
    const { limit, offset } = parsePagination(req.query, { defaultLimit: 20 })
    res.json({ logs: await listAuditLogs({ limit, offset }), limit, offset })
  }))

  return router
}
