import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { startTestApp } from './helpers.js'

let ctx
let leaveId

const future = (days) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

before(async () => {
  ctx = await startTestApp()
})

after(async () => {
  await ctx.close()
})

describe('Leave management', () => {
  test('employee applies for leave and days are computed', async () => {
    const res = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.employee))
      .send({ type: 'casual', from: future(10), to: future(12), reason: 'Family function at home.' })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.status, 'pending')
    assert.equal(res.body.data.days, 3)
    leaveId = res.body.data._id
  })

  test('overlapping requests are rejected', async () => {
    const res = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.employee))
      .send({ type: 'sick', from: future(11), to: future(11), reason: 'Overlaps the earlier request.' })

    assert.equal(res.status, 409)
  })

  test('end date before start date is rejected', async () => {
    const res = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.employee))
      .send({ type: 'casual', from: future(30), to: future(25), reason: 'Impossible dates.' })

    assert.equal(res.status, 422)
  })

  test('the manager is notified of a new request', async () => {
    const res = await request(ctx.app).get('/api/notifications').set(ctx.auth(ctx.tokens.manager))
    assert.equal(res.status, 200)
    assert.ok(res.body.data.some((item) => item.type === 'leave' && item.title === 'New leave request'))
  })

  test('manager sees the request in the team queue', async () => {
    const res = await request(ctx.app).get('/api/leaves/team?status=pending').set(ctx.auth(ctx.tokens.manager))
    assert.equal(res.status, 200)
    assert.ok(res.body.pending >= 1)
    assert.ok(res.body.data.some((row) => String(row._id) === String(leaveId)))
  })

  test('employee cannot approve a request', async () => {
    const res = await request(ctx.app)
      .patch(`/api/leaves/${leaveId}/review`)
      .set(ctx.auth(ctx.tokens.employee))
      .send({ status: 'approved' })

    assert.equal(res.status, 403)
  })

  test('manager cannot review an employee outside their team', async () => {
    const created = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.outsider))
      .send({ type: 'sick', from: future(40), to: future(40), reason: 'Medical check-up.' })
    assert.equal(created.status, 201)

    const res = await request(ctx.app)
      .patch(`/api/leaves/${created.body.data._id}/review`)
      .set(ctx.auth(ctx.tokens.manager))
      .send({ status: 'approved' })

    assert.equal(res.status, 403)
  })

  test('manager approves the request and the employee is notified', async () => {
    const res = await request(ctx.app)
      .patch(`/api/leaves/${leaveId}/review`)
      .set(ctx.auth(ctx.tokens.manager))
      .send({ status: 'approved', decisionNote: 'Enjoy the function.' })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.status, 'approved')
    assert.equal(res.body.data.reviewerName, 'Manav Shah')

    const employeeInbox = await request(ctx.app).get('/api/notifications').set(ctx.auth(ctx.tokens.employee))
    assert.ok(employeeInbox.body.data.some((item) => item.title === 'Leave approved'))

    const again = await request(ctx.app)
      .patch(`/api/leaves/${leaveId}/review`)
      .set(ctx.auth(ctx.tokens.manager))
      .send({ status: 'rejected' })
    assert.equal(again.status, 409)
  })

  test('employee cannot review their own request', async () => {
    const created = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.hr))
      .send({ type: 'earned', from: future(50), to: future(50), reason: 'Personal day off.' })
    assert.equal(created.status, 201)

    const res = await request(ctx.app)
      .patch(`/api/leaves/${created.body.data._id}/review`)
      .set(ctx.auth(ctx.tokens.hr))
      .send({ status: 'approved' })
    assert.equal(res.status, 400)
  })

  test('only pending requests can be cancelled, and only by their owner', async () => {
    const created = await request(ctx.app)
      .post('/api/leaves')
      .set(ctx.auth(ctx.tokens.teammate))
      .send({ type: 'unpaid', from: future(60), to: future(61), reason: 'Personal errand.' })
    assert.equal(created.status, 201)

    const otherPerson = await request(ctx.app)
      .patch(`/api/leaves/${created.body.data._id}/cancel`)
      .set(ctx.auth(ctx.tokens.employee))
    assert.equal(otherPerson.status, 403)

    const cancelled = await request(ctx.app)
      .patch(`/api/leaves/${created.body.data._id}/cancel`)
      .set(ctx.auth(ctx.tokens.teammate))
    assert.equal(cancelled.status, 200)
    assert.equal(cancelled.body.data.status, 'cancelled')

    const approved = await request(ctx.app)
      .patch(`/api/leaves/${leaveId}/cancel`)
      .set(ctx.auth(ctx.tokens.employee))
    assert.equal(approved.status, 409)
  })

  test('HR sees every request with status counts', async () => {
    const res = await request(ctx.app).get('/api/leaves').set(ctx.auth(ctx.tokens.hr))
    assert.equal(res.status, 200)
    assert.ok(res.body.meta.total >= 4)
    assert.ok(res.body.summary.approved >= 1)
  })

  test('my leaves summary counts approved days this year', async () => {
    const res = await request(ctx.app).get('/api/leaves/me').set(ctx.auth(ctx.tokens.employee))
    assert.equal(res.status, 200)
    assert.equal(res.body.summary.approved, 1)
    assert.equal(res.body.summary.approvedDaysThisYear, 3)
  })
})
