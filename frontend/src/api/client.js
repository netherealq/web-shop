const TOKEN_KEY = 'p2p_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Підтримує { message } та стандартні ASP.NET ProblemDetails / ValidationProblemDetails
function extractMessage(data, status) {
  if (data?.message) return data.message
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0]
    if (first) return String(first)
  }
  if (data?.detail) return data.detail
  if (status >= 500) return 'Помилка сервера. Спробуйте пізніше.'
  if (status === 403) return 'У вас немає прав на цю дію'
  if (status === 404) return 'Не знайдено'
  return 'Не вдалося виконати запит'
}

const BASE = import.meta.env.VITE_API_URL || window.location.origin

export async function api(path, { method = 'GET', body, params } = {}) {
  const url = new URL('/api' + path, BASE)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v != null) url.searchParams.set(k, v)
    })
  }
  const token = tokenStore.get()
  let res
  try {
    res = await fetch(url, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Немає зʼєднання із сервером. Перевірте інтернет і спробуйте ще раз.')
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:logout'))
    }
    throw new ApiError(res.status, extractMessage(data, res.status))
  }
  return data
}
