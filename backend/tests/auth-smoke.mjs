import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

const base = process.env.BASE_URL || 'http://localhost:7001'
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(base)) {
  throw new Error('Use a localhost development API, not a live service.')
}
const suffix = randomBytes(4).toString('hex')
const username = 'test_' + suffix
const password = 'Test12345'
const next = 'Next45678'
let passed = 0
async function call(method, path, status, body, token) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: { ...(body ? {'Content-Type': 'application/json'} : {}), ...(token ? {Authorization: 'Bearer '+token} : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  assert.equal(response.status, status, method + ' ' + path + ' → ' + JSON.stringify(data))
  passed++
  console.log('✓', method, path, status)
  return data
}
await call('GET', '/health', 200)
await call('POST', '/api/auth/register', 400, {username, password:'short'})
const registered = await call('POST', '/api/auth/register', 201, {username, password})
assert.equal(registered.user.role, 'user')
assert.equal(registered.user.username, username)
assert.equal(registered.user.deals, 0)
assert.equal(registered.user.rate, null)
assert.ok(!/password|tokenHash/i.test(JSON.stringify(registered.user)))
assert.ok(registered.token)
await call('POST', '/api/auth/register', 409, {username:username.toUpperCase(), password})
await call('POST', '/api/auth/login', 401, {username, password:'Wrong1234'})
const session2 = await call('POST', '/api/auth/login', 200, {username, password})
await call('GET', '/api/auth/me', 401)
await call('GET', '/api/auth/me', 401, undefined, 'invalid-token')
await call('GET', '/api/auth/me', 200, undefined, registered.token)
await call('GET', '/api/admin/users', 403, undefined, registered.token)
await call('POST', '/api/auth/change-password', 400, {currentPassword:'Wrong1234', newPassword:next}, registered.token)
await call('POST', '/api/auth/change-password', 400, {currentPassword:password, newPassword:'123'}, registered.token)
await call('POST', '/api/auth/change-password', 204, {currentPassword:password, newPassword:next}, registered.token)
await call('GET', '/api/auth/me', 200, undefined, registered.token)
await call('GET', '/api/auth/me', 401, undefined, session2.token)
await call('POST', '/api/auth/login', 401, {username, password})
const latest = await call('POST', '/api/auth/login', 200, {username, password:next})
const adminName = process.env.ADMIN_USERNAME || 'admin'
const adminPassword = process.env.ADMIN_PASSWORD
if (adminPassword) {
    const admin = await call('POST', '/api/auth/login', 200, {username:adminName, password:adminPassword})
    assert.equal(admin.user.role, 'admin')
    const users = await call('GET', '/api/admin/users?search='+username, 200, undefined, admin.token)
    assert.equal(users.length, 1)
    assert.equal(users[0].activeAds, 0)
    const path = '/api/admin/users/'+registered.user.id
    await call('POST', path+'/block', 400, {reason:'ні'}, admin.token)
    await call('POST', path+'/block', 200, {reason:'Тестове блокування'}, admin.token)
    await call('GET', '/api/auth/me', 401, undefined, latest.token)
    await call('POST', '/api/auth/login', 403, {username,password:next})
    await call('POST', path+'/unblock', 200, undefined, admin.token)
    await call('POST', path+'/unblock', 409, undefined, admin.token)
    await call('POST', '/api/auth/login', 200, {username,password:next})
} else console.log('Admin checks skipped: set ADMIN_PASSWORD.')
const last = await call('POST', '/api/auth/login', 200, {username,password:next})
await call('POST', '/api/auth/logout', 204, undefined, last.token)
await call('GET', '/api/auth/me', 401, undefined, last.token)
console.log('HTTP checks passed:', passed)
