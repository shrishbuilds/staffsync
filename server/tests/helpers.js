process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'staffsync-test-secret-key'
process.env.JWT_EXPIRES_IN = '1h'

import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'

const PASSWORD = 'Password@123'

/**
 * Boot a throwaway MongoDB, seed one account per role plus an unrelated
 * employee, and return a configured app with sign-in helpers.
 */
export async function startTestApp() {
  const mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri('staffsync_test'))

  // Imported after the env vars above are in place.
  const { createApp } = await import('../src/app.js')
  const { default: User } = await import('../src/models/User.js')
  const { default: Employee } = await import('../src/models/Employee.js')
  const { default: Attendance } = await import('../src/models/Attendance.js')
  const { default: Leave } = await import('../src/models/Leave.js')
  const { default: Notification } = await import('../src/models/Notification.js')

  const app = createApp()

  const makePerson = async ({ name, email, role, department = 'Engineering', manager = null, code }) => {
    const employee = await Employee.create({
      employeeCode: code,
      name,
      email,
      role,
      department,
      designation: role === 'employee' ? 'Associate' : `${role} lead`,
      manager,
      salary: 50000,
      joinDate: new Date('2024-01-15'),
    })
    const user = await User.create({ name, email, password: PASSWORD, role, employee: employee._id })
    return { employee, user }
  }

  const hr = await makePerson({ name: 'Hema Rao', email: 'hr@test.com', role: 'hr', department: 'Human Resources', code: 'TS-0001' })
  const manager = await makePerson({ name: 'Manav Shah', email: 'manager@test.com', role: 'manager', code: 'TS-0002' })
  const employee = await makePerson({
    name: 'Esha Nair',
    email: 'employee@test.com',
    role: 'employee',
    manager: manager.employee._id,
    code: 'TS-0003',
  })
  const teammate = await makePerson({
    name: 'Tarun Bose',
    email: 'teammate@test.com',
    role: 'employee',
    manager: manager.employee._id,
    code: 'TS-0004',
  })
  const outsider = await makePerson({ name: 'Ovi Kapoor', email: 'outsider@test.com', role: 'employee', department: 'Sales', code: 'TS-0005' })

  const login = async (email, password = PASSWORD) => {
    const response = await request(app).post('/api/auth/login').send({ email, password })
    if (response.status !== 200) {
      throw new Error(`Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`)
    }
    return response.body.token
  }

  const tokens = {
    hr: await login('hr@test.com'),
    manager: await login('manager@test.com'),
    employee: await login('employee@test.com'),
    teammate: await login('teammate@test.com'),
    outsider: await login('outsider@test.com'),
  }

  return {
    app,
    tokens,
    password: PASSWORD,
    people: { hr, manager, employee, teammate, outsider },
    ids: {
      hr: String(hr.employee._id),
      manager: String(manager.employee._id),
      employee: String(employee.employee._id),
      teammate: String(teammate.employee._id),
      outsider: String(outsider.employee._id),
    },
    models: { User, Employee, Attendance, Leave, Notification },
    auth: (token) => ({ Authorization: `Bearer ${token}` }),
    async close() {
      await mongoose.disconnect()
      await mongo.stop()
    },
  }
}
