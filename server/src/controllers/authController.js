import User from '../models/User.js'
import Employee from '../models/Employee.js'
import { signToken } from '../middleware/auth.js'
import { ApiError, asyncHandler, assertFound } from '../utils/helpers.js'

const authPayload = (user) => ({
  token: signToken(user),
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    employee: user.employee || null,
  },
})

/** Self-registration always creates an employee-level account. */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone = '', department, designation } = req.body

  const existing = await User.findOne({ email: String(email).toLowerCase() })
  if (existing) throw new ApiError(409, 'An account with this email already exists')

  const employee = await Employee.create({
    name,
    email,
    phone,
    role: 'employee',
    department: department || 'General',
    designation: designation || 'Associate',
  })

  let user
  try {
    user = await User.create({
      name,
      email,
      password,
      role: 'employee',
      employee: employee._id,
    })
  } catch (error) {
    await Employee.deleteOne({ _id: employee._id })
    throw error
  }

  user.employee = employee
  res.status(201).json({ success: true, ...authPayload(user) })
})

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const user = await User.findOne({ email: String(email).toLowerCase() })
    .select('+password')
    .populate('employee')

  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Invalid email or password')
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated. Contact HR.')

  user.lastLoginAt = new Date()
  await user.save({ validateBeforeSave: false })

  res.json({ success: true, ...authPayload(user) })
})

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: 'employee',
    populate: { path: 'manager', select: 'name designation employeeCode' },
  })
  assertFound(user, 'Account not found')
  res.json({ success: true, user })
})

/** Personal details the employee owns; HR-controlled fields are not accepted here. */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, dateOfBirth, gender, address, emergencyContact, skills } = req.body
  const employee = await Employee.findById(req.employee?._id)
  assertFound(employee, 'Employee record not found')

  if (name) {
    employee.name = name
    req.user.name = name
    await req.user.save({ validateBeforeSave: false })
  }
  if (phone !== undefined) employee.phone = phone
  if (dateOfBirth !== undefined) employee.dateOfBirth = dateOfBirth || undefined
  if (gender) employee.gender = gender
  if (address) employee.address = { ...employee.address.toObject?.() ?? employee.address, ...address }
  if (emergencyContact) {
    employee.emergencyContact = {
      ...(employee.emergencyContact?.toObject?.() ?? employee.emergencyContact ?? {}),
      ...emergencyContact,
    }
  }
  if (Array.isArray(skills)) employee.skills = skills

  await employee.save()
  res.json({ success: true, message: 'Profile updated', employee })
})

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body
  const user = await User.findById(req.user._id).select('+password')
  assertFound(user, 'Account not found')

  if (!(await user.matchPassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect')
  }
  user.password = newPassword
  await user.save()

  res.json({ success: true, message: 'Password updated successfully' })
})
