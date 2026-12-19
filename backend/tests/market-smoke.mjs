import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

const base = process.env.BASE_URL ?? 'http://localhost:7001'
const suffix = randomBytes(3).toString('hex')
const password = 'TestUser12345'
let passed = 0

async function call(method, route, expected, token, body) {
  const response = await fetch(new URL('/api' + route, base), {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  const raw = await response.text()
  assert.ok([expected].flat().includes(response.status), method + ' ' + route + ': ' + response.status +
    (response.ok ? '' : ' ' + raw.slice(0, 250)))
  passed++
  return { status: response.status, data: raw ? JSON.parse(raw) : null }
}

const register = async name => (await call('POST', '/auth/register', 201, null, {
  username: name + '_' + suffix, password,
})).data

const [owner, bidder, other, quota] = await Promise.all(['owner', 'bidder', 'other', 'quota'].map(register))
const adminPass = process.env.ADMIN_PASS ?? process.env.ADMIN_PASSWORD
assert.ok(adminPass, 'Set ADMIN_PASS or ADMIN_PASSWORD')
const admin = (await call('POST', '/auth/login', 200, null, {
  username: process.env.ADMIN_USER ?? process.env.ADMIN_USERNAME ?? 'admin', password: adminPass,
})).data.token

const parameters = {
  side: 'sell', fiat: 'UAH', asset: 'USDT', price: 40, amount: 10,
  minLimit: 200, maxLimit: 400, paymentMethods: ['Wise'], terms: 'Навчальний приклад',
}

async function makeAd(user, extra = {}) {
  return (await call('POST', '/ads', 201, user.token, { ...parameters, ...extra })).data
}
const dealBody = (ad, amountFiat = 400) => ({ adId: ad.id, amountFiat, paymentMethod: 'Wise' })
const mine = async (user, ad) => (await call('GET', '/ads/mine', 200, user.token)).data.find(a => a.id === ad.id)

const scarce = await makeAd(owner)
const race = await Promise.all([bidder, other].map(user =>
  call('POST', '/deals', [201, 400], user.token, dealBody(scarce))))
assert.deepEqual(race.map(r => r.status).sort(), [201, 400])
const won = race.findIndex(r => r.status === 201)
const winner = [bidder, other][won]
const loser = [bidder, other][1 - won]
const deal = race[won].data
assert.equal((await mine(owner, scarce)).amount, 0)
await call('DELETE', '/ads/' + scarce.id, 409, owner.token)
await call('GET', '/deals/' + deal.id + '/messages', 404, loser.token)
const cancelled = await Promise.all([0, 1].map(() =>
  call('POST', '/deals/' + deal.id + '/cancel', [200, 409], winner.token)))
assert.deepEqual(cancelled.map(r => r.status).sort(), [200, 409])
assert.equal((await mine(owner, scarce)).amount, 10)
await call('DELETE', '/ads/' + scarce.id, 204, owner.token)
assert.equal(await mine(owner, scarce), undefined)
assert.equal((await call('GET', '/deals/' + deal.id, 200, admin)).data.status, 'cancelled')

const buy = await makeAd(owner, { side: 'buy' })
const reverse = (await call('POST', '/deals', 201, bidder.token, dealBody(buy))).data
assert.equal(reverse.buyerId, owner.user.id)
assert.equal(reverse.sellerId, bidder.user.id)
await call('POST', '/deals/' + reverse.id + '/pay', 403, bidder.token)
await call('POST', '/deals/' + reverse.id + '/pay', 200, owner.token)
await call('POST', '/deals/' + reverse.id + '/dispute', 200, bidder.token, { reason: 'Приклад навчального спору' })
const resolved = (await call('POST', '/admin/disputes/' + reverse.id + '/resolve', 200, admin,
  { resolution: 'release', comment: 'Умовну оплату підтверджено' })).data
assert.equal(resolved.status, 'released')
assert.equal((await mine(owner, buy)).amount, 0)
assert.equal(resolved.dispute.resolution, 'release')
assert.ok((await call('GET', '/admin/disputes', 200, admin)).data.some(d => d.id === reverse.id))

const limitAd = await makeAd(quota, { amount: 100 })
for (let i = 0; i < 5; i++)
  await call('POST', '/deals', 201, bidder.token, dealBody(limitAd, 200))
await call('POST', '/deals', 409, bidder.token, dealBody(limitAd, 200))
await call('POST', '/deals', 409, other.token, dealBody(limitAd, 200))

for (let i = 1; i < 10; i++) await makeAd(quota)
await call('POST', '/ads', 409, quota.token, parameters)
const matching = (await call('GET', '/ads?side=sell&asset=USDT&fiat=UAH&payment=Wise&amount=200', 200)).data
assert.ok(matching.some(a => a.id === limitAd.id && a.author && a.amount === 75))
assert.ok(!matching.some(a => a.id === scarce.id))

console.log('Market smoke: ' + passed + ' HTTP checks passed')
