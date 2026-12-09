import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { clearAuthError, login } from '../app/authSlice.js'
import { apiMessage, fieldErrors } from '../api/client.js'
import { Field } from '../components/ui.jsx'

const DEMO = [
  { label: 'HR administrator', email: 'hr@staffsync.com', password: 'Hr@12345' },
  { label: 'Manager', email: 'manager@staffsync.com', password: 'Manager@123' },
  { label: 'Employee', email: 'employee@staffsync.com', password: 'Employee@123' },
]

export default function Login() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { token, status, error } = useSelector((state) => state.auth)

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)

  const redirectTo = location.state?.from || '/dashboard'

  useEffect(() => {
    if (token) navigate(redirectTo, { replace: true })
  }, [token, navigate, redirectTo])

  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  const submit = async (event) => {
    event.preventDefault()
    setErrors({})
    const result = await dispatch(login(form))
    if (result.error) {
      const message = apiMessage(result.error) || result.payload || 'Sign in failed'
      setErrors(fieldErrors(result.error))
      if (!result.error.response) {
        setErrors({ form: message })
      }
    }
  }

  const useDemo = (account) => {
    setForm({ email: account.email, password: account.password })
    setErrors({})
  }

  return (
    <div className="auth-screen">
      <aside className="auth-aside">
        <Link to="/" className="brand p-0">
          <span className="brand-mark">
            <i className="bi bi-people-fill" />
          </span>
          <div>
            <div className="brand-name">StaffSync</div>
            <div className="brand-tag">Human resource management</div>
          </div>
        </Link>

        <div>
          <span className="eyebrow">Welcome back</span>
          <h2>Your people, attendance and leave — in one place.</h2>
          <ul>
            <li>
              <i className="bi bi-check2-circle" /> Role-aware dashboards for employees, managers and HR
            </li>
            <li>
              <i className="bi bi-check2-circle" /> One-click attendance with monthly summaries
            </li>
            <li>
              <i className="bi bi-check2-circle" /> Leave requests routed to the right approver
            </li>
            <li>
              <i className="bi bi-check2-circle" /> Announcements and training for the whole company
            </li>
          </ul>
        </div>

        <div className="tiny" style={{ color: '#7d8aa6' }}>
          <i className="bi bi-shield-lock me-1" /> Passwords are hashed with bcrypt; sessions use JWTs.
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1 className="h3 mb-1">Sign in</h1>
          <p className="text-muted-soft mb-4">Use your work email to reach your workspace.</p>

          {error && !errors.form ? (
            <div className="banner warn mb-3">
              <i className="bi bi-exclamation-triangle" />
              <span>{typeof error === 'string' ? error : 'Sign in failed. Check your details.'}</span>
            </div>
          ) : null}

          <form onSubmit={submit} noValidate>
            <Field label="Work email" error={errors.email} className="mb-3">
              <input
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={form.email}
                autoComplete="email"
                placeholder="you@company.com"
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </Field>

            <Field label="Password" error={errors.password}>
              <div className="position-relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  value={form.password}
                  autoComplete="current-password"
                  placeholder="Your password"
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  required
                />
                <button
                  type="button"
                  className="btn btn-sm position-absolute"
                  style={{ right: 4, top: 4, color: '#6c7893' }}
                  onClick={() => setShowPassword((show) => !show)}
                  aria-label="Toggle password visibility"
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </Field>

            <button type="submit" className="btn btn-brand w-100 mt-3" disabled={status === 'loading'}>
              {status === 'loading' ? (
                <>
                  <span className="spinner me-2" style={{ width: 14, height: 14, display: 'inline-block' }} />
                  Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <div className="mt-4">
            <div className="micro-label mb-2">Demo accounts — click to fill</div>
            <div className="demo-accounts">
              {DEMO.map((account) => (
                <button type="button" key={account.email} className="demo-account" onClick={() => useDemo(account)}>
                  <strong>{account.label}</strong>
                  <span className="text-muted-soft">{account.email}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="tiny text-muted-soft mt-4 mb-0">
            New to StaffSync? <Link to="/register">Create an employee account</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
