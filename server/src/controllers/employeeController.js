import User from '../models/User.js'
import Employee from '../models/Employee.js'
import Attendance from '../models/Attendance.js'
import Leave from '../models/Leave.js'
import {
  ApiError,
  asyncHandler,
  assertFound,
  pagination,
  pageMeta,
  escapeRegex,
  startOfDay,
} from '../utils/helpers.js'

/** Fields HR may change on an employee record. Email and password are handled separately. */
const EDITABLE_FIELDS = [
  'name',
  'phone',
  'department',
  'designation',
  'salary',
  'employmentType',
  'status',
  'manager',
  'joinDate',
  'role',
]

function scopeFilter(req) {
  const { q, department, role, status } = req.query
  const filter = {}
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }, { employeeCode: pattern }, { designation: pattern }]
  }
  if (department) filter.department = department
  if (role) filter.role = role
  if (status) filter.status = status
  return filter
}

export const listEmployees = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 8)
  const filter = scopeFilter(req)

  const [items, total] = await Promise.all([
    Employee.find(filter)
      .sort({ name: 1 })
      .skip(page.skip)
      .limit(page.limit)
      .populate('manager', 'name designation employeeCode')
      .lean(),
    Employee.countDocuments(filter),
  ])

  res.json({ success: true, data: items, meta: pageMeta(total, page) })
})

/** Lightweight list used by pickers (assign a manager, enrol a participant). */
export const employeeOptions = asyncHandler(async (req, res) => {
  const filter = { status: { $ne: 'inactive' } }
  if (req.query.role) filter.role = req.query.role
  const items = await Employee.find(filter)
    .select('name employeeCode department designation role manager')
    .sort({ name: 1 })
    .lean()
  res.json({ success: true, data: items })
})

export const createEmployee = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password = 'Welcome@123',
    phone = '',
    role = 'employee',
    department = 'General',
    designation = 'Associate',
    manager = null,
    joinDate,
    employmentType = 'full-time',
    salary = 0,
    status = 'active',
  } = req.body

  if (await User.findOne({ email: String(email).toLowerCase() })) {
    throw new ApiError(409, 'A user account with this email already exists')
  }
  if (manager) {
    const managerRecord = await Employee.findById(manager)
    assertFound(managerRecord, 'The selected manager does not exist')
  }

  const employee = await Employee.create({
    name,
    email,
    phone,
    role,
    department,
    designation,
    manager: manager || null,
    joinDate: joinDate || Date.now(),
    employmentType,
    salary,
    status,
  })

  try {
    await User.create({
      name,
      email,
      password,
      role,
      employee: employee._id,
      isActive: status !== 'inactive',
    })
  } catch (error) {
    await Employee.deleteOne({ _id: employee._id })
    throw error
  }

  const populated = await Employee.findById(employee._id).populate('manager', 'name designation')
  res.status(201).json({ success: true, message: `${name} added to StaffSync`, data: populated })
})

export const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id)
  assertFound(employee, 'Employee not found')

  const isSelf = String(req.employee?._id) === String(employee._id)

  for (const field of EDITABLE_FIELDS) {
    const value = req.body[field]
    if (value === undefined) continue
    if (field === 'manager' && value && String(value) === String(employee._id)) {
      throw new ApiError(400, 'An employee cannot report to themselves')
    }
    if (field === 'role' && isSelf && value !== 'hr') {
      throw new ApiError(400, 'You cannot remove your own HR access')
    }
    employee[field] = field === 'manager' ? value || null : value
  }

  await employee.save()

  // Keep the login account in step with the HR record.
  const user = await User.findOne({ employee: employee._id })
  if (user) {
    user.name = employee.name
    user.email = employee.email
    user.role = employee.role
    user.isActive = employee.status !== 'inactive'
    if (req.body.password) user.password = req.body.password
    await user.save()
  }

  const populated = await Employee.findById(employee._id).populate('manager', 'name designation')
  res.json({ success: true, message: 'Employee updated', data: populated })
})

/** Soft delete: keeps history intact while blocking sign-in. */
export const deactivateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id)
  assertFound(employee, 'Employee not found')
  if (String(employee._id) === String(req.employee?._id)) {
    throw new ApiError(400, 'You cannot deactivate your own account')
  }

  employee.status = 'inactive'
  await employee.save()
  await User.updateOne({ employee: employee._id }, { isActive: false })

  res.json({ success: true, message: `${employee.name} deactivated` })
})

export const teamMembers = asyncHandler(async (req, res) => {
  if (!req.employee) throw new ApiError(400, 'No employee record is linked to this account')

  const filter = { manager: req.employee._id }
  if (req.query.status) filter.status = req.query.status
  if (req.query.q) {
    const pattern = new RegExp(escapeRegex(req.query.q), 'i')
    filter.$or = [{ name: pattern }, { designation: pattern }, { employeeCode: pattern }]
  }

  const members = await Employee.find(filter)
    .select('name employeeCode email phone designation department status joinDate skills')
    .sort({ name: 1 })
    .lean()

  const today = startOfDay()
  const ids = members.map((member) => member._id)

  const [todayAttendance, pendingLeaves] = await Promise.all([
    Attendance.find({ employee: { $in: ids }, date: today }).lean(),
    Leave.aggregate([
      { $match: { employee: { $in: ids }, status: 'pending' } },
      { $group: { _id: '$employee', count: { $sum: 1 } } },
    ]),
  ])

  const attendanceByEmployee = new Map(todayAttendance.map((item) => [String(item.employee), item.status]))
  const pendingByEmployee = new Map(pendingLeaves.map((item) => [String(item._id), item.count]))

  const data = members.map((member) => ({
    ...member,
    todayStatus: attendanceByEmployee.get(String(member._id)) || 'absent',
    pendingLeaves: pendingByEmployee.get(String(member._id)) || 0,
  }))

  res.json({ success: true, data })
})
