// Самоперевірка: ганяє контрактний сценарій проти моків фронтенду (MSW у Node).
import { createServer } from 'vite'

const store = new Map()
globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
globalThis.location = new URL('http://localhost/')

// Vite потрібен лише щоб підвантажити модулі без розширень (так написано код фронтенду)
const vite = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true }, logLevel: 'silent' })
const { setupServer } = await import('msw/node')
const { handlers } = await vite.ssrLoadModule('/src/mocks/handlers.js')
const { runScenario } = await import('./contract-scenario.mjs')

const server = setupServer(...handlers)
server.listen({ onUnhandledRequest: 'error' })
const { failed } = await runScenario('http://localhost')
server.close()
await vite.close()
process.exit(failed ? 1 : 0)
