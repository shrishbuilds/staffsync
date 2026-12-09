import Notification from '../models/Notification.js'
import { asyncHandler, assertFound, pagination, pageMeta } from '../utils/helpers.js'

export const myNotifications = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 12)
  const filter = { user: req.user._id }
  if (req.query.unread === 'true') filter.read = false

  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ])

  res.json({ success: true, data: items, unread, meta: pageMeta(total, page) })
})

export const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({ _id: req.params.id, user: req.user._id })
  assertFound(notification, 'Notification not found')
  notification.read = true
  await notification.save()
  res.json({ success: true, message: 'Marked as read', data: notification })
})

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true })
  res.json({ success: true, message: 'All notifications marked as read' })
})
