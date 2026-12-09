import { Router } from 'express'
import { protect, authorize } from '../middleware/auth.js'
import {
  employeeDashboard,
  managerDashboard,
  hrDashboard,
  hrReports,
} from '../controllers/dashboardController.js'

const router = Router()

router.use(protect)

router.get('/employee', employeeDashboard)
router.get('/manager', authorize('manager', 'hr'), managerDashboard)
router.get('/hr', authorize('hr'), hrDashboard)
router.get('/reports', authorize('hr'), hrReports)

export default router
