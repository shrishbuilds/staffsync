import { useEffect } from 'react'
import { createPortal } from 'react-dom'

export const number = (value) =>
  value === null || value === undefined ? '—' : new Intl.NumberFormat('en-IN').format(value)

export const money = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
    value || 0,
  )

export function fmtDate(value, options = {}) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  })
}

export function fmtTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export function fmtRange(from, to) {
  if (!from) return '—'
  if (!to || fmtDate(from) === fmtDate(to)) return fmtDate(from)
  return `${fmtDate(from)} → ${fmtDate(to)}`
}

export function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return fmtDate(value)
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

export function Avatar({ name, size = '', index = 0 }) {
  return <span className={`avatar ${size} ${index % 2 ? '' : 'teal'}`}>{initials(name)}</span>
}

export function StatusBadge({ status }) {
  if (!status) return null
  const key = String(status).toLowerCase().replace(/\s+/g, '-')
  return <span className={`badge-soft badge-${key}`}>{String(status).replace(/-/g, ' ')}</span>
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children ? <div className="d-flex gap-2 flex-wrap">{children}</div> : null}
    </div>
  )
}

export function StatCard({ label, value, hint, icon, tone = 'teal' }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="icon">
        <i className={`bi ${icon}`} />
      </div>
      <div className="value num">{value}</div>
      <div className="label">{label}</div>
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading-block">
      <span className="spinner" />
      {label}
    </div>
  )
}

export function EmptyState({ icon = 'bi-inbox', title, text, children }) {
  return (
    <div className="empty-state">
      <i className={`bi ${icon}`} />
      <strong>{title}</strong>
      {text ? <div className="tiny">{text}</div> : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  )
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null
  const pages = Array.from({ length: meta.pages }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === meta.pages || Math.abs(page - meta.page) <= 1,
  )

  return (
    <div className="d-flex align-items-center justify-content-between gap-2 mt-3 flex-wrap">
      <span className="tiny text-muted-soft">
        Page {meta.page} of {meta.pages} · {number(meta.total)} records
      </span>
      <div className="d-flex gap-1">
        <button
          type="button"
          className="btn btn-soft btn-sm"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
        >
          <i className="bi bi-chevron-left" />
        </button>
        {pages.map((page, index) => (
          <span key={page} className="d-inline-flex align-items-center gap-1">
            {index > 0 && page - pages[index - 1] > 1 ? <span className="tiny px-1">…</span> : null}
            <button
              type="button"
              className={`btn btn-sm ${page === meta.page ? 'btn-brand' : 'btn-soft'}`}
              onClick={() => onPage(page)}
            >
              {page}
            </button>
          </span>
        ))}
        <button
          type="button"
          className="btn btn-soft btn-sm"
          disabled={meta.page >= meta.pages}
          onClick={() => onPage(meta.page + 1)}
        >
          <i className="bi bi-chevron-right" />
        </button>
      </div>
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="modal-backdrop-ui"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className={`modal-ui ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="btn btn-sm btn-soft" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg" />
          </button>
        </header>
        <div className="body">{children}</div>
        {footer ? <footer>{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label ? <label className="form-label">{label}</label> : null}
      {children}
      {error ? <div className="field-error">{error}</div> : null}
      {hint ? <div className="hint mt-1">{hint}</div> : null}
    </div>
  )
}

export function ProgressBar({ value = 0, tone = 'teal' }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className="progress-line">
      <span style={{ width: `${width}%`, background: tone === 'alt' ? '#93a4c1' : undefined }} />
    </div>
  )
}

export function BarChart({ data, valueKey = 'total', labelKey = 'label', compareKey, height = 150 }) {
  const max = Math.max(1, ...data.map((row) => Math.max(row[valueKey] || 0, compareKey ? row[compareKey] : 0)))
  return (
    <div className="chart-bars" style={{ height }}>
      {data.map((row) => (
        <div className="bar-col" key={row[labelKey]}>
          <div className="d-flex align-items-end gap-1" style={{ height: '100%', width: '100%' }}>
            <div
              className="fill"
              style={{ height: `${((row[valueKey] || 0) / max) * 100}%` }}
              title={`${row[labelKey]}: ${row[valueKey]}`}
            />
            {compareKey ? (
              <div
                className="fill alt"
                style={{ height: `${((row[compareKey] || 0) / max) * 100}%` }}
                title={`${row[labelKey]}: ${row[compareKey]}`}
              />
            ) : null}
          </div>
          <span className="cap">{row[labelKey]}</span>
        </div>
      ))}
    </div>
  )
}
