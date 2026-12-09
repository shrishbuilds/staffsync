import Attendance from '../models/Attendance.js'
import Employee from '../models/Employee.js'
import {
  ApiError,
  asyncHandler,
  assertFound,
  pagination,
  pageMeta,
  startOfDay,
} from '../utils/helpers.js'

const OFFICE_START = (process.env.OFFICE_START || '09:30').split(':').map(Number)

function isLate(date) {
  const [hours, minutes] = OFFICE_START
  return date.getHours() > hours || (date.getHours() === hours && date.getMinutes() > minutes)
}

function rangeFilter(from, to) {
  const filter = {}
  if (from || to) {
    filter.date = {}
    if (from) filter.date.$gte = startOfDay(from)
    if (to) filter.date.$lte = startOfDay(to)
  }
  return filter
}

export const checkIn = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const date = startOfDay()
  const existing = await Attendance.findOne({ employee: req.employee._id, date })
  if (existing?.checkIn) throw new ApiError(409, 'You have already checked in today')

  const now = new Date()
  const record = existing || new Attendance({ employee: req.employee._id, date })
  record.checkIn = now
  record.checkOut = null
  record.status = isLate(now) ? 'late' : 'present'
  record.markedBy = req.user._id
  record.recalculate()
  await record.save()

  res.status(existing ? 200 : 201).json({
    success: true,
    message: 'Checked in',
    data: record,
  })
})

export const checkOut = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const date = startOfDay()
  const record = await Attendance.findOne({ employee: req.employee._id, date })
  if (!record?.checkIn) throw new ApiError(400, 'Check in before checking out')
  if (record.checkOut) throw new ApiError(409, 'You have already checked out today')

  record.checkOut = new Date()
  record.recalculate()
  await record.save()

  res.json({ success: true, message: 'Checked out', data: record })
})

export const todayStatus = asyncHandler(async (req, res) => {
  if (!req.employee) return res.json({ success: true, data: null })
  const record = await Attendance.findOne({
    employee: req.employee._id,
    date: startOfDay(),
  }).lean()
  res.json({ success: true, data: record })
})

/** One month of rows for the signed-in employee (31 rows at most, so no paging). */
export const myAttendance = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')

  const now = new Date()
  const year = Number(req.query.year) || now.getFullYear()
  const month = (Number(req.query.month) || now.getMonth() + 1) - 1
  const filter = {
    employee: req.employee._id,
    date: {
      $gte: new Date(Date.UTC(year, month, 1)),
      $lte: new Date(Date.UTC(year, month + 1, 0, 23, 59, 59)),
    },
  }

  const [items, grouped] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).lean(),
    Attendance.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          hours: { $sum: '$workHours' },
        },
      },
    ]),
  ])

  const summary = { present: 0, late: 0, absent: 0, halfDay: 0, leave: 0, workHours: 0 }
  for (const { _id, count, hours } of grouped) {
    if (_id === 'half-day') summary.halfDay = count
    else summary[_id] = count
    summary.workHours += hours || 0
  }
  summary.workHours = Math.round(summary.workHours * 100) / 100

  res.json({ success: true, data: items, summary })
})

export const teamAttendance = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')
  const team = await Employee.find({ manager: req.employee._id }).select('name employeeCode designation department').lean()
  const ids = team.map((member) => member._id)

  const filter = { employee: { $in: ids }, ...rangeFilter(req.query.from, req.query.to) }
  if (!req.query.from && !req.query.to) filter.date = startOfDay()

  const records = await Attendance.find(filter).populate('employee', 'name employeeCode designation department').sort({ date: -1 }).lean()

  const byEmployee = new Map()
  for (const record of records) {
    const key = String(record.employee?._id)
    if (!byEmployee.has(key)) byEmployee.set(key, [])
    byEmployee.get(key).push(record)
  }

  const data = team.map((member) => ({
    employee: member,
    records: byEmployee.get(String(member._id)) || [],
    todayStatus: (byEmployee.get(String(member._id)) || []).find(
      (record) => startOfDay(record.date).getTime() === startOfDay().getTime(),
    )?.status || 'absent',
  }))

  res.json({ success: true, data })
})

/** HR: every attendance record with filters and pagination. */
export const listAttendance = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 15)
  const filter = { ...rangeFilter(req.query.from, req.query.to) }
  if (req.query.status) filter.status = req.query.status
  if (req.query.employee) filter.employee = req.query.employee
  if (req.query.department) {
    const staff = await Employee.find({ department: req.query.department }).select('_id').lean()
    filter.employee = { $in: staff.map((item) => item._id) }
  }

  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate('employee', 'name employeeCode designation department')
      .sort({ date: -1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean(),
    Attendance.countDocuments(filter),
  ])

  res.json({ success: true, data: items, meta: pageMeta(total, page) })
})

/** HR: add or correct a day on someone's behalf. */
export const markAttendance = asyncHandler(async (req, res) => {
  const { employee, date, status = 'present', checkIn, checkOut, note = '' } = req.body
  assertFound(await Employee.findById(employee), 'Employee not found')

  const day = startOfDay(date || new Date())
  const record = (await Attendance.findOne({ employee, date: day })) ||
    new Attendance({ employee, date: day })

  record.status = status
  record.checkIn = checkIn ? new Date(checkIn) : null
  record.checkOut = checkOut ? new Date(checkOut) : null
  record.note = note
  record.markedBy = req.user._id
  record.recalculate()
  await record.save()

  const populated = await Attendance.findById(record._id).populate(
    'employee',
    'name employeeCode designation department',
  )
  res.status(201).json({ success: true, message: 'Attendance saved', data: populated })
})

export const updateAttendance = asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id)
  assertFound(record, 'Attendance record not found')

  const { status, checkIn, checkOut, note } = req.body
  if (status) record.status = status
  if (checkIn !== undefined) record.checkIn = checkIn ? new Date(checkIn) : null
  if (checkOut !== undefined) record.checkOut = checkOut ? new Date(checkOut) : null
  if (note !== undefined) record.note = note
  record.markedBy = req.user._id
  record.recalculate()
  await record.save()

  const populated = await Attendance.findById(record._id).populate(
    'employee',
    'name employeeCode designation department',
  )
  res.json({ success: true, message: 'Attendance updated', data: populated })
})
