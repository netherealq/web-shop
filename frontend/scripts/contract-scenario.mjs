// Контрактний тест: проходить типовий сценарій P2P-угоди через HTTP і перевіряє відповіді.
// Працює проти будь-якого бекенду, що реалізує docs/openapi.yaml.
//
//   BASE_URL=https://localhost:7001 ADMIN_USER=admin ADMIN_PASS=... npm run test:contract
//
// Для самоперевірки проти моків фронтенду: npm run test:mocks
export async function runScenario(baseUrl, { adminUser = 'admin', adminPass = 'admin12345', log = console.log } = {}) {
  let passed = 0
  let failed = 0
  const check = (name, cond, extra = '') => {
    if (cond) { passed++; log(`  ✓ ${name}`) } else { failed++; log(`  ✗ ${name} ${extra}`) }
  }

  const call = async (method, path, { token, body, query } = {}) => {
    const url = new URL('/api' + path, baseUrl)
    if (query) Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v))
    const res = await fetch(url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = res.status === 204 ? null : await res.json().catch(() => null)
    return { status: res.status, data }
  }

  const suffix = Math.random().toString(36).slice(2, 8)
  const pwd = 'Test12345'
  const reg = async (name) => (await call('POST', '/auth/register', { body: { username: name, password: pwd } }))

  log('Авторизація')
  const ra = await reg(`seller_${suffix}`)
  check('реєстрація повертає 201, token і user', ra.status === 201 && ra.data?.token && ra.data?.user?.id, JSON.stringify(ra))
  const A = { token: ra.data?.token, id: ra.data?.user?.id }
  const B = await reg(`buyer_${suffix}`).then((r) => ({ token: r.data?.token, id: r.data?.user?.id }))
  const C = await reg(`other_${suffix}`).then((r) => ({ token: r.data?.token, id: r.data?.user?.id }))
  check('дубль імені → 409', (await reg(`SELLER_${suffix}`)).status === 409)
  check('короткий пароль → 400', (await call('POST', '/auth/register', { body: { username: `x_${suffix}`, password: '123' } })).status === 400)
  check('невірний пароль → 401', (await call('POST', '/auth/login', { body: { username: `seller_${suffix}`, password: 'wrong-pass1' } })).status === 401)
  check('login → 200 і token', (await call('POST', '/auth/login', { body: { username: `seller_${suffix}`, password: pwd } })).data?.token)
  const me = await call('GET', '/auth/me', { token: A.token })
  check('me повертає role=user', me.status === 200 && me.data?.role === 'user')
  check('без токена → 401', (await call('GET', '/auth/me')).status === 401)

  log('Оголошення')
  const adBody = { side: 'sell', asset: 'USDT', fiat: 'UAH', price: 40, amount: 1000, minLimit: 400, maxLimit: 20000, paymentMethods: ['Monobank'], terms: 'тест' }
  check('minLimit > maxLimit → 400', (await call('POST', '/ads', { token: A.token, body: { ...adBody, minLimit: 5000, maxLimit: 100 } })).status === 400)
  check('maxLimit > price*amount → 400', (await call('POST', '/ads', { token: A.token, body: { ...adBody, maxLimit: 999999 } })).status === 400)
  check('порожні paymentMethods → 400', (await call('POST', '/ads', { token: A.token, body: { ...adBody, paymentMethods: [] } })).status === 400)
  check('створення без токена → 401', (await call('POST', '/ads', { body: adBody })).status === 401)
  const ad = await call('POST', '/ads', { token: A.token, body: adBody })
  check('створення оголошення → 201', ad.status === 201 && ad.data?.status === 'active', JSON.stringify(ad))
  const adId = ad.data?.id
  const list = await call('GET', '/ads', { query: { side: 'sell', asset: 'USDT', fiat: 'UAH' } })
  const inList = list.data?.find?.((a) => a.id === adId)
  check('оголошення є в ринку з author', list.status === 200 && inList && inList.author && 'deals' in inList.author)
  check('фільтр amount поза лімітами його ховає', !(await call('GET', '/ads', { query: { side: 'sell', asset: 'USDT', fiat: 'UAH', amount: 10 } })).data?.some?.((a) => a.id === adId))
  check('/ads/mine містить оголошення', (await call('GET', '/ads/mine', { token: A.token })).data?.some?.((a) => a.id === adId))

  log('Угода: оплата та відпуск')
  const dealBody = { adId, amountFiat: 4000, paymentMethod: 'Monobank' }
  check('сума нижче ліміту → 400', (await call('POST', '/deals', { token: B.token, body: { ...dealBody, amountFiat: 10 } })).status === 400)
  check('своє оголошення → 400', (await call('POST', '/deals', { token: A.token, body: dealBody })).status === 400)
  check('3 знаки після коми → 400', (await call('POST', '/deals', { token: B.token, body: { ...dealBody, amountFiat: 500.123 } })).status === 400)
  const d1 = await call('POST', '/deals', { token: B.token, body: dealBody })
  check('створення угоди → 201, status=created', d1.status === 201 && d1.data?.status === 'created', JSON.stringify(d1))
  const id1 = d1.data?.id
  check('amountCrypto = 4000 / 40 = 100', d1.data?.amountCrypto === 100)
  check('покупець = B, продавець = A', d1.data?.buyerId === B.id && d1.data?.sellerId === A.id)
  check('expiresAt у майбутньому', new Date(d1.data?.expiresAt) > new Date())
  const adAfter = (await call('GET', '/ads/mine', { token: A.token })).data?.find?.((a) => a.id === adId)
  check('залишок оголошення зменшився на 100', adAfter?.amount === 900, `amount=${adAfter?.amount}`)
  check('сторонній користувач не бачить угоду → 404', (await call('GET', `/deals/${id1}`, { token: C.token })).status === 404)
  check('сторонній не читає чат → 404', (await call('GET', `/deals/${id1}/messages`, { token: C.token })).status === 404)
  check('продавець не може оплатити → 403', (await call('POST', `/deals/${id1}/pay`, { token: A.token })).status === 403)
  check('release до оплати → 409', (await call('POST', `/deals/${id1}/release`, { token: A.token })).status === 409)
  const msgs0 = await call('GET', `/deals/${id1}/messages`, { token: B.token })
  check('є системне повідомлення про створення', msgs0.data?.some?.((m) => m.system && m.authorId === null))
  check('порожнє повідомлення → 400', (await call('POST', `/deals/${id1}/messages`, { token: B.token, body: { text: '   ' } })).status === 400)
  check('повідомлення >500 символів → 400', (await call('POST', `/deals/${id1}/messages`, { token: B.token, body: { text: 'x'.repeat(501) } })).status === 400)
  check('нормальне повідомлення → 201', (await call('POST', `/deals/${id1}/messages`, { token: B.token, body: { text: 'Привіт, реквізити?' } })).status === 201)
  check('pay покупцем → paid', (await call('POST', `/deals/${id1}/pay`, { token: B.token })).data?.status === 'paid')
  check('повторний pay → 409', (await call('POST', `/deals/${id1}/pay`, { token: B.token })).status === 409)
  check('release продавцем → released', (await call('POST', `/deals/${id1}/release`, { token: A.token })).data?.status === 'released')
  check('чат закритий після завершення → 400', (await call('POST', `/deals/${id1}/messages`, { token: B.token, body: { text: 'ще раз' } })).status === 400)

  log('Угода: скасування')
  const d2 = await call('POST', '/deals', { token: B.token, body: { adId, amountFiat: 800, paymentMethod: 'Monobank' } })
  check('друга угода створена', d2.status === 201)
  check('cancel покупцем → cancelled', (await call('POST', `/deals/${d2.data?.id}/cancel`, { token: B.token })).data?.status === 'cancelled')
  const adRestored = (await call('GET', '/ads/mine', { token: A.token })).data?.find?.((a) => a.id === adId)
  check('залишок повернувся після скасування (900)', adRestored?.amount === 900, `amount=${adRestored?.amount}`)

  log('Спір та арбітраж')
  const d3 = await call('POST', '/deals', { token: B.token, body: { adId, amountFiat: 2000, paymentMethod: 'Monobank' } })
  const id3 = d3.data?.id
  check('dispute до оплати → 409', (await call('POST', `/deals/${id3}/dispute`, { token: B.token, body: { reason: 'Занадто рано відкрито' } })).status === 409)
  await call('POST', `/deals/${id3}/pay`, { token: B.token })
  check('короткий опис спору → 400', (await call('POST', `/deals/${id3}/dispute`, { token: A.token, body: { reason: 'ні' } })).status === 400)
  const dp = await call('POST', `/deals/${id3}/dispute`, { token: A.token, body: { reason: 'Гроші не надійшли на картку.' } })
  check('dispute → disputed з обʼєктом dispute', dp.data?.status === 'disputed' && dp.data?.dispute?.reason)
  check('звичайний користувач не бачить /admin/disputes → 403', (await call('GET', '/admin/disputes', { token: A.token })).status === 403)
  const adm = await call('POST', '/auth/login', { body: { username: adminUser, password: adminPass } })
  if (adm.status !== 200) {
    log(`  ! адмін "${adminUser}" не залогінився (status ${adm.status}); перевірки арбітражу пропущено. Задайте ADMIN_USER / ADMIN_PASS.`)
  } else {
    const T = adm.data.token
    const disputes = await call('GET', '/admin/disputes', { token: T })
    check('адмін бачить спір', disputes.data?.some?.((d) => d.id === id3))
    check('адмін читає чат спору', (await call('GET', `/deals/${id3}/messages`, { token: T })).status === 200)
    check('resolve без коментаря → 400', (await call('POST', `/admin/disputes/${id3}/resolve`, { token: T, body: { resolution: 'cancel', comment: '' } })).status === 400)
    const rs = await call('POST', `/admin/disputes/${id3}/resolve`, { token: T, body: { resolution: 'cancel', comment: 'Зарахування не підтверджено.' } })
    check('resolve cancel → cancelled', rs.data?.status === 'cancelled' && rs.data?.dispute?.resolution === 'cancel')
    check('повторний resolve → 409', (await call('POST', `/admin/disputes/${id3}/resolve`, { token: T, body: { resolution: 'release', comment: 'Ще раз' } })).status === 409)
  }

  log('Керування оголошенням')
  check('закрити оголошення → closed', (await call('PATCH', `/ads/${adId}`, { token: A.token, body: { status: 'closed' } })).data?.status === 'closed')
  check('закрите зникло з ринку', !(await call('GET', '/ads', { query: { side: 'sell', asset: 'USDT', fiat: 'UAH' } })).data?.some?.((a) => a.id === adId))
  check('чуже оголошення не видалити → 404', (await call('DELETE', `/ads/${adId}`, { token: B.token })).status === 404)
  check('видалення свого → 204', (await call('DELETE', `/ads/${adId}`, { token: A.token })).status === 204)

  log('Особистий кабінет: зміна пароля')
  const newPwd = 'NewPass2026'
  check('невірний поточний пароль → 400 (не 401!)', (await call('POST', '/auth/change-password', { token: C.token, body: { currentPassword: 'wrong-pass1', newPassword: newPwd } })).status === 400)
  check('слабкий новий пароль → 400', (await call('POST', '/auth/change-password', { token: C.token, body: { currentPassword: pwd, newPassword: '123' } })).status === 400)
  check('новий = поточний → 400', (await call('POST', '/auth/change-password', { token: C.token, body: { currentPassword: pwd, newPassword: pwd } })).status === 400)
  check('без токена → 401', (await call('POST', '/auth/change-password', { body: { currentPassword: pwd, newPassword: newPwd } })).status === 401)
  check('зміна пароля → 204', (await call('POST', '/auth/change-password', { token: C.token, body: { currentPassword: pwd, newPassword: newPwd } })).status === 204)
  check('старий пароль більше не працює → 401', (await call('POST', '/auth/login', { body: { username: `other_${suffix}`, password: pwd } })).status === 401)
  check('новий пароль працює', (await call('POST', '/auth/login', { body: { username: `other_${suffix}`, password: newPwd } })).status === 200)

  log('Адмін-панель')
  const admin = await call('POST', '/auth/login', { body: { username: adminUser, password: adminPass } })
  if (admin.status !== 200) {
    log('  ! адмін не залогінився; перевірки адмін-панелі пропущено')
  } else {
    const T = admin.data.token
    for (const path of ['/admin/stats', '/admin/users', '/admin/ads', '/admin/deals']) {
      check(`звичайний користувач: GET ${path} → 403`, (await call('GET', path, { token: B.token })).status === 403)
    }
    const st = await call('GET', '/admin/stats', { token: T })
    const d = st.data
    check('stats: числові лічильники', st.status === 200 && ['users', 'blockedUsers', 'activeAds', 'activeDeals', 'openDisputes', 'completedDeals'].every((k) => Number.isInteger(d?.[k])), JSON.stringify(d))
    check('stats: daily містить 7 днів', Array.isArray(d?.daily) && d.daily.length === 7 && d.daily.every((x) => x.date && Number.isInteger(x.deals)))
    check('stats: volume — масив {fiat, amount, deals}', Array.isArray(d?.volume) && d.volume.every((x) => x.fiat && typeof x.amount === 'number' && Number.isInteger(x.deals)))

    const found = await call('GET', '/admin/users', { token: T, query: { search: `other_${suffix}` } })
    check('пошук користувача за іменем', found.data?.length === 1 && found.data[0].id === C.id && 'activeAds' in found.data[0] && 'blocked' in found.data[0])
    check('у відповіді немає пароля', !JSON.stringify(found.data).toLowerCase().includes('password'))
    const adC = await call('POST', '/ads', { token: C.token, body: { ...adBody, paymentMethods: ['Wise'] } })
    check('C створив оголошення', adC.status === 201)
    check('блокування з коротким приводом → 400', (await call('POST', `/admin/users/${C.id}/block`, { token: T, body: { reason: 'ні' } })).status === 400)
    check('адміна заблокувати не можна → 400', (await call('POST', `/admin/users/${admin.data.user.id}/block`, { token: T, body: { reason: 'Тестова причина' } })).status === 400)
    check('блокування неіснуючого → 404', (await call('POST', '/admin/users/no-such-id/block', { token: T, body: { reason: 'Тестова причина' } })).status === 404)
    const bl = await call('POST', `/admin/users/${C.id}/block`, { token: T, body: { reason: 'Порушення правил платформи' } })
    check('блокування → blocked=true', bl.status === 200 && bl.data?.blocked === true)
    check('повторне блокування → 409', (await call('POST', `/admin/users/${C.id}/block`, { token: T, body: { reason: 'Порушення правил платформи' } })).status === 409)
    const lg = await call('POST', '/auth/login', { body: { username: `other_${suffix}`, password: newPwd } })
    check('заблокований не входить → 403 з причиною', lg.status === 403 && /Порушення/.test(lg.data?.message || ''), JSON.stringify(lg))
    check('токен заблокованого → 401', (await call('GET', '/auth/me', { token: C.token })).status === 401)
    check('оголошення заблокованого закрито', (await call('GET', '/admin/ads', { token: T, query: { status: 'closed' } })).data?.some?.((a) => a.id === adC.data?.id))
    check('фільтр status=blocked працює', (await call('GET', '/admin/users', { token: T, query: { status: 'blocked' } })).data?.some?.((u) => u.id === C.id))
    check('розблокування → blocked=false', (await call('POST', `/admin/users/${C.id}/unblock`, { token: T })).data?.blocked === false)
    check('повторне розблокування → 409', (await call('POST', `/admin/users/${C.id}/unblock`, { token: T })).status === 409)
    check('після розблокування вхід працює', (await call('POST', '/auth/login', { body: { username: `other_${suffix}`, password: newPwd } })).status === 200)

    const adB = await call('POST', '/ads', { token: B.token, body: { ...adBody, side: 'buy' } })
    check('адмін бачить активне оголошення в /admin/ads', (await call('GET', '/admin/ads', { token: T, query: { status: 'active' } })).data?.some?.((a) => a.id === adB.data?.id))
    check('адмін закриває оголошення → closed', (await call('POST', `/admin/ads/${adB.data?.id}/close`, { token: T })).data?.status === 'closed')
    check('повторне закриття → 409', (await call('POST', `/admin/ads/${adB.data?.id}/close`, { token: T })).status === 409)

    const allDeals = await call('GET', '/admin/deals', { token: T })
    check('/admin/deals містить угоди сценарію', allDeals.data?.some?.((x) => x.id === id1) && allDeals.data?.some?.((x) => x.id === id3))
    check('/admin/deals?status=released фільтрує', (await call('GET', '/admin/deals', { token: T, query: { status: 'released' } })).data?.every?.((x) => x.status === 'released'))
    check('адмін відкриває чужу угоду через /deals/:id', (await call('GET', `/deals/${id1}`, { token: T })).status === 200)
  }

  log(`\nПройдено: ${passed}, провалено: ${failed}`)
  return { passed, failed }
}
