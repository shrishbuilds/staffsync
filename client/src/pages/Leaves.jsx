import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiMessage } from '../api/client.js'
import { pushToast } from '../app/uiSlice.js'
import { useFetch } from '../hooks/useFetch.js'
import {
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
  fmtDate,
  fmtRange,
} from '../components/ui.jsx'

const TYPES = ['casual', 'sick', 'earned', 'unpaid', 'maternity']
const STATUSES = ['pending', 'approved', 'rejected', 'cancelled']

const daysBetween = (from, to) => {
  if (!from || !to) return 0
  const start = new Date(from)
  const end = new Date(to)
  if (end < start) return 0
  return Math.floor((end - start) / 86400000) + 1
}

const isoDate = (offset = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

export default function Leaves() {
  const { user } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const location = useLocation()
  const role = user?.role || 'employee'

  const mode = location.pathname.endsWith('/team')
    ? 'team'
    : location.pathname.endsWith('/manage')
      ? 'manage'
      : 'mine'

  const tabs = [
    ...(role === 'hr' ? [{ key: 'manage', label: 'All requests' }] : []),
    ...(role === 'manager' || role === 'hr' ? [{ key: 'team', label: 'My team' }] : []),
    { key: 'mine', label: 'My leaves' },
  ].filter((tab) => (role === 'hr' || role === 'manager' ? true : tab.key === 'mine'))

  const [tab, setTab] = useState(role === 'employee' ? 'mine' : mode === 'mine' ? tabs[0].key : mode)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const [applyOpen, setApplyOpen] = useState(false)
  const [applyForm, setApplyForm] = useState({ type: 'casual', from: isoDate(1), to: isoDate(1), reason: '' })
  const [applyErrors, setApplyErrors] = useState({})
  const [applying, setApplying] = useState(false)

  const [review, setReview] = useState(null)
  const [reviewForm, setReviewForm] = useState({ status: 'approved', decisionNote: '' })
  const [reviewing, setReviewing] = useState(false)

  const mine = useFetch(`/leaves/me?page=${page}&limit=8${statusFilter ? `&status=${statusFilter}` : ''}`, {
    enabled: tab === 'mine',
    deps: [page, statusFilter],
  })
  const team = useFetch(`/leaves/team?page=${page}&limit=8${statusFilter ? `&status=${statusFilter}` : ''}`, {
    enabled: tab === 'team',
    deps: [page, statusFilter],
  })
  const all = useFetch(
    `/leaves?page=${page}&limit=10${statusFilter ? `&status=${statusFilter}` : ''}${typeFilter ? `&type=${typeFilter}` : ''}`,
    { enabled: tab === 'manage', deps: [page, statusFilter, typeFilter] },
  )

  const current = tab === 'team' ? team : tab === 'manage' ? all : mine
  const rows = current.data || []

  const switchTab = (key) => {
    setTab(key)
    setPage(1)
    setStatusFilter('')
    setTypeFilter('')
  }

  const submitApply = async (event) => {
    event.preventDefault()
    const errors = {}
    if (!applyForm.reason.trim() || applyForm.reason.trim().length < 5) errors.reason = 'Tell us briefly why'
    if (daysBetween(applyForm.from, applyForm.to) === 0) errors.to = 'End date must be on or after the start date'
    setApplyErrors(errors)
    if (Object.keys(errors).length) return

    setApplying(true)
    try {
      await api.post('/leaves', applyForm)
      dispatch(pushToast('Leave request submitted'))
      setApplyOpen(false)
      setApplyForm({ type: 'casual', from: isoDate(1), to: isoDate(1), reason: '' })
      setTab('mine')
      await mine.reload(true)
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
    } finally {
      setApplying(false)
    }
  }

  const cancelLeave = async (id) => {
    try {
      await api.patch(`/leaves/${id}/cancel`)
      dispatch(pushToast('Request cancelled'))
      await current.reload(true)
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
    }
  }

  const openReview = (leave, status) => {
    setReview(leave)
    setReviewForm({ status, decisionNote: '' })
  }

  const submitReview = async (event) => {
    event.preventDefault()
    setReviewing(true)
    try {
      await api.patch(`/leaves/${review._id}/review`, reviewForm)
      dispatch(pushToast(`Request ${reviewForm.status}`))
      setReview(null)
      await current.reload(true)
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
    } finally {
      setReviewing(false)
    }
  }

  const summary = mine.extra?.summary || {}

  return (
    <>
      <PageHeader
        title={
          tab === 'manage' ? 'All leave requests' : tab === 'team' ? 'Team leave requests' : 'My leaves'
        }
        subtitle={
          tab === 'manage'
            ? 'Every request across the company, with review history'
            : tab === 'team'
              ? 'Approve or decline requests from your direct reports'
              : 'Apply for leave and follow the status of each request'
        }
      >
        <button type="button" className="btn btn-brand" onClick={() => setApplyOpen(true)}>
          <i className="bi bi-plus-lg me-1" /> Apply for leave
        </button>
      </PageHeader>

      {tab === 'mine' ? (
        <div className="stat-grid mb-3">
          <StatCard label="Pending" value={summary.pending || 0} icon="bi-hourglass-split" tone="amber" />
          <StatCard label="Approved" value={summary.approved || 0} icon="bi-check2-circle" tone="teal" />
          <StatCard label="Rejected" value={summary.rejected || 0} icon="bi-x-circle" tone="rose" />
          <StatCard
            label="Approved days"
            value={`${summary.approvedDaysThisYear || 0} d`}
            hint="This calendar year"
            icon="bi-calendar2-check"
            tone="violet"
          />
        </div>
      ) : null}

      <div className="d-flex justify-content-between gap-3 flex-wrap mb-3">
        <div className="pill-tabs">
          {tabs.map((item) => (
            <button
              type="button"
              key={item.key}
              className={tab === item.key ? 'active' : ''}
              onClick={() => switchTab(item.key)}
            >
              {item.label}
              {item.key === 'team' && team.extra?.pending ? (
                <span className="ms-1 badge-soft badge-pending">{team.extra.pending}</span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="d-flex gap-2">
          <select
            className="form-select"
            style={{ maxWidth: 170 }}
            value={statusFilter}
            onChange={(event) => {
              setPage(1)
              setStatusFilter(event.target.value)
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status} className="text-capitalize">
                {status}
              </option>
            ))}
          </select>
          {tab === 'manage' ? (
            <select
              className="form-select"
              style={{ maxWidth: 160 }}
              value={typeFilter}
              onChange={(event) => {
                setPage(1)
                setTypeFilter(event.target.value)
              }}
            >
              <option value="">All types</option>
              {TYPES.map((type) => (
                <option key={type} value={type} className="text-capitalize">
                  {type}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      <section className="card-surface">
        {current.loading && !rows.length ? (
          <Loading label="Loading leave requests…" />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="bi-calendar2-x"
            title="No leave requests here"
            text={tab === 'mine' ? 'Apply for leave and it will show up in this list.' : 'Nothing matches the current filters.'}
          />
        ) : (
          <div className="table-wrap border-0">
            <table className="data-table">
              <thead>
                <tr>
                  {tab !== 'mine' ? <th>Employee</th> : null}
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th>Reason</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((leave) => (
                  <tr key={leave._id}>
                    {tab !== 'mine' ? (
                      <td>
                        <div className="cell-strong">{leave.employee?.name}</div>
                        <div className="cell-sub">
                          {leave.employee?.employeeCode} · {leave.employee?.department}
                        </div>
                      </td>
                    ) : null}
                    <td className="text-capitalize cell-strong">{leave.type}</td>
                    <td>
                      <div>{fmtRange(leave.from, leave.to)}</div>
                      <div className="cell-sub">{fmtDate(leave.createdAt)} submitted</div>
                    </td>
                    <td className="num">{leave.days}</td>
                    <td>
                      <StatusBadge status={leave.status} />
                      {leave.reviewerName ? <div className="cell-sub">{leave.reviewerName}</div> : null}
                    </td>
                    <td style={{ maxWidth: 260 }}>
                      <div className="cell-sub text-truncate" title={leave.reason}>
                        {leave.reason}
                      </div>
                      {leave.decisionNote ? (
                        <div className="cell-sub fst-italic">“{leave.decisionNote}”</div>
                      ) : null}
                    </td>
                    <td className="text-end">
                      {leave.status === 'pending' && tab === 'mine' ? (
                        <button type="button" className="btn btn-sm btn-soft" onClick={() => cancelLeave(leave._id)}>
                          Cancel
                        </button>
                      ) : null}
                      {leave.status === 'pending' && tab !== 'mine' ? (
                        <div className="d-flex gap-1 justify-content-end">
                          <button type="button" className="btn btn-sm btn-accent" onClick={() => openReview(leave, 'approved')}>
                            Approve
                          </button>
                          <button type="button" className="btn btn-sm btn-ghost" onClick={() => openReview(leave, 'rejected')}>
                            Decline
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-3 pb-3">
          <Pagination meta={current.meta} onPage={setPage} />
        </div>
      </section>

      <Modal
        open={applyOpen}
        title="Apply for leave"
        onClose={() => setApplyOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setApplyOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="apply-leave-form" className="btn btn-brand" disabled={applying}>
              {applying ? 'Submitting…' : 'Submit request'}
            </button>
          </>
        }
      >
        <form id="apply-leave-form" onSubmit={submitApply}>
          <div className="row g-3">
            <Field label="Leave type" className="col-sm-6">
              <select
                className="form-select"
                value={applyForm.type}
                onChange={(event) => setApplyForm({ ...applyForm, type: event.target.value })}
              >
                {TYPES.map((type) => (
                  <option key={type} value={type} className="text-capitalize">
                    {type}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Total days" className="col-sm-6">
              <input
                className="form-control num"
                value={daysBetween(applyForm.from, applyForm.to)}
                readOnly
              />
            </Field>
            <Field label="From" className="col-sm-6">
              <input
                type="date"
                className="form-control"
                value={applyForm.from}
                onChange={(event) => setApplyForm({ ...applyForm, from: event.target.value })}
              />
            </Field>
            <Field label="To" error={applyErrors.to} className="col-sm-6">
              <input
                type="date"
                className={`form-control ${applyErrors.to ? 'is-invalid' : ''}`}
                value={applyForm.to}
                onChange={(event) => setApplyForm({ ...applyForm, to: event.target.value })}
              />
            </Field>
            <Field label="Reason" error={applyErrors.reason} className="col-12">
              <textarea
                className={`form-control ${applyErrors.reason ? 'is-invalid' : ''}`}
                rows={3}
                maxLength={500}
                value={applyForm.reason}
                placeholder="Helps your manager decide faster"
                onChange={(event) => setApplyForm({ ...applyForm, reason: event.target.value })}
              />
            </Field>
          </div>
          <p className="hint mt-3 mb-0">
            Requests go to your reporting manager. Without a manager they are routed to HR.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(review)}
        title={`${reviewForm.status === 'approved' ? 'Approve' : 'Decline'} leave request`}
        onClose={() => setReview(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setReview(null)}>
              Cancel
            </button>
            <button
              type="submit"
              form="review-leave-form"
              className={`btn ${reviewForm.status === 'approved' ? 'btn-accent' : 'btn-brand'}`}
              disabled={reviewing}
            >
              {reviewing ? 'Saving…' : reviewForm.status === 'approved' ? 'Approve request' : 'Decline request'}
            </button>
          </>
        }
      >
        {review ? (
          <form id="review-leave-form" onSubmit={submitReview}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <div className="cell-strong">{review.employee?.name}</div>
                <div className="cell-sub text-capitalize">
                  {review.type} · {review.days} day(s) · {fmtRange(review.from, review.to)}
                </div>
              </div>
              <StatusBadge status={review.status} />
            </div>
            <p className="tiny text-muted-soft">{review.reason}</p>
            <Field label="Note to the employee">
              <textarea
                className="form-control"
                rows={3}
                maxLength={300}
                value={reviewForm.decisionNote}
                placeholder="Optional context for the decision"
                onChange={(event) => setReviewForm({ ...reviewForm, decisionNote: event.target.value })}
              />
            </Field>
          </form>
        ) : null}
      </Modal>
    </>
  )
}
