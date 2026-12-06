import test from 'node:test'
import assert from 'node:assert/strict'
import { nameFromEmail } from '../services/auth.service.js'

test('derives a readable default name from the email', () => {
  assert.equal(nameFromEmail('jane.doe@example.com'), 'Jane Doe')
  assert.equal(nameFromEmail('ravi_kumar99@example.com'), 'Ravi Kumar')
  assert.equal(nameFromEmail('12345@example.com'), 'Student')
})
