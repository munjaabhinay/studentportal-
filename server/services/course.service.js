import { pool, withTransaction } from '../db.js'
import { httpError } from '../lib/validation.js'
import { audit } from './audit.service.js'

export const LEVELS = ['beginner', 'intermediate', 'advanced']
const TEXT_FIELDS = ['course_name', 'trainer_name', 'duration']

// Every course query returns the same shape: the course, how many students
// are enrolled, and whether the current user is one of them.
const courseSelect = (whereSql = '') => `
  SELECT c.id, c.course_name, c.trainer_name, c.duration, c.description,
         c.category, c.level, c.capacity, c.created_at, c.updated_at,
         count(e.user_id)::int AS enrolled_count,
         coalesce(bool_or(e.user_id = $1), false) AS is_enrolled
  FROM public.courses AS c
  LEFT JOIN public.enrollments AS e ON e.course_id = c.id
  ${whereSql}
  GROUP BY c.id`

export function validateCourse(input, { partial = false } = {}) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const values = {}

  for (const field of TEXT_FIELDS) {
    if (partial && body[field] === undefined) continue
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (!value || value.length > 160) {
      throw httpError(400, 'invalid_course', `A valid ${field.replace('_', ' ')} is required (max 160 characters).`)
    }
    values[field] = value
  }

  if (body.description !== undefined || !partial) {
    const description = body.description ?? ''
    if (typeof description !== 'string' || description.length > 5000) {
      throw httpError(400, 'invalid_course', 'Description must be at most 5000 characters.')
    }
    values.description = description.trim()
  }

  if (body.category !== undefined || !partial) {
    const category = body.category ?? ''
    if (typeof category !== 'string' || category.trim().length > 60) {
      throw httpError(400, 'invalid_course', 'Category must be at most 60 characters.')
    }
    values.category = category.trim() || null
  }

  if (body.level !== undefined || !partial) {
    const level = body.level || null
    if (level !== null && !LEVELS.includes(level)) {
      throw httpError(400, 'invalid_course', 'Level must be beginner, intermediate or advanced.')
    }
    values.level = level
  }

  if (body.capacity !== undefined || !partial) {
    const raw = body.capacity
    const capacity = raw === null || raw === '' || raw === undefined ? null : Number(raw)
    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000)) {
      throw httpError(400, 'invalid_course', 'Seat limit must be a whole number between 1 and 10000, or empty for unlimited.')
    }
    values.capacity = capacity
  }

  if (partial && Object.keys(values).length === 0) {
    throw httpError(400, 'invalid_course', 'At least one course field is required.')
  }
  return values
}

export async function listCourses(viewerId) {
  const { rows } = await pool.query(`${courseSelect()} ORDER BY c.created_at DESC`, [viewerId])
  return rows
}

export async function getCourse(id, viewerId) {
  const { rows } = await pool.query(courseSelect('WHERE c.id = $2'), [viewerId, id])
  if (!rows[0]) throw httpError(404, 'course_not_found', 'Course not found.')
  return rows[0]
}

export async function createCourse(actor, course, ip) {
  const fields = Object.keys(course)
  const { rows } = await pool.query(
    `INSERT INTO public.courses (${fields.join(', ')})
     VALUES (${fields.map((_, i) => `$${i + 1}`).join(', ')})
     RETURNING id`,
    fields.map((field) => course[field])
  )
  await audit({ actorId: actor.id, action: 'course.created', targetId: rows[0].id, metadata: { course_name: course.course_name }, ip })
  return getCourse(rows[0].id, actor.id)
}

export async function updateCourse(actor, id, values, ip) {
  const fields = Object.keys(values)
  const { rowCount } = await pool.query(
    `UPDATE public.courses SET ${fields.map((field, i) => `${field} = $${i + 1}`).join(', ')}, updated_at = NOW()
     WHERE id = $${fields.length + 1}`,
    [...fields.map((field) => values[field]), id]
  )
  if (!rowCount) throw httpError(404, 'course_not_found', 'Course not found.')
  await audit({ actorId: actor.id, action: 'course.updated', targetId: id, metadata: { fields }, ip })
  return getCourse(id, actor.id)
}

export async function deleteCourse(actor, id, ip) {
  const { rows } = await pool.query('DELETE FROM public.courses WHERE id = $1 RETURNING course_name', [id])
  if (!rows[0]) throw httpError(404, 'course_not_found', 'Course not found.')
  await audit({ actorId: actor.id, action: 'course.deleted', targetId: id, metadata: { course_name: rows[0].course_name }, ip })
}

export async function enroll(user, courseId, ip) {
  await withTransaction(async (client) => {
    // Lock the course row so two students can't both take the last seat.
    const { rows } = await client.query('SELECT capacity FROM public.courses WHERE id = $1 FOR UPDATE', [courseId])
    if (!rows[0]) throw httpError(404, 'course_not_found', 'Course not found.')

    const { rows: existing } = await client.query(
      'SELECT 1 FROM public.enrollments WHERE course_id = $1 AND user_id = $2',
      [courseId, user.id]
    )
    if (existing[0]) return

    if (rows[0].capacity !== null) {
      const { rows: taken } = await client.query(
        'SELECT count(*)::int AS count FROM public.enrollments WHERE course_id = $1',
        [courseId]
      )
      if (taken[0].count >= rows[0].capacity) throw httpError(409, 'course_full', 'Sorry, this course is full.')
    }
    await client.query('INSERT INTO public.enrollments (course_id, user_id) VALUES ($1, $2)', [courseId, user.id])
  })
  await audit({ actorId: user.id, action: 'course.enrolled', targetId: courseId, ip })
  return getCourse(courseId, user.id)
}

export async function unenroll(user, courseId, ip) {
  const { rowCount } = await pool.query(
    'DELETE FROM public.enrollments WHERE course_id = $1 AND user_id = $2',
    [courseId, user.id]
  )
  if (rowCount) await audit({ actorId: user.id, action: 'course.dropped', targetId: courseId, ip })
  return getCourse(courseId, user.id)
}

export async function listCourseStudents(courseId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.is_active, e.enrolled_at
     FROM public.enrollments AS e
     JOIN public.users AS u ON u.id = e.user_id
     WHERE e.course_id = $1
     ORDER BY e.enrolled_at DESC`,
    [courseId]
  )
  return rows
}
