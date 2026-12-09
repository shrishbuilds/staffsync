import { useState } from 'react'
import { useDispatch } from 'react-redux'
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
  StatusBadge,
  fmtDate,
  money,
} from '../components/ui.jsx'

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
const ROLES = ['employee', 'manager', 'hr']
const STATUSES = ['active', 'on-leave', 'inactive']
const EMPLOYMENT = ['full-time', 'part-time', 'intern', 'contract']

const emptyForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  role: 'employee',
  department: 'Engineering',
  designation: '',
  manager: '',
  joinDate: new Date().toISOString().slice(0, 10),
  employmentType: 'full-time',
  salary: 50000,
  status: 'active',
}

export default function Employees() {
  const dispatch = useDispatch()

  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [role, setRole] = useState('')

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const { data, meta, loading, error, reload } = useFetch(
    `/employees?page=${page}&limit=8${query ? `&q=${encodeURIComponent(query)}` : ''}${
      department ? `&department=${department}` : ''
    }${status ? `&status=${status}` : ''}${role ? `&role=${role}` : ''}`,
    { deps: [page, query, department, status, role] },
  )
  const options = useFetch('/employees/options')

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setOpen(true)
  }

  const openEdit = (employee) => {
    setEditing(employee)
    setForm({
      name: employee.name,
      email: employee.email,
      password: '',
      phone: employee.phone || '',
      role: employee.role,
      department: employee.department,
      designation: employee.designation,
      manager: employee.manager?._id || '',
      joinDate: new Date(employee.joinDate).toISOString().slice(0, 10),
      employmentType: employee.employmentType,
      salary: employee.salary,
      status: employee.status,
    })
    setErrors({})
    setOpen(true)
  }

  const save = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.name.trim().length < 2) nextErrors.name = 'Enter the full name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = 'Enter a valid email'
    if (!editing && form.password && form.password.length < 8) nextErrors.password = 'At least 8 characters'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    try {
      const payload = { ...form, salary: Number(form.salary) || 0, manager: form.manager || null }
      if (!payload.password) delete payload.password
      if (editing) await api.patch(`/employees/${editing._id}`, payload)
      else await api.post('/employees', payload)
      dispatch(pushToast(editing ? 'Employee updated' : 'Employee added'))
      setOpen(false)
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    } finally {
      setSaving(false)
    }
  }

  const deactivate = async (employee) => {
    if (!window.confirm(`Deactivate ${employee.name}? They will no longer be able to sign in.`)) return
    try {
      await api.delete(`/employees/${employee._id}`)
      dispatch(pushToast(`${employee.name} deactivated`))
      await reload(true)
    } catch (err) {
      dispatch(pushToast(apiMessage(err), 'error'))
    }
  }

  return (
    <>
      <PageHeader title="Employee directory" subtitle="Records, reporting lines and access levels">
        <button type="button" className="btn btn-brand" onClick={openCreate}>
          <i className="bi bi-person-plus me-1" /> Add employee
        </button>
      </PageHeader>

      <section className="card-surface pad mb-3">
        <div className="row g-2 align-items-end">
          <Field label="Search" className="col-lg-4">
            <input
              className="form-control"
              value={query}
              placeholder="Name, code, email or designation"
              onChange={(event) => {
                setPage(1)
                setQuery(event.target.value)
              }}
            />
          </Field>
          <Field label="Department" className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={department}
              onChange={(event) => {
                setPage(1)
                setDepartment(event.target.value)
              }}
            >
              <option value="">All</option>
              {DEPARTMENTS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Role" className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={role}
              onChange={(event) => {
                setPage(1)
                setRole(event.target.value)
              }}
            >
              <option value="">All</option>
              {ROLES.map((item) => (
                <option key={item} value={item} className="text-capitalize">
                  {item}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status" className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={status}
              onChange={(event) => {
                setPage(1)
                setStatus(event.target.value)
              }}
            >
              <option value="">All</option>
              {STATUSES.map((item) => (
                <option key={item} value={item} className="text-capitalize">
                  {item}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <section className="card-surface">
        {loading && !data ? (
          <Loading label="Loading employees…" />
        ) : error ? (
          <div className="p-3">
            <div className="banner warn">
              <i className="bi bi-exclamation-triangle" /> {error}
            </div>
          </div>
        ) : data?.length === 0 ? (
          <EmptyState icon="bi-people" title="No employees match" text="Try a different search or add a new employee." />
        ) : (
          <div className="table-wrap border-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Manager</th>
                  <th>Joined</th>
                  <th>Salary</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data?.map((employee, index) => (
                  <tr key={employee._id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <Avatar name={employee.name} size="sm" index={index} />
                        <div>
                          <div className="cell-strong">{employee.name}</div>
                          <div className="cell-sub">
                            {employee.employeeCode} · {employee.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{employee.department}</div>
                      <div className="cell-sub">{employee.designation}</div>
                    </td>
                    <td className="text-capitalize">{employee.role}</td>
                    <td>{employee.manager?.name || '—'}</td>
                    <td>{fmtDate(employee.joinDate)}</td>
                    <td className="num">{money(employee.salary)}</td>
                    <td>
                      <StatusBadge status={employee.status} />
                    </td>
                    <td className="text-end">
                      <div className="d-flex gap-1 justify-content-end">
                        <button type="button" className="btn btn-sm btn-soft" onClick={() => openEdit(employee)}>
                          Edit
                        </button>
                        {employee.status !== 'inactive' ? (
                          <button type="button" className="btn btn-sm btn-ghost" onClick={() => deactivate(employee)}>
                            Deactivate
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-3 pb-3">
          <Pagination meta={meta} onPage={setPage} />
        </div>
      </section>

      <Modal
        open={open}
        wide
        title={editing ? `Edit ${editing.name}` : 'Add employee'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="employee-form" className="btn btn-brand" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add employee'}
            </button>
          </>
        }
      >
        <form id="employee-form" onSubmit={save}>
          <div className="row g-3">
            <Field label="Full name" error={errors.name} className="col-sm-6">
              <input
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </Field>
            <Field label="Work email" error={errors.email} className="col-sm-6">
              <input
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>
            <Field
              label={editing ? 'Reset password (optional)' : 'Temporary password'}
              error={errors.password}
              hint={editing ? 'Leave blank to keep the current password' : 'Defaults to Welcome@123'}
              className="col-sm-6"
            >
              <input
                type="text"
                className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                value={form.password}
                placeholder="Welcome@123"
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </Field>
            <Field label="Phone" className="col-sm-6">
              <input
                className="form-control"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </Field>
            <Field label="Department" className="col-sm-6">
              <select
                className="form-select"
                value={form.department}
                onChange={(event) => setForm({ ...form, department: event.target.value })}
              >
                {DEPARTMENTS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Designation" className="col-sm-6">
              <input
                className="form-control"
                value={form.designation}
                placeholder="Frontend Developer"
                onChange={(event) => setForm({ ...form, designation: event.target.value })}
              />
            </Field>
            <Field label="Access level" className="col-sm-4">
              <select
                className="form-select"
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                {ROLES.map((item) => (
                  <option key={item} value={item} className="text-capitalize">
                    {item}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reporting manager" className="col-sm-4">
              <select
                className="form-select"
                value={form.manager}
                onChange={(event) => setForm({ ...form, manager: event.target.value })}
              >
                <option value="">No manager</option>
                {options.data
                  ?.filter((employee) => ['manager', 'hr'].includes(employee.role) && employee._id !== editing?._id)
                  .map((employee) => (
                    <option key={employee._id} value={employee._id}>
                      {employee.name} · {employee.department}
                    </option>
                  ))}
              </select>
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
            <Field label="Joined on" className="col-sm-4">
              <input
                type="date"
                className="form-control"
                value={form.joinDate}
                onChange={(event) => setForm({ ...form, joinDate: event.target.value })}
              />
            </Field>
            <Field label="Employment type" className="col-sm-4">
              <select
                className="form-select"
                value={form.employmentType}
                onChange={(event) => setForm({ ...form, employmentType: event.target.value })}
              >
                {EMPLOYMENT.map((item) => (
                  <option key={item} value={item} className="text-capitalize">
                    {item.replace('-', ' ')}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Monthly salary (₹)" className="col-sm-4">
              <input
                type="number"
                min={0}
                step={500}
                className="form-control"
                value={form.salary}
                onChange={(event) => setForm({ ...form, salary: event.target.value })}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </>
  )
}
