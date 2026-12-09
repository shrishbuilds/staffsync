import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { clearAuthError, register } from '../app/authSlice.js'
import { apiMessage, fieldErrors } from '../api/client.js'
import { Field } from '../components/ui.jsx'

const DEPARTMENTS = [
  'Engineering',
  'Product',
  'Design',
  'Human Resources',
  'Sales',
  'Marketing',
  'Finance',
  'Operations',
  'General',
]

export default function Register() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { token, status } = useSelector((state) => state.auth)

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    phone: '',
    department: 'Engineering',
    designation: '',
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true })
  }, [token, navigate])

  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.password.length < 8) nextErrors.password = 'Use at least 8 characters'
    if (form.password !== form.confirm) nextErrors.confirm = 'Passwords do not match'
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    const { confirm, ...payload } = form
    const result = await dispatch(register(payload))
    if (result.error) {
      const fields = fieldErrors(result.error)
      setErrors(Object.keys(fields).length ? fields : { form: apiMessage(result.error) })
    }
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
          <span className="eyebrow">Join the workspace</span>
          <h2>Set up your employee profile in a minute.</h2>
          <ul>
            <li>
              <i className="bi bi-check2-circle" /> Your employee code is generated automatically
            </li>
            <li>
              <i className="bi bi-check2-circle" /> Mark attendance and apply for leave from day one
            </li>
            <li>
              <i className="bi bi-check2-circle" /> HR assigns your manager and department on review
            </li>
            <li>
              <i className="bi bi-check2-circle" /> Update personal details whenever they change
            </li>
          </ul>
        </div>

        <div className="tiny" style={{ color: '#7d8aa6' }}>
          Self-registration creates an employee account. Manager and HR accounts are created by HR.
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1 className="h3 mb-1">Create your account</h1>
          <p className="text-muted-soft mb-4">Your details can be edited later from your profile.</p>

          {errors.form ? (
            <div className="banner warn mb-3">
              <i className="bi bi-exclamation-triangle" />
              <span>{errors.form}</span>
            </div>
          ) : null}

          <form onSubmit={submit} noValidate>
            <Field label="Full name" error={errors.name} className="mb-3">
              <input
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={form.name}
                autoComplete="name"
                placeholder="Riya Kapoor"
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>

            <Field label="Work email" error={errors.email} className="mb-3">
              <input
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={form.email}
                autoComplete="email"
                placeholder="riya@company.com"
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </Field>

            <div className="row g-2">
              <Field label="Department" className="col-7">
                <select
                  className="form-select"
                  value={form.department}
                  onChange={(event) => setForm({ ...form, department: event.target.value })}
                >
                  {DEPARTMENTS.map((department) => (
                    <option key={department}>{department}</option>
                  ))}
                </select>
              </Field>
              <Field label="Phone" error={errors.phone} className="col-5">
                <input
                  className="form-control"
                  value={form.phone}
                  placeholder="Optional"
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </Field>
            </div>

            <Field label="Designation" className="mb-3 mt-1">
              <input
                className="form-control"
                value={form.designation}
                placeholder="e.g. Frontend Developer"
                onChange={(event) => setForm({ ...form, designation: event.target.value })}
              />
            </Field>

            <div className="row g-2">
              <Field label="Password" error={errors.password} className="col-sm-6">
                <input
                  type="password"
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  value={form.password}
                  autoComplete="new-password"
                  placeholder="8+ characters"
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  required
                />
              </Field>
              <Field label="Confirm password" error={errors.confirm} className="col-sm-6">
                <input
                  type="password"
                  className={`form-control ${errors.confirm ? 'is-invalid' : ''}`}
                  value={form.confirm}
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  onChange={(event) => setForm({ ...form, confirm: event.target.value })}
                  required
                />
              </Field>
            </div>

            <button type="submit" className="btn btn-brand w-100 mt-3" disabled={status === 'loading'}>
              {status === 'loading' ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="tiny text-muted-soft mt-4 mb-0">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
