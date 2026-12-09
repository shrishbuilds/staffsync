import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { dismissToast } from '../app/uiSlice.js'

function Toast({ toast }) {
  const dispatch = useDispatch()

  useEffect(() => {
    const timer = setTimeout(() => dispatch(dismissToast(toast.id)), 4200)
    return () => clearTimeout(timer)
  }, [dispatch, toast.id])

  return (
    <div className={`toast-item ${toast.tone}`} role="status">
      <i
        className={`bi ${
          toast.tone === 'error'
            ? 'bi-exclamation-octagon'
            : toast.tone === 'info'
              ? 'bi-info-circle'
              : 'bi-check2-circle'
        }`}
      />
      <span>{toast.text}</span>
      <button type="button" onClick={() => dispatch(dismissToast(toast.id))} aria-label="Dismiss">
        <i className="bi bi-x" />
      </button>
    </div>
  )
}

export default function ToastHost() {
  const toasts = useSelector((state) => state.ui.toasts)
  if (!toasts.length) return null
  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} />
      ))}
    </div>
  )
}
