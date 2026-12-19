import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Якщо VITE_PROXY_TARGET задано, запити на /api у дев-режимі йдуть на справжній бекенд
// (наприклад, https://localhost:7001). Тоді CORS налаштовувати не потрібно.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: env.VITE_PROXY_TARGET
      ? { proxy: { '/api': { target: env.VITE_PROXY_TARGET, changeOrigin: true, secure: false } } }
      : {},
  }
})
