import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center text-center"
      style={{ minHeight: '100vh', padding: '2rem' }}
    >
      <div className="micro-label mb-2">Error 404</div>
      <h1 className="display-5 mb-2">This page does not exist</h1>
      <p className="text-muted-soft mb-4" style={{ maxWidth: '44ch' }}>
        The page you are looking for may have moved, or the link might be out of date.
      </p>
      <div className="d-flex gap-2">
        <Link to="/" className="btn btn-ghost">
          Back to home
        </Link>
        <Link to="/dashboard" className="btn btn-brand">
          Go to dashboard
        </Link>
      </div>
    </div>
  )
}
