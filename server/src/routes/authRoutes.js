import { Router } from 'express'
import { body } from 'express-validator'
import { validate } from '../middleware/validate.js'
import { protect } from '../middleware/auth.js'
import { register, login, me, updateProfile, changePassword } from '../controllers/authController.js'

const router = Router()

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Enter your full name'),
    body('email').isEmail().withMessage('Enter a valid email address').normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('phone').optional().trim().isLength({ max: 20 }),
    body('department').optional().trim().isLength({ max: 60 }),
    body('designation').optional().trim().isLength({ max: 80 }),
  ],
  validate,
  register,
)

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Enter a valid email address').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login,
)

router.get('/me', protect, me)

router.patch(
  '/profile',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }),
    body('phone').optional().trim().isLength({ max: 20 }),
    body('gender').optional().isIn(['male', 'female', 'other', 'prefer-not-to-say']),
    body('skills').optional().isArray({ max: 20 }),
  ],
  validate,
  updateProfile,
)

router.patch(
  '/password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Enter your current password'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  ],
  validate,
  changePassword,
)

export default router
