import test from 'node:test'
import assert from 'node:assert/strict'
import { isAllowedOrigin, requireSameOrigin } from '../middleware/origin.js'

const fakeReq = (method, headers) => ({
  method,
  get: (name) => headers[name.toLowerCase()],
})

test('same-origin requests are allowed on any deployment host', () => {
  const req = fakeReq('POST', { host: 'portal-git-feature.vercel.app' })
  assert.equal(isAllowedOrigin('https://portal-git-feature.vercel.app', req, new Set()), true)
})

test('cross-site requests are rejected unless listed', () => {
  const req = fakeReq('POST', { host: 'portal.vercel.app' })
  assert.equal(isAllowedOrigin('https://evil.example', req, new Set()), false)
  assert.equal(isAllowedOrigin('https://evil.example', req, new Set(['https://evil.example'])), true)
  assert.equal(isAllowedOrigin(undefined, req, new Set()), false)
})

test('middleware only guards state-changing methods', () => {
  const middleware = requireSameOrigin(new Set())
  let result = 'unset'
  middleware(fakeReq('GET', { host: 'a.test' }), {}, (error) => { result = error })
  assert.equal(result, undefined)

  middleware(fakeReq('POST', { host: 'a.test', origin: 'https://b.test' }), {}, (error) => { result = error })
  assert.equal(result?.status, 403)

  middleware(fakeReq('POST', { host: 'a.test', referer: 'https://a.test/login' }), {}, (error) => { result = error })
  assert.equal(result, undefined)
})
