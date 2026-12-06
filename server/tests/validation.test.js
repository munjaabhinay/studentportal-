import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isUuid,
  isValidEmail,
  normalizeEmail,
  parsePagination,
  publicUser,
  validateFullName,
  validatePassword,
} from '../lib/validation.js'

test('normalizes email and rejects invalid formats', () => {
  assert.equal(normalizeEmail('  User@Example.com '), 'user@example.com')
  assert.equal(normalizeEmail(undefined), '')
  assert.equal(isValidEmail('user@example.com'), true)
  assert.equal(isValidEmail('not-an-email'), false)
  assert.equal(isValidEmail(`${'a'.repeat(250)}@example.com`), false)
})

test('passwords need 8-72 bytes with a letter and a number', () => {
  assert.equal(validatePassword('valid-password-123'), true)
  assert.equal(validatePassword('short1'), false)
  assert.equal(validatePassword('onlyletters'), false)
  assert.equal(validatePassword('1234567890'), false)
  assert.equal(validatePassword('a1' + '😀'.repeat(18)), false)
  assert.equal(validatePassword(12345678), false)
})

test('full names are 1-120 characters', () => {
  assert.equal(validateFullName('  Student Name  '), true)
  assert.equal(validateFullName('   '), false)
  assert.equal(validateFullName('x'.repeat(121)), false)
})

test('validates UUID route identifiers', () => {
  assert.equal(isUuid('7f1a5d95-a8f3-4f90-bd7d-4632db9e2c11'), true)
  assert.equal(isUuid('not-a-uuid'), false)
})

test('pagination rejects out-of-range values', () => {
  assert.deepEqual(parsePagination({}), { limit: 25, offset: 0 })
  assert.throws(() => parsePagination({ limit: '1000' }), { status: 400 })
  assert.throws(() => parsePagination({ offset: '-1' }), { status: 400 })
})

test('public user serializer never exposes secrets', () => {
  const result = publicUser({
    id: '7f1a5d95-a8f3-4f90-bd7d-4632db9e2c11',
    full_name: 'Student',
    email: 'student@example.com',
    role: 'student',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    password_hash: '$2b$12$secret-hash',
    failed_login_attempts: 3,
  })
  assert.equal('password_hash' in result, false)
  assert.equal('failed_login_attempts' in result, false)
  assert.deepEqual(Object.keys(result), ['id', 'full_name', 'email', 'role', 'is_active', 'last_login_at', 'created_at'])
})
