/** Error type that carries an HTTP status code. */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

/** Wrap async route handlers so rejected promises reach the error middleware. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

/** Throw a 404 unless the document exists. */
export function assertFound(doc, message = 'Resource not found') {
  if (!doc) throw new ApiError(404, message)
  return doc
}

/** Normalise a date to UTC midnight so one record exists per calendar day. */
export function startOfDay(value = new Date()) {
  const date = new Date(value)
  date.setUTCHours(0, 0, 0, 0)
  return date
}

/** Inclusive day count between two dates (a single day counts as 1). */
export function daysBetween(from, to) {
  const start = startOfDay(from)
  const end = startOfDay(to)
  return Math.floor((end - start) / 86400000) + 1
}

/** Build `{ page, limit, skip }` from a query string with sane bounds. */
export function pagination(query, defaultLimit = 10, maxLimit = 100) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit))
  return { page, limit, skip: (page - 1) * limit }
}

/** Metadata that every paginated list response returns. */
export function pageMeta(total, { page, limit }) {
  return {
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
    hasNext: page * limit < total,
  }
}

export const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
