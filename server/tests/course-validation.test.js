import test from 'node:test'
import assert from 'node:assert/strict'
import { validateCourse } from '../services/course.service.js'

test('full course requires name, trainer and duration', () => {
  assert.deepEqual(
    validateCourse({ course_name: ' React ', trainer_name: 'Asha', duration: '6 weeks' }),
    {
      course_name: 'React',
      trainer_name: 'Asha',
      duration: '6 weeks',
      description: '',
      category: null,
      level: null,
      capacity: null,
    }
  )
  assert.throws(() => validateCourse({ course_name: 'React' }), { status: 400 })
})

test('partial update accepts a subset but not nothing', () => {
  assert.deepEqual(validateCourse({ duration: '8 weeks' }, { partial: true }), { duration: '8 weeks' })
  assert.throws(() => validateCourse({}, { partial: true }), { status: 400 })
})

test('level and seat limit are checked', () => {
  const base = { course_name: 'SQL', trainer_name: 'Ravi', duration: '4 weeks' }
  assert.equal(validateCourse({ ...base, capacity: '30', level: 'advanced' }).capacity, 30)
  assert.throws(() => validateCourse({ ...base, capacity: 0 }), { status: 400 })
  assert.throws(() => validateCourse({ ...base, capacity: 2.5 }), { status: 400 })
  assert.throws(() => validateCourse({ ...base, level: 'expert' }), { status: 400 })
})
