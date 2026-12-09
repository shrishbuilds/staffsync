import Training from '../models/Training.js'
import Employee from '../models/Employee.js'
import User from '../models/User.js'
import { ApiError, asyncHandler, assertFound, pagination, pageMeta, escapeRegex } from '../utils/helpers.js'
import { notifyUser } from '../utils/notify.js'

const decorate = (training, employeeId) => {
  const participants = training.participants || []
  const active = participants.filter((item) => item.status !== 'withdrawn')
  return {
    ...training,
    enrolledCount: active.length,
    seatsLeft: Math.max(0, (training.capacity || 0) - active.length),
    isEnrolled: participants.some(
      (item) => String(item.employee?._id || item.employee) === String(employeeId) && item.status !== 'withdrawn',
    ),
    completionRate: active.length
      ? Math.round((active.filter((item) => item.status === 'completed').length / active.length) * 100)
      : 0,
  }
}

export const listTrainings = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 9)
  const filter = {}
  if (req.query.status) filter.status = req.query.status
  if (req.query.mode) filter.mode = req.query.mode
  if (req.query.mine === 'true' && req.employee) {
    filter['participants.employee'] = req.employee._id
  }
  if (req.query.q) {
    const pattern = new RegExp(escapeRegex(req.query.q), 'i')
    filter.$or = [{ title: pattern }, { trainer: pattern }, { category: pattern }]
  }

  const [items, total] = await Promise.all([
    Training.find(filter)
      .populate('participants.employee', 'name employeeCode department')
      .sort({ startDate: 1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean({ virtuals: false }),
    Training.countDocuments(filter),
  ])

  res.json({
    success: true,
    data: items.map((item) => decorate(item, req.employee?._id)),
    meta: pageMeta(total, page),
  })
})

export const getTraining = asyncHandler(async (req, res) => {
  const training = await Training.findById(req.params.id).populate(
    'participants.employee',
    'name employeeCode department designation',
  )
  assertFound(training, 'Training programme not found')
  res.json({ success: true, data: decorate(training.toObject(), req.employee?._id) })
})

export const createTraining = asyncHandler(async (req, res) => {
  const { title, description = '', category, trainer = '', mode = 'online', startDate, endDate, capacity = 25 } = req.body
  if (new Date(endDate) < new Date(startDate)) {
    throw new ApiError(422, 'End date cannot be before the start date')
  }

  const training = await Training.create({
    title,
    description,
    category,
    trainer,
    mode,
    startDate,
    endDate,
    capacity,
    createdBy: req.user._id,
    status: new Date(startDate) <= new Date() ? 'ongoing' : 'planned',
  })

  res.status(201).json({ success: true, message: 'Training programme created', data: decorate(training.toObject()) })
})

export const updateTraining = asyncHandler(async (req, res) => {
  const training = await Training.findById(req.params.id)
  assertFound(training, 'Training programme not found')

  if (req.user.role !== 'hr' && String(training.createdBy) !== String(req.user._id)) {
    throw new ApiError(403, 'Only the organiser or HR can edit this programme')
  }

  for (const key of ['title', 'description', 'category', 'trainer', 'mode', 'startDate', 'endDate', 'capacity', 'status']) {
    if (req.body[key] !== undefined) training[key] = req.body[key]
  }
  await training.save()

  res.json({ success: true, message: 'Training programme updated', data: decorate(training.toObject()) })
})

export const deleteTraining = asyncHandler(async (req, res) => {
  const training = await Training.findById(req.params.id)
  assertFound(training, 'Training programme not found')
  await training.deleteOne()
  res.json({ success: true, message: 'Training programme removed' })
})

export const enrolInTraining = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const training = await Training.findById(req.params.id)
  assertFound(training, 'Training programme not found')

  if (['completed', 'cancelled'].includes(training.status)) {
    throw new ApiError(409, `This programme is ${training.status} and cannot be joined`)
  }

  const existing = training.participants.find(
    (item) => String(item.employee) === String(req.employee._id),
  )
  if (existing && existing.status !== 'withdrawn') {
    throw new ApiError(409, 'You are already enrolled in this programme')
  }

  const activeCount = training.participants.filter((item) => item.status !== 'withdrawn').length
  if (activeCount >= training.capacity) throw new ApiError(409, 'This programme is full')

  if (existing) {
    existing.status = 'enrolled'
    existing.enrolledAt = new Date()
    existing.progress = 0
  } else {
    training.participants.push({ employee: req.employee._id, status: 'enrolled' })
  }
  await training.save()

  await notifyUser(req.user._id, {
    title: 'Enrolled in training',
    message: `You are enrolled in "${training.title}" starting ${new Date(training.startDate).toDateString()}`,
    type: 'training',
    link: '/trainings',
  })

  res.status(201).json({ success: true, message: 'Enrolled successfully', data: decorate(training.toObject(), req.employee._id) })
})

export const withdrawFromTraining = asyncHandler(async (req, res) => {
  const training = await Training.findById(req.params.id)
  assertFound(training, 'Training programme not found')

  const participant = training.participants.find(
    (item) => String(item.employee) === String(req.employee?._id),
  )
  if (!participant || participant.status === 'withdrawn') {
    throw new ApiError(400, 'You are not enrolled in this programme')
  }
  participant.status = 'withdrawn'
  await training.save()

  res.json({ success: true, message: 'You have withdrawn from this programme', data: decorate(training.toObject(), req.employee?._id) })
})

/** Manager/HR: record progress, completion and scores for a participant. */
export const updateParticipant = asyncHandler(async (req, res) => {
  const training = await Training.findById(req.params.id)
  assertFound(training, 'Training programme not found')

  if (req.user.role === 'manager' && String(training.createdBy) !== String(req.user._id)) {
    const employee = await Employee.findById(req.params.employeeId).select('manager').lean()
    if (!employee || String(employee.manager) !== String(req.employee?._id)) {
      throw new ApiError(403, 'You can only update participants on your own programmes or in your team')
    }
  }

  const participant = training.participants.find(
    (item) => String(item.employee) === String(req.params.employeeId),
  )
  assertFound(participant, 'Participant not found on this programme')

  const { progress, status, score } = req.body
  if (progress !== undefined) participant.progress = progress
  if (status) participant.status = status
  if (score !== undefined) participant.score = score === null || score === '' ? null : score
  if (participant.progress === 100 && participant.status === 'enrolled') {
    participant.status = 'completed'
  }

  await training.save()
  res.json({ success: true, message: 'Participant updated', data: decorate(training.toObject()) })
})
