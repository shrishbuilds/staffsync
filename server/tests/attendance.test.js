import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { startTestApp } from './helpers.js'

let ctx

before(async () => {
  ctx = await startTestApp()
})

after(async () => {
  await ctx.close()
})

describe('Attendance management', () => {
  test('employee checks in once and is marked present or late', async () => {
    const res = await request(ctx.app).post('/api/attendance/check-in').set(ctx.auth(ctx.tokens.employee))

    assert.equal(res.status, 201)
    assert.ok(['present', 'late'].includes(res.body.data.status))
    assert.ok(res.body.data.checkIn)

    const again = await request(ctx.app).post('/api/attendance/check-in').set(ctx.auth(ctx.tokens.employee))
    assert.equal(again.status, 409)
  })

  test('employee cannot check out before checking in', async () => {
    const res = await request(ctx.app).post('/api/attendance/check-out').set(ctx.auth(ctx.tokens.outsider))
    assert.equal(res.status, 400)
  })

  test('check out records hours once', async () => {
    const res = await request(ctx.app).post('/api/attendance/check-out').set(ctx.auth(ctx.tokens.employee))
    assert.equal(res.status, 200)
    assert.equal(typeof res.body.data.workHours, 'number')
    assert.ok(res.body.data.checkOut)

    const again = await request(ctx.app).post('/api/attendance/check-out').set(ctx.auth(ctx.tokens.employee))
    assert.equal(again.status, 409)
  })

  test('my attendance returns the month with a summary', async () => {
    const res = await request(ctx.app).get('/api/attendance/me').set(ctx.auth(ctx.tokens.employee))

    assert.equal(res.status, 200)
    assert.equal(res.body.data.length, 1)
    assert.equal(res.body.summary.present + res.body.summary.late, 1)
    assert.equal(res.body.meta, undefined, 'a month needs no pagination')

    const otherMonth = await request(ctx.app)
      .get('/api/attendance/me?month=1&year=2020')
      .set(ctx.auth(ctx.tokens.employee))
    assert.equal(otherMonth.status, 200)
    assert.equal(otherMonth.body.data.length, 0)
  })

  test('employees cannot mark attendance for other people', async () => {
    const res = await request(ctx.app)
      .post('/api/attendance')
      .set(ctx.auth(ctx.tokens.employee))
      .send({ employee: ctx.ids.employee, status: 'present' })

    assert.equal(res.status, 403)
  })

  test('HR marks a day for an employee without duplicating the record', async () => {
    const first = await request(ctx.app)
      .post('/api/attendance')
      .set(ctx.auth(ctx.tokens.hr))
      .send({ employee: ctx.ids.outsider, status: 'absent', date: '2026-02-02', note: 'No show' })
    assert.equal(first.status, 201)

    const second = await request(ctx.app)
      .post('/api/attendance')
      .set(ctx.auth(ctx.tokens.hr))
      .send({ employee: ctx.ids.outsider, status: 'half-day', date: '2026-02-02' })
    assert.equal(second.status, 201)
    assert.equal(second.body.data.status, 'half-day')

    const count = await ctx.models.Attendance.countDocuments({
      employee: ctx.ids.outsider,
      date: new Date('2026-02-02T00:00:00.000Z'),
    })
    assert.equal(count, 1, 'one record per employee per day')
  })

  test('HR list supports filtering and pagination', async () => {
    const res = await request(ctx.app)
      .get('/api/attendance?status=absent&limit=5')
      .set(ctx.auth(ctx.tokens.hr))

    assert.equal(res.status, 200)
    assert.ok(res.body.meta.pages >= 1)
    assert.ok(res.body.data.every((row) => row.status === 'absent'))
  })

  test('manager sees today for the team only', async () => {
    const res = await request(ctx.app).get('/api/attendance/team').set(ctx.auth(ctx.tokens.manager))

    assert.equal(res.status, 200)
    const ids = res.body.data.map((row) => String(row.employee._id))
    assert.deepEqual(ids.sort(), [ctx.ids.employee, ctx.ids.teammate].sort())
    const ownRow = res.body.data.find((row) => String(row.employee._id) === ctx.ids.employee)
    assert.ok(['present', 'late'].includes(ownRow.todayStatus))
  })

  test('rejects invalid manual attendance payloads', async () => {
    const res = await request(ctx.app)
      .post('/api/attendance')
      .set(ctx.auth(ctx.tokens.hr))
      .send({ employee: 'not-an-id', status: 'sleeping' })

    assert.equal(res.status, 422)
    assert.ok(Array.isArray(res.body.errors))
  })
})
