import { runScenario } from './contract-scenario.mjs'

const baseUrl = process.env.BASE_URL
if (!baseUrl) {
  console.error('Вкажіть BASE_URL, наприклад: BASE_URL=https://localhost:7001 npm run test:contract')
  process.exit(2)
}
if (baseUrl.startsWith('https://localhost')) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0' // dev-сертифікат ASP.NET

const { failed } = await runScenario(baseUrl, { adminUser: process.env.ADMIN_USER, adminPass: process.env.ADMIN_PASS })
process.exit(failed ? 1 : 0)
