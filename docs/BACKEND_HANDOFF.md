# Передача Backend-контракту команді

Визначено за наявними `frontend/src/api/endpoints.js`, `types.js`, `mocks/handlers.js`,
`shared/validation.js` і `scripts/contract-scenario.mjs`. У початковому архіві згадані frontend README файли
handoff та OpenAPI були відсутні. Тому контракт реконструйовано з коду; спірні моменти узгодити в команді.

## Реалізовано у foundation (потребує запуску та перевірки)
| Метод | URL | Доступ |
|---|---|---|
| POST | /api/auth/register | Public, 201 {token,user} |
| POST | /api/auth/login | Public, 200 {token,user} |
| GET | /api/auth/me | Bearer, 200 User |
| POST | /api/auth/change-password | Bearer, 204 |
| POST | /api/auth/logout | Bearer, 204 (додатковий маршрут) |
| GET | /api/admin/users?search=&status= | admin, 200 AdminUser[] |
| POST | /api/admin/users/{id}/block | admin, 200 User |
| POST | /api/admin/users/{id}/unblock | admin, 200 User |

Authorization: Bearer <token>. Для контролерів колег: `[Authorize]`, `[Authorize(Roles = Roles.Admin)]`,
`Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!)`. Не довіряти ID, статусу або ролі, переданим у body.
JSON — camelCase. Помилка: `{ "message": "..." }` або ProblemDetails; 400 валідація, 401 сесія,
403 права, 404 відсутність/чужий приватний ресурс, 409 конфлікт стану. Зміна неправильного поточного пароля — 400.

## Наступний Backend-модуль (не реалізовано)
| Метод | URL | Доступ |
|---|---|---|
| GET | /api/ads?side=&asset=&fiat=&payment=&amount= | Public |
| GET | /api/ads/mine | User |
| POST | /api/ads | User |
| PATCH | /api/ads/{id} | Власник |
| DELETE | /api/ads/{id} | Власник |
| GET/POST | /api/deals | User |
| GET | /api/deals/{id} | Сторони / admin |
| POST | /api/deals/{id}/pay | Покупець, created → paid |
| POST | /api/deals/{id}/release | Продавець, paid → released |
| POST | /api/deals/{id}/cancel | Покупець, created → cancelled |
| POST | /api/deals/{id}/dispute | Сторони, paid → disputed |
| GET/POST | /api/deals/{id}/messages | Сторони / admin |
| GET | /api/admin/stats | admin |
| GET | /api/admin/ads?status= | admin |
| POST | /api/admin/ads/{id}/close | admin |
| GET | /api/admin/deals?status= | admin |
| GET | /api/admin/disputes | admin |
| POST | /api/admin/disputes/{id}/resolve | admin |

DTO для цих маршрутів уже підготовлені в Contracts/MarketContracts.cs. Не видавайте стан EF-сутностей напряму;
username, buyerName, sellerName, authorName беріть з users, author — профіль автора.
Врахуйте `DeletedAt == null` для оголошень на ринку і в списках. Історичні угоди мають зберігатися.

## Правила, які має реалізувати наступний модуль
- Активи USDT/BTC/ETH; фіат UAH/USD/EUR; сторона buy/sell належить автору оголошення.
- Методи умовної оплати — значення з frontend/src/shared/constants.js. Жодної реальної платіжної інтеграції.
- Ціна, кількість і ліміти > 0 та ≤ 1e9; min ≤ max; max ≤ price × amount; умови ≤ 200 символів.
- До 10 активних оголошень та 5 активних угод на користувача; враховувати прострочені угоди.
- Розрахунок умовного amountCrypto = floor(amountFiat / price × 1e6) / 1e6.
- Створення угоди має атомарно перевірити ліміт, власника, залишок і зарезервувати умовну кількість.
- Транзакції та Revision: DbUpdateConcurrencyException → 409, не повторювати списання автоматично.
  Для перевірки ліміту і блокування користувача потрібні відповідні блокування рядків чи serializable-транзакції.
- Expiration: created → cancelled через 15 хвилин. Повернути умовний залишок **лише один раз**.
- Видалення — м'яке; за активних угод повернути 409. Після завершення чат тільки для читання.
- Повідомлення 1–500 символів, спір 10–500, коментар арбітра 5–500.
- Статистика користувача обчислюється з deals; не треба зберігати дублікати deals/rate у users.
- За блокування облікового запису його активні оголошення вже закриваються. Наявні угоди
  самостійно не завершуються: команда має визначити порядок навчального арбітражу.
- Відкриті/закриті спори повертають об'єкт dispute з nullable resolution/comment/resolvedAt.

## Перевірка
1. Підняти Docker Compose і перевірити /health та /swagger.
2. Запустити `node backend/tests/auth-smoke.mjs` із локальним ADMIN_PASSWORD.
3. Після створення ринкових API запустити повний тест:
   `cd frontend && BASE_URL=http://localhost:7001 ADMIN_USER=admin ADMIN_PASS=... npm run test:contract`.
4. Сценарій фронтенду використовує токен після 204 change-password — цей токен не відкликаємо.
5. Перед merge: перевірити EF snapshot через `dotnet ef migrations has-pending-model-changes`.

Backend foundation не перевірено виконанням у середовищі підготовки. Повний тест фронтенду у цьому стані очікувано
не пройде, оскільки частину API залишено іншому розробнику. Swagger, який генерує сервер, містить фактично
реалізовані маршрути; статичний openapi.yaml також містить заплановані.
