export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message)
    this.status = status
    this.code = code
    Object.assign(this, extra)
  }
}

export const httpError = (status, code, message, extra) => new HttpError(status, code, message, extra)

export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next)
}

export const normalizeEmail = (email) =>
  typeof email === 'string' ? email.trim().toLowerCase() : ''

export const isValidEmail = (email) =>
  typeof email === 'string' &&
  email.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

export const PASSWORD_RULES = 'Password must be 8–72 characters and include a letter and a number.'

// bcrypt only uses the first 72 bytes, so longer passwords are rejected.
export const validatePassword = (password) =>
  typeof password === 'string' &&
  password.length >= 8 &&
  Buffer.byteLength(password, 'utf8') <= 72 &&
  /[A-Za-z]/.test(password) &&
  /\d/.test(password)

export const validateFullName = (name) =>
  typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 120

export const isUuid = (value) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

export const ROLES = Object.freeze(['admin', 'student'])

/** The only user shape ever sent to the browser. */
export const publicUser = (user) => ({
  id: user.id,
  full_name: user.full_name,
  email: user.email,
  role: user.role,
  is_active: user.is_active !== false,
  last_login_at: user.last_login_at ?? null,
  created_at: user.created_at,
})

export function parsePagination(query, { defaultLimit = 25, maxLimit = 100 } = {}) {
  const limit = Number(query.limit ?? defaultLimit)
  const offset = Number(query.offset ?? 0)
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit ||
      !Number.isInteger(offset) || offset < 0 || offset > 1_000_000) {
    throw httpError(400, 'invalid_pagination', 'Pagination values are invalid.')
  }
  return { limit, offset }
}
