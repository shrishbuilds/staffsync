import { Navigate, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'

export default function ProtectedRoute({ roles, children }) {
  const { token, user, initialized } = useSelector((state) => state.auth)
  const location = useLocation()

  if (token && !initialized) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '100vh' }}>
        <div className="text-center">
          <div className="brand-mark mx-auto mb-3" style={{ background: '#e3f6f3', color: '#0f9e8f' }}>
            <i className="bi bi-people-fill" />
          </div>
          <div className="spinner mx-auto" />
        </div>
      </div>
    )
  }

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
