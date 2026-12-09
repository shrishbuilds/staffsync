import Notification from '../models/Notification.js'
import User from '../models/User.js'

/** Create one in-app notification for a user. Failures never break the request. */
export async function notifyUser(userId, payload) {
  if (!userId) return null
  try {
    return await Notification.create({ user: userId, ...payload })
  } catch {
    return null
  }
}

/** Notify a list of users (used for broadcast-style events). */
export async function notifyMany(userIds, payload) {
  const ids = [...new Set(userIds.filter(Boolean).map(String))]
  if (!ids.length) return []
  try {
    return await Notification.insertMany(
      ids.map((user) => ({ user, ...payload })),
      { ordered: false },
    )
  } catch {
    return []
  }
}

/** Every HR user id — used when a request needs HR attention. */
export async function hrUserIds() {
  const hrUsers = await User.find({ role: 'hr', isActive: true }).select('_id').lean()
  return hrUsers.map((user) => user._id)
}
