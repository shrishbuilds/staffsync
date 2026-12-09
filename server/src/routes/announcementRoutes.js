import { Router } from 'express'
import { body } from 'express-validator'
import { protect, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from '../controllers/announcementController.js'

const router = Router()

router.use(protect)

router.get('/', listAnnouncements)

router.post(
  '/',
  authorize('hr'),
  [
    body('title').trim().isLength({ min: 4, max: 120 }).withMessage('Title must be 4-120 characters'),
    body('body').trim().isLength({ min: 10, max: 4000 }).withMessage('Message must be 10-4000 characters'),
    body('category').optional().isIn(['general', 'policy', 'event', 'urgent']),
    body('audience').optional().isIn(['all', 'employees', 'managers', 'hr']),
  ],
  validate,
  createAnnouncement,
)

router.patch('/:id', authorize('hr'), updateAnnouncement)
router.delete('/:id', authorize('hr'), deleteAnnouncement)

export default router
