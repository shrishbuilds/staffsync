import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiMessage } from '../../api/client.js'
import { pushToast } from '../../app/uiSlice.js'
import { useFetch } from '../../hooks/useFetch.js'
import {
  BarChart,
  EmptyState,
  Loading,
  PageHeader,
  ProgressBar,
  StatCard,
  StatusBadge,
  fmtDate,
  fmtTime,
  timeAgo,
} from '../../components/ui.jsx'

const greeting = () => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function EmployeeDashboard() {
  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const { data, loading, error, reload } = useFetch('/dashboard/employee')
  const [busy, setBusy] = useState(false)

  if (loading && !data) return <Loading label="Loading your workspace…" />
  if (error) {
    return (
      <div className="banner warn">
        <i className="bi bi-exclamation-triangle" />
        {error}
      </div>
    )
  }
  if (!data || data.empty) {
    return (
      <EmptyState
        icon="bi-person-x"
        title="No employee record linked yet"
        text="Ask HR to link an employee profile to this account."
      />
    )
  }

  const { profile, today, attendance, leaves, trainings, announcements } = data
  const checkedIn = Boolean(today?.checkIn)
  const checkedOut = Boolean(today?.checkOut)

  const mark = async (action) => {
    setBusy(true)
    try {
      await api.post(`/attendance/${action}`)
      dispatch(pushToast(action === 'check-in' ? 'Checked in for today' : 'Checked out — have a good evening'))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setBusy(false)
    }
  }

  const monthlyRows = [
    { label: 'Present', total: attendance.present },
    { label: 'Late', total: attendance.late },
    { label: 'Half day', total: attendance.halfDay },
    { label: 'Leave', total: attendance.onLeave },
    { label: 'Absent', total: attendance.absent },
  ]

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'}`}
        subtitle={`${profile.designation} · ${profile.department} · ${profile.employeeCode}`}
      >
        <Link to="/leaves" className="btn btn-soft">
          <i className="bi bi-calendar-plus me-1" /> Apply for leave
        </Link>
        {!checkedIn ? (
          <button type="button" className="btn btn-accent" disabled={busy} onClick={() => mark('check-in')}>
            <i className="bi bi-box-arrow-in-right me-1" /> Check in
          </button>
        ) : (
          <button type="button" className="btn btn-brand" disabled={busy || checkedOut} onClick={() => mark('check-out')}>
            <i className="bi bi-box-arrow-right me-1" /> {checkedOut ? 'Checked out' : 'Check out'}
          </button>
        )}
      </PageHeader>

      <div className="stat-grid mb-3">
        <StatCard
          label="Attendance this month"
          value={`${attendance.rate}%`}
          hint={`${attendance.marked} day(s) recorded`}
          icon="bi-activity"
          tone="teal"
        />
        <StatCard
          label="Days present"
          value={attendance.present + attendance.late}
          hint={`${attendance.late} late arrival(s)`}
          icon="bi-check2-circle"
          tone="blue"
        />
        <StatCard
          label="Leave balance used"
          value={`${leaves.approvedDaysThisYear} d`}
          hint={`${leaves.pending} request(s) pending`}
          icon="bi-calendar2-check"
          tone="amber"
        />
        <StatCard
          label="Hours logged"
          value={attendance.workHours}
          hint="This month"
          icon="bi-hourglass-split"
          tone="violet"
        />
      </div>

      <div className="split">
        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-1">
              <div>
                <h2 className="section-title">This month at a glance</h2>
                <p className="section-sub">Attendance recorded since the 1st</p>
              </div>
              <span className="badge-soft badge-present">{attendance.rate}% present</span>
            </div>
            <BarChart data={monthlyRows} valueKey="total" />
          </section>

          <section className="card-surface">
            <div className="d-flex align-items-center justify-content-between p-3 pb-2">
              <h2 className="section-title">Recent leave requests</h2>
              <Link to="/leaves" className="btn btn-sm btn-soft">
                View all
              </Link>
            </div>
            {leaves.recent.length === 0 ? (
              <EmptyState icon="bi-calendar2" title="No leave requests yet" text="Requests you submit will appear here." />
            ) : (
              <div className="table-wrap border-0">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Dates</th>
                      <th>Days</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaves.recent.map((leave) => (
                      <tr key={leave._id}>
                        <td className="text-capitalize cell-strong">{leave.type}</td>
                        <td>{fmtDate(leave.from)}</td>
                        <td className="num">{leave.days}</td>
                        <td>
                          <StatusBadge status={leave.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card-surface">
            <div className="d-flex align-items-center justify-content-between p-3 pb-2">
              <h2 className="section-title">Training progress</h2>
              <Link to="/trainings" className="btn btn-sm btn-soft">
                Browse programmes
              </Link>
            </div>
            <div className="px-3 pb-3">
              {trainings.length === 0 ? (
                <EmptyState icon="bi-mortarboard" title="No programmes yet" text="Enrol in a programme to track it here." />
              ) : (
                trainings.map((training) => (
                  <div key={training._id} className="list-row flex-column align-items-stretch gap-2">
                    <div className="d-flex justify-content-between gap-2 w-100">
                      <div>
                        <div className="cell-strong">{training.title}</div>
                        <div className="cell-sub">
                          {fmtDate(training.startDate)} <span className="dot-sep" /> {training.mode}
                        </div>
                      </div>
                      <StatusBadge status={training.myStatus} />
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <ProgressBar value={training.progress} />
                      <span className="tiny num">{training.progress}%</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <h2 className="section-title mb-3">Today</h2>
            <div className="d-flex align-items-center gap-2 mb-3">
              <StatusBadge status={today?.status || 'not marked'} />
              {today?.checkIn ? (
                <span className="tiny text-muted-soft">
                  In {fmtTime(today.checkIn)}
                  {today.checkOut ? ` · Out ${fmtTime(today.checkOut)}` : ''}
                </span>
              ) : (
                <span className="tiny text-muted-soft">You have not checked in yet.</span>
              )}
            </div>
            <div className="quick-grid">
              <Link to="/attendance" className="quick-tile">
                <i className="bi bi-clock-history" />
                <strong>My attendance</strong>
                <span>History & hours</span>
              </Link>
              <Link to="/leaves" className="quick-tile">
                <i className="bi bi-calendar2-plus" />
                <strong>Apply leave</strong>
                <span>{leaves.pending} pending</span>
              </Link>
              <Link to="/profile" className="quick-tile">
                <i className="bi bi-person-vcard" />
                <strong>My profile</strong>
                <span>Contact details</span>
              </Link>
              <Link to="/trainings" className="quick-tile">
                <i className="bi bi-mortarboard" />
                <strong>Training</strong>
                <span>{trainings.length} enrolled</span>
              </Link>
            </div>
          </section>

          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-2">
              <h2 className="section-title">Announcements</h2>
              <Link to="/announcements" className="tiny">
                All
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="tiny text-muted-soft mb-0">Nothing posted yet.</p>
            ) : (
              announcements.map((item) => (
                <Link to="/announcements" key={item._id} className="list-row text-reset">
                  <div>
                    <div className="cell-strong">{item.title}</div>
                    <div className="cell-sub">
                      {item.authorName} <span className="dot-sep" /> {timeAgo(item.createdAt)}
                    </div>
                  </div>
                  {item.pinned ? <i className="bi bi-pin-angle ms-auto text-muted-soft" /> : null}
                </Link>
              ))
            )}
          </section>

          <section className="card-surface pad">
            <h2 className="section-title mb-3">Leave usage this year</h2>
            {Object.keys(leaves.byType).length === 0 ? (
              <p className="tiny text-muted-soft mb-0">No approved leave yet this year.</p>
            ) : (
              Object.entries(leaves.byType).map(([type, days]) => (
                <div key={type} className="d-flex justify-content-between align-items-center py-1">
                  <span className="text-capitalize tiny">{type}</span>
                  <span className="badge-soft badge-approved">{days} day(s)</span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </>
  )
}
