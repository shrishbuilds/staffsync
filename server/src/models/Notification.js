import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    type: {
      type: String,
      enum: ['leave', 'attendance', 'announcement', 'training', 'system'],
      default: 'system',
    },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
)

notificationSchema.index({ user: 1, read: 1, createdAt: -1 })

export default mongoose.model('Notification', notificationSchema)
