import { useFetch } from '../hooks/useFetch.js'
import {
  Avatar,
  BarChart,
  EmptyState,
  Loading,
  PageHeader,
  ProgressBar,
  StatCard,
  fmtDate,
  money,
  number,
} from '../components/ui.jsx'

const LEAVE_LABELS = {
  casual: 'Casual',
  sick: 'Sick',
  earned: 'Earned',
  unpaid: 'Unpaid',
  maternity: 'Maternity',
}

export default function Reports() {
  const { data, loading, error } = useFetch('/dashboard/reports')

  if (loading && !data) return <Loading label="Building your report…" />
  if (error) {
    return (
      <div className="banner warn">
        <i className="bi bi-exclamation-triangle" /> {error}
      </div>
    )
  }

  const leaveRows = Object.entries(data.leaveDistribution || {}).map(([type, stats]) => ({
    type,
    label: LEAVE_LABELS[type] || type,
    ...stats,
  }))
  const maxLeaveDays = Math.max(1, ...leaveRows.map((row) => row.days))

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        subtitle="Attendance, headcount, leave and training performance across the company"
      />

      <div className="stat-grid mb-3">
        <StatCard label="Headcount" value={number(data.totals.headcount)} icon="bi-people" tone="blue" />
        <StatCard
          label="Monthly payroll"
          value={money(data.totals.monthlyPayroll)}
          hint="Sum of department averages"
          icon="bi-cash-stack"
          tone="teal"
        />
        <StatCard
          label="Approved leave days"
          value={data.totals.approvedLeaveDays}
          hint="All time"
          icon="bi-calendar2-check"
          tone="amber"
        />
        <StatCard
          label="Programmes tracked"
          value={data.trainingCompletion.length}
          icon="bi-mortarboard"
          tone="violet"
        />
      </div>

      <div className="split">
        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <div className="d-flex justify-content-between align-items-start mb-1 flex-wrap gap-2">
              <div>
                <h2 className="section-title">Attendance trend</h2>
                <p className="section-sub">Present vs late arrivals, last six months</p>
              </div>
              <div className="chart-legend">
                <span>Present</span>
                <span className="alt">Late</span>
              </div>
            </div>
            <BarChart data={data.attendanceTrend} valueKey="present" compareKey="late" />
          </section>

          <section className="card-surface">
            <div className="p-3 pb-2">
              <h2 className="section-title">Departments</h2>
              <p className="section-sub">Headcount, payroll average and 30-day attendance</p>
            </div>
            <div className="table-wrap border-0">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Headcount</th>
                    <th>Avg. salary</th>
                    <th style={{ minWidth: 140 }}>Attendance (30d)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.departments.map((row) => (
                    <tr key={row.department}>
                      <td className="cell-strong">{row.department}</td>
                      <td className="num">{row.headcount}</td>
                      <td className="num">{money(row.avgSalary)}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <ProgressBar value={row.attendanceRate} tone={row.attendanceRate >= 80 ? 'teal' : 'alt'} />
                          <span className="tiny num">{row.attendanceRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card-surface pad">
            <h2 className="section-title">Training completion</h2>
            <p className="section-sub mb-3">Completed participants per programme</p>
            {data.trainingCompletion.length === 0 ? (
              <EmptyState icon="bi-mortarboard" title="No programmes yet" />
            ) : (
              data.trainingCompletion.map((row) => (
                <div key={row.title} className="mb-3">
                  <div className="d-flex justify-content-between gap-2">
                    <span className="cell-strong">{row.title}</span>
                    <span className="tiny text-muted-soft">
                      {row.completed}/{row.enrolled} · {row.rate}%
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={row.rate} tone={row.rate >= 70 ? 'teal' : 'alt'} />
                  </div>
                </div>
              ))
            )}
          </section>
        </div>

        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <h2 className="section-title">Leave distribution</h2>
            <p className="section-sub mb-3">Approved days by type</p>
            {leaveRows.length === 0 ? (
              <p className="tiny text-muted-soft mb-0">No approved leave recorded.</p>
            ) : (
              leaveRows.map((row) => (
                <div key={row.type} className="mb-3">
                  <div className="d-flex justify-content-between tiny mb-1">
                    <span className="fw-semibold">{row.label}</span>
                    <span className="num text-muted-soft">
                      {row.days} day(s) · {row.requests} request(s)
                    </span>
                  </div>
                  <ProgressBar value={(row.days / maxLeaveDays) * 100} />
                </div>
              ))
            )}
          </section>

          <section className="card-surface">
            <div className="p-3 pb-2">
              <h2 className="section-title">Top attendance</h2>
              <p className="section-sub">Last 30 days</p>
            </div>
            <div className="px-3 pb-3">
              {data.topPerformers.length === 0 ? (
                <EmptyState icon="bi-graph-up" title="Not enough data" />
              ) : (
                data.topPerformers.map((row, index) => (
                  <div key={row._id} className="list-row">
                    <span className="micro-label" style={{ width: 18 }}>
                      {index + 1}
                    </span>
                    <Avatar name={row.name} size="sm" index={index} />
                    <div className="flex-grow-1">
                      <div className="cell-strong">{row.name}</div>
                      <div className="cell-sub">
                        {row.designation} · {row.department}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="fw-semibold num">{row.rate}%</div>
                      <div className="cell-sub num">{row.hours} h</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card-surface pad">
            <h2 className="section-title mb-2">How these numbers are built</h2>
            <ul className="tiny text-muted-soft mb-0 ps-3" style={{ lineHeight: 1.8 }}>
              <li>Attendance is one record per employee per calendar day.</li>
              <li>Attendance rate counts present and late days in the last 30 days.</li>
              <li>Payroll totals multiply each department average by its headcount.</li>
              <li>Report generated {fmtDate(new Date())}.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}
