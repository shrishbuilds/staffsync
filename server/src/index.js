import 'dotenv/config'
import { createApp } from './app.js'
import { connectDatabase } from './config/db.js'

const PORT = Number(process.env.PORT) || 5000
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/staffsync'
// Production hosts (Render) must accept traffic from outside the machine.
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing. Copy .env.example to .env and set a secret.')
    process.exit(1)
  }

  try {
    await connectDatabase(MONGODB_URI)
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message)
    console.error(`Check that MongoDB is running and MONGODB_URI (${MONGODB_URI}) is correct.`)
    process.exit(1)
  }

  const server = createApp().listen(PORT, HOST, () => {
    console.log(`StaffSync API listening on http://${HOST}:${PORT}`)
  })

  const shutdown = (signal) => {
    console.log(`\n${signal} received, closing server`)
    server.close(() => process.exit(0))
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason)
})

start()
