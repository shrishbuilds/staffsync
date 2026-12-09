import { Router } from 'express'
import { body } from 'express-validator'
import { protect, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  checkIn,
  checkOut,
  todayStatus,
  myAttendance,
  teamAttendance,
  listAttendance,
  markAttendance,
  updateAttendance,
} from '../controllers/attendanceController.js'

const router = Router()

router.use(protect)

router.post('/check-in', checkIn)
router.post('/check-out', checkOut)
router.get('/today', todayStatus)
router.get('/me', myAttendance)
router.get('/team', authorize('manager', 'hr'), teamAttendance)

router.get('/', authorize('hr'), listAttendance)
router.post(
  '/',
  authorize('hr'),
  [
    body('employee').isMongoId().withMessage('Select an employee'),
    body('status').isIn(['present', 'late', 'absent', 'half-day', 'leave']),
    body('date').optional().isISO8601(),
  ],
  validate,
  markAttendance,
)
router.patch(
  '/:id',
  authorize('hr'),
  [body('status').optional().isIn(['present', 'late', 'absent', 'half-day', 'leave'])],
  validate,
  updateAttendance,
)

export default router
