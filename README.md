# Причал — навчальна P2P-платформа

Командний проєкт: React + Vite, ASP.NET Core Web API, PostgreSQL, Entity Framework Core.
Платформа імітує обмін криптовалюти між користувачами. Реальних переказів, гаманців, custody або платіжних інтеграцій немає.

## Поточний стан
- Frontend (React + Vite + Tailwind) підключено до backend.
- Backend: PostgreSQL і міграції, автентифікація, профілі, оголошення, навчальні угоди, чат, арбітраж та статистика.
- Адмін-панель: користувачі, оголошення, угоди та спори.
- Угода резервує умовний залишок, а неоплачена угода скасовується через 15 хвилин. Учасники не переказують гроші.

## Швидкий старт (Linux)
Потрібні Docker Engine + Compose v2 і Node.js для frontend.
```bash
cp .env.example .env
# Відредагуйте .env: установіть POSTGRES_PASSWORD і ADMIN_PASSWORD
# (пароль адміністратора 8–64 символи, літери й цифри).
docker compose up --build -d
docker compose logs -f api
```
- API: http://localhost:7001
- Health: http://localhost:7001/health
- Swagger UI: http://localhost:7001/swagger
- OpenAPI: http://localhost:7001/openapi/v1.json

## Швидкий старт (Windows)
Потрібні Docker Desktop і Node.js. Команди для PowerShell:
```powershell
Copy-Item .env.example .env
notepad .env
docker compose up --build -d
docker compose logs -f api
```
У `.env` установіть `POSTGRES_PASSWORD` і `ADMIN_PASSWORD` (пароль адміністратора 8–64 символи, літери й цифри).

Без Docker для API: .NET SDK 10, PostgreSQL 17, змінна `ConnectionStrings__DefaultConnection` або `Database__Password`; запуск з `backend/Prychal.Api`: `Database__ApplyMigrations=true dotnet run`.
Admin: задайте `Admin__Username` і `Admin__Password` або залиште обидві змінні порожніми, якщо адміністратор не потрібен.

## Frontend
```bash
cd frontend
npm ci
npm run dev
```
Без запущеного backend frontend працює на моках. Для роботи з локальним API створіть **frontend/.env.local** (приклад у `frontend/.env.example`):
```dotenv
VITE_USE_MOCKS=false
VITE_PROXY_TARGET=http://localhost:7001
```
Після перемикання очистіть старий mock-токен у localStorage.

## Перевірка
```bash
set -a; source .env; set +a
node backend/tests/auth-smoke.mjs
node backend/tests/market-smoke.mjs
BASE_URL=http://localhost:7001 ADMIN_USER=${ADMIN_USERNAME:-admin} ADMIN_PASS="$ADMIN_PASSWORD" node frontend/scripts/test-contract.mjs
```
Запускайте перевірки з окремою тестовою базою: сценарії залишають тестові записи. Контрактний сценарій робить HTTP-запити до справжнього API, а не до моків.

## Документи
- [Архітектура та ER-діаграма](docs/ARCHITECTURE.md)
- [Backend handoff](docs/BACKEND_HANDOFF.md)
- [Контракт API](docs/openapi.yaml)
- [Еталонна схема PostgreSQL](docs/schema.sql)

Для групової розробки: створюйте окремі feature-гілки і Pull Request; не комітьте `.env`.
