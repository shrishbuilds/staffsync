import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { logout } from '../app/authSlice.js'
import { closeSidebar, toggleSidebar } from '../app/uiSlice.js'
import { api } from '../api/client.js'
import { Avatar, timeAgo } from './ui.jsx'

const NAV = {
  employee: [
    { to: '/dashboard', label: 'Dashboard', icon: 'bi-grid-1x2' },
    { to: '/attendance', label: 'My attendance', icon: 'bi-clock-history' },
    { to: '/leaves', label: 'My leaves', icon: 'bi-calendar2-check' },
    { to: '/trainings', label: 'Training', icon: 'bi-mortarboard' },
    { to: '/announcements', label: 'Announcements', icon: 'bi-megaphone' },
    { to: '/profile', label: 'My profile', icon: 'bi-person-badge' },
  ],
  manager: [
    { to: '/dashboard', label: 'Dashboard', icon: 'bi-grid-1x2' },
    { to: '/team', label: 'My team', icon: 'bi-people' },
    { to: '/leaves/team', label: 'Leave requests', icon: 'bi-calendar2-check' },
    { to: '/attendance', label: 'Team attendance', icon: 'bi-clock-history' },
    { to: '/trainings', label: 'Training', icon: 'bi-mortarboard' },
    { to: '/announcements', label: 'Announcements', icon: 'bi-megaphone' },
    { to: '/profile', label: 'My profile', icon: 'bi-person-badge' },
  ],
  hr: [
    { to: '/dashboard', label: 'Dashboard', icon: 'bi-grid-1x2' },
    { to: '/employees', label: 'Employees', icon: 'bi-people' },
    { to: '/leaves/manage', label: 'Leave requests', icon: 'bi-calendar2-check' },
    { to: '/attendance', label: 'Attendance', icon: 'bi-clock-history' },
    { to: '/reports', label: 'Reports', icon: 'bi-bar-chart' },
    { to: '/trainings', label: 'Training', icon: 'bi-mortarboard' },
    { to: '/announcements', label: 'Announcements', icon: 'bi-megaphone' },
    { to: '/profile', label: 'My profile', icon: 'bi-person-badge' },
  ],
}

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/attendance': 'Attendance',
  '/leaves': 'Leave management',
  '/leaves/team': 'Team leave requests',
  '/leaves/manage': 'Leave requests',
  '/announcements': 'Announcements',
  '/trainings': 'Training & development',
  '/employees': 'Employee directory',
  '/team': 'My team',
  '/reports': 'Reports & analytics',
  '/profile': 'My profile',
  '/notifications': 'Notifications',
}

export default function Layout() {
  const { user } = useSelector((state) => state.auth)
  const { sidebarOpen } = useSelector((state) => state.ui)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()

  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const notifRef = useRef(null)
  const menuRef = useRef(null)

  const items = NAV[user?.role] || NAV.employee

  useEffect(() => {
    dispatch(closeSidebar())
  }, [location.pathname, dispatch])

  useEffect(() => {
    let cancelled = false
    api
      .get('/notifications?limit=5')
      .then(({ data }) => {
        if (cancelled) return
        setNotifications(data.data)
        setUnread(data.unread)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [location.pathname])

  useEffect(() => {
    const onClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false)
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const markAllRead = async () => {
    await api.patch('/notifications/read-all').catch(() => {})
    setUnread(0)
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
  }

  const signOut = () => {
    dispatch(logout())
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <i className="bi bi-people-fill" />
          </span>
          <div>
            <div className="brand-name">StaffSync</div>
            <div className="brand-tag">People operations</div>
          </div>
        </div>

        <nav className="flex-grow-1">
          <div className="nav-section">Workspace</div>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
              end={item.to === '/dashboard'}
            >
              <i className={`bi ${item.icon}`} />
              {item.label}
            </NavLink>
          ))}
          <div className="nav-section">Updates</div>
          <NavLink
            to="/notifications"
            className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
          >
            <i className="bi bi-bell" />
            Notifications
            {unread > 0 ? <span className="count">{unread}</span> : null}
          </NavLink>
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-user">
            <span className="avatar sm teal">{user?.name?.slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0">
              <div className="name text-truncate">{user?.name}</div>
              <div className="role">
                {user?.role} · {user?.employee?.department || 'StaffSync'}
              </div>
            </div>
          </div>
          <button type="button" className="side-link w-100 border-0 bg-transparent" onClick={signOut}>
            <i className="bi bi-box-arrow-right" />
            Sign out
          </button>
        </div>
      </aside>

      {sidebarOpen ? (
        <button type="button" className="sidebar-scrim" aria-label="Close menu" onClick={() => dispatch(closeSidebar())} />
      ) : null}

      <div className="app-main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn d-lg-none"
            onClick={() => dispatch(toggleSidebar())}
            aria-label="Open menu"
          >
            <i className="bi bi-list" />
          </button>
          <div className="me-auto">
            <div className="topbar-title">{PAGE_TITLES[location.pathname] || 'StaffSync'}</div>
            <div className="topbar-sub">
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </div>
          </div>

          <div className="position-relative" ref={notifRef}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotifOpen((open) => !open)}
              aria-label="Notifications"
            >
              <i className="bi bi-bell" />
              {unread > 0 ? <span className="dot">{unread > 9 ? '9+' : unread}</span> : null}
            </button>
            {notifOpen ? (
              <div className="popover-ui">
                <div className="pop-head">
                  <span>Notifications</span>
                  <button type="button" className="btn btn-sm btn-soft" onClick={markAllRead}>
                    Mark all read
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-3 tiny text-muted-soft">You are all caught up.</div>
                ) : (
                  notifications.map((item) => (
                    <button
                      type="button"
                      key={item._id}
                      className={`pop-item w-100 border-0 bg-transparent text-start ${item.read ? '' : 'unread'}`}
                      onClick={() => {
                        setNotifOpen(false)
                        navigate(item.link || '/notifications')
                      }}
                    >
                      <div className="fw-semibold">{item.title}</div>
                      <div className="text-muted-soft">{item.message}</div>
                      <div className="text-muted-soft mt-1" style={{ fontSize: '0.7rem' }}>
                        {timeAgo(item.createdAt)}
                      </div>
                    </button>
                  ))
                )}
                <NavLink to="/notifications" className="pop-foot d-block" onClick={() => setNotifOpen(false)}>
                  View all notifications
                </NavLink>
              </div>
            ) : null}
          </div>

          <div className="position-relative" ref={menuRef}>
            <button
              type="button"
              className="btn btn-soft d-flex align-items-center gap-2"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Avatar name={user?.name} size="sm" />
              <span className="d-none d-sm-inline">{user?.name?.split(' ')[0]}</span>
              <i className="bi bi-chevron-down tiny" />
            </button>
            {menuOpen ? (
              <div className="popover-ui" style={{ width: 220 }}>
                <div className="px-3 py-2 border-bottom">
                  <div className="fw-semibold">{user?.name}</div>
                  <div className="tiny text-muted-soft">{user?.email}</div>
                  <div className="tiny text-muted-soft text-capitalize mt-1">
                    <StatusPill role={user?.role} />
                  </div>
                </div>
                <button type="button" className="pop-item w-100 text-start border-0 bg-transparent" onClick={() => navigate('/profile')}>
                  <i className="bi bi-person me-2" /> My profile
                </button>
                <button type="button" className="pop-item w-100 text-start border-0 bg-transparent" onClick={signOut}>
                  <i className="bi bi-box-arrow-right me-2" /> Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className="page-body">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function StatusPill({ role }) {
  const label = role === 'hr' ? 'HR administrator' : role === 'manager' ? 'Manager' : 'Employee'
  return <span>{label}</span>
}
