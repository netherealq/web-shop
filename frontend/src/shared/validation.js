// Правила валідації. Ті самі перевірки повторює бекенд (мок у src/mocks/handlers.js).
export const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/

export const validateUsername = (v) => {
  const s = (v || '').trim()
  if (!s) return "Введіть ім'я користувача"
  if (!USERNAME_RE.test(s)) return 'Від 3 до 20 символів: латиниця, цифри та _'
  return true
}

export const validatePassword = (v) => {
  if (!v) return 'Введіть пароль'
  if (v.length < 8) return 'Мінімум 8 символів'
  if (v.length > 64) return 'Максимум 64 символи'
  if (!/\p{L}/u.test(v) || !/\d/.test(v)) return 'Додайте літери й цифри'
  return true
}

// Перетворює рядок "1 234,50" у число. Повертає NaN, якщо формат хибний.
export function parseAmount(str, maxDecimals = 2) {
  const s = String(str ?? '').trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN
  const decimals = s.split('.')[1]?.length ?? 0
  if (decimals > maxDecimals) return NaN
  return Number(s)
}

// Лишає у рядку тільки цифри та один роздільник
export const cleanAmountInput = (v) => {
  const s = v.replace(/[^\d.,]/g, '').replace(',', '.')
  const [int, ...rest] = s.split('.')
  return rest.length ? `${int}.${rest.join('')}` : int
}
