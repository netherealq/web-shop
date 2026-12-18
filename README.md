# Причал — навчальна P2P-платформа

Командний проєкт: React + Vite, ASP.NET Core Web API, PostgreSQL, Entity Framework Core.
Платформа імітує обмін криптовалюти між користувачами. Реальних переказів, гаманців, custody або платіжних інтеграцій немає.

## Поточний стан
- Початковий frontend у `frontend/` (збережено без змін).
- Backend foundation: схема БД, автентифікація, профіль, ролі та адміністрування користувачів.
- API ринку, угод, чату, спорів та статистики ще потрібно реалізувати.
- Backend успішно зібрано та запущено через Docker Compose. Міграції застосовано, усі 29 HTTP-перевірок пройдено.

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

Без Docker для API: .NET SDK 10, PostgreSQL 17, змінна `ConnectionStrings__DefaultConnection` або `Database__Password`; запуск з `backend/Prychal.Api`: `Database__ApplyMigrations=true dotnet run`.
Admin: задайте `Admin__Username` і `Admin__Password` або залиште обидві змінні порожніми, якщо адміністратор не потрібен.

## Frontend
```bash
cd frontend
npm ci
npm run dev
```
За замовчуванням продовжуйте використовувати моки. Для тестування реалізованої авторизації створіть **frontend/.env.local**:
```dotenv
VITE_USE_MOCKS=false
VITE_PROXY_TARGET=http://localhost:7001
```
Після перемикання очистіть старий mock-токен у localStorage. Сторінки оголошень і угод ще потребують своїх API.

## Перевірка
```bash
# Після запуску контейнерів; завантаження локальних секретів:
set -a; source .env; set +a
node backend/tests/auth-smoke.mjs
```
Тест створює тимчасового локального користувача; тестові записи залишаються у БД. Повний контрактний сценарій фронтенду буде готовий до проходження після реалізації решти маршрутів.

## Документи
- [Архітектура та ER-діаграма](docs/ARCHITECTURE.md)
- [Backend handoff](docs/BACKEND_HANDOFF.md)
- [Контракт API (реалізовано + заплановано)](docs/openapi.yaml)
- [Еталонна схема PostgreSQL](docs/schema.sql)

Для групової розробки: створюйте окремі feature-гілки і Pull Request; не комітьте `.env`.
