import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { startTestApp } from './helpers.js'

let ctx

before(async () => {
  ctx = await startTestApp()
})

after(async () => {
  await ctx.close()
})

describe('Authentication', () => {
  test('health endpoint responds without a token', async () => {
    const res = await request(ctx.app).get('/api/health')
    assert.equal(res.status, 200)
    assert.equal(res.body.status, 'ok')
  })

  test('registers a new employee with a hashed password and returns a token', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({
      name: 'New Hire',
      email: 'newhire@test.com',
      password: 'Secret@123',
    })

    assert.equal(res.status, 201)
    assert.ok(res.body.token)
    assert.equal(res.body.user.role, 'employee')
    assert.equal(res.body.user.employee.name, 'New Hire')

    const stored = await ctx.models.User.findOne({ email: 'newhire@test.com' }).select('+password')
    assert.ok(stored.password.startsWith('$2'), 'password should be a bcrypt hash')
    assert.equal(await bcrypt.compare('Secret@123', stored.password), true)
  })

  test('rejects duplicate registration', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Esha Again', email: 'employee@test.com', password: 'Secret@123' })
    assert.equal(res.status, 409)
  })

  test('rejects weak passwords and invalid email with 422', async () => {
    const weak = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Weak User', email: 'weak@test.com', password: 'short' })
    assert.equal(weak.status, 422)

    const badEmail = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Bad Email', email: 'not-an-email', password: 'Secret@123' })
    assert.equal(badEmail.status, 422)
  })

  test('signs in a seeded account and returns the employee record', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'manager@test.com', password: ctx.password })

    assert.equal(res.status, 200)
    assert.equal(res.body.user.role, 'manager')
    assert.equal(res.body.user.employee.employeeCode, 'TS-0002')

    const me = await request(ctx.app).get('/api/auth/me').set(ctx.auth(res.body.token))
    assert.equal(me.status, 200)
    assert.equal(me.body.user.email, 'manager@test.com')
  })

  test('rejects a wrong password and never leaks the hash', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'employee@test.com', password: 'wrong-password' })

    assert.equal(res.status, 401)
    assert.equal(JSON.stringify(res.body).includes('$2'), false)
  })

  test('blocks protected routes without a token and with a bad token', async () => {
    const missing = await request(ctx.app).get('/api/auth/me')
    assert.equal(missing.status, 401)

    const invalid = await request(ctx.app).get('/api/auth/me').set({ Authorization: 'Bearer nonsense' })
    assert.equal(invalid.status, 401)
  })

  test('enforces role-based access control', async () => {
    const employeeOnHrRoute = await request(ctx.app)
      .get('/api/employees')
      .set(ctx.auth(ctx.tokens.employee))
    assert.equal(employeeOnHrRoute.status, 403)

    const managerOnHrRoute = await request(ctx.app)
      .get('/api/dashboard/hr')
      .set(ctx.auth(ctx.tokens.manager))
    assert.equal(managerOnHrRoute.status, 403)

    const hrOnHrRoute = await request(ctx.app)
      .get('/api/dashboard/hr')
      .set(ctx.auth(ctx.tokens.hr))
    assert.equal(hrOnHrRoute.status, 200)
  })

  test('lets an employee update personal info but not HR fields', async () => {
    const res = await request(ctx.app)
      .patch('/api/auth/profile')
      .set(ctx.auth(ctx.tokens.employee))
      .send({ name: 'Esha Nair-Rao', phone: '+91 90000 11111', department: 'Finance', salary: 999999 })

    assert.equal(res.status, 200)
    assert.equal(res.body.employee.name, 'Esha Nair-Rao')
    assert.equal(res.body.employee.phone, '+91 90000 11111')
    assert.equal(res.body.employee.department, 'Engineering', 'department is HR-controlled')
    assert.equal(res.body.employee.salary, 50000, 'salary is HR-controlled')

    await ctx.models.Employee.updateOne({ _id: ctx.ids.employee }, { name: 'Esha Nair' })
  })

  test('changes the password after verifying the current one', async () => {
    const wrong = await request(ctx.app)
      .patch('/api/auth/password')
      .set(ctx.auth(ctx.tokens.teammate))
      .send({ currentPassword: 'not-it', newPassword: 'Fresh@1234' })
    assert.equal(wrong.status, 400)

    const ok = await request(ctx.app)
      .patch('/api/auth/password')
      .set(ctx.auth(ctx.tokens.teammate))
      .send({ currentPassword: ctx.password, newPassword: 'Fresh@1234' })
    assert.equal(ok.status, 200)

    const relogin = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'teammate@test.com', password: 'Fresh@1234' })
    assert.equal(relogin.status, 200)
  })
})
