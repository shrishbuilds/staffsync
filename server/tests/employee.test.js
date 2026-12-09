import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { startTestApp } from './helpers.js'

let ctx
let createdId

before(async () => {
  ctx = await startTestApp()
})

after(async () => {
  await ctx.close()
})

describe('Employee management', () => {
  test('HR creates an employee with an account and generated code', async () => {
    const res = await request(ctx.app)
      .post('/api/employees')
      .set(ctx.auth(ctx.tokens.hr))
      .send({
        name: 'Nikhil Menon',
        email: 'nikhil@test.com',
        password: 'Welcome@123',
        role: 'employee',
        department: 'Product',
        designation: 'Product Analyst',
        manager: ctx.ids.manager,
        salary: 61000,
      })

    assert.equal(res.status, 201)
    assert.match(res.body.data.employeeCode, /^SS-\d{4}$/)
    assert.equal(res.body.data.manager.name, 'Manav Shah')
    createdId = res.body.data._id

    const login = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nikhil@test.com', password: 'Welcome@123' })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.role, 'employee')
  })

  test('duplicate emails are rejected', async () => {
    const res = await request(ctx.app)
      .post('/api/employees')
      .set(ctx.auth(ctx.tokens.hr))
      .send({ name: 'Copy Cat', email: 'nikhil@test.com' })

    assert.equal(res.status, 409)
  })

  test('HR lists employees with search and pagination', async () => {
    const res = await request(ctx.app).get('/api/employees?q=nikhil&limit=5').set(ctx.auth(ctx.tokens.hr))

    assert.equal(res.status, 200)
    assert.equal(res.body.meta.total, 1)
    assert.equal(res.body.data[0].name, 'Nikhil Menon')
  })

  test('non-HR roles cannot list or create employees', async () => {
    const list = await request(ctx.app).get('/api/employees').set(ctx.auth(ctx.tokens.manager))
    assert.equal(list.status, 403)

    const create = await request(ctx.app)
      .post('/api/employees')
      .set(ctx.auth(ctx.tokens.manager))
      .send({ name: 'Ghost', email: 'ghost@test.com' })
    assert.equal(create.status, 403)
  })

  test('HR updates role and salary, and the account follows', async () => {
    const res = await request(ctx.app)
      .patch(`/api/employees/${createdId}`)
      .set(ctx.auth(ctx.tokens.hr))
      .send({ designation: 'Product Manager', salary: 85000, role: 'manager' })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.designation, 'Product Manager')
    assert.equal(res.body.data.salary, 85000)

    const user = await ctx.models.User.findOne({ email: 'nikhil@test.com' })
    assert.equal(user.role, 'manager')
  })

  test('HR cannot remove their own HR access', async () => {
    const res = await request(ctx.app)
      .patch(`/api/employees/${ctx.ids.hr}`)
      .set(ctx.auth(ctx.tokens.hr))
      .send({ role: 'employee' })

    assert.equal(res.status, 400)
  })

  test('manager reads team members with today status and leave counts', async () => {
    const res = await request(ctx.app).get('/api/employees/team').set(ctx.auth(ctx.tokens.manager))

    assert.equal(res.status, 200)
    const names = res.body.data.map((row) => row.name).sort()
    assert.deepEqual(names, ['Esha Nair', 'Nikhil Menon', 'Tarun Bose'].sort())
    assert.ok(res.body.data.every((row) => typeof row.todayStatus === 'string'))
    assert.ok(res.body.data.every((row) => typeof row.pendingLeaves === 'number'))
  })

  test('HR can rename another employee', async () => {
    const res = await request(ctx.app)
      .patch(`/api/employees/${createdId}`)
      .set(ctx.auth(ctx.tokens.hr))
      .send({ name: 'Nikhil Menon-Rao' })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.name, 'Nikhil Menon-Rao')

    const user = await ctx.models.User.findOne({ email: 'nikhil@test.com' })
    assert.equal(user.name, 'Nikhil Menon-Rao')
  })

  test('deactivating an employee blocks sign-in', async () => {
    const res = await request(ctx.app)
      .delete(`/api/employees/${createdId}`)
      .set(ctx.auth(ctx.tokens.hr))
    assert.equal(res.status, 200)

    const login = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nikhil@test.com', password: 'Welcome@123' })
    assert.equal(login.status, 403)
  })

  test('HR cannot deactivate their own account', async () => {
    const res = await request(ctx.app)
      .delete(`/api/employees/${ctx.ids.hr}`)
      .set(ctx.auth(ctx.tokens.hr))
    assert.equal(res.status, 400)
  })
})
