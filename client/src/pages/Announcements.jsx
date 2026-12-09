import { useState } from 'react'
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
  StatusBadge,
  fmtDate,
  timeAgo,
} from '../components/ui.jsx'

const CATEGORIES = ['general', 'policy', 'event', 'urgent']
const AUDIENCES = ['all', 'employees', 'managers', 'hr']

const emptyForm = { title: '', body: '', category: 'general', audience: 'all', pinned: false }

export default function Announcements() {
  const { user } = useSelector((state) => state.auth)
  const isHr = user?.role === 'hr'
  const dispatch = useDispatch()

  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('')
  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  const { data, meta, loading, error, reload } = useFetch(
    `/announcements?page=${page}&limit=6${category ? `&category=${category}` : ''}`,
    { deps: [page, category] },
  )

  const openCompose = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setComposing(true)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({
      title: item.title,
      body: item.body,
      category: item.category,
      audience: item.audience,
      pinned: item.pinned,
    })
    setErrors({})
    setComposing(true)
  }

  const save = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.title.trim().length < 4) nextErrors.title = 'At least 4 characters'
    if (form.body.trim().length < 10) nextErrors.body = 'Write at least a sentence'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      if (editing) await api.patch(`/announcements/${editing._id}`, form)
      else await api.post('/announcements', form)
      dispatch(pushToast(editing ? 'Announcement updated' : 'Announcement published'))
      setComposing(false)
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item) => {
    if (!window.confirm(`Delete “${item.title}”?`)) return
    try {
      await api.delete(`/announcements/${item._id}`)
      dispatch(pushToast('Announcement deleted'))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  const togglePin = async (item) => {
    try {
      await api.patch(`/announcements/${item._id}`, { pinned: !item.pinned })
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  return (
    <>
      <PageHeader
        title="Announcements"
        subtitle={isHr ? 'Publish company news and policy updates' : 'Company news, policies and events'}
      >
        {isHr ? (
          <button type="button" className="btn btn-brand" onClick={openCompose}>
            <i className="bi bi-megaphone me-1" /> New announcement
          </button>
        ) : null}
      </PageHeader>

      <div className="pill-tabs mb-3">
        <button type="button" className={category === '' ? 'active' : ''} onClick={() => { setCategory(''); setPage(1) }}>
          All
        </button>
        {CATEGORIES.map((item) => (
          <button
            type="button"
            key={item}
            className={category === item ? 'active' : ''}
            onClick={() => {
              setCategory(item)
              setPage(1)
            }}
          >
            <span className="text-capitalize">{item}</span>
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Loading label="Loading announcements…" />
      ) : error ? (
        <div className="banner warn">
          <i className="bi bi-exclamation-triangle" /> {error}
        </div>
      ) : data?.length === 0 ? (
        <EmptyState
          icon="bi-megaphone"
          title="No announcements yet"
          text={isHr ? 'Post the first update for your team.' : 'Company updates will appear here.'}
        />
      ) : (
        <div className="d-flex flex-column gap-3">
          {data.map((item) => (
            <article key={item._id} className={`announcement-post ${item.pinned ? 'pinned' : ''}`}>
              <div className="d-flex justify-content-between gap-3 flex-wrap">
                <div className="d-flex gap-2 align-items-center flex-wrap">
                  <StatusBadge status={item.category} />
                  <span className="badge-soft badge-all text-capitalize">
                    <i className="bi bi-broadcast" /> {item.audience}
                  </span>
                  {item.pinned ? (
                    <span className="badge-soft badge-pending">
                      <i className="bi bi-pin-angle" /> Pinned
                    </span>
                  ) : null}
                </div>
                <span className="tiny text-muted-soft" title={fmtDate(item.createdAt)}>
                  {timeAgo(item.createdAt)}
                </span>
              </div>

              <h3>{item.title}</h3>
              <p>{item.body}</p>

              <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
                <span className="tiny text-muted-soft">
                  <i className="bi bi-person-circle me-1" /> {item.authorName || 'HR'} · {fmtDate(item.createdAt)}
                </span>
                {isHr ? (
                  <div className="d-flex gap-1">
                    <button type="button" className="btn btn-sm btn-soft" onClick={() => togglePin(item)}>
                      <i className="bi bi-pin-angle me-1" /> {item.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button type="button" className="btn btn-sm btn-soft" onClick={() => openEdit(item)}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => remove(item)}>
                      Delete
                    </button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}

          <Pagination meta={meta} onPage={setPage} />
        </div>
      )}

      <Modal
        open={composing}
        title={editing ? 'Edit announcement' : 'New announcement'}
        onClose={() => setComposing(false)}
        wide
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setComposing(false)}>
              Cancel
            </button>
            <button type="submit" form="announcement-form" className="btn btn-brand" disabled={saving}>
              {saving ? 'Publishing…' : editing ? 'Save changes' : 'Publish'}
            </button>
          </>
        }
      >
        <form id="announcement-form" onSubmit={save}>
          <div className="row g-3">
            <Field label="Title" error={errors.title} className="col-12">
              <input
                className={`form-control ${errors.title ? 'is-invalid' : ''}`}
                maxLength={120}
                value={form.title}
                placeholder="Quarterly town hall on Friday"
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </Field>
            <Field label="Message" error={errors.body} className="col-12">
              <textarea
                className={`form-control ${errors.body ? 'is-invalid' : ''}`}
                rows={6}
                maxLength={4000}
                value={form.body}
                placeholder="Share the details, dates and what people need to do."
                onChange={(event) => setForm({ ...form, body: event.target.value })}
              />
            </Field>
            <Field label="Category" className="col-sm-4">
              <select
                className="form-select"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item} className="text-capitalize">
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Audience" className="col-sm-4">
              <select
                className="form-select"
                value={form.audience}
                onChange={(event) => setForm({ ...form, audience: event.target.value })}
              >
                {AUDIENCES.map((item) => (
                  <option key={item} value={item} className="text-capitalize">
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <div className="col-sm-4 d-flex align-items-end">
              <div className="form-check">
                <input
                  id="pinned"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.pinned}
                  onChange={(event) => setForm({ ...form, pinned: event.target.checked })}
                />
                <label className="form-check-label tiny" htmlFor="pinned">
                  Pin to the top
                </label>
              </div>
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
