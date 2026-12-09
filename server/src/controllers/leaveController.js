import Leave from '../models/Leave.js'
import Employee from '../models/Employee.js'
import User from '../models/User.js'
import {
  ApiError,
  asyncHandler,
  assertFound,
  daysBetween,
  pagination,
  pageMeta,
  startOfDay,
} from '../utils/helpers.js'
import { notifyUser, notifyMany, hrUserIds } from '../utils/notify.js'

export const applyLeave = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')

  const { type, from, to, reason } = req.body
  const fromDate = startOfDay(from)
  const toDate = startOfDay(to)
  if (toDate < fromDate) throw new ApiError(422, 'End date cannot be before the start date')

  const overlapping = await Leave.findOne({
    employee: req.employee._id,
    status: { $in: ['pending', 'approved'] },
    from: { $lte: toDate },
    to: { $gte: fromDate },
  })
  if (overlapping) {
    throw new ApiError(409, 'You already have a pending or approved leave covering those dates')
  }

  const leave = await Leave.create({
    employee: req.employee._id,
    type,
    from: fromDate,
    to: toDate,
    days: daysBetween(fromDate, toDate),
    reason,
  })

  const payload = {
    title: 'New leave request',
    message: `${req.employee.name} (${req.employee.employeeCode}) requested ${leave.days} day(s) of ${leave.type} leave`,
    type: 'leave',
    link: '/leaves/team',
  }

  if (req.employee.manager) {
    const managerUser = await User.findOne({ employee: req.employee.manager }).select('_id').lean()
    await notifyUser(managerUser?._id, payload)
  } else {
    await notifyMany(await hrUserIds(), payload)
  }

  const populated = await Leave.findById(leave._id).populate('employee', 'name employeeCode department')
  res.status(201).json({ success: true, message: 'Leave request submitted', data: populated })
})

export const myLeaves = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const page = pagination(req.query, 10)
  const filter = { employee: req.employee._id }
  if (req.query.status) filter.status = req.query.status

  const yearStart = new Date(new Date().getFullYear(), 0, 1)
  const [items, total, counts, byType] = await Promise.all([
    Leave.find(filter).sort({ from: -1 }).skip(page.skip).limit(page.limit).lean(),
    Leave.countDocuments(filter),
    Leave.aggregate([
      { $match: { employee: req.employee._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Leave.aggregate([
      { $match: { employee: req.employee._id, status: 'approved', from: { $gte: yearStart } } },
      { $group: { _id: '$type', days: { $sum: '$days' } } },
    ]),
  ])

  const statusCounts = counts.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {})
  const used = byType.reduce((acc, item) => ({ ...acc, [item._id]: item.days }), {})

  res.json({
    success: true,
    data: items,
    summary: {
      pending: statusCounts.pending || 0,
      approved: statusCounts.approved || 0,
      rejected: statusCounts.rejected || 0,
      cancelled: statusCounts.cancelled || 0,
      approvedDaysThisYear: Object.values(used).reduce((sum, value) => sum + value, 0),
      byType: used,
    },
    meta: pageMeta(total, page),
  })
})

/** Manager: requests raised by direct reports. */
export const teamLeaves = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const team = await Employee.find({ manager: req.employee._id }).select('_id').lean()

  const page = pagination(req.query, 10)
  const filter = { employee: { $in: team.map((member) => member._id) } }
  if (req.query.status) filter.status = req.query.status

  const [items, total, pending] = await Promise.all([
    Leave.find(filter)
      .populate('employee', 'name employeeCode designation department')
      .sort({ status: 1, from: 1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean(),
    Leave.countDocuments(filter),
    Leave.countDocuments({ ...filter, status: 'pending' }),
  ])

  res.json({ success: true, data: items, pending, meta: pageMeta(total, page) })
})

export const allLeaves = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 12)
  const filter = {}
  if (req.query.status) filter.status = req.query.status
  if (req.query.type) filter.type = req.query.type
  if (req.query.department) {
    const staff = await Employee.find({ department: req.query.department }).select('_id').lean()
    filter.employee = { $in: staff.map((item) => item._id) }
  }

  const [items, total, counts] = await Promise.all([
    Leave.find(filter)
      .populate('employee', 'name employeeCode designation department')
      .sort({ createdAt: -1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean(),
    Leave.countDocuments(filter),
    Leave.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])

  const statusCounts = counts.reduce((acc, item) => ({ ...acc, [item._id]: item.count }), {})
  res.json({ success: true, data: items, summary: statusCounts, meta: pageMeta(total, page) })
})

export const reviewLeave = asyncHandler(async (req, res) => {
  const { status, decisionNote = '' } = req.body
  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(422, 'Decision must be approved or rejected')
  }

  const leave = await Leave.findById(req.params.id).populate('employee', 'name employeeCode manager')
  assertFound(leave, 'Leave request not found')

  if (leave.status !== 'pending') throw new ApiError(409, `This request was already ${leave.status}`)
  if (String(leave.employee._id) === String(req.employee?._id)) {
    throw new ApiError(400, 'You cannot review your own leave request')
  }

  if (req.user.role === 'manager') {
    if (String(leave.employee.manager) !== String(req.employee?._id)) {
      throw new ApiError(403, 'You can only review requests from your direct reports')
    }
  } else if (req.user.role !== 'hr') {
    throw new ApiError(403, 'Only managers and HR can review leave requests')
  }

  leave.status = status
  leave.decisionNote = decisionNote
  leave.reviewer = req.user._id
  leave.reviewerName = req.user.name
  leave.decidedAt = new Date()
  await leave.save()

  const employeeUser = await User.findOne({ employee: leave.employee._id }).select('_id').lean()
  await notifyUser(employeeUser?._id, {
    title: `Leave ${status}`,
    message: `Your ${leave.type} leave (${leave.days} day(s)) was ${status} by ${req.user.name}`,
    type: 'leave',
    link: '/leaves',
  })

  const populated = await Leave.findById(leave._id).populate(
    'employee',
    'name employeeCode designation department',
  )
  res.json({ success: true, message: `Leave ${status}`, data: populated })
})

export const cancelLeave = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id)
  assertFound(leave, 'Leave request not found')

  if (String(leave.employee) !== String(req.employee?._id)) {
    throw new ApiError(403, 'You can only cancel your own leave requests')
  }
  if (leave.status !== 'pending') {
    throw new ApiError(409, 'Only pending requests can be cancelled')
  }

  leave.status = 'cancelled'
  await leave.save()
  res.json({ success: true, message: 'Leave request cancelled', data: leave })
})
