import Announcement from '../models/Announcement.js'
import User from '../models/User.js'
import { asyncHandler, assertFound, pagination, pageMeta, escapeRegex } from '../utils/helpers.js'
import { notifyMany } from '../utils/notify.js'

const audienceForRole = { employee: 'employees', manager: 'managers', hr: 'hr' }

export const listAnnouncements = asyncHandler(async (req, res) => {
  const page = pagination(req.query, 8)
  const filter = {}

  if (req.user.role === 'hr' && req.query.audience) filter.audience = req.query.audience
  else if (req.user.role !== 'hr') {
    filter.audience = { $in: ['all', audienceForRole[req.user.role]] }
  }

  if (req.query.category) filter.category = req.query.category
  if (req.query.q) {
    const pattern = new RegExp(escapeRegex(req.query.q), 'i')
    filter.$or = [{ title: pattern }, { body: pattern }]
  }

  const [items, total] = await Promise.all([
    Announcement.find(filter)
      .sort({ pinned: -1, createdAt: -1 })
      .skip(page.skip)
      .limit(page.limit)
      .lean(),
    Announcement.countDocuments(filter),
  ])

  res.json({ success: true, data: items, meta: pageMeta(total, page) })
})

export const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, body, category = 'general', audience = 'all', pinned = false } = req.body
  const announcement = await Announcement.create({
    title,
    body,
    category,
    audience,
    pinned,
    author: req.user._id,
    authorName: req.user.name,
  })

  if (audience !== 'hr') {
    const roles = audience === 'managers' ? ['manager'] : audience === 'employees' ? ['employee'] : ['employee', 'manager', 'hr']
    const users = await User.find({ role: { $in: roles }, isActive: true }).select('_id').lean()
    await notifyMany(
      users.map((user) => user._id).filter((id) => String(id) !== String(req.user._id)),
      {
        title: 'New announcement',
        message: `${title} — posted by ${req.user.name}`,
        type: 'announcement',
        link: '/announcements',
      },
    )
  }

  res.status(201).json({ success: true, message: 'Announcement posted', data: announcement })
})

export const updateAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findById(req.params.id)
  assertFound(announcement, 'Announcement not found')

  for (const key of ['title', 'body', 'category', 'audience', 'pinned']) {
    if (req.body[key] !== undefined) announcement[key] = req.body[key]
  }
  announcement.authorName = announcement.authorName || req.user.name
  await announcement.save()

  res.json({ success: true, message: 'Announcement updated', data: announcement })
})

export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findById(req.params.id)
  assertFound(announcement, 'Announcement not found')
  await announcement.deleteOne()
  res.json({ success: true, message: 'Announcement deleted' })
})

