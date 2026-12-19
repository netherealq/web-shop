# Архітектура проєкту «Причал»

## 1. Призначення та межі

Навчальний P2P-маркетплейс: користувачі реєструються, розміщують оголошення, створюють умовні угоди,
позначають оплату, ведуть чат та відкривають спори. Адміністратор керує користувачами, оголошеннями та спорами.
Переказ коштів та криптовалют **не здійснюється**. Цифри в оголошеннях і угодах є навчальними даними.

## 2. Технології та компоненти

```mermaid
flowchart LR
    UI[React + Vite] -->|HTTP REST / JSON| API[ASP.NET Core Web API]
    API --> Auth[Автентифікація і ролі]
    API --> Market[Оголошення, угоди, чат · заплановано]
    API --> Admin[Адміністрування]
    Auth --> EF[EF Core / Npgsql]
    Market --> EF
    Admin --> EF
    EF --> DB[(PostgreSQL 17)]
    API --> OpenAPI[OpenAPI / Swagger UI]
```

Модульний моноліт: один API та одна БД. Відокремлений frontend не має доступу до БД.
Обрано .NET 10 LTS; локальний запуск також можливий у контейнері без встановлення SDK.
У цьому навчальному проєкті використано ASP.NET Core Identity PasswordHasher, а не повний IdentityDbContext;
роль одна (`user` або `admin`). Це зменшує обсяг інфраструктури, не вимагає власного алгоритму хешування
і дозволяє дотримуватися наявного контракту username/password.

## 3. ER-діаграма

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : authenticates
    USERS ||--o{ ADS : creates
    USERS ||--o{ DEALS : buys
    USERS ||--o{ DEALS : sells
    ADS ||--o{ DEALS : originates
    DEALS ||--o| DISPUTES : has
    USERS ||--o{ DISPUTES : opens
    DEALS ||--o{ MESSAGES : contains
    USERS o|--o{ MESSAGES : authors
    USERS {
        uuid Id PK
        varchar Username
        varchar NormalizedUsername UK
        varchar PasswordHash
        varchar Role
        timestamptz CreatedAt
        timestamptz LastSeenAt
        boolean Blocked
        varchar BlockReason
    }
    AUTH_SESSIONS {
        varchar TokenHash PK
        uuid UserId FK
        timestamptz CreatedAt
        timestamptz ExpiresAt
    }
    ADS {
        uuid Id PK
        uuid UserId FK
        varchar Side
        varchar Asset
        varchar Fiat
        numeric Price
        numeric Amount
        numeric MinLimit
        numeric MaxLimit
        text_array PaymentMethods
        varchar Terms
        varchar Status
        timestamptz CreatedAt
        timestamptz DeletedAt
        uuid Revision
    }
    DEALS {
        uuid Id PK
        uuid AdId FK
        uuid BuyerId FK
        uuid SellerId FK
        varchar Asset
        varchar Fiat
        numeric Price
        numeric AmountFiat
        numeric AmountCrypto
        varchar PaymentMethod
        varchar Status
        timestamptz CreatedAt
        timestamptz ExpiresAt
        uuid Revision
    }
    DISPUTES {
        uuid DealId PK, FK
        uuid OpenedBy FK
        varchar Reason
        timestamptz OpenedAt
        varchar Resolution
        varchar Comment
        timestamptz ResolvedAt
    }
    MESSAGES {
        uuid Id PK
        uuid DealId FK
        uuid AuthorId FK
        boolean System
        varchar Text
        timestamptz CreatedAt
    }
```

| Таблиця | Призначення |
|---|---|
| users | Облікові записи, роль, блокування |
| auth_sessions | Дайджести bearer-токенів із терміном дії |
| ads | Оголошення, залишок і методи умовної оплати |
| deals | Незмінний знімок ціни та сторін конкретної угоди |
| disputes | Один спір на угоду, рішення адміністратора |
| messages | Повідомлення користувачів та системні події |

Ідентифікатори UUID передаються як JSON-рядки. Параметри ціни та кількості зберігаються як decimal/numeric,
фіатні суми — два знаки після коми. У контракті фронтенду обсяг угоди округлюється вниз до шести знаків
(у БД є запас до восьми). Дати зберігаються в UTC. FK не дозволяють видаляти історію угод.
Видалення оголошення — логічне (DeletedAt), залишок і статус захищаються Revision від втрачених оновлень.

## 4. Автентифікація

1. Реєстрація перевіряє ім'я, пароль, унікальність нормалізованого імені.
2. Identity PasswordHasher створює солоний PBKDF2-хеш; пароль не зберігається відкритим текстом.
3. Сервер генерує випадковий 256-бітний opaque bearer-токен, повертає клієнту тільки оригінал,
   а в PostgreSQL зберігає SHA-256 дайджест. Токен діє 2 години.
4. BearerSessionHandler перевіряє токен, термін дії та блокування користувача на кожен запит.
5. Ролі визначаються сервером; реєстрація завжди створює user. Admin створюється лише серверною конфігурацією.
6. Зміна пароля відкликає інші сесії, зберігає поточну, як очікує frontend. Блокування відкликає всі сесії.
7. Login/register/change-password обмежені за IP. DTO виключають пароль і його хеш.

CORS: дозволені лише задані origins; Vite proxy працює без CORS. Усі секрети передаються через змінні
середовища. Локальний HTTP доступний лише через loopback. Реальне розгортання потребує HTTPS, актуальних
оновлень залежностей, журналу аудиту, регулярного видалення прострочених сесій, захищеного зберігання токенів
(наявний frontend використовує localStorage), захисту від розподілених спроб входу та окремого security review.

## 5. Структура коду
```
backend/Prychal.Api/
  Domain/       сутності та константи статусів
  Data/         DbContext, конфігурація, bootstrap, міграція
  Auth/         правила паролів, сесії, authentication handler
  Contracts/    request/response DTO
  Market/       транзакції, проєкції, повернення резерву та таймер угод
  Controllers/ маршрути auth, ads, deals та admin
  Program.cs    реєстрація сервісів і middleware
backend/tests/ HTTP smoke-тести автентифікації та ринку
frontend/      наявний React-застосунок (не змінено)
```

## 6. Міграції
Початкова міграція містить SQL створення таблиць, ключів, індексів і обмежень.
Для Compose API запускає `Database.MigrateAsync()`. Не виконуйте schema.sql окремо — це довідкова копія.
Для подальших змін на Linux:
```bash
dotnet tool install --global dotnet-ef --version '10.*'
cd backend/Prychal.Api
dotnet ef migrations has-pending-model-changes
dotnet ef migrations add DescriptiveName
dotnet ef database update
```
Початковий snapshot підготовлено вручну, тому перевірка dotnet-ef на реальному SDK є обов'язковою.
Якщо виявиться різниця моделі, **до першого застосування** перепідготуйте початкову міграцію через dotnet-ef.
Після застосування у спільній БД створюйте нову міграцію, не змінюйте історію.

## 7. Статус
Усі маршрути наявного React-інтерфейсу реалізовано. PostgreSQL транзакційно фіксує стан угоди та зміну умовного залишку. Перевірки відтворюються на окремій БД; GitHub Actions запускає smoke-тести і HTTP-сценарій фронтенду через Docker Compose.
