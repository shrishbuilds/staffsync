import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFetch } from '../hooks/useFetch.js'
import {
  Avatar,
  EmptyState,
  Loading,
  PageHeader,
  StatCard,
  StatusBadge,
  fmtDate,
} from '../components/ui.jsx'

export default function Team() {
  const [query, setQuery] = useState('')
  const { data, loading, error } = useFetch('/employees/team')

  const filtered = useMemo(() => {
    if (!data) return []
    if (!query.trim()) return data
    const needle = query.toLowerCase()
    return data.filter(
      (member) =>
        member.name.toLowerCase().includes(needle) ||
        member.designation.toLowerCase().includes(needle) ||
        member.department.toLowerCase().includes(needle) ||
        member.employeeCode.toLowerCase().includes(needle),
    )
  }, [data, query])

  if (loading && !data) return <Loading label="Loading your team…" />
  if (error) {
    return (
      <div className="banner warn">
        <i className="bi bi-exclamation-triangle" /> {error}
      </div>
    )
  }

  const present = (data || []).filter((member) => ['present', 'late'].includes(member.todayStatus)).length
  const pending = (data || []).reduce((sum, member) => sum + member.pendingLeaves, 0)

  return (
    <>
      <PageHeader title="My team" subtitle="Everyone who reports to you, with today's status">
        <Link to="/leaves/team" className="btn btn-soft">
          <i className="bi bi-inbox me-1" /> Leave requests
          {pending ? <span className="badge-soft badge-pending ms-2">{pending}</span> : null}
        </Link>
        <Link to="/attendance" className="btn btn-brand">
          <i className="bi bi-clock-history me-1" /> Team attendance
        </Link>
      </PageHeader>

      <div className="stat-grid mb-3">
        <StatCard label="Team size" value={data?.length || 0} icon="bi-people" tone="blue" />
        <StatCard label="In today" value={present} icon="bi-check2-circle" tone="teal" />
        <StatCard label="Pending leave requests" value={pending} icon="bi-hourglass-split" tone="amber" />
        <StatCard
          label="Not marked today"
          value={Math.max(0, (data?.length || 0) - present)}
          icon="bi-dash-circle"
          tone="violet"
        />
      </div>

      <section className="card-surface pad mb-3">
        <input
          className="form-control"
          placeholder="Search by name, code, designation or department"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon="bi-people"
          title={data?.length ? 'No matches' : 'No team members yet'}
          text={data?.length ? 'Try another search term.' : 'Ask HR to assign team members to you.'}
        />
      ) : (
        <div className="row g-3">
          {filtered.map((member, index) => (
            <div className="col-md-6 col-xl-4" key={member._id}>
              <article className="training-card">
                <div className="d-flex align-items-center gap-2">
                  <Avatar name={member.name} index={index} />
                  <div>
                    <div className="cell-strong">{member.name}</div>
                    <div className="cell-sub">
                      {member.designation} · {member.employeeCode}
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center">
                  <span className="tiny text-muted-soft">Today</span>
                  <StatusBadge status={member.todayStatus} />
                </div>

                <div className="meta-line">
                  <span>
                    <i className="bi bi-building me-1" /> {member.department}
                  </span>
                  <span>
                    <i className="bi bi-envelope me-1" /> {member.email}
                  </span>
                  {member.phone ? (
                    <span>
                      <i className="bi bi-telephone me-1" /> {member.phone}
                    </span>
                  ) : null}
                  <span>
                    <i className="bi bi-calendar3 me-1" /> Joined {fmtDate(member.joinDate)}
                  </span>
                </div>

                {member.skills?.length ? (
                  <div className="d-flex flex-wrap gap-1">
                    {member.skills.slice(0, 4).map((skill) => (
                      <span key={skill} className="badge-soft badge-general">
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="d-flex justify-content-between align-items-center mt-auto">
                  <span className="tiny text-muted-soft">
                    {member.pendingLeaves > 0
                      ? `${member.pendingLeaves} leave request(s) pending`
                      : 'No pending requests'}
                  </span>
                  <Link to="/leaves/team" className="btn btn-sm btn-soft">
                    Review
                  </Link>
                </div>
              </article>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
