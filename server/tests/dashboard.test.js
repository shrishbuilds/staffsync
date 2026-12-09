import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { startTestApp } from './helpers.js'

let ctx

before(async () => {
  ctx = await startTestApp()

  // Give the dashboards something to aggregate.
  const { default: Attendance } = await import('../src/models/Attendance.js')
  const { default: Leave } = await import('../src/models/Leave.js')
  const { default: Training } = await import('../src/models/Training.js')

  const day = (offset) => {
    const date = new Date()
    date.setUTCHours(0, 0, 0, 0)
    date.setUTCDate(date.getUTCDate() - offset)
    return date
  }

  await Attendance.insertMany([
    { employee: ctx.ids.employee, date: day(0), status: 'present', checkIn: new Date(), workHours: 8 },
    { employee: ctx.ids.employee, date: day(1), status: 'late', workHours: 7 },
    { employee: ctx.ids.teammate, date: day(0), status: 'late', workHours: 6 },
    { employee: ctx.ids.outsider, date: day(0), status: 'absent' },
  ])

  await Leave.create({
    employee: ctx.ids.employee,
    type: 'sick',
    from: day(-2),
    to: day(-2),
    days: 1,
    reason: 'Fever and rest advised.',
    status: 'approved',
  })

  await Training.create({
    title: 'MongoDB Performance Clinic',
    startDate: day(-5),
    endDate: day(-1),
    status: 'ongoing',
    createdBy: ctx.people.hr.user._id,
    participants: [{ employee: ctx.ids.employee, status: 'enrolled', progress: 40 }],
  })
})

after(async () => {
  await ctx.close()
})

describe('Dashboards', () => {
  test('employee dashboard reports attendance, leaves and trainings', async () => {
    const res = await request(ctx.app).get('/api/dashboard/employee').set(ctx.auth(ctx.tokens.employee))

    assert.equal(res.status, 200)
    const data = res.body.data
    assert.equal(data.attendance.present, 1)
    assert.equal(data.attendance.late, 1)
    assert.equal(data.attendance.rate, 100)
    assert.equal(data.leaves.approvedDaysThisYear, 1)
    assert.equal(data.trainings[0].title, 'MongoDB Performance Clinic')
    assert.equal(typeof data.unreadNotifications, 'number')
  })

  test('manager dashboard scopes everything to direct reports', async () => {
    const res = await request(ctx.app).get('/api/dashboard/manager').set(ctx.auth(ctx.tokens.manager))

    assert.equal(res.status, 200)
    const data = res.body.data
    assert.equal(data.teamSize, 2)
    assert.equal(data.attendanceToday.present, 1)
    assert.equal(data.attendanceToday.late, 1)
    assert.equal(data.performance.length, 2)
    assert.ok(data.performance.every((row) => row.rate >= 0 && row.rate <= 100))
  })

  test('HR dashboard aggregates headcount and today attendance', async () => {
    const res = await request(ctx.app).get('/api/dashboard/hr').set(ctx.auth(ctx.tokens.hr))

    assert.equal(res.status, 200)
    const data = res.body.data
    assert.ok(data.headcount.total >= 5)
    assert.ok(data.headcount.byDepartment.some((row) => row.department === 'Engineering'))
    assert.equal(data.headcountTrend.length, 6)
    assert.ok(data.attendanceToday.rate >= 0 && data.attendanceToday.rate <= 100)
  })

  test('HR reports return trends, departments and training completion', async () => {
    const res = await request(ctx.app).get('/api/dashboard/reports').set(ctx.auth(ctx.tokens.hr))

    assert.equal(res.status, 200)
    const data = res.body.data
    assert.equal(data.attendanceTrend.length, 6)
    assert.ok(data.departments.length >= 2)
    assert.ok(data.departments.every((row) => typeof row.attendanceRate === 'number'))
    assert.ok(data.trainingCompletion.some((row) => row.title === 'MongoDB Performance Clinic'))
    assert.ok(Array.isArray(data.topPerformers))
  })

  test('employees cannot reach HR dashboards or reports', async () => {
    const dashboard = await request(ctx.app).get('/api/dashboard/hr').set(ctx.auth(ctx.tokens.employee))
    assert.equal(dashboard.status, 403)

    const reports = await request(ctx.app).get('/api/dashboard/reports').set(ctx.auth(ctx.tokens.employee))
    assert.equal(reports.status, 403)
  })
})
