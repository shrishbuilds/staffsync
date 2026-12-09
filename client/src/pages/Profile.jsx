import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api, apiMessage, fieldErrors } from '../api/client.js'
import { loadSession } from '../app/authSlice.js'
import { pushToast } from '../app/uiSlice.js'
import { Avatar, Field, Loading, PageHeader, StatusBadge, fmtDate, money } from '../components/ui.jsx'

const GENDERS = ['male', 'female', 'other', 'prefer-not-to-say']

export default function Profile() {
  const dispatch = useDispatch()
  const { user } = useSelector((state) => state.auth)
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [changing, setChanging] = useState(false)

  useEffect(() => {
    const employee = user?.employee || {}
    setForm({
      name: employee.name || user?.name || '',
      phone: employee.phone || '',
      dateOfBirth: employee.dateOfBirth ? new Date(employee.dateOfBirth).toISOString().slice(0, 10) : '',
      gender: employee.gender || 'prefer-not-to-say',
      skills: (employee.skills || []).join(', '),
      address: {
        street: employee.address?.street || '',
        city: employee.address?.city || '',
        state: employee.address?.state || '',
        zip: employee.address?.zip || '',
      },
      emergencyContact: {
        name: employee.emergencyContact?.name || '',
        phone: employee.emergencyContact?.phone || '',
      },
    })
  }, [user])

  if (!form) return <Loading label="Loading your profile…" />

  const employee = user?.employee || {}

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      await api.patch('/auth/profile', {
        ...form,
        skills: form.skills
          .split(',')
          .map((skill) => skill.trim())
          .filter(Boolean),
      })
      dispatch(pushToast('Profile updated'))
      dispatch(loadSession())
    } catch (error) {
      setErrors(fieldErrors(error))
      dispatch(pushToast(apiMessage(error), 'error'))
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (passwords.newPassword.length < 8) nextErrors.newPassword = 'Use at least 8 characters'
    if (passwords.newPassword !== passwords.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match'
    setPasswordErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setChanging(true)
    try {
      const { confirmPassword, ...payload } = passwords
      await api.patch('/auth/password', payload)
      dispatch(pushToast('Password updated'))
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (error) {
      dispatch(pushToast(apiMessage(error), 'error'))
      setPasswordErrors(fieldErrors(error))
    } finally {
      setChanging(false)
    }
  }

  return (
    <>
      <PageHeader title="My profile" subtitle="Keep your personal details current for HR records" />

      <div className="split">
        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <div className="d-flex align-items-center gap-3 mb-4">
              <Avatar name={employee.name || user?.name} size="lg" />
              <div>
                <h2 className="section-title">{employee.name || user?.name}</h2>
                <div className="section-sub">
                  {employee.designation} · {employee.department}
                </div>
                <div className="mt-2 d-flex gap-2 align-items-center flex-wrap">
                  <StatusBadge status={employee.status || 'active'} />
                  <span className="tiny num text-muted-soft">{employee.employeeCode}</span>
                </div>
              </div>
            </div>

            <form onSubmit={save}>
              <div className="row g-3">
                <Field label="Full name" error={errors.name} className="col-sm-6">
                  <input
                    className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </Field>
                <Field label="Phone" error={errors.phone} className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.phone}
                    placeholder="+91 ..."
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </Field>
                <Field label="Date of birth" className="col-sm-6">
                  <input
                    type="date"
                    className="form-control"
                    value={form.dateOfBirth}
                    onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}
                  />
                </Field>
                <Field label="Gender" className="col-sm-6">
                  <select
                    className="form-select"
                    value={form.gender}
                    onChange={(event) => setForm({ ...form, gender: event.target.value })}
                  >
                    {GENDERS.map((gender) => (
                      <option key={gender} value={gender} className="text-capitalize">
                        {gender.replace(/-/g, ' ')}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Street" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.address.street}
                    onChange={(event) => setForm({ ...form, address: { ...form.address, street: event.target.value } })}
                  />
                </Field>
                <Field label="City" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.address.city}
                    onChange={(event) => setForm({ ...form, address: { ...form.address, city: event.target.value } })}
                  />
                </Field>
                <Field label="State" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.address.state}
                    onChange={(event) => setForm({ ...form, address: { ...form.address, state: event.target.value } })}
                  />
                </Field>
                <Field label="PIN code" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.address.zip}
                    onChange={(event) => setForm({ ...form, address: { ...form.address, zip: event.target.value } })}
                  />
                </Field>
                <Field label="Emergency contact name" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.emergencyContact.name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        emergencyContact: { ...form.emergencyContact, name: event.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Emergency contact phone" className="col-sm-6">
                  <input
                    className="form-control"
                    value={form.emergencyContact.phone}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        emergencyContact: { ...form.emergencyContact, phone: event.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Skills" hint="Comma separated" className="col-12">
                  <input
                    className="form-control"
                    value={form.skills}
                    placeholder="React, Node.js, SQL"
                    onChange={(event) => setForm({ ...form, skills: event.target.value })}
                  />
                </Field>
              </div>

              <div className="d-flex justify-content-end mt-4">
                <button type="submit" className="btn btn-brand" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>

          <section className="card-surface pad">
            <h2 className="section-title">Change password</h2>
            <p className="section-sub mb-3">Use a password you do not reuse elsewhere.</p>
            <form onSubmit={changePassword}>
              <div className="row g-3">
                <Field label="Current password" error={passwordErrors.currentPassword} className="col-12">
                  <input
                    type="password"
                    className="form-control"
                    autoComplete="current-password"
                    value={passwords.currentPassword}
                    onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
                  />
                </Field>
                <Field label="New password" error={passwordErrors.newPassword} className="col-sm-6">
                  <input
                    type="password"
                    className="form-control"
                    autoComplete="new-password"
                    value={passwords.newPassword}
                    onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
                  />
                </Field>
                <Field label="Confirm new password" error={passwordErrors.confirmPassword} className="col-sm-6">
                  <input
                    type="password"
                    className="form-control"
                    autoComplete="new-password"
                    value={passwords.confirmPassword}
                    onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })}
                  />
                </Field>
              </div>
              <div className="d-flex justify-content-end mt-3">
                <button type="submit" className="btn btn-ghost" disabled={changing}>
                  {changing ? 'Updating…' : 'Update password'}
                </button>
              </div>
            </form>
          </section>
        </div>

        <div className="d-flex flex-column gap-3">
          <section className="card-surface pad">
            <h2 className="section-title mb-3">Employment record</h2>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Employee code</span>
              <span className="num fw-semibold">{employee.employeeCode}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Department</span>
              <span className="fw-semibold">{employee.department}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Designation</span>
              <span className="fw-semibold">{employee.designation}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Reporting manager</span>
              <span className="fw-semibold">{employee.manager?.name || 'Not assigned'}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Joined</span>
              <span className="fw-semibold">{fmtDate(employee.joinDate)}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Employment type</span>
              <span className="fw-semibold text-capitalize">{employee.employmentType?.replace('-', ' ')}</span>
            </div>
            <div className="d-flex justify-content-between py-2">
              <span className="tiny text-muted-soft">Monthly salary</span>
              <span className="num fw-semibold">{money(employee.salary)}</span>
            </div>
            <p className="hint mb-0 mt-3">
              HR controls employment details. Use this page for personal information only.
            </p>
          </section>

          <section className="card-surface pad">
            <h2 className="section-title mb-3">Account</h2>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Email</span>
              <span className="fw-semibold">{user?.email}</span>
            </div>
            <div className="d-flex justify-content-between py-2 border-bottom">
              <span className="tiny text-muted-soft">Access level</span>
              <StatusBadge status={user?.role === 'hr' ? 'HR' : user?.role} />
            </div>
            <div className="d-flex justify-content-between py-2">
              <span className="tiny text-muted-soft">Employee since</span>
              <span className="fw-semibold">
                {employee.createdAt ? fmtDate(employee.createdAt) : fmtDate(employee.joinDate)}
              </span>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
