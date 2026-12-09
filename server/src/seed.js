/**
 * Seeds a realistic demo organisation:
 *   node src/seed.js           add demo data if the database is empty
 *   node src/seed.js --force   wipe StaffSync collections first
 */
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDatabase, disconnectDatabase } from './config/db.js'

import User from './models/User.js'
import Employee from './models/Employee.js'
import Attendance from './models/Attendance.js'
import Leave from './models/Leave.js'
import Announcement from './models/Announcement.js'
import Training from './models/Training.js'
import Notification from './models/Notification.js'

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/staffsync'
const force = process.argv.includes('--force')

const DAY = 86400000
const startOfDay = (value = new Date()) => {
  const date = new Date(value)
  date.setUTCHours(0, 0, 0, 0)
  return date
}
const daysAgo = (days) => new Date(Date.now() - days * DAY)
const atTime = (days, hours, minutes = 0) => {
  const date = daysAgo(days)
  date.setHours(hours, minutes, 0, 0)
  return date
}

const PEOPLE = [
  {
    name: 'Aditi Rao',
    email: 'hr@staffsync.com',
    password: 'Hr@12345',
    role: 'hr',
    department: 'Human Resources',
    designation: 'HR Manager',
    employeeCode: 'SS-0001',
    salary: 92000,
    phone: '+91 98200 11001',
    joinDate: daysAgo(900),
    city: 'Mumbai',
  },
  {
    name: 'Rohan Mehta',
    email: 'manager@staffsync.com',
    password: 'Manager@123',
    role: 'manager',
    department: 'Engineering',
    designation: 'Engineering Manager',
    employeeCode: 'SS-0002',
    salary: 118000,
    phone: '+91 98200 11002',
    joinDate: daysAgo(760),
    city: 'Pune',
  },
  {
    name: 'Priya Nair',
    email: 'priya.manager@staffsync.com',
    password: 'Manager@123',
    role: 'manager',
    department: 'Sales',
    designation: 'Sales Manager',
    employeeCode: 'SS-0003',
    salary: 104000,
    phone: '+91 98200 11003',
    joinDate: daysAgo(640),
    city: 'Bengaluru',
  },
  {
    name: 'Aarav Sharma',
    email: 'employee@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Engineering',
    designation: 'Frontend Developer',
    employeeCode: 'SS-0004',
    salary: 78000,
    phone: '+91 98200 11004',
    joinDate: daysAgo(420),
    city: 'Pune',
    managerEmail: 'manager@staffsync.com',
    skills: ['React', 'TypeScript', 'CSS'],
  },
  {
    name: 'Isha Verma',
    email: 'isha@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Engineering',
    designation: 'Backend Developer',
    employeeCode: 'SS-0005',
    salary: 82000,
    phone: '+91 98200 11005',
    joinDate: daysAgo(390),
    city: 'Hyderabad',
    managerEmail: 'manager@staffsync.com',
    skills: ['Node.js', 'MongoDB', 'Express'],
  },
  {
    name: 'Karan Patel',
    email: 'karan@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Engineering',
    designation: 'QA Engineer',
    employeeCode: 'SS-0006',
    salary: 66000,
    phone: '+91 98200 11006',
    joinDate: daysAgo(300),
    city: 'Ahmedabad',
    managerEmail: 'manager@staffsync.com',
    skills: ['Jest', 'Playwright', 'API testing'],
  },
  {
    name: 'Meera Iyer',
    email: 'meera@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Design',
    designation: 'Product Designer',
    employeeCode: 'SS-0007',
    salary: 74000,
    phone: '+91 98200 11007',
    joinDate: daysAgo(270),
    city: 'Chennai',
    managerEmail: 'manager@staffsync.com',
    skills: ['Figma', 'Design systems', 'Prototyping'],
  },
  {
    name: 'Siddharth Bose',
    email: 'siddharth@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Engineering',
    designation: 'DevOps Engineer',
    employeeCode: 'SS-0008',
    salary: 88000,
    phone: '+91 98200 11008',
    joinDate: daysAgo(210),
    city: 'Kolkata',
    managerEmail: 'manager@staffsync.com',
    skills: ['Docker', 'AWS', 'CI/CD'],
  },
  {
    name: 'Neha Kulkarni',
    email: 'neha@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Sales',
    designation: 'Account Executive',
    employeeCode: 'SS-0009',
    salary: 62000,
    phone: '+91 98200 11009',
    joinDate: daysAgo(150),
    city: 'Mumbai',
    managerEmail: 'priya.manager@staffsync.com',
    skills: ['Negotiation', 'CRM'],
  },
  {
    name: 'Vikram Singh',
    email: 'vikram@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Sales',
    designation: 'Sales Associate',
    employeeCode: 'SS-0010',
    salary: 54000,
    phone: '+91 98200 11010',
    joinDate: daysAgo(95),
    city: 'Jaipur',
    managerEmail: 'priya.manager@staffsync.com',
    skills: ['Lead generation', 'Cold calling'],
  },
  {
    name: 'Ananya Desai',
    email: 'ananya@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Marketing',
    designation: 'Content Strategist',
    employeeCode: 'SS-0011',
    salary: 58000,
    phone: '+91 98200 11011',
    joinDate: daysAgo(60),
    city: 'Surat',
    skills: ['Copywriting', 'SEO'],
  },
  {
    name: 'Arjun Reddy',
    email: 'arjun@staffsync.com',
    password: 'Employee@123',
    role: 'employee',
    department: 'Finance',
    designation: 'Financial Analyst',
    employeeCode: 'SS-0012',
    salary: 69000,
    phone: '+91 98200 11012',
    joinDate: daysAgo(18),
    city: 'Hyderabad',
    skills: ['Forecasting', 'Excel'],
  },
]

async function seed() {
  await connectDatabase(MONGODB_URI)

  const existing = await User.countDocuments()
  if (existing > 0 && !force) {
    console.log(`Database already has ${existing} users. Re-run with --force to reset the demo data.`)
    await disconnectDatabase()
    return
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      Employee.deleteMany({}),
      Attendance.deleteMany({}),
      Leave.deleteMany({}),
      Announcement.deleteMany({}),
      Training.deleteMany({}),
      Notification.deleteMany({}),
    ])
    console.log('Cleared existing StaffSync collections')
  }

  const employeesByEmail = new Map()

  for (const [index, person] of PEOPLE.entries()) {
    const employee = await Employee.create({
      employeeCode: person.employeeCode,
      name: person.name,
      email: person.email,
      phone: person.phone,
      role: person.role,
      department: person.department,
      designation: person.designation,
      joinDate: person.joinDate,
      employmentType: index > 8 ? 'contract' : 'full-time',
      salary: person.salary,
      status: 'active',
      gender: index % 2 === 0 ? 'male' : 'female',
      dateOfBirth: new Date(1988 + (index % 8), (index * 3) % 12, 10 + (index % 15)),
      address: { street: `${12 + index} Palm Residency`, city: person.city, state: 'MH', zip: `4000${index}` },
      emergencyContact: { name: 'Family Contact', phone: '+91 90000 00000' },
      skills: person.skills || [],
    })

    await User.create({
      name: person.name,
      email: person.email,
      password: person.password,
      role: person.role,
      employee: employee._id,
    })

    employeesByEmail.set(person.email, employee)
  }

  // Assign reporting lines now that every manager exists.
  for (const person of PEOPLE) {
    if (!person.managerEmail) continue
    const employee = employeesByEmail.get(person.email)
    const manager = employeesByEmail.get(person.managerEmail)
    await Employee.updateOne({ _id: employee._id }, { manager: manager._id })
  }

  const staff = await Employee.find()

  // Attendance for the last five weeks, skipping weekends.
  const attendanceDocs = []
  for (let offset = 34; offset >= 0; offset -= 1) {
    const date = startOfDay(daysAgo(offset))
    const weekday = date.getUTCDay()
    if (weekday === 0 || weekday === 6) continue

    for (const person of staff) {
      const roll = Math.random()
      if (roll > 0.94) continue // no record at all

      const late = roll > 0.82
      const onLeave = roll < 0.05
      const checkIn = atTime(offset, late ? 10 : 9, late ? 20 + Math.floor(Math.random() * 30) : 5 + Math.floor(Math.random() * 20))
      const checkOut = atTime(offset, 18, 10 + Math.floor(Math.random() * 40))

      attendanceDocs.push({
        employee: person._id,
        date,
        status: onLeave ? 'leave' : late ? 'late' : 'present',
        checkIn: onLeave ? null : checkIn,
        checkOut: onLeave ? null : checkOut,
        workHours: onLeave ? 0 : Math.round(((checkOut - checkIn) / 3600000) * 100) / 100,
        note: '',
      })
    }
  }
  await Attendance.insertMany(attendanceDocs)

  const aarav = employeesByEmail.get('employee@staffsync.com')
  const isha = employeesByEmail.get('isha@staffsync.com')
  const karan = employeesByEmail.get('karan@staffsync.com')
  const neha = employeesByEmail.get('neha@staffsync.com')
  const hrUser = await User.findOne({ email: 'hr@staffsync.com' })
  const managerUser = await User.findOne({ email: 'manager@staffsync.com' })

  await Leave.insertMany([
    {
      employee: aarav._id,
      type: 'casual',
      from: startOfDay(daysAgo(-6)),
      to: startOfDay(daysAgo(-7)),
      days: 2,
      reason: 'Family function in my hometown.',
      status: 'pending',
    },
    {
      employee: isha._id,
      type: 'sick',
      from: startOfDay(daysAgo(-2)),
      to: startOfDay(daysAgo(-2)),
      days: 1,
      reason: 'Doctor appointment for a persistent fever.',
      status: 'pending',
    },
    {
      employee: karan._id,
      type: 'earned',
      from: startOfDay(daysAgo(20)),
      to: startOfDay(daysAgo(17)),
      days: 4,
      reason: 'Annual holiday with family.',
      status: 'approved',
      reviewer: managerUser?._id,
      reviewerName: 'Rohan Mehta',
      decidedAt: daysAgo(24),
      decisionNote: 'Approved, please hand over QA tasks before you leave.',
    },
    {
      employee: neha._id,
      type: 'casual',
      from: startOfDay(daysAgo(9)),
      to: startOfDay(daysAgo(9)),
      days: 1,
      reason: 'Personal errand.',
      status: 'rejected',
      reviewer: hrUser?._id,
      reviewerName: 'Aditi Rao',
      decidedAt: daysAgo(10),
      decisionNote: 'Quarter-end closing, please pick another date.',
    },
    {
      employee: aarav._id,
      type: 'earned',
      from: startOfDay(daysAgo(46)),
      to: startOfDay(daysAgo(44)),
      days: 3,
      reason: 'Short break after the product launch.',
      status: 'approved',
      reviewer: managerUser?._id,
      reviewerName: 'Rohan Mehta',
      decidedAt: daysAgo(50),
    },
  ])

  await Announcement.insertMany([
    {
      title: 'Quarterly town hall on Friday',
      body: 'The company-wide town hall is scheduled for Friday at 4 PM in the main auditorium. We will recap the quarter, welcome new joiners and take questions from every team. Remote staff can join using the link shared on the intranet.',
      category: 'event',
      audience: 'all',
      pinned: true,
      author: hrUser._id,
      authorName: 'Aditi Rao',
    },
    {
      title: 'Updated leave policy effective this month',
      body: 'Earned leave now carries forward for two years instead of one. Sick leave beyond two days requires a medical certificate, uploaded from your profile page. Reach out to HR for a walkthrough.',
      category: 'policy',
      audience: 'all',
      author: hrUser._id,
      authorName: 'Aditi Rao',
    },
    {
      title: 'Performance review cycle opens next week',
      body: 'Managers should complete team reviews before the end of the month. Employees, please update your goals and achievements in the profile section so your manager has the latest context.',
      category: 'general',
      audience: 'managers',
      author: hrUser._id,
      authorName: 'Aditi Rao',
    },
    {
      title: 'Mandatory security awareness training',
      body: 'All staff must finish the security awareness module within the next three weeks. The module takes about 45 minutes and covers phishing, password hygiene and data handling.',
      category: 'urgent',
      audience: 'employees',
      author: hrUser._id,
      authorName: 'Aditi Rao',
    },
  ])

  const trainings = await Training.insertMany([
    {
      title: 'Advanced React Patterns',
      description: 'Deep dive into composition, hooks and performance profiling with React 18.',
      category: 'Engineering',
      trainer: 'Meera Iyer',
      mode: 'online',
      startDate: daysAgo(-10),
      endDate: daysAgo(-4),
      capacity: 20,
      status: 'planned',
      createdBy: managerUser._id,
      participants: [
        { employee: aarav._id, status: 'enrolled', progress: 35 },
        { employee: karan._id, status: 'enrolled', progress: 10 },
      ],
    },
    {
      title: 'Leadership Essentials',
      description: 'Coaching, feedback and delegation for new managers and team leads.',
      category: 'People management',
      trainer: 'Aditi Rao',
      mode: 'hybrid',
      startDate: daysAgo(12),
      endDate: daysAgo(5),
      capacity: 15,
      status: 'ongoing',
      createdBy: hrUser._id,
      participants: [
        { employee: employeesByEmail.get('manager@staffsync.com')._id, status: 'completed', progress: 100, score: 92 },
        { employee: employeesByEmail.get('priya.manager@staffsync.com')._id, status: 'enrolled', progress: 60 },
      ],
    },
    {
      title: 'Consultative Selling Workshop',
      description: 'Discovery calls, objection handling and pipeline discipline for the sales team.',
      category: 'Sales',
      trainer: 'Priya Nair',
      mode: 'offline',
      startDate: daysAgo(30),
      endDate: daysAgo(26),
      capacity: 12,
      status: 'completed',
      createdBy: managerUser._id,
      participants: [
        { employee: neha._id, status: 'completed', progress: 100, score: 88 },
        { employee: employeesByEmail.get('vikram@staffsync.com')._id, status: 'completed', progress: 100, score: 79 },
      ],
    },
  ])

  await Notification.insertMany([
    {
      user: aarav._id ? (await User.findOne({ employee: aarav._id }))._id : undefined,
      title: 'Leave request submitted',
      message: 'Your casual leave request is awaiting approval from Rohan Mehta.',
      type: 'leave',
      link: '/leaves',
    },
    {
      user: (await User.findOne({ email: 'manager@staffsync.com' }))._id,
      title: 'New leave request',
      message: 'Aarav Sharma requested 2 day(s) of casual leave.',
      type: 'leave',
      link: '/leaves/team',
    },
    {
      user: (await User.findOne({ email: 'hr@staffsync.com' }))._id,
      title: 'Welcome to StaffSync',
      message: 'The demo workspace is seeded with 12 employees, attendance, leaves and trainings.',
      type: 'system',
      link: '/dashboard',
    },
  ])

  console.log('Seed complete')
  console.log('---------------------------------------------')
  console.log('HR         hr@staffsync.com           Hr@12345')
  console.log('Manager    manager@staffsync.com      Manager@123')
  console.log('Employee   employee@staffsync.com     Employee@123')
  console.log(`Employees: ${staff.length} | Attendance: ${attendanceDocs.length} | Trainings: ${trainings.length}`)
  console.log('---------------------------------------------')

  await mongoose.disconnect()
  await disconnectDatabase()
}

seed().catch(async (error) => {
  console.error('Seeding failed:', error)
  await disconnectDatabase().catch(() => {})
  process.exit(1)
})
