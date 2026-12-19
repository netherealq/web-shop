# Причал — P2P біржа (фронтенд)

React + Vite (JavaScript) + Tailwind CSS 4, роутинг `react-router`, дані `TanStack Query`, форми `react-hook-form`, моки API через MSW.

## Запуск
```bash
npm install
npm run dev
```

Бекенд не потрібен: запити перехоплює MSW. Тестові акаунти: `alice / alice12345`, `bob / bob12345`, `admin / admin12345` (адмін).
Дані моків лежать у localStorage. Скинути: `window.__resetMockDb()` у консолі браузера.
Щоб перевірити угоду повністю, увійдіть під двома користувачами у різних вікнах (друге вікно в режимі інкогніто).

## Підключення справжнього бекенду
У `.env.local`:
```
VITE_USE_MOCKS=false
VITE_PROXY_TARGET=https://localhost:7001   # проксі Vite на /api, CORS не потрібен
```
Або `VITE_API_URL=https://адреса-бекенду` (тоді потрібен CORS). Усі запити зібрано в `src/api/endpoints.js`.

**Для бекендерів:** `docs/BACKEND_HANDOFF.md` (читати першим), `docs/openapi.yaml`.

## Тести
```bash
npm run test:mocks      # контрактний сценарій проти моків (86 перевірок)
BASE_URL=https://localhost:7001 ADMIN_USER=admin ADMIN_PASS=... npm run test:contract   # проти вашого бекенду
```

## Структура
```
src/
  api/          client.js (fetch + токен), endpoints.js (усі запити)
  mocks/        db.js (дані), handlers.js (ендпоїнти з валідацією), browser.js
  shared/       ui.jsx (кнопки, поля, діалог, форматування), toast.jsx, validation.js,
                constants.js, Layout, ProtectedRoute, ErrorBoundary, Logo
  features/
    auth/       вхід, реєстрація, AuthContext
    ads/        ринок, мої оголошення, створення
    deals/      список угод, сторінка угоди, чат
    profile/    особистий кабінет (статистика, зміна пароля)
    admin/      адмін-панель: огляд, спори, угоди, оголошення, користувачі
scripts/        контрактні тести (contract-scenario.mjs)
```

## Валідація
Правила для форм лежать у `src/shared/validation.js` і `src/shared/constants.js`. Ті самі перевірки повторює мок-бекенд (`src/mocks/handlers.js`), їх має продублювати справжній бекенд: на клієнті перевірки лише для зручності користувача.

## Тема
Кольори й шрифти задано токенами в `src/index.css` (`@theme`): `bg-surface`, `text-muted`, `text-buy`, `text-sell`, `bg-accent`. Заголовки та логотип: шрифт Unbounded (`font-display`), решта тексту: IBM Plex Sans.
