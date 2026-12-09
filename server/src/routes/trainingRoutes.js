import { Router } from 'express'
import { body } from 'express-validator'
import { protect, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  listTrainings,
  getTraining,
  createTraining,
  updateTraining,
  deleteTraining,
  enrolInTraining,
  withdrawFromTraining,
  updateParticipant,
} from '../controllers/trainingController.js'

const router = Router()

router.use(protect)

router.get('/', listTrainings)

router.post(
  '/',
  authorize('manager', 'hr'),
  [
    body('title').trim().isLength({ min: 4, max: 120 }).withMessage('Title must be 4-120 characters'),
    body('startDate').isISO8601().withMessage('Choose a start date'),
    body('endDate').isISO8601().withMessage('Choose an end date'),
    body('capacity').optional().isInt({ min: 1, max: 500 }),
    body('mode').optional().isIn(['online', 'offline', 'hybrid']),
  ],
  validate,
  createTraining,
)

router.get('/:id', getTraining)
router.patch('/:id', authorize('manager', 'hr'), updateTraining)
router.delete('/:id', authorize('hr'), deleteTraining)

router.post('/:id/enrol', enrolInTraining)
router.delete('/:id/enrol', withdrawFromTraining)
router.patch(
  '/:id/participants/:employeeId',
  authorize('manager', 'hr'),
  [
    body('progress').optional().isInt({ min: 0, max: 100 }),
    body('score').optional({ nullable: true }).isInt({ min: 0, max: 100 }),
    body('status').optional().isIn(['enrolled', 'completed', 'withdrawn']),
  ],
  validate,
  updateParticipant,
)

export default router
