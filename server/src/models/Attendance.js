import mongoose from 'mongoose'

export const ATTENDANCE_STATUS = ['present', 'late', 'absent', 'half-day', 'leave']

const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    date: { type: Date, required: true },
    status: { type: String, enum: ATTENDANCE_STATUS, default: 'present', index: true },
    checkIn: { type: Date, default: null },
    checkOut: { type: Date, default: null },
    workHours: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, maxlength: 240, default: '' },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

// One attendance record per employee per calendar day.
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true })
attendanceSchema.index({ date: -1, status: 1 })

attendanceSchema.methods.recalculate = function recalculate() {
  const hours = this.checkIn && this.checkOut ? (this.checkOut - this.checkIn) / 3600000 : 0
  this.workHours = Math.max(0, Math.round(hours * 100) / 100)
  return this.workHours
}

export default mongoose.model('Attendance', attendanceSchema)
