import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiMessage } from '../api/client.js'
import { pushToast } from '../app/uiSlice.js'
import { useFetch } from '../hooks/useFetch.js'
import {
  Avatar,
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
  fmtDate,
  fmtTime,
} from '../components/ui.jsx'

const STATUSES = ['present', 'late', 'absent', 'half-day', 'leave']
const DEPARTMENTS = [
  'Engineering',
  'Product',
  'Design',
  'Human Resources',
  'Sales',
  'Marketing',
  'Finance',
  'Operations',
  'General',
]

const monthOptions = () => {
  const now = new Date()
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1)
    return {
      value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    }
  })
}

const toTimeValue = (value) => (value ? new Date(value).toTimeString().slice(0, 5) : '')

export default function Attendance() {
  const { user } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const role = user?.role || 'employee'

  const tabs =
    role === 'hr'
      ? [
          { key: 'records', label: 'All records' },
          { key: 'mine', label: 'My attendance' },
        ]
      : role === 'manager'
        ? [
            { key: 'team', label: 'Team attendance' },
            { key: 'mine', label: 'My attendance' },
          ]
        : [{ key: 'mine', label: 'My attendance' }]

  const [tab, setTab] = useState(tabs[0].key)
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [busy, setBusy] = useState(false)

  // HR record filters
  const [filters, setFilters] = useState({ from: '', to: '', status: '', department: '' })
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  const [monthYear, monthNumber] = month.split('-')

  const mine = useFetch(`/attendance/me?month=${monthNumber}&year=${monthYear}`, {
    enabled: tab === 'mine',
    deps: [month],
  })
  const team = useFetch('/attendance/team', { enabled: tab === 'team' })
  const today = useFetch('/attendance/today', { enabled: role !== 'hr' })
  const options = useFetch('/employees/options', { enabled: role === 'hr' })
  const recordQuery = new URLSearchParams({ page: String(page), limit: '12' })
  for (const [key, value] of Object.entries(filters)) {
    if (value) recordQuery.set(key, value)
  }
  const records = useFetch(`/attendance?${recordQuery}`, {
    enabled: tab === 'records' && role === 'hr',
    deps: [page, filters],
  })

  const refreshAll = async () => {
    await Promise.all([
      mine.reload(true),
      today.reload(true),
      tab === 'team' ? team.reload(true) : null,
      tab === 'records' ? records.reload(true) : null,
    ])
  }

  const mark = async (action) => {
    setBusy(true)
    try {
      await api.post(`/attendance/${action}`)
      dispatch(pushToast(action === 'check-in' ? 'Checked in for today' : 'Checked out'))
      await refreshAll()
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
    } finally {
      setBusy(false)
    }
  }

  const openMark = (record = null) => {
    setModal(record ? 'edit' : 'create')
    setForm({
      id: record?._id || null,
      employee: record?.employee?._id || '',
      date: record ? new Date(record.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: record?.status || 'present',
      checkIn: toTimeValue(record?.checkIn),
      checkOut: toTimeValue(record?.checkOut),
      note: record?.note || '',
    })
  }

  const saveAttendance = async (event) => {
    event.preventDefault()
    if (!form.employee && modal === 'create') {
      dispatch(pushToast('Select an employee first', 'error'))
      return
    }
    setSaving(true)
    const payload = {
      status: form.status,
      checkIn: form.checkIn ? `${form.date}T${form.checkIn}:00` : null,
      checkOut: form.checkOut ? `${form.date}T${form.checkOut}:00` : null,
      note: form.note,
    }
    try {
      if (modal === 'edit') await api.patch(`/attendance/${form.id}`, payload)
      else await api.post('/attendance', { employee: form.employee, date: form.date, ...payload })
      dispatch(pushToast('Attendance saved'))
      setModal(null)
      await records.reload(true)
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
    } finally {
      setSaving(false)
    }
  }

  const current = today.data
  const checkedIn = Boolean(current?.checkIn)
  const checkedOut = Boolean(current?.checkOut)

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle={
          role === 'hr'
            ? 'Review, correct and record daily attendance'
            : role === 'manager'
              ? 'Your day, plus how the team is tracking'
              : 'Your check-ins, hours and monthly summary'
        }
      >
        {role !== 'hr' ? (
          !checkedIn ? (
            <button type="button" className="btn btn-accent" disabled={busy} onClick={() => mark('check-in')}>
              <i className="bi bi-box-arrow-in-right me-1" /> Check in
            </button>
          ) : (
            <button type="button" className="btn btn-brand" disabled={busy || checkedOut} onClick={() => mark('check-out')}>
              <i className="bi bi-box-arrow-right me-1" /> {checkedOut ? 'Checked out' : 'Check out'}
            </button>
          )
        ) : (
          <button type="button" className="btn btn-brand" onClick={() => openMark(null)}>
            <i className="bi bi-plus-lg me-1" /> Mark attendance
          </button>
        )}
      </PageHeader>

      <div className="d-flex justify-content-between gap-3 flex-wrap mb-3">
        <div className="pill-tabs">
          {tabs.map((item) => (
            <button
              type="button"
              key={item.key}
              className={tab === item.key ? 'active' : ''}
              onClick={() => setTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {tab === 'mine' ? (
          <select className="form-select" style={{ maxWidth: 220 }} value={month} onChange={(event) => setMonth(event.target.value)}>
            {monthOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {tab === 'mine' ? (
        <>
          <div className="stat-grid mb-3">
            <StatCard label="Present" value={mine.extra?.summary?.present || 0} icon="bi-check2-circle" tone="teal" />
            <StatCard label="Late arrivals" value={mine.extra?.summary?.late || 0} icon="bi-alarm" tone="amber" />
            <StatCard label="Half days" value={mine.extra?.summary?.halfDay || 0} icon="bi-circle-half" tone="violet" />
            <StatCard
              label="Hours logged"
              value={mine.extra?.summary?.workHours || 0}
              hint="Selected month"
              icon="bi-hourglass-split"
              tone="blue"
            />
          </div>

          <section className="card-surface">
            {mine.loading && !mine.data ? (
              <Loading label="Loading attendance…" />
            ) : mine.data?.length === 0 ? (
              <EmptyState icon="bi-calendar-x" title="No records for this month" text="Check in from the top of the page." />
            ) : (
              <div className="table-wrap border-0">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Check in</th>
                      <th>Check out</th>
                      <th>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.data?.map((row) => (
                      <tr key={row._id}>
                        <td className="cell-strong">
                          {fmtDate(row.date, { weekday: 'short' })}
                        </td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td>{fmtTime(row.checkIn)}</td>
                        <td>{fmtTime(row.checkOut)}</td>
                        <td className="num">{row.workHours || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {tab === 'team' ? (
        <section className="card-surface">
          <div className="p-3 pb-2">
            <h2 className="section-title">Today&apos;s check-ins</h2>
            <p className="section-sub">Everyone reporting to you</p>
          </div>
          {team.loading && !team.data ? (
            <Loading label="Loading team attendance…" />
          ) : team.data?.length === 0 ? (
            <EmptyState icon="bi-people" title="No team members" text="HR assigns members to your team." />
          ) : (
            <div className="table-wrap border-0">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Team member</th>
                    <th>Department</th>
                    <th>Today</th>
                    <th>Check in</th>
                    <th>Check out</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {team.data?.map((row, index) => {
                    const record = row.records?.[0]
                    return (
                      <tr key={row.employee._id}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Avatar name={row.employee.name} size="sm" index={index} />
                            <div>
                              <div className="cell-strong">{row.employee.name}</div>
                              <div className="cell-sub">{row.employee.designation}</div>
                            </div>
                          </div>
                        </td>
                        <td>{row.employee.department}</td>
                        <td>
                          <StatusBadge status={row.todayStatus} />
                        </td>
                        <td>{fmtTime(record?.checkIn)}</td>
                        <td>{fmtTime(record?.checkOut)}</td>
                        <td className="num">{record?.workHours || 0}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {tab === 'records' && role === 'hr' ? (
        <>
          <section className="card-surface pad mb-3">
            <div className="row g-2 align-items-end">
              <Field label="From" className="col-sm-3">
                <input
                  type="date"
                  className="form-control"
                  value={filters.from}
                  onChange={(event) => {
                    setPage(1)
                    setFilters({ ...filters, from: event.target.value })
                  }}
                />
              </Field>
              <Field label="To" className="col-sm-3">
                <input
                  type="date"
                  className="form-control"
                  value={filters.to}
                  onChange={(event) => {
                    setPage(1)
                    setFilters({ ...filters, to: event.target.value })
                  }}
                />
              </Field>
              <Field label="Status" className="col-sm-3">
                <select
                  className="form-select"
                  value={filters.status}
                  onChange={(event) => {
                    setPage(1)
                    setFilters({ ...filters, status: event.target.value })
                  }}
                >
                  <option value="">All statuses</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status} className="text-capitalize">
                      {status.replace('-', ' ')}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Department" className="col-sm-3">
                <select
                  className="form-select"
                  value={filters.department}
                  onChange={(event) => {
                    setPage(1)
                    setFilters({ ...filters, department: event.target.value })
                  }}
                >
                  <option value="">All departments</option>
                  {DEPARTMENTS.map((department) => (
                    <option key={department}>{department}</option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section className="card-surface">
            {records.loading && !records.data ? (
              <Loading label="Loading records…" />
            ) : records.data?.length === 0 ? (
              <EmptyState icon="bi-calendar-x" title="No records match" text="Adjust the filters or mark attendance." />
            ) : (
              <div className="table-wrap border-0">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>In</th>
                      <th>Out</th>
                      <th>Hours</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {records.data?.map((row) => (
                      <tr key={row._id}>
                        <td>
                          <div className="cell-strong">{row.employee?.name}</div>
                          <div className="cell-sub">
                            {row.employee?.employeeCode} · {row.employee?.department}
                          </div>
                        </td>
                        <td>{fmtDate(row.date)}</td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td>{fmtTime(row.checkIn)}</td>
                        <td>{fmtTime(row.checkOut)}</td>
                        <td className="num">{row.workHours || 0}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-soft" onClick={() => openMark(row)}>
                            Correct
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="px-3 pb-3">
              <Pagination meta={records.meta} onPage={setPage} />
            </div>
          </section>
        </>
      ) : null}

      <Modal
        open={Boolean(modal)}
        title={modal === 'edit' ? 'Correct attendance' : 'Mark attendance'}
        onClose={() => setModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button type="submit" form="attendance-form" className="btn btn-brand" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        }
      >
        {form ? (
          <form id="attendance-form" onSubmit={saveAttendance}>
            <div className="row g-3">
              <Field label="Employee" className="col-12">
                <select
                  className="form-select"
                  value={form.employee}
                  disabled={modal === 'edit'}
                  onChange={(event) => setForm({ ...form, employee: event.target.value })}
                >
                  <option value="">Select an employee</option>
                  {options.data?.map((employee) => (
                    <option key={employee._id} value={employee._id}>
                      {employee.name} · {employee.employeeCode}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Date" className="col-sm-6">
                <input
                  type="date"
                  className="form-control"
                  value={form.date}
                  disabled={modal === 'edit'}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </Field>
              <Field label="Status" className="col-sm-6">
                <select
                  className="form-select"
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status} className="text-capitalize">
                      {status.replace('-', ' ')}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Check in" className="col-sm-6">
                <input
                  type="time"
                  className="form-control"
                  value={form.checkIn}
                  onChange={(event) => setForm({ ...form, checkIn: event.target.value })}
                />
              </Field>
              <Field label="Check out" className="col-sm-6">
                <input
                  type="time"
                  className="form-control"
                  value={form.checkOut}
                  onChange={(event) => setForm({ ...form, checkOut: event.target.value })}
                />
              </Field>
              <Field label="Note" className="col-12">
                <input
                  className="form-control"
                  value={form.note}
                  placeholder="Optional context for the correction"
                  onChange={(event) => setForm({ ...form, note: event.target.value })}
                />
              </Field>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  )
}
