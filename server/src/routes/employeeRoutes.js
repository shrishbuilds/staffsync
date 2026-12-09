import { Router } from 'express'
import { body } from 'express-validator'
import { protect, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  listEmployees,
  employeeOptions,
  createEmployee,
  updateEmployee,
  deactivateEmployee,
  teamMembers,
} from '../controllers/employeeController.js'

const router = Router()

router.use(protect)

router.get('/options', authorize('hr', 'manager'), employeeOptions)
router.get('/team', authorize('manager', 'hr'), teamMembers)
router.get('/', authorize('hr'), listEmployees)

router.post(
  '/',
  authorize('hr'),
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Enter the employee name'),
    body('email').isEmail().withMessage('Enter a valid email address').normalizeEmail(),
    body('password').optional().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('role').optional().isIn(['employee', 'manager', 'hr']),
    body('employmentType').optional().isIn(['full-time', 'part-time', 'intern', 'contract']),
    body('status').optional().isIn(['active', 'on-leave', 'inactive']),
    body('salary').optional().isFloat({ min: 0 }),
  ],
  validate,
  createEmployee,
)

router.patch('/:id', authorize('hr'), updateEmployee)
router.delete('/:id', authorize('hr'), deactivateEmployee)

export default router
