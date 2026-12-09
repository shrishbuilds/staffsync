import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'

import authRoutes from './routes/authRoutes.js'
import employeeRoutes from './routes/employeeRoutes.js'
import attendanceRoutes from './routes/attendanceRoutes.js'
import leaveRoutes from './routes/leaveRoutes.js'
import announcementRoutes from './routes/announcementRoutes.js'
import trainingRoutes from './routes/trainingRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import { notFound } from './middleware/validate.js'
import { errorHandler } from './middleware/error.js'

export function createApp() {
  const app = express()

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
        return callback(new Error('Not allowed by CORS'))
      },
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'))

  app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok', service: 'StaffSync API', time: new Date().toISOString() })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/employees', employeeRoutes)
  app.use('/api/attendance', attendanceRoutes)
  app.use('/api/leaves', leaveRoutes)
  app.use('/api/announcements', announcementRoutes)
  app.use('/api/trainings', trainingRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/dashboard', dashboardRoutes)

  app.use(notFound)
  app.use(errorHandler)

  return app
}

export default createApp
