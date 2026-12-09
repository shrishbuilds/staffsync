import mongoose from 'mongoose'

export const DEPARTMENTS = [
  'Engineering',
  'Product',
  'Design',
  'Human Resources',
  'Sales',
  'Marketing',
  'Finance',
  'Operations',
  'General',
]

/**
 * One record per staff member, whether they are an employee, a manager or HR.
 * `role` mirrors the linked user account and `manager` points at the person
 * they report to, which is what scopes every manager-facing screen.
 */
const employeeSchema = new mongoose.Schema(
  {
    employeeCode: { type: String, unique: true, uppercase: true, trim: true },
    name: { type: String, required: [true, 'Employee name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    phone: { type: String, trim: true, default: '' },
    role: { type: String, enum: ['employee', 'manager', 'hr'], default: 'employee', index: true },
    department: { type: String, enum: DEPARTMENTS, default: 'General', index: true },
    designation: { type: String, trim: true, default: 'Associate' },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    joinDate: { type: Date, default: Date.now },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'intern', 'contract'],
      default: 'full-time',
    },
    salary: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ['active', 'on-leave', 'inactive'], default: 'active', index: true },
    dateOfBirth: { type: Date },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer-not-to-say'],
      default: 'prefer-not-to-say',
    },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      zip: { type: String, trim: true, default: '' },
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    skills: { type: [String], default: [] },
  },
  { timestamps: true },
)

employeeSchema.index({ name: 'text', email: 'text', employeeCode: 'text', designation: 'text' })
employeeSchema.index({ manager: 1, status: 1 })


employeeSchema.pre('validate', async function assignCode(next) {
  if (this.employeeCode) return next()
  const count = await this.constructor.countDocuments()
  let sequence = count + 1
  let code = `SS-${String(sequence).padStart(4, '0')}`
  // Skip codes taken by seeded or imported records.
  while (await this.constructor.exists({ employeeCode: code })) {
    sequence += 1
    code = `SS-${String(sequence).padStart(4, '0')}`
  }
  this.employeeCode = code
  return next()
})

export default mongoose.model('Employee', employeeSchema)
