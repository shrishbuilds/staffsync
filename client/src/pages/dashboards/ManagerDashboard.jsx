import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiMessage } from '../../api/client.js'
import { pushToast } from '../../app/uiSlice.js'
import { useFetch } from '../../hooks/useFetch.js'
import {
  Avatar,
  EmptyState,
  Loading,
  PageHeader,
  ProgressBar,
  StatCard,
  StatusBadge,
  fmtDate,
  fmtRange,
  timeAgo,
} from '../../components/ui.jsx'

export default function ManagerDashboard() {
  const user = useSelector((state) => state.auth.user)
  const dispatch = useDispatch()
  const { data, loading, error, reload } = useFetch('/dashboard/manager')
  const [busyId, setBusyId] = useState(null)

  if (loading && !data) return <Loading label="Loading your team…" />
  if (error) {
    return (
      <div className="banner warn">
        <i className="bi bi-exclamation-triangle" />
        {error}
      </div>
    )
  }
  if (!data || data.empty) {
    return <EmptyState icon="bi-people" title="No team assigned yet" text="Ask HR to set you as the reporting manager for your team." />
  }

  const averageRate = data.performance.length
    ? Math.round(data.performance.reduce((sum, row) => sum + row.rate, 0) / data.performance.length)
    : 0
  const onTrack = data.performance.filter((row) => row.rate >= 80).length

  const decide = async (id, status) => {
    setBusyId(id)
    try {
      await api.patch(`/leaves/${id}/review`, { status })
      dispatch(pushToast(`Request ${status}`))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        title={`Team overview`}
        subtitle={`${user?.employee?.designation || 'Manager'} · ${user?.employee?.department || ''}`}
      >
        <Link to="/leaves/team" className="btn btn-soft">
          <i className="bi bi-inbox me-1" /> Leave queue
          {data.pendingLeaves ? <span className="badge-soft badge-pending ms-2">{data.pendingLeaves}</span> : null}
        </Link>
        <Link to="/team" className="btn btn-brand">
          <i className="bi bi-people me-1" /> Manage team
        </Link>
      </PageHeader>

      <div className="stat-grid mb-3">
        <StatCard label="Team size" value={data.teamSize} hint={`${onTrack} on track`} icon="bi-people" tone="blue" />
        <StatCard
          label="Present today"
          value={data.attendanceToday.present + data.attendanceToday.late}
          hint={`${data.attendanceToday.late} late · ${data.attendanceToday.absent} not marked`}
          icon="bi-check2-circle"
          tone="teal"
        />
        <StatCard
          label="Average attendance"
          value={`${averageRate}%`}
          hint="Last 30 days"
          icon="bi-activity"
          tone="violet"
        />
        <StatCard
          label="Pending approvals"
          value={data.pendingLeaves}
          hint="Awaiting your decision"
          icon="bi-hourglass-split"
          tone="amber"
        />
      </div>

      <div className="split">
        <div className="d-flex flex-column gap-3">
          <section className="card-surface">
            <div className="d-flex justify-content-between align-items-center p-3 pb-2">
              <div>
                <h2 className="section-title">Team performance</h2>
                <p className="section-sub">Attendance rate over the last 30 days</p>
              </div>
              <Link to="/team" className="btn btn-sm btn-soft">
                Full team
              </Link>
            </div>
            {data.performance.length === 0 ? (
              <EmptyState icon="bi-person-plus" title="No direct reports" text="Your team will appear here once HR assigns members." />
            ) : (
              <div className="table-wrap border-0">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Team member</th>
                      <th>Present</th>
                      <th>Hours</th>
                      <th style={{ minWidth: 140 }}>Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.performance.map((row, index) => (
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
                        <td className="num">
                          {row.present}/{row.total}
                        </td>
                        <td className="num">{row.hours}</td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <ProgressBar value={row.rate} tone={row.rate >= 80 ? 'teal' : 'alt'} />
                            <span className="tiny num">{row.rate}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card-surface">
            <div className="d-flex justify-content-between align-items-center p-3 pb-2">
              <h2 className="section-title">Upcoming training</h2>
              <Link to="/trainings" className="btn btn-sm btn-soft">
                Manage
              </Link>
            </div>
            <div className="px-3 pb-3">
              {data.trainings.length === 0 ? (
                <EmptyState icon="bi-mortarboard" title="Nothing scheduled" text="Create a programme from the training page." />
              ) : (
                data.trainings.map((training) => (
                  <div key={training._id} className="list-row">
                    <div className="notif-icon">
                      <i className="bi bi-mortarboard" />
                    </div>
                    <div className="flex-grow-1">
                      <div className="cell-strong">{training.title}</div>
                      <div className="cell-sub">
                        {fmtDate(training.startDate)} <span className="dot-sep" /> {training.mode}
                      </div>
                    </div>
                    <StatusBadge status={training.status} />
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="d-flex flex-column gap-3">
          <section className="card-surface">
            <div className="p-3 pb-2">
              <h2 className="section-title">Leave requests</h2>
              <p className="section-sub">Approve or decline in one click</p>
            </div>
            {data.pendingLeaveRequests.length === 0 ? (
              <EmptyState icon="bi-check2-all" title="Queue is clear" text="No pending requests from your team." />
            ) : (
              <div className="px-3 pb-3">
                {data.pendingLeaveRequests.map((leave) => (
                  <div key={leave._id} className="list-row flex-column align-items-stretch gap-2">
                    <div className="d-flex justify-content-between gap-2">
                      <div>
                        <div className="cell-strong">{leave.employee?.name}</div>
                        <div className="cell-sub text-capitalize">
                          {leave.type} · {leave.days} day(s)
                        </div>
                        <div className="cell-sub">{fmtRange(leave.from, leave.to)}</div>
                      </div>
                      <StatusBadge status={leave.status} />
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-accent flex-grow-1"
                        disabled={busyId === leave._id}
                        onClick={() => decide(leave._id, 'approved')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost flex-grow-1"
                        disabled={busyId === leave._id}
                        onClick={() => decide(leave._id, 'rejected')}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-2">
              <h2 className="section-title">Announcements</h2>
              <Link to="/announcements" className="tiny">
                All
              </Link>
            </div>
            {data.announcements.length === 0 ? (
              <p className="tiny text-muted-soft mb-0">Nothing posted yet.</p>
            ) : (
              data.announcements.map((item) => (
                <div className="list-row" key={item._id}>
                  <div>
                    <div className="cell-strong">{item.title}</div>
                    <div className="cell-sub">{timeAgo(item.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </>
  )
}
