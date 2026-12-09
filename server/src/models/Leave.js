import mongoose from 'mongoose'
import { daysBetween } from '../utils/helpers.js'

export const LEAVE_TYPES = ['casual', 'sick', 'earned', 'unpaid', 'maternity']
export const LEAVE_STATUS = ['pending', 'approved', 'rejected', 'cancelled']

const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    type: { type: String, enum: LEAVE_TYPES, required: [true, 'Leave type is required'] },
    from: { type: Date, required: [true, 'Start date is required'] },
    to: { type: Date, required: [true, 'End date is required'] },
    days: { type: Number, min: 0.5, required: true },
    reason: {
      type: String,
      required: [true, 'A reason is required'],
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
    status: { type: String, enum: LEAVE_STATUS, default: 'pending', index: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewerName: { type: String, default: '' },
    decisionNote: { type: String, trim: true, maxlength: 300, default: '' },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

leaveSchema.index({ status: 1, from: 1 })
leaveSchema.index({ employee: 1, status: 1, from: -1 })

leaveSchema.pre('validate', function fillDays(next) {
  if (this.from && this.to && !this.days) {
    this.days = daysBetween(this.from, this.to)
  }
  if (this.from && this.to && this.to < this.from) {
    return next(new Error('End date cannot be before the start date'))
  }
  return next()
})

export default mongoose.model('Leave', leaveSchema)
