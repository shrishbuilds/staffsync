import mongoose from 'mongoose'

export const TRAINING_STATUS = ['planned', 'ongoing', 'completed', 'cancelled']
export const ENROLMENT_STATUS = ['enrolled', 'completed', 'withdrawn']

const participantSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    enrolledAt: { type: Date, default: Date.now },
    status: { type: String, enum: ENROLMENT_STATUS, default: 'enrolled' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    score: { type: Number, min: 0, max: 100, default: null },
  },
  { _id: false },
)

const trainingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 120,
    },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, trim: true, default: 'Professional skills' },
    trainer: { type: String, trim: true, default: '' },
    mode: { type: String, enum: ['online', 'offline', 'hybrid'], default: 'online' },
    startDate: { type: Date, required: [true, 'Start date is required'] },
    endDate: { type: Date, required: [true, 'End date is required'] },
    capacity: { type: Number, min: 1, default: 25 },
    status: { type: String, enum: TRAINING_STATUS, default: 'planned', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    participants: { type: [participantSchema], default: [] },
  },
  { timestamps: true },
)

trainingSchema.index({ startDate: 1, status: 1 })
trainingSchema.index({ 'participants.employee': 1 })

export default mongoose.model('Training', trainingSchema)
