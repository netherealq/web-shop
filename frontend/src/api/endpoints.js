// Єдине місце з усіма запитами до бекенду. Контракт — у docs/API.md
import { api } from './client'

export const authApi = {
  register: (body) => api('/auth/register', { method: 'POST', body }),
  login: (body) => api('/auth/login', { method: 'POST', body }),
  me: () => api('/auth/me'),
  changePassword: (body) => api('/auth/change-password', { method: 'POST', body }),
}

export const adsApi = {
  list: (params) => api('/ads', { params }),
  mine: () => api('/ads/mine'),
  create: (body) => api('/ads', { method: 'POST', body }),
  setStatus: (id, status) => api(`/ads/${id}`, { method: 'PATCH', body: { status } }),
  remove: (id) => api(`/ads/${id}`, { method: 'DELETE' }),
}

export const dealsApi = {
  list: () => api('/deals'),
  get: (id) => api(`/deals/${id}`),
  create: (body) => api('/deals', { method: 'POST', body }),
  act: (id, action, body) => api(`/deals/${id}/${action}`, { method: 'POST', body }),
  messages: (id) => api(`/deals/${id}/messages`),
  send: (id, text) => api(`/deals/${id}/messages`, { method: 'POST', body: { text } }),
}

export const adminApi = {
  disputes: () => api('/admin/disputes'),
  resolve: (dealId, body) => api(`/admin/disputes/${dealId}/resolve`, { method: 'POST', body }),
  stats: () => api('/admin/stats'),
  users: (params) => api('/admin/users', { params }),
  blockUser: (id, reason) => api(`/admin/users/${id}/block`, { method: 'POST', body: { reason } }),
  unblockUser: (id) => api(`/admin/users/${id}/unblock`, { method: 'POST' }),
  ads: (params) => api('/admin/ads', { params }),
  closeAd: (id) => api(`/admin/ads/${id}/close`, { method: 'POST' }),
  deals: (params) => api('/admin/deals', { params }),
}
