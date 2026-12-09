import { validationResult } from 'express-validator'
import { ApiError } from '../utils/helpers.js'

/** Turn express-validator results into a single 422 response. */
export function validate(req, res, next) {
  const result = validationResult(req)
  if (result.isEmpty()) return next()
  const details = result.array().map(({ path, msg }) => ({ field: path, message: msg }))
  return next(new ApiError(422, details[0]?.message || 'Invalid input', details))
}

export const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`))
}
