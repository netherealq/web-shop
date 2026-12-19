// Мок-«база даних». Зберігається в localStorage, щоб стан переживав перезавантаження.
// Скинути: window.__resetMockDb() у консолі браузера.
const KEY = 'p2p_mock_db_v3'
const now = () => new Date().toISOString()
const ago = (min) => new Date(Date.now() - min * 60000).toISOString()
const inMin = (min) => new Date(Date.now() + min * 60000).toISOString()

const NAMES = { u2: 'alice', u3: 'bob', u4: 'carol', u5: 'taras_odesa' }
// Історія завершених угод, щоб дашборд адміна не був порожнім: [покупець, продавець, актив, фіат, ціна, сума, статус, днів тому]
const HISTORY = [
  ['u2', 'u3', 'USDT', 'UAH', 41.3, 8260, 'released', 6],
  ['u4', 'u5', 'USDT', 'UAH', 41.4, 12420, 'released', 6],
  ['u3', 'u2', 'USDT', 'USD', 0.999, 500, 'released', 5],
  ['u5', 'u3', 'USDT', 'UAH', 41.45, 20725, 'released', 4],
  ['u2', 'u4', 'ETH', 'EUR', 3170, 1585, 'released', 4],
  ['u4', 'u3', 'USDT', 'UAH', 41.5, 4150, 'cancelled', 3],
  ['u3', 'u5', 'USDT', 'UAH', 41.38, 16552, 'released', 3],
  ['u2', 'u5', 'USDT', 'UAH', 41.36, 6204, 'released', 2],
  ['u5', 'u4', 'BTC', 'USD', 97100, 4855, 'released', 1],
  ['u3', 'u2', 'USDT', 'UAH', 41.4, 24840, 'released', 1],
  ['u4', 'u5', 'USDT', 'UAH', 41.37, 2070, 'cancelled', 0.5],
]
const history = () => HISTORY.map(([b, s, asset, fiat, price, amountFiat, status, days], i) => ({
  id: `h${i + 1}`, adId: 'a1', buyerId: b, sellerId: s, buyerName: NAMES[b], sellerName: NAMES[s], asset, fiat, price, amountFiat,
  amountCrypto: Math.floor((amountFiat / price) * 1e6) / 1e6, paymentMethod: 'Monobank', status,
  createdAt: ago(days * 1440), expiresAt: ago(days * 1440 - 15), dispute: null,
}))

function seed() {
  const hist = history()
  return {
    seq: 100,
    users: [
      { id: 'u1', username: 'admin', password: 'admin12345', role: 'admin', createdAt: ago(9000), deals: 0, rate: null, online: true, blocked: false, blockReason: null },
      { id: 'u2', username: 'alice', password: 'alice12345', role: 'user', createdAt: ago(7000), deals: 47, rate: 98, online: true, blocked: false, blockReason: null },
      { id: 'u3', username: 'bob', password: 'bob12345', role: 'user', createdAt: ago(6000), deals: 213, rate: 99, online: true, blocked: false, blockReason: null },
      { id: 'u4', username: 'carol', password: 'carol12345', role: 'user', createdAt: ago(5000), deals: 18, rate: 94, online: false, blocked: false, blockReason: null },
      { id: 'u5', username: 'taras_odesa', password: 'taras12345', role: 'user', createdAt: ago(4000), deals: 86, rate: 97, online: true, blocked: false, blockReason: null },
      { id: 'u6', username: 'scammer_42', password: 'scam12345', role: 'user', createdAt: ago(3000), deals: 3, rate: 33, online: false, blocked: true, blockReason: 'Не відпустив криптовалюту після оплати' },
    ],
    ads: [
      { id: 'a1', userId: 'u3', username: 'bob', side: 'sell', asset: 'USDT', fiat: 'UAH', price: 41.35, amount: 2500, minLimit: 500, maxLimit: 60000, paymentMethods: ['Monobank', 'ПриватБанк'], terms: 'Відповідаю протягом 5 хвилин. Оплата лише з вашої картки.', status: 'active', createdAt: ago(300) },
      { id: 'a2', userId: 'u4', username: 'carol', side: 'sell', asset: 'USDT', fiat: 'UAH', price: 41.5, amount: 800, minLimit: 200, maxLimit: 20000, paymentMethods: ['Monobank'], terms: '', status: 'active', createdAt: ago(200) },
      { id: 'a3', userId: 'u2', username: 'alice', side: 'sell', asset: 'BTC', fiat: 'USD', price: 97250, amount: 0.15, minLimit: 100, maxLimit: 9000, paymentMethods: ['Wise', 'SEPA'], terms: '', status: 'active', createdAt: ago(150) },
      { id: 'a4', userId: 'u3', username: 'bob', side: 'buy', asset: 'USDT', fiat: 'UAH', price: 41.1, amount: 4000, minLimit: 1000, maxLimit: 80000, paymentMethods: ['ПриватБанк'], terms: 'Скриншот переказу — обовʼязково.', status: 'active', createdAt: ago(120) },
      { id: 'a5', userId: 'u4', username: 'carol', side: 'buy', asset: 'ETH', fiat: 'EUR', price: 3180, amount: 3, minLimit: 50, maxLimit: 6000, paymentMethods: ['SEPA', 'Revolut'], terms: '', status: 'active', createdAt: ago(60) },
      { id: 'a6', userId: 'u2', username: 'alice', side: 'buy', asset: 'USDT', fiat: 'USD', price: 0.998, amount: 1500, minLimit: 100, maxLimit: 1490, paymentMethods: ['Wise'], terms: '', status: 'active', createdAt: ago(30) },
      { id: 'a7', userId: 'u5', username: 'taras_odesa', side: 'sell', asset: 'USDT', fiat: 'UAH', price: 41.42, amount: 6000, minLimit: 1000, maxLimit: 120000, paymentMethods: ['Monobank', 'ПриватБанк'], terms: 'Зустрічі не проводжу, лише безготівково.', status: 'active', createdAt: ago(20) },
      { id: 'a8', userId: 'u5', username: 'taras_odesa', side: 'buy', asset: 'USDT', fiat: 'UAH', price: 41.05, amount: 3000, minLimit: 500, maxLimit: 100000, paymentMethods: ['Monobank'], terms: '', status: 'active', createdAt: ago(10) },
    ],
    deals: [
      ...hist,
      { id: 'd1', adId: 'a1', buyerId: 'u2', sellerId: 'u3', buyerName: 'alice', sellerName: 'bob', asset: 'USDT', fiat: 'UAH', price: 41.35, amountFiat: 4135, amountCrypto: 100, paymentMethod: 'Monobank', status: 'created', createdAt: ago(3), expiresAt: inMin(12), dispute: null },
      { id: 'd2', adId: 'a4', buyerId: 'u3', sellerId: 'u2', buyerName: 'bob', sellerName: 'alice', asset: 'USDT', fiat: 'UAH', price: 41.1, amountFiat: 8220, amountCrypto: 200, paymentMethod: 'ПриватБанк', status: 'disputed', createdAt: ago(90), expiresAt: ago(75), dispute: { openedBy: 'u2', reason: 'Гроші на картку не надійшли, хоча покупець надіслав скриншот.', openedAt: ago(40), resolution: null, comment: null, resolvedAt: null } },
    ],
    messages: [
      ...hist.map((d) => ({ id: `hm-${d.id}`, dealId: d.id, authorId: null, authorName: null, system: true, text: d.status === 'released' ? 'Угоду завершено.' : 'Угоду скасовано.', createdAt: d.createdAt })),
      { id: 'm1', dealId: 'd1', authorId: null, authorName: null, system: true, text: 'Угоду створено. На оплату є 15 хвилин.', createdAt: ago(3) },
      { id: 'm2', dealId: 'd2', authorId: null, authorName: null, system: true, text: 'Угоду створено. На оплату є 15 хвилин.', createdAt: ago(90) },
      { id: 'm3', dealId: 'd2', authorId: 'u3', authorName: 'bob', system: false, text: 'Оплатив, скриншот додаю.', createdAt: ago(80) },
      { id: 'm4', dealId: 'd2', authorId: 'u2', authorName: 'alice', system: false, text: 'Не бачу зарахування.', createdAt: ago(45) },
      { id: 'm5', dealId: 'd2', authorId: null, authorName: null, system: true, text: 'Відкрито спір. Підключиться арбітр.', createdAt: ago(40) },
    ],
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return seed()
}

let db = load()
export const getDb = () => db
export const save = () => localStorage.setItem(KEY, JSON.stringify(db))
export const nextId = (prefix) => `${prefix}${++db.seq}`
export const timestamp = now
export const resetDb = () => { db = seed(); save() }
if (typeof window !== 'undefined') window.__resetMockDb = () => { resetDb(); location.reload() }
