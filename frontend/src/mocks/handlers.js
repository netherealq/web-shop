import { http, HttpResponse, delay } from 'msw'
import { getDb, save, nextId, timestamp } from './db'
import { ASSETS, FIATS, PAYMENTS, ACTIVE_DEAL_STATUSES, MAX_ACTIVE_ADS, MAX_ACTIVE_DEALS } from '../shared/constants'
import { validatePassword, validateUsername } from '../shared/validation'

const err = (status, message) => HttpResponse.json({ message }, { status })
const publicUser = ({ password, ...u }) => u
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d
const floor = (n, d) => Math.floor(n * 10 ** d) / 10 ** d

function authUser(request) {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token?.startsWith('mock-')) return null
  const user = getDb().users.find((u) => u.id === token.slice(5))
  return user && !user.blocked ? user : null // заблокований користувач вважається неавторизованим (401)
}

const withAuthor = (ad) => {
  const u = getDb().users.find((x) => x.id === ad.userId)
  return { ...ad, author: { deals: u?.deals ?? 0, rate: u?.rate ?? null, online: u?.online ?? false } }
}

const sys = (dealId, text) => ({ id: nextId('m'), dealId, authorId: null, authorName: null, system: true, text, createdAt: timestamp() })
const canSee = (deal, user) => user.role === 'admin' || deal.buyerId === user.id || deal.sellerId === user.id

// Повертає крипту в оголошення, якщо угоду скасовано
function restoreStock(deal) {
  const ad = getDb().ads.find((a) => a.id === deal.adId)
  if (ad) ad.amount = round(ad.amount + deal.amountCrypto, 6)
}

function bumpStats(deal) {
  for (const id of [deal.buyerId, deal.sellerId]) {
    const u = getDb().users.find((x) => x.id === id)
    if (u) { u.deals += 1; u.rate ??= 100 }
  }
}

function expire(deal) {
  if (deal.status === 'created' && new Date(deal.expiresAt) < new Date()) {
    deal.status = 'cancelled'
    restoreStock(deal)
    getDb().messages.push(sys(deal.id, 'Час на оплату вичерпано. Угоду скасовано.'))
    save()
  }
  return deal
}

function validateAd(b) {
  if (!['buy', 'sell'].includes(b.side)) return 'Оберіть тип оголошення'
  if (!ASSETS.includes(b.asset) || !FIATS.includes(b.fiat)) return 'Некоректна валюта'
  const fields = [['price', 'Ціна'], ['amount', 'Кількість'], ['minLimit', 'Мінімальна сума'], ['maxLimit', 'Максимальна сума']]
  for (const [k, label] of fields) {
    if (!Number.isFinite(b[k]) || b[k] <= 0 || b[k] > 1e9) return `${label} має бути додатним числом`
  }
  if (b.minLimit > b.maxLimit) return 'Мінімальна сума більша за максимальну'
  if (b.maxLimit > b.amount * b.price + 0.01) return 'Максимальна сума перевищує загальну вартість оголошення'
  if (!Array.isArray(b.paymentMethods) || !b.paymentMethods.length || b.paymentMethods.some((p) => !PAYMENTS.includes(p))) return 'Оберіть хоча б один спосіб оплати'
  if ((b.terms || '').length > 200) return 'Умови: максимум 200 символів'
  return null
}

const DEAL_RULES = {
  pay: { from: ['created'], to: 'paid', who: 'buyer', text: 'Покупець позначив оплату. Продавець перевіряє зарахування.' },
  release: { from: ['paid'], to: 'released', who: 'seller', text: 'Продавець відпустив криптовалюту. Угоду завершено.' },
  cancel: { from: ['created'], to: 'cancelled', who: 'buyer', text: 'Покупець скасував угоду.' },
  dispute: { from: ['paid'], to: 'disputed', who: 'party', text: 'Відкрито спір. Підключиться арбітр.' },
}

export const handlers = [
  // ---------- auth ----------
  http.post('/api/auth/register', async ({ request }) => {
    await delay(300)
    const b = await request.json()
    const username = (b.username || '').trim()
    const bad = validateUsername(username) !== true ? validateUsername(username) : validatePassword(b.password) !== true ? validatePassword(b.password) : null
    if (bad) return err(400, bad)
    const db = getDb()
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) return err(409, "Це ім'я вже зайняте")
    const user = { id: nextId('u'), username, password: b.password, role: 'user', createdAt: timestamp(), deals: 0, rate: null, online: true, blocked: false, blockReason: null }
    db.users.push(user)
    save()
    return HttpResponse.json({ token: `mock-${user.id}`, user: publicUser(user) }, { status: 201 })
  }),
  http.post('/api/auth/login', async ({ request }) => {
    await delay(300)
    const { username = '', password = '' } = await request.json()
    const user = getDb().users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password)
    if (!user) return err(401, "Невірне ім'я користувача або пароль")
    if (user.blocked) return err(403, `Акаунт заблоковано. Причина: ${user.blockReason}`)
    return HttpResponse.json({ token: `mock-${user.id}`, user: publicUser(user) })
  }),
  http.post('/api/auth/change-password', async ({ request }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(300)
    const { currentPassword = '', newPassword = '' } = await request.json()
    // Увага: неправильний поточний пароль — це 400, а не 401: фронтенд розлогінює користувача на кожен 401
    if (me.password !== currentPassword) return err(400, 'Невірний поточний пароль')
    const bad = validatePassword(newPassword)
    if (bad !== true) return err(400, bad)
    if (newPassword === currentPassword) return err(400, 'Новий пароль має відрізнятися від поточного')
    me.password = newPassword
    save()
    return new HttpResponse(null, { status: 204 })
  }),
  http.get('/api/auth/me', ({ request }) => {
    const me = authUser(request)
    return me ? HttpResponse.json(publicUser(me)) : err(401, 'Потрібно увійти')
  }),

  // ---------- ads ----------
  // side — сторона автора оголошення. Хочу купити → side=sell.
  http.get('/api/ads', async ({ request }) => {
    await delay(250)
    const q = new URL(request.url).searchParams
    const amount = Number(q.get('amount')) || 0
    let list = getDb().ads.filter((a) => a.status === 'active' && a.amount > 0)
    if (q.get('side')) list = list.filter((a) => a.side === q.get('side'))
    if (q.get('asset')) list = list.filter((a) => a.asset === q.get('asset'))
    if (q.get('fiat')) list = list.filter((a) => a.fiat === q.get('fiat'))
    if (q.get('payment')) list = list.filter((a) => a.paymentMethods.includes(q.get('payment')))
    if (amount) list = list.filter((a) => amount >= a.minLimit && amount <= a.maxLimit)
    list = [...list].sort((a, b) => (a.side === 'sell' ? a.price - b.price : b.price - a.price))
    return HttpResponse.json(list.map(withAuthor))
  }),
  http.get('/api/ads/mine', async ({ request }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(200)
    return HttpResponse.json(getDb().ads.filter((a) => a.userId === me.id).reverse())
  }),
  http.post('/api/ads', async ({ request }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(250)
    const b = await request.json()
    const bad = validateAd(b)
    if (bad) return err(400, bad)
    if (getDb().ads.filter((a) => a.userId === me.id && a.status === 'active').length >= MAX_ACTIVE_ADS) {
      return err(409, `Можна мати не більше ${MAX_ACTIVE_ADS} активних оголошень`)
    }
    const ad = {
      id: nextId('a'), userId: me.id, username: me.username, status: 'active', createdAt: timestamp(),
      side: b.side, asset: b.asset, fiat: b.fiat, price: b.price, amount: b.amount,
      minLimit: b.minLimit, maxLimit: b.maxLimit, paymentMethods: b.paymentMethods, terms: (b.terms || '').trim(),
    }
    getDb().ads.push(ad)
    save()
    return HttpResponse.json(ad, { status: 201 })
  }),
  http.patch('/api/ads/:id', async ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    const ad = getDb().ads.find((a) => a.id === params.id)
    if (!ad || ad.userId !== me.id) return err(404, 'Оголошення не знайдено')
    const { status } = await request.json()
    if (!['active', 'closed'].includes(status)) return err(400, 'Некоректний статус')
    if (status === 'active' && getDb().ads.filter((a) => a.userId === me.id && a.status === 'active').length >= MAX_ACTIVE_ADS) {
      return err(409, `Можна мати не більше ${MAX_ACTIVE_ADS} активних оголошень`)
    }
    ad.status = status
    save()
    return HttpResponse.json(ad)
  }),
  http.delete('/api/ads/:id', ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    const db = getDb()
    const ad = db.ads.find((a) => a.id === params.id)
    if (!ad || ad.userId !== me.id) return err(404, 'Оголошення не знайдено')
    if (db.deals.some((d) => d.adId === ad.id && ACTIVE_DEAL_STATUSES.includes(expire(d).status))) {
      return err(409, 'За цим оголошенням є активні угоди. Спершу завершіть їх.')
    }
    db.ads = db.ads.filter((a) => a.id !== ad.id)
    save()
    return new HttpResponse(null, { status: 204 })
  }),

  // ---------- deals ----------
  http.get('/api/deals', async ({ request }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(200)
    const list = getDb().deals.filter((d) => d.buyerId === me.id || d.sellerId === me.id).map(expire)
    return HttpResponse.json([...list].reverse())
  }),
  http.post('/api/deals', async ({ request }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(300)
    const { adId, amountFiat, paymentMethod } = await request.json()
    const db = getDb()
    const ad = db.ads.find((a) => a.id === adId && a.status === 'active')
    if (!ad) return err(404, 'Оголошення більше недоступне')
    if (ad.userId === me.id) return err(400, 'Не можна відкрити угоду за власним оголошенням')
    if (!Number.isFinite(amountFiat) || amountFiat <= 0) return err(400, 'Вкажіть коректну суму')
    if (round(amountFiat, 2) !== amountFiat) return err(400, 'Сума може мати не більше двох знаків після коми')
    if (amountFiat < ad.minLimit || amountFiat > ad.maxLimit) return err(400, `Сума має бути від ${ad.minLimit} до ${ad.maxLimit} ${ad.fiat}`)
    const method = paymentMethod || ad.paymentMethods[0]
    if (!ad.paymentMethods.includes(method)) return err(400, 'Автор не приймає цей спосіб оплати')
    const active = db.deals.filter((d) => (d.buyerId === me.id || d.sellerId === me.id) && ACTIVE_DEAL_STATUSES.includes(expire(d).status))
    if (active.length >= MAX_ACTIVE_DEALS) return err(409, `У вас вже ${MAX_ACTIVE_DEALS} активних угод. Завершіть одну з них.`)
    const amountCrypto = floor(amountFiat / ad.price, 6)
    if (amountCrypto <= 0) return err(400, 'Сума занадто мала')
    if (amountCrypto > ad.amount) return err(400, `В автора недостатньо ${ad.asset} для цієї суми`)
    const adIsSeller = ad.side === 'sell'
    const deal = {
      id: nextId('d'), adId: ad.id,
      buyerId: adIsSeller ? me.id : ad.userId, buyerName: adIsSeller ? me.username : ad.username,
      sellerId: adIsSeller ? ad.userId : me.id, sellerName: adIsSeller ? ad.username : me.username,
      asset: ad.asset, fiat: ad.fiat, price: ad.price, amountFiat, amountCrypto,
      paymentMethod: method, status: 'created',
      createdAt: timestamp(), expiresAt: new Date(Date.now() + 15 * 60000).toISOString(), dispute: null,
    }
    db.deals.push(deal)
    db.messages.push(sys(deal.id, 'Угоду створено. На оплату є 15 хвилин. Реквізити для переказу надішле продавець у чаті.'))
    if (ad.terms) db.messages.push(sys(deal.id, `Умови автора оголошення: ${ad.terms}`))
    ad.amount = round(ad.amount - amountCrypto, 6)
    save()
    return HttpResponse.json(deal, { status: 201 })
  }),
  http.get('/api/deals/:id', ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    const deal = getDb().deals.find((d) => d.id === params.id)
    if (!deal || !canSee(deal, me)) return err(404, 'Угоду не знайдено')
    return HttpResponse.json(expire(deal))
  }),
  http.get('/api/deals/:id/messages', ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    const deal = getDb().deals.find((d) => d.id === params.id)
    if (!deal || !canSee(deal, me)) return err(404, 'Угоду не знайдено')
    return HttpResponse.json(getDb().messages.filter((m) => m.dealId === deal.id))
  }),
  http.post('/api/deals/:id/messages', async ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    const deal = getDb().deals.find((d) => d.id === params.id)
    if (!deal || !canSee(deal, me)) return err(404, 'Угоду не знайдено')
    if (['released', 'cancelled'].includes(expire(deal).status)) return err(400, 'Чат закрито: угоду завершено')
    const text = ((await request.json()).text || '').trim()
    if (!text) return err(400, 'Повідомлення не може бути порожнім')
    if (text.length > 500) return err(400, 'Повідомлення задовге (максимум 500 символів)')
    const msg = { id: nextId('m'), dealId: deal.id, authorId: me.id, authorName: me.username, system: false, text, createdAt: timestamp() }
    getDb().messages.push(msg)
    save()
    return HttpResponse.json(msg, { status: 201 })
  }),
  http.post('/api/deals/:id/:action', async ({ request, params }) => {
    const me = authUser(request)
    if (!me) return err(401, 'Потрібно увійти')
    await delay(250)
    const deal = getDb().deals.find((d) => d.id === params.id)
    if (!deal || !canSee(deal, me)) return err(404, 'Угоду не знайдено')
    const rule = DEAL_RULES[params.action]
    if (!rule) return err(404, 'Невідома дія')
    expire(deal)
    if (!rule.from.includes(deal.status)) return err(409, 'Ця дія зараз недоступна. Оновіть сторінку.')
    const isBuyer = deal.buyerId === me.id
    const isSeller = deal.sellerId === me.id
    const allowed = rule.who === 'buyer' ? isBuyer : rule.who === 'seller' ? isSeller : isBuyer || isSeller
    if (!allowed) return err(403, 'У вас немає прав на цю дію')
    if (params.action === 'dispute') {
      const reason = ((await request.json()).reason || '').trim()
      if (reason.length < 10) return err(400, 'Опишіть проблему детальніше (мінімум 10 символів)')
      if (reason.length > 500) return err(400, 'Опис задовгий (максимум 500 символів)')
      deal.dispute = { openedBy: me.id, reason, openedAt: timestamp(), resolution: null, comment: null, resolvedAt: null }
    }
    deal.status = rule.to
    if (deal.status === 'cancelled') restoreStock(deal)
    if (deal.status === 'released') bumpStats(deal)
    getDb().messages.push(sys(deal.id, rule.text))
    save()
    return HttpResponse.json(deal)
  }),

  // ---------- admin ----------

  http.get('/api/admin/stats', async ({ request }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    await delay(200)
    const db = getDb()
    db.deals.forEach(expire)
    const released = db.deals.filter((d) => d.status === 'released')
    const volume = Object.values(released.reduce((acc, d) => {
      acc[d.fiat] ??= { fiat: d.fiat, amount: 0, deals: 0 }
      acc[d.fiat].amount = round(acc[d.fiat].amount + d.amountFiat, 2)
      acc[d.fiat].deals += 1
      return acc
    }, {}))
    const daily = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10)
      return { date, deals: db.deals.filter((d) => d.createdAt.slice(0, 10) === date).length }
    })
    return HttpResponse.json({
      users: db.users.filter((u) => u.role !== 'admin').length,
      blockedUsers: db.users.filter((u) => u.blocked).length,
      activeAds: db.ads.filter((a) => a.status === 'active').length,
      activeDeals: db.deals.filter((d) => ACTIVE_DEAL_STATUSES.includes(d.status)).length,
      openDisputes: db.deals.filter((d) => d.status === 'disputed').length,
      completedDeals: released.length,
      volume,
      daily,
    })
  }),
  http.get('/api/admin/users', async ({ request }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    await delay(200)
    const q = new URL(request.url).searchParams
    const search = (q.get('search') || '').trim().toLowerCase()
    const status = q.get('status')
    const db = getDb()
    let list = db.users
    if (search) list = list.filter((u) => u.username.toLowerCase().includes(search))
    if (status === 'blocked') list = list.filter((u) => u.blocked)
    if (status === 'active') list = list.filter((u) => !u.blocked)
    return HttpResponse.json(list.map((u) => ({ ...publicUser(u), activeAds: db.ads.filter((a) => a.userId === u.id && a.status === 'active').length })))
  }),
  http.post('/api/admin/users/:id/block', async ({ request, params }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    const user = getDb().users.find((u) => u.id === params.id)
    if (!user) return err(404, 'Користувача не знайдено')
    if (user.role === 'admin') return err(400, 'Не можна заблокувати адміністратора')
    if (user.blocked) return err(409, 'Користувача вже заблоковано')
    const reason = ((await request.json()).reason || '').trim()
    if (reason.length < 5) return err(400, 'Вкажіть причину блокування (мінімум 5 символів)')
    if (reason.length > 200) return err(400, 'Причина задовга (максимум 200 символів)')
    user.blocked = true
    user.blockReason = reason
    user.online = false
    getDb().ads.forEach((a) => { if (a.userId === user.id && a.status === 'active') a.status = 'closed' })
    save()
    return HttpResponse.json(publicUser(user))
  }),
  http.post('/api/admin/users/:id/unblock', ({ request, params }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    const user = getDb().users.find((u) => u.id === params.id)
    if (!user) return err(404, 'Користувача не знайдено')
    if (!user.blocked) return err(409, 'Користувача не заблоковано')
    user.blocked = false
    user.blockReason = null
    save()
    return HttpResponse.json(publicUser(user))
  }),
  http.get('/api/admin/ads', async ({ request }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    await delay(200)
    const status = new URL(request.url).searchParams.get('status')
    let list = getDb().ads
    if (status) list = list.filter((a) => a.status === status)
    return HttpResponse.json([...list].reverse().map(withAuthor))
  }),
  http.post('/api/admin/ads/:id/close', ({ request, params }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    const ad = getDb().ads.find((a) => a.id === params.id)
    if (!ad) return err(404, 'Оголошення не знайдено')
    if (ad.status === 'closed') return err(409, 'Оголошення вже закрите')
    ad.status = 'closed'
    save()
    return HttpResponse.json(ad)
  }),
  http.get('/api/admin/deals', async ({ request }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    await delay(200)
    const status = new URL(request.url).searchParams.get('status')
    let list = getDb().deals.map(expire)
    if (status) list = list.filter((d) => d.status === status)
    return HttpResponse.json([...list].reverse())
  }),
  http.get('/api/admin/disputes', async ({ request }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    await delay(200)
    return HttpResponse.json(getDb().deals.filter((d) => d.dispute).reverse())
  }),
  http.post('/api/admin/disputes/:id/resolve', async ({ request, params }) => {
    const me = authUser(request)
    if (me?.role !== 'admin') return err(403, 'Тільки для адміністратора')
    const deal = getDb().deals.find((d) => d.id === params.id)
    if (!deal || deal.status !== 'disputed') return err(409, 'Спір уже закрито або не знайдено')
    const { resolution, comment = '' } = await request.json()
    if (!['release', 'cancel'].includes(resolution)) return err(400, 'Оберіть рішення')
    if (comment.trim().length < 5) return err(400, 'Додайте коментар (мінімум 5 символів)')
    if (comment.length > 500) return err(400, 'Коментар задовгий (максимум 500 символів)')
    deal.status = resolution === 'release' ? 'released' : 'cancelled'
    deal.dispute = { ...deal.dispute, resolution, comment: comment.trim(), resolvedAt: timestamp() }
    if (deal.status === 'cancelled') restoreStock(deal)
    else bumpStats(deal)
    getDb().messages.push(sys(deal.id, resolution === 'release'
      ? 'Арбітр ухвалив рішення на користь покупця: криптовалюту передано покупцеві.'
      : 'Арбітр ухвалив рішення на користь продавця: угоду скасовано, криптовалюту повернено продавцеві.'))
    save()
    return HttpResponse.json(deal)
  }),
]
