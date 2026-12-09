import Employee from '../models/Employee.js'
import Attendance from '../models/Attendance.js'
import Leave from '../models/Leave.js'
import Announcement from '../models/Announcement.js'
import Training from '../models/Training.js'
import Notification from '../models/Notification.js'
import { asyncHandler, startOfDay } from '../utils/helpers.js'

const ROLE_AUDIENCE = { employee: 'employees', manager: 'managers', hr: 'hr' }
const MONTH_LABEL = { $dateToString: { format: '%Y-%m', date: '$date' } }
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function monthSpan(months) {
  const now = new Date()
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1)
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: `${MONTH_NAMES[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`,
      start: new Date(date.getFullYear(), date.getMonth(), 1),
      end: new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59),
    }
  })
}

export const employeeDashboard = asyncHandler(async (req, res) => {
  if (!req.employee) {
    return res.json({ success: true, data: { profile: req.user, empty: true } })
  }

  const employeeId = req.employee._id
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const yearStart = new Date(now.getFullYear(), 0, 1)
  const audience = ['all', ROLE_AUDIENCE[req.user.role]]

  const [attendance, leaves, pendingLeaves, usedByType, trainings, announcements, unread, today] =
    await Promise.all([
      Attendance.find({ employee: employeeId, date: { $gte: monthStart } }).lean(),
      Leave.find({ employee: employeeId }).sort({ from: -1 }).limit(5).lean(),
      Leave.countDocuments({ employee: employeeId, status: 'pending' }),
      Leave.aggregate([
        { $match: { employee: employeeId, status: 'approved', from: { $gte: yearStart } } },
        { $group: { _id: '$type', days: { $sum: '$days' } } },
      ]),
      Training.find({ 'participants.employee': employeeId, status: { $ne: 'cancelled' } })
        .sort({ startDate: 1 })
        .limit(4)
        .lean(),
      Announcement.find({ audience: { $in: audience } }).sort({ pinned: -1, createdAt: -1 }).limit(3).lean(),
      Notification.countDocuments({ user: req.user._id, read: false }),
      Attendance.findOne({ employee: employeeId, date: startOfDay() }).lean(),
    ])

  const counts = attendance.reduce(
    (acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }),
    {},
  )
  const marked = attendance.length
  const presentScore = (counts.present || 0) + (counts.late || 0) + (counts['half-day'] || 0) * 0.5
  const workHours = attendance.reduce((sum, item) => sum + (item.workHours || 0), 0)

  const trainingProgress = trainings.map((training) => {
    const mine = training.participants.find(
      (item) => String(item.employee) === String(employeeId),
    )
    return {
      _id: training._id,
      title: training.title,
      mode: training.mode,
      startDate: training.startDate,
      endDate: training.endDate,
      status: training.status,
      myStatus: mine?.status || 'enrolled',
      progress: mine?.progress || 0,
    }
  })

  res.json({
    success: true,
    data: {
      profile: req.employee,
      today,
      attendance: {
        present: counts.present || 0,
        late: counts.late || 0,
        absent: counts.absent || 0,
        halfDay: counts['half-day'] || 0,
        onLeave: counts.leave || 0,
        marked,
        rate: marked ? Math.round((presentScore / marked) * 100) : 0,
        workHours: Math.round(workHours * 100) / 100,
      },
      leaves: {
        pending: pendingLeaves,
        recent: leaves,
        approvedDaysThisYear: usedByType.reduce((sum, item) => sum + item.days, 0),
        byType: usedByType.reduce((acc, item) => ({ ...acc, [item._id]: item.days }), {}),
      },
      trainings: trainingProgress,
      announcements,
      unreadNotifications: unread,
    },
  })
})

export const managerDashboard = asyncHandler(async (req, res) => {
  if (!req.employee) {
    return res.json({ success: true, data: { profile: req.user, empty: true } })
  }

  const team = await Employee.find({ manager: req.employee._id })
    .select('name employeeCode designation department status skills')
    .sort({ name: 1 })
    .lean()
  const teamIds = team.map((member) => member._id)
  const since = startOfDay(new Date(Date.now() - 30 * 86400000))

  const [todayRecords, pendingLeaves, pendingCount, performance, trainings, announcements, unread] =
    await Promise.all([
      Attendance.find({ employee: { $in: teamIds }, date: startOfDay() }).lean(),
      Leave.find({ employee: { $in: teamIds }, status: 'pending' })
        .populate('employee', 'name employeeCode designation department')
        .sort({ from: 1 })
        .limit(6)
        .lean(),
      Leave.countDocuments({ employee: { $in: teamIds }, status: 'pending' }),
      Attendance.aggregate([
        { $match: { employee: { $in: teamIds }, date: { $gte: since } } },
        {
          $group: {
            _id: '$employee',
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
            },
            hours: { $sum: '$workHours' },
          },
        },
      ]),
      Training.find({ status: { $in: ['planned', 'ongoing'] } }).sort({ startDate: 1 }).limit(3).lean(),
      Announcement.find({ audience: { $in: ['all', 'managers'] } }).sort({ pinned: -1, createdAt: -1 }).limit(3).lean(),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ])

  const attendanceByStatus = todayRecords.reduce(
    (acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }),
    {},
  )
  const performanceMap = new Map(performance.map((item) => [String(item._id), item]))

  const performanceRows = team.map((member) => {
    const stats = performanceMap.get(String(member._id))
    const total = stats?.total || 0
    return {
      employee: member,
      total,
      present: stats?.present || 0,
      rate: total ? Math.round((stats.present / total) * 100) : 0,
      hours: Math.round((stats?.hours || 0) * 10) / 10,
    }
  })

  res.json({
    success: true,
    data: {
      profile: req.employee,
      teamSize: team.length,
      attendanceToday: {
        present: attendanceByStatus.present || 0,
        late: attendanceByStatus.late || 0,
        absent: Math.max(0, team.length - todayRecords.length),
        onLeave: attendanceByStatus.leave || 0,
        marked: todayRecords.length,
      },
      pendingLeaves: pendingCount,
      pendingLeaveRequests: pendingLeaves,
      performance: performanceRows.sort((a, b) => b.rate - a.rate),
      trainings,
      announcements,
      unreadNotifications: unread,
    },
  })
})

export const hrDashboard = asyncHandler(async (req, res) => {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const weeks = monthSpan(6)
  const staff = await Employee.find({ status: { $ne: 'inactive' } }).select('_id department').lean()
  const staffIds = staff.map((item) => item._id)

  const [byDepartment, headcount, newJoiners, todayRecords, pendingLeaves, pendingCount, announcementCount, activeTrainings, unread, recentHires] =
    await Promise.all([
      Employee.aggregate([
        { $match: { status: { $ne: 'inactive' } } },
        { $group: { _id: '$department', count: { $sum: 1 }, avgSalary: { $avg: '$salary' } } },
        { $sort: { count: -1 } },
      ]),
      Employee.countDocuments({ status: { $ne: 'inactive' } }),
      Employee.countDocuments({ joinDate: { $gte: monthStart }, status: { $ne: 'inactive' } }),
      Attendance.find({ date: startOfDay(), employee: { $in: staffIds } }).lean(),
      Leave.find({ status: 'pending' })
        .populate('employee', 'name employeeCode designation department')
        .sort({ from: 1 })
        .limit(5)
        .lean(),
      Leave.countDocuments({ status: 'pending' }),
      Announcement.countDocuments({ createdAt: { $gte: monthStart } }),
      Training.countDocuments({ status: { $in: ['planned', 'ongoing'] } }),
      Notification.countDocuments({ user: req.user._id, read: false }),
      Employee.find({ status: { $ne: 'inactive' } })
        .sort({ joinDate: -1 })
        .limit(5)
        .select('name employeeCode designation department joinDate')
        .lean(),
    ])

  const present = todayRecords.filter((item) => ['present', 'late'].includes(item.status)).length
  const onLeave = todayRecords.filter((item) => item.status === 'leave').length

  const joinDates = await Employee.find({ status: { $ne: 'inactive' } }).select('joinDate').lean()
  const headcountTrend = weeks.map((week) => ({
    label: week.label,
    total: joinDates.filter((item) => item.joinDate <= week.end).length,
  }))

  res.json({
    success: true,
    data: {
      headcount: {
        total: headcount,
        newThisMonth: newJoiners,
        byDepartment: byDepartment.map((item) => ({
          department: item._id,
          count: item.count,
          avgSalary: Math.round(item.avgSalary || 0),
        })),
      },
      attendanceToday: {
        present,
        late: todayRecords.filter((item) => item.status === 'late').length,
        absent: Math.max(0, headcount - todayRecords.length),
        onLeave,
        rate: headcount ? Math.round((present / headcount) * 100) : 0,
      },
      pendingLeaves: pendingCount,
      pendingLeaveRequests: pendingLeaves,
      announcementsThisMonth: announcementCount,
      activeTrainings,
      headcountTrend,
      recentHires,
      unreadNotifications: unread,
    },
  })
})

export const hrReports = asyncHandler(async (req, res) => {
  const months = monthSpan(6)
  const since = months[0].start
  const thirtyDaysAgo = startOfDay(new Date(Date.now() - 30 * 86400000))

  const [attendanceTrendRaw, leaveDistribution, departmentStats, trainings, topPerformers] = await Promise.all([
    Attendance.aggregate([
      { $match: { date: { $gte: since } } },
      {
        $group: {
          _id: MONTH_LABEL,
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
        },
      },
    ]),
    Leave.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: '$type', requests: { $sum: 1 }, days: { $sum: '$days' } } },
      { $sort: { days: -1 } },
    ]),
    Employee.aggregate([
      { $match: { status: { $ne: 'inactive' } } },
      {
        $group: {
          _id: '$department',
          headcount: { $sum: 1 },
          avgSalary: { $avg: '$salary' },
          employees: { $push: '$_id' },
        },
      },
      { $sort: { headcount: -1 } },
    ]),
    Training.find().select('title capacity status participants').lean(),
    Attendance.aggregate([
      { $match: { date: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: '$employee',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
          hours: { $sum: '$workHours' },
        },
      },
      {
        $lookup: { from: 'employees', localField: '_id', foreignField: '_id', as: 'employee' },
      },
      { $unwind: '$employee' },
      {
        $project: {
          name: '$employee.name',
          designation: '$employee.designation',
          department: '$employee.department',
          total: 1,
          hours: 1,
          rate: {
            $round: [{ $multiply: [{ $divide: ['$present', { $max: ['$total', 1] }] }, 100] }, 0],
          },
        },
      },
      { $sort: { rate: -1, hours: -1 } },
      { $limit: 6 },
    ]),
  ])

  const trendMap = new Map(attendanceTrendRaw.map((item) => [item._id, item]))
  const attendanceTrend = months.map((month) => {
    const row = trendMap.get(month.key) || {}
    const present = row.present || 0
    const late = row.late || 0
    const absent = row.absent || 0
    const leave = row.leave || 0
    const total = present + late + absent + leave
    return {
      label: month.label,
      present,
      late,
      absent,
      leave,
      rate: total ? Math.round(((present + late) / total) * 100) : 0,
    }
  })

  const attendanceByDepartment = await Attendance.aggregate([
    { $match: { date: { $gte: thirtyDaysAgo } } },
    {
      $group: {
        _id: '$employee',
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
      },
    },
    { $lookup: { from: 'employees', localField: '_id', foreignField: '_id', as: 'employee' } },
    { $unwind: '$employee' },
    {
      $group: {
        _id: '$employee.department',
        total: { $sum: '$total' },
        present: { $sum: '$present' },
        staff: { $addToSet: '$employee._id' },
      },
    },
  ])
  const deptAttendance = new Map(
    attendanceByDepartment.map((item) => [
      item._id,
      { rate: item.total ? Math.round((item.present / item.total) * 100) : 0, staff: item.staff.length },
    ]),
  )

  const departments = departmentStats.map((item) => ({
    department: item._id,
    headcount: item.headcount,
    avgSalary: Math.round(item.avgSalary || 0),
    attendanceRate: deptAttendance.get(item._id)?.rate || 0,
  }))

  const trainingCompletion = trainings.map((training) => {
    const active = training.participants.filter((item) => item.status !== 'withdrawn')
    const completed = active.filter((item) => item.status === 'completed').length
    return {
      title: training.title,
      status: training.status,
      enrolled: active.length,
      completed,
      rate: active.length ? Math.round((completed / active.length) * 100) : 0,
    }
  })

  const leaveTotals = leaveDistribution.reduce(
    (acc, item) => ({ ...acc, [item._id]: { requests: item.requests, days: item.days } }),
    {},
  )

  res.json({
    success: true,
    data: {
      attendanceTrend,
      leaveDistribution: leaveTotals,
      departments,
      trainingCompletion,
      topPerformers,
      totals: {
        headcount: departments.reduce((sum, item) => sum + item.headcount, 0),
        monthlyPayroll: departments.reduce((sum, item) => sum + item.avgSalary * item.headcount, 0),
        approvedLeaveDays: leaveDistribution.reduce((sum, item) => sum + item.days, 0),
      },
    },
  })
})
