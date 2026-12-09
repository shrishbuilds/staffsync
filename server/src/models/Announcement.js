import mongoose from 'mongoose'

export const ANNOUNCEMENT_CATEGORIES = ['general', 'policy', 'event', 'urgent']
export const AUDIENCES = ['all', 'employees', 'managers', 'hr']

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    body: {
      type: String,
      required: [true, 'Message body is required'],
      trim: true,
      maxlength: [4000, 'Message cannot exceed 4000 characters'],
    },
    category: { type: String, enum: ANNOUNCEMENT_CATEGORIES, default: 'general', index: true },
    audience: { type: String, enum: AUDIENCES, default: 'all', index: true },
    pinned: { type: Boolean, default: false },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, default: '' },
  },
  { timestamps: true },
)

announcementSchema.index({ createdAt: -1 })
announcementSchema.index({ audience: 1, createdAt: -1 })

export default mongoose.model('Announcement', announcementSchema)
