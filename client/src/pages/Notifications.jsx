import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { api, apiMessage } from '../api/client.js'
import { pushToast } from '../app/uiSlice.js'
import { useFetch } from '../hooks/useFetch.js'
import { EmptyState, Loading, PageHeader, Pagination, timeAgo } from '../components/ui.jsx'

const ICONS = {
  leave: 'bi-calendar2-check',
  attendance: 'bi-clock-history',
  announcement: 'bi-megaphone',
  training: 'bi-mortarboard',
  system: 'bi-info-circle',
}

export default function Notifications() {
  const dispatch = useDispatch()
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { data, meta, extra, loading, error, reload } = useFetch(
    `/notifications?page=${page}&limit=12${unreadOnly ? '&unread=true' : ''}`,
    { deps: [page, unreadOnly] },
  )

  const markOne = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all')
      dispatch(pushToast('All notifications marked as read'))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Leave decisions, announcements and training updates"
      >
        <button
          type="button"
          className={`btn ${unreadOnly ? 'btn-brand' : 'btn-soft'}`}
          onClick={() => {
            setPage(1)
            setUnreadOnly((value) => !value)
          }}
        >
          <i className="bi bi-funnel me-1" /> {unreadOnly ? 'Showing unread' : 'Unread only'}
        </button>
        <button type="button" className="btn btn-accent" onClick={markAll}>
          <i className="bi bi-check2-all me-1" /> Mark all read
        </button>
      </PageHeader>

      <section className="card-surface">
        {loading && !data ? (
          <Loading label="Loading notifications…" />
        ) : error ? (
          <div className="p-3">
            <div className="banner warn">
              <i className="bi bi-exclamation-triangle" />
              {error}
            </div>
          </div>
        ) : data?.length === 0 ? (
          <EmptyState icon="bi-bell-slash" title="Nothing here" text="You are all caught up." />
        ) : (
          data.map((notification) => (
            <div key={notification._id} className={`notif-row ${notification.read ? '' : 'unread'}`}>
              <div className="notif-icon">
                <i className={`bi ${ICONS[notification.type] || 'bi-bell'}`} />
              </div>
              <div className="flex-grow-1">
                <div className="d-flex justify-content-between gap-2">
                  <span className="cell-strong">{notification.title}</span>
                  <span className="tiny text-muted-soft">{timeAgo(notification.createdAt)}</span>
                </div>
                <div className="tiny text-muted-soft mt-1">{notification.message}</div>
                <div className="d-flex gap-2 mt-2">
                  {notification.link ? (
                    <Link to={notification.link} className="btn btn-sm btn-soft" onClick={() => markOne(notification._id)}>
                      Open
                    </Link>
                  ) : null}
                  {!notification.read ? (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => markOne(notification._id)}>
                      Mark read
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))
        )}
        <div className="p-3">
          <Pagination
            meta={meta}
            onPage={(next) => {
              setPage(next)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        </div>
      </section>

      {extra?.unread ? (
        <p className="tiny text-muted-soft mt-3 mb-0">{extra.unread} unread notification(s) in total.</p>
      ) : null}
    </>
  )
}
