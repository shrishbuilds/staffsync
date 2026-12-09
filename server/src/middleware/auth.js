import jwt from 'jsonwebtoken'
import { ApiError } from '../utils/helpers.js'

export function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

/** Require a valid Bearer token and attach the user (with employee record). */
export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) throw new ApiError(401, 'Authentication required')

    let payload
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
      throw new ApiError(401, 'Session expired or token is invalid')
    }

    const { default: User } = await import('../models/User.js')
    const user = await User.findById(payload.id).populate('employee')
    if (!user || !user.isActive) throw new ApiError(401, 'Account not found or deactivated')

    req.user = user
    req.employee = user.employee || null
    next()
  } catch (error) {
    next(error)
  }
}

/** Restrict a route to the given roles. */
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'))
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'))
    }
    return next()
  }
