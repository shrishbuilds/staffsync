import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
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
  fmtRange,
  number,
} from '../../components/ui.jsx'

export default function HrDashboard() {
  const dispatch = useDispatch()
  const { data, loading, error, reload } = useFetch('/dashboard/hr')
  const [busyId, setBusyId] = useState(null)

  if (loading && !data) return <Loading label="Aggregating company data…" />
  if (error) {
    return (
      <div className="banner warn">
        <i className="bi bi-exclamation-triangle" />
        {error}
      </div>
    )
  }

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

  const departments = data.headcount.byDepartment
  const maxDepartment = Math.max(1, ...departments.map((row) => row.count))

  return (
    <>
      <PageHeader title="Company overview" subtitle="Headcount, attendance and approvals across StaffSync">
        <Link to="/reports" className="btn btn-soft">
          <i className="bi bi-bar-chart me-1" /> Reports
        </Link>
        <Link to="/employees" className="btn btn-brand">
          <i className="bi bi-person-plus me-1" /> Add employee
        </Link>
      </PageHeader>

      <div className="stat-grid mb-3">
        <StatCard
          label="Total headcount"
          value={number(data.headcount.total)}
          hint={`${data.headcount.newThisMonth} joined this month`}
          icon="bi-people"
          tone="blue"
        />
        <StatCard
          label="Attendance today"
          value={`${data.attendanceToday.rate}%`}
          hint={`${data.attendanceToday.present} present · ${data.attendanceToday.onLeave} on leave`}
          icon="bi-activity"
          tone="teal"
        />
        <StatCard
          label="Pending leave"
          value={data.pendingLeaves}
          hint="Across all departments"
          icon="bi-hourglass-split"
          tone="amber"
        />
        <StatCard
          label="Active training"
          value={data.activeTrainings}
          hint={`${data.announcementsThisMonth} announcement(s) this month`}
          icon="bi-mortarboard"
          tone="violet"
        />
      </div>

      <div className="split">
        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-1">
              <div>
                <h2 className="section-title">Headcount trend</h2>
                <p className="section-sub">Active employees over the last six months</p>
              </div>
              <span className="badge-soft badge-present">+{data.headcount.newThisMonth} this month</span>
            </div>
            <BarChart data={data.headcountTrend} valueKey="total" />
          </section>

          <section className="card-surface">
            <div className="d-flex justify-content-between align-items-center p-3 pb-2">
              <div>
                <h2 className="section-title">Department breakdown</h2>
                <p className="section-sub">Headcount and average monthly salary</p>
              </div>
              <Link to="/reports" className="btn btn-sm btn-soft">
                Details
              </Link>
            </div>
            <div className="table-wrap border-0">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Headcount</th>
                    <th style={{ minWidth: 120 }}>Share</th>
                    <th>Avg. salary</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((row) => (
                    <tr key={row.department}>
                      <td className="cell-strong">{row.department}</td>
                      <td className="num">{row.count}</td>
                      <td>
                        <ProgressBar value={(row.count / maxDepartment) * 100} />
                      </td>
                      <td className="num">₹{number(row.avgSalary)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card-surface">
            <div className="d-flex justify-content-between align-items-center p-3 pb-2">
              <h2 className="section-title">Recent hires</h2>
              <Link to="/employees" className="btn btn-sm btn-soft">
                Directory
              </Link>
            </div>
            <div className="px-3 pb-3">
              {data.recentHires.length === 0 ? (
                <EmptyState icon="bi-person-plus" title="No hires yet" />
              ) : (
                data.recentHires.map((hire) => (
                  <div key={hire._id} className="list-row">
                    <div className="flex-grow-1">
                      <div className="cell-strong">{hire.name}</div>
                      <div className="cell-sub">
                        {hire.designation} · {hire.department}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="tiny num">{hire.employeeCode}</div>
                      <div className="cell-sub">{fmtDate(hire.joinDate)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="d-flex flex-column gap-3">
          <section className="card-surface">
            <div className="d-flex justify-content-between align-items-center p-3 pb-2">
              <h2 className="section-title">Leave approvals</h2>
              <Link to="/leaves/manage" className="btn btn-sm btn-soft">
                All
              </Link>
            </div>
            {data.pendingLeaveRequests.length === 0 ? (
              <EmptyState icon="bi-check2-all" title="Nothing pending" text="Every request has been reviewed." />
            ) : (
              <div className="px-3 pb-3">
                {data.pendingLeaveRequests.map((leave) => (
                  <div key={leave._id} className="list-row flex-column align-items-stretch gap-2">
                    <div className="d-flex justify-content-between gap-2">
                      <div>
                        <div className="cell-strong">{leave.employee?.name}</div>
                        <div className="cell-sub text-capitalize">
                          {leave.type} · {leave.days} day(s) · {fmtRange(leave.from, leave.to)}
                        </div>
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
            <h2 className="section-title mb-2">Quick actions</h2>
            <div className="quick-grid">
              <Link to="/employees" className="quick-tile">
                <i className="bi bi-person-vcard" />
                <strong>Employee records</strong>
                <span>Add, edit, deactivate</span>
              </Link>
              <Link to="/attendance" className="quick-tile">
                <i className="bi bi-clock-history" />
                <strong>Attendance</strong>
                <span>Review & correct</span>
              </Link>
              <Link to="/announcements" className="quick-tile">
                <i className="bi bi-megaphone" />
                <strong>Announce</strong>
                <span>Reach everyone</span>
              </Link>
              <Link to="/reports" className="quick-tile">
                <i className="bi bi-graph-up" />
                <strong>Analytics</strong>
                <span>Trends & payroll</span>
              </Link>
            </div>
          </section>

          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-2">
              <h2 className="section-title">Today</h2>
              <span className="badge-soft badge-present">{data.attendanceToday.rate}% in</span>
            </div>
            <div className="d-flex justify-content-between py-1 tiny">
              <span className="text-muted-soft">Present</span>
              <span className="num fw-semibold">{data.attendanceToday.present}</span>
            </div>
            <div className="d-flex justify-content-between py-1 tiny">
              <span className="text-muted-soft">Late</span>
              <span className="num fw-semibold">{data.attendanceToday.late}</span>
            </div>
            <div className="d-flex justify-content-between py-1 tiny">
              <span className="text-muted-soft">On leave</span>
              <span className="num fw-semibold">{data.attendanceToday.onLeave}</span>
            </div>
            <div className="d-flex justify-content-between py-1 tiny">
              <span className="text-muted-soft">Not marked</span>
              <span className="num fw-semibold">{data.attendanceToday.absent}</span>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
