import { ApiError } from '../utils/helpers.js'

/* eslint-disable no-unused-vars */
export function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500
  let message = err.message || 'Something went wrong'
  let details = err.details

  if (err.name === 'CastError') {
    status = 400
    message = `Invalid value for ${err.path}`
  } else if (err.name === 'ValidationError') {
    status = 400
    details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }))
    message = details[0]?.message || 'Validation failed'
  } else if (err.code === 11000) {
    status = 409
    const field = Object.keys(err.keyValue || { field: 'value' })[0]
    message = `A record with that ${field} already exists`
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401
    message = 'Session expired or token is invalid'
  }

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error(err)
    message = process.env.NODE_ENV === 'production' ? 'Internal server error' : message
  }

  res.status(status).json({
    success: false,
    message,
    ...(details ? { errors: details } : {}),
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}),
  })
}
