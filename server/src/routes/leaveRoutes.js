import { Router } from 'express'
import { body } from 'express-validator'
import { protect, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  applyLeave,
  myLeaves,
  teamLeaves,
  allLeaves,
  reviewLeave,
  cancelLeave,
} from '../controllers/leaveController.js'

const router = Router()

router.use(protect)

router.post(
  '/',
  [
    body('type').isIn(['casual', 'sick', 'earned', 'unpaid', 'maternity']).withMessage('Choose a leave type'),
    body('from').isISO8601().withMessage('Choose a start date'),
    body('to').isISO8601().withMessage('Choose an end date'),
    body('reason').trim().isLength({ min: 5, max: 500 }).withMessage('Give a short reason (5-500 characters)'),
  ],
  validate,
  applyLeave,
)

router.get('/me', myLeaves)
router.get('/team', authorize('manager', 'hr'), teamLeaves)
router.get('/', authorize('hr'), allLeaves)

router.patch(
  '/:id/review',
  authorize('manager', 'hr'),
  [
    body('status').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected'),
    body('decisionNote').optional().trim().isLength({ max: 300 }),
  ],
  validate,
  reviewLeave,
)

router.patch('/:id/cancel', cancelLeave)

export default router
