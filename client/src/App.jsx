import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'

import { loadSession, logout } from './app/authSlice.js'
import { pushToast } from './app/uiSlice.js'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ToastHost from './components/ToastHost.jsx'

// Routes are code-split so the first paint only loads the landing and auth screens.
const Home = lazy(() => import('./pages/Home.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Register = lazy(() => import('./pages/Register.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Attendance = lazy(() => import('./pages/Attendance.jsx'))
const Leaves = lazy(() => import('./pages/Leaves.jsx'))
const Announcements = lazy(() => import('./pages/Announcements.jsx'))
const Trainings = lazy(() => import('./pages/Trainings.jsx'))
const Employees = lazy(() => import('./pages/Employees.jsx'))
const Team = lazy(() => import('./pages/Team.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const Notifications = lazy(() => import('./pages/Notifications.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

export default function App() {
  const dispatch = useDispatch()
  const { token, initialized } = useSelector((state) => state.auth)

  useEffect(() => {
    if (token && !initialized) dispatch(loadSession())
  }, [dispatch, token, initialized])

  useEffect(() => {
    const onUnauthorized = () => {
      dispatch(logout())
      dispatch(pushToast('Your session expired. Please sign in again.', 'error'))
    }
    window.addEventListener('staffsync:unauthorized', onUnauthorized)
    return () => window.removeEventListener('staffsync:unauthorized', onUnauthorized)
  }, [dispatch])

  return (
    <>
      <Suspense
        fallback={
          <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '100vh' }}>
            <div className="loading-block">
              <span className="spinner" />
              Loading StaffSync…
            </div>
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leaves" element={<Leaves />} />
            <Route
              path="/leaves/team"
              element={
                <ProtectedRoute roles={['manager', 'hr']}>
                  <Leaves />
                </ProtectedRoute>
              }
            />
            <Route
              path="/leaves/manage"
              element={
                <ProtectedRoute roles={['hr']}>
                  <Leaves />
                </ProtectedRoute>
              }
            />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/trainings" element={<Trainings />} />
            <Route
              path="/employees"
              element={
                <ProtectedRoute roles={['hr']}>
                  <Employees />
                </ProtectedRoute>
              }
            />
            <Route
              path="/team"
              element={
                <ProtectedRoute roles={['manager', 'hr']}>
                  <Team />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute roles={['hr']}>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route path="/notifications" element={<Notifications />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <ToastHost />
    </>
  )
}
