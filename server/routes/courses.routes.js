import { Router } from 'express'
import { requireAdmin, requireUser } from '../middleware/auth.js'
import { asyncHandler, httpError, isUuid } from '../lib/validation.js'
import {
  createCourse,
  deleteCourse,
  enroll,
  getCourse,
  listCourseStudents,
  listCourses,
  unenroll,
  updateCourse,
  validateCourse,
} from '../services/course.service.js'

function courseId(req) {
  if (!isUuid(req.params.id)) throw httpError(404, 'course_not_found', 'Course not found.')
  return req.params.id
}

function studentsOnly(req, _res, next) {
  if (req.user.role !== 'student') {
    return next(httpError(403, 'students_only', 'Only student accounts can enroll in courses.'))
  }
  next()
}

export function courseRoutes() {
  const router = Router()

  router.get('/courses', requireUser, asyncHandler(async (req, res) => {
    res.json({ courses: await listCourses(req.user.id) })
  }))

  router.get('/courses/:id', requireUser, asyncHandler(async (req, res) => {
    res.json({ course: await getCourse(courseId(req), req.user.id) })
  }))

  router.post('/courses', requireUser, requireAdmin, asyncHandler(async (req, res) => {
    const course = await createCourse(req.user, validateCourse(req.body), req.ip)
    res.status(201).json({ course })
  }))

  router.patch('/courses/:id', requireUser, requireAdmin, asyncHandler(async (req, res) => {
    const id = courseId(req)
    const course = await updateCourse(req.user, id, validateCourse(req.body, { partial: true }), req.ip)
    res.json({ course })
  }))

  router.delete('/courses/:id', requireUser, requireAdmin, asyncHandler(async (req, res) => {
    await deleteCourse(req.user, courseId(req), req.ip)
    res.status(204).end()
  }))

  router.post('/courses/:id/enrollment', requireUser, studentsOnly, asyncHandler(async (req, res) => {
    res.json({ course: await enroll(req.user, courseId(req), req.ip) })
  }))

  router.delete('/courses/:id/enrollment', requireUser, studentsOnly, asyncHandler(async (req, res) => {
    res.json({ course: await unenroll(req.user, courseId(req), req.ip) })
  }))

  router.get('/courses/:id/students', requireUser, requireAdmin, asyncHandler(async (req, res) => {
    const id = courseId(req)
    await getCourse(id, req.user.id) // 404 if the course doesn't exist
    res.json({ students: await listCourseStudents(id) })
  }))

  return router
}
