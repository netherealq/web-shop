// Описи форм даних (JSDoc). Це те, що фронтенд очікує від API.
// Повний контракт: docs/openapi.yaml та docs/BACKEND_HANDOFF.md.

/** @typedef {'user'|'admin'} Role */
/** @typedef {'buy'|'sell'} Side */
/** @typedef {'USDT'|'BTC'|'ETH'} Asset */
/** @typedef {'UAH'|'USD'|'EUR'} Fiat */
/** @typedef {'created'|'paid'|'released'|'cancelled'|'disputed'} DealStatus */

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} username
 * @property {Role} role
 * @property {string} createdAt ISO 8601, UTC
 * @property {number} deals  кількість завершених угод
 * @property {number|null} rate  відсоток успішних угод або null
 * @property {boolean} online
 */

/**
 * @typedef {Object} Ad
 * @property {string} id
 * @property {string} userId
 * @property {string} username
 * @property {Side} side  сторона автора
 * @property {Asset} asset
 * @property {Fiat} fiat
 * @property {number} price  за 1 одиницю крипти, у фіаті
 * @property {number} amount  залишок у крипті
 * @property {number} minLimit  у фіаті
 * @property {number} maxLimit  у фіаті
 * @property {string[]} paymentMethods
 * @property {string} terms
 * @property {'active'|'closed'} status
 * @property {string} createdAt
 * @property {{deals:number, rate:number|null, online:boolean}} author  лише у відповідях GET /ads
 */

/**
 * @typedef {Object} Deal
 * @property {string} id
 * @property {string} adId
 * @property {string} buyerId
 * @property {string} buyerName
 * @property {string} sellerId
 * @property {string} sellerName
 * @property {Asset} asset
 * @property {Fiat} fiat
 * @property {number} price
 * @property {number} amountFiat
 * @property {number} amountCrypto
 * @property {string} paymentMethod
 * @property {DealStatus} status
 * @property {string} createdAt
 * @property {string} expiresAt  час, до якого покупець має оплатити
 * @property {Dispute|null} dispute
 */

/**
 * @typedef {Object} Dispute
 * @property {string} openedBy  id користувача
 * @property {string} reason
 * @property {string} openedAt
 * @property {'release'|'cancel'|null} resolution
 * @property {string|null} comment
 * @property {string|null} resolvedAt
 */

/**
 * @typedef {Object} Message
 * @property {string} id
 * @property {string} dealId
 * @property {string|null} authorId  null для системних
 * @property {string|null} authorName
 * @property {boolean} system
 * @property {string} text
 * @property {string} createdAt
 */

export {}
