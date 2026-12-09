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
  ProgressBar,
  StatusBadge,
  fmtDate,
} from '../components/ui.jsx'

const STATUSES = ['planned', 'ongoing', 'completed', 'cancelled']
const MODES = ['online', 'offline', 'hybrid']

const emptyForm = {
  title: '',
  description: '',
  category: 'Professional skills',
  trainer: '',
  mode: 'online',
  startDate: '',
  endDate: '',
  capacity: 25,
  status: 'planned',
}

export default function Trainings() {
  const { user } = useSelector((state) => state.auth)
  const canManage = ['manager', 'hr'].includes(user?.role)
  const dispatch = useDispatch()

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [mine, setMine] = useState(false)
  const [busy, setBusy] = useState(null)

  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  const [participantsFor, setParticipantsFor] = useState(null)

  const { data, meta, loading, error, reload } = useFetch(
    `/trainings?page=${page}&limit=9${status ? `&status=${status}` : ''}${mine ? '&mine=true' : ''}`,
    { deps: [page, status, mine] },
  )

  const detail = useFetch(participantsFor ? `/trainings/${participantsFor._id}` : null, {
    enabled: Boolean(participantsFor),
    deps: [participantsFor?._id],
  })

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setComposing(true)
  }

  const openEdit = (training) => {
    setEditing(training)
    setForm({
      title: training.title,
      description: training.description || '',
      category: training.category || '',
      trainer: training.trainer || '',
      mode: training.mode,
      startDate: new Date(training.startDate).toISOString().slice(0, 10),
      endDate: new Date(training.endDate).toISOString().slice(0, 10),
      capacity: training.capacity,
      status: training.status,
    })
    setErrors({})
    setComposing(true)
  }

  const save = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.title.trim().length < 4) nextErrors.title = 'At least 4 characters'
    if (!form.startDate || !form.endDate) nextErrors.endDate = 'Both dates are required'
    else if (new Date(form.endDate) < new Date(form.startDate)) nextErrors.endDate = 'End date must follow the start'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      const payload = { ...form, capacity: Number(form.capacity) || 1 }
      if (editing) await api.patch(`/trainings/${editing._id}`, payload)
      else await api.post('/trainings', payload)
      dispatch(pushToast(editing ? 'Programme updated' : 'Programme created'))
      setComposing(false)
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setSaving(false)
    }
  }

  const enrol = async (training) => {
    setBusy(training._id)
    try {
      await api.post(`/trainings/${training._id}/enrol`)
      dispatch(pushToast(`Enrolled in ${training.title}`))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setBusy(null)
    }
  }

  const withdraw = async (training) => {
    setBusy(training._id)
    try {
      await api.delete(`/trainings/${training._id}/enrol`)
      dispatch(pushToast('Withdrawn from the programme'))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setBusy(null)
    }
  }

  const remove = async (training) => {
    if (!window.confirm(`Delete “${training.title}”?`)) return
    try {
      await api.delete(`/trainings/${training._id}`)
      dispatch(pushToast('Programme removed'))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  const updateParticipant = async (employeeId, patch) => {
    try {
      await api.patch(`/trainings/${participantsFor._id}/participants/${employeeId}`, patch)
      await detail.reload(true)
      await reload(true)
      dispatch(pushToast('Participant updated'))
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  return (
    <>
      <PageHeader
        title="Training & development"
        subtitle={canManage ? 'Run programmes and track how the cohort is progressing' : 'Browse programmes and keep learning'}
      >
        {canManage ? (
          <button type="button" className="btn btn-brand" onClick={openCreate}>
            <i className="bi bi-plus-lg me-1" /> New programme
          </button>
        ) : null}
      </PageHeader>

      <div className="d-flex justify-content-between gap-3 flex-wrap mb-3">
        <div className="pill-tabs">
          <button type="button" className={status === '' ? 'active' : ''} onClick={() => { setStatus(''); setPage(1) }}>
            All
          </button>
          {STATUSES.map((item) => (
            <button
              type="button"
              key={item}
              className={status === item ? 'active' : ''}
              onClick={() => {
                setStatus(item)
                setPage(1)
              }}
            >
              <span className="text-capitalize">{item}</span>
            </button>
          ))}
        </div>
        <div className="form-check d-flex align-items-center gap-2">
          <input
            id="mine-only"
            className="form-check-input"
            type="checkbox"
            checked={mine}
            onChange={(event) => {
              setMine(event.target.checked)
              setPage(1)
            }}
          />
          <label htmlFor="mine-only" className="form-check-label tiny">
            Only programmes I am enrolled in
          </label>
        </div>
      </div>

      {loading && !data ? (
        <Loading label="Loading programmes…" />
      ) : error ? (
        <div className="banner warn">
          <i className="bi bi-exclamation-triangle" /> {error}
        </div>
      ) : data?.length === 0 ? (
        <EmptyState
          icon="bi-mortarboard"
          title="No programmes found"
          text={canManage ? 'Create the first programme for your team.' : 'New programmes will appear here.'}
        />
      ) : (
        <div className="row g-3">
          {data.map((training) => {
            const started = new Date(training.startDate) <= new Date()
            return (
              <div className="col-md-6 col-xl-4" key={training._id}>
                <article className="training-card">
                  <div className="d-flex justify-content-between gap-2 align-items-start">
                    <div>
                      <span className="micro-label">{training.category || 'Training'}</span>
                      <h3 className="mt-1">{training.title}</h3>
                    </div>
                    <StatusBadge status={training.status} />
                  </div>

                  <p className="tiny text-muted-soft mb-0" style={{ lineHeight: 1.6 }}>
                    {training.description || 'No description yet.'}
                  </p>

                  <div className="meta-line">
                    <span>
                      <i className="bi bi-calendar3 me-1" />
                      {fmtDate(training.startDate)} – {fmtDate(training.endDate)}
                    </span>
                    <span>
                      <i className="bi bi-laptop me-1" /> {training.mode}
                    </span>
                    {training.trainer ? (
                      <span>
                        <i className="bi bi-person-video3 me-1" /> {training.trainer}
                      </span>
                    ) : null}
                  </div>

                  <div className="d-flex align-items-center gap-2 tiny text-muted-soft">
                    <i className="bi bi-people" /> {training.enrolledCount}/{training.capacity} enrolled
                    {training.seatsLeft === 0 ? <span className="badge-soft badge-rejected ms-1">Full</span> : null}
                  </div>

                  {training.isEnrolled ? (
                    <div>
                      <div className="d-flex justify-content-between tiny mb-1">
                        <span className="text-muted-soft">Your progress</span>
                        <span className="num">{training.progress}%</span>
                      </div>
                      <ProgressBar value={training.progress} />
                    </div>
                  ) : null}

                  <div className="d-flex gap-2 mt-auto flex-wrap">
                    {!training.isEnrolled && !['completed', 'cancelled'].includes(training.status) ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-accent flex-grow-1"
                        disabled={busy === training._id}
                        onClick={() => enrol(training)}
                      >
                        {training.seatsLeft === 0 ? 'Join waitlist' : 'Enrol'}
                      </button>
                    ) : null}
                    {training.isEnrolled ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        disabled={busy === training._id}
                        onClick={() => withdraw(training)}
                      >
                        Withdraw
                      </button>
                    ) : null}
                    {canManage ? (
                      <>
                        <button type="button" className="btn btn-sm btn-soft" onClick={() => setParticipantsFor(training)}>
                          Participants
                        </button>
                        <button type="button" className="btn btn-sm btn-soft" onClick={() => openEdit(training)}>
                          Edit
                        </button>
                      </>
                    ) : null}
                    {user?.role === 'hr' ? (
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => remove(training)}>
                        Delete
                      </button>
                    ) : null}
                  </div>
                  {started ? null : <span className="tiny text-muted-soft">Starts soon</span>}
                </article>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-3">
        <Pagination meta={meta} onPage={setPage} />
      </div>

      <Modal
        open={composing}
        title={editing ? 'Edit programme' : 'New training programme'}
        onClose={() => setComposing(false)}
        wide
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setComposing(false)}>
              Cancel
            </button>
            <button type="submit" form="training-form" className="btn btn-brand" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create programme'}
            </button>
          </>
        }
      >
        <form id="training-form" onSubmit={save}>
          <div className="row g-3">
            <Field label="Title" error={errors.title} className="col-12">
              <input
                className={`form-control ${errors.title ? 'is-invalid' : ''}`}
                value={form.title}
                maxLength={120}
                placeholder="Advanced React patterns"
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </Field>
            <Field label="Description" className="col-12">
              <textarea
                className="form-control"
                rows={3}
                maxLength={2000}
                value={form.description}
                placeholder="What the cohort will cover"
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <Field label="Category" className="col-sm-6">
              <input
                className="form-control"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </Field>
            <Field label="Trainer" className="col-sm-6">
              <input
                className="form-control"
                value={form.trainer}
                onChange={(event) => setForm({ ...form, trainer: event.target.value })}
              />
            </Field>
            <Field label="Mode" className="col-sm-4">
              <select
                className="form-select"
                value={form.mode}
                onChange={(event) => setForm({ ...form, mode: event.target.value })}
              >
                {MODES.map((mode) => (
                  <option key={mode} value={mode} className="text-capitalize">
                    {mode}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Capacity" className="col-sm-4">
              <input
                type="number"
                className="form-control"
                min={1}
                max={500}
                value={form.capacity}
                onChange={(event) => setForm({ ...form, capacity: event.target.value })}
              />
            </Field>
            <Field label="Status" className="col-sm-4">
              <select
                className="form-select"
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value })}
              >
                {STATUSES.map((item) => (
                  <option key={item} value={item} className="text-capitalize">
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Start date" className="col-sm-6">
              <input
                type="date"
                className="form-control"
                value={form.startDate}
                onChange={(event) => setForm({ ...form, startDate: event.target.value })}
              />
            </Field>
            <Field label="End date" error={errors.endDate} className="col-sm-6">
              <input
                type="date"
                className={`form-control ${errors.endDate ? 'is-invalid' : ''}`}
                value={form.endDate}
                onChange={(event) => setForm({ ...form, endDate: event.target.value })}
              />
            </Field>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(participantsFor)}
        title={participantsFor ? `Participants · ${participantsFor.title}` : 'Participants'}
        onClose={() => setParticipantsFor(null)}
        wide
        footer={
          <button type="button" className="btn btn-ghost" onClick={() => setParticipantsFor(null)}>
            Close
          </button>
        }
      >
        {detail.loading && !detail.data ? (
          <Loading label="Loading participants…" />
        ) : (detail.data?.participants || []).length === 0 ? (
          <EmptyState icon="bi-people" title="No one enrolled yet" />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Status</th>
                  <th style={{ minWidth: 150 }}>Progress</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {detail.data.participants.map((participant, index) => (
                  <tr key={participant.employee._id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <Avatar name={participant.employee.name} size="sm" index={index} />
                        <div>
                          <div className="cell-strong">{participant.employee.name}</div>
                          <div className="cell-sub">{participant.employee.department}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        value={participant.status}
                        onChange={(event) =>
                          updateParticipant(participant.employee._id, { status: event.target.value })
                        }
                      >
                        {['enrolled', 'completed', 'withdrawn'].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={participant.progress}
                          onChange={(event) =>
                            updateParticipant(participant.employee._id, { progress: Number(event.target.value) })
                          }
                        />
                        <span className="tiny num">{participant.progress}%</span>
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        style={{ width: 84 }}
                        min={0}
                        max={100}
                        value={participant.score ?? ''}
                        placeholder="—"
                        onChange={(event) =>
                          updateParticipant(participant.employee._id, {
                            score: event.target.value === '' ? null : Number(event.target.value),
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </>
  )
}
