import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'

const ROLES = [
  {
    icon: 'bi-person',
    title: 'For employees',
    text: 'Mark attendance, apply for leave, track approvals, keep personal details current and access training programmes.',
  },
  {
    icon: 'bi-people',
    title: 'For managers',
    text: 'See the whole team in one place, act on leave requests, follow attendance and record training progress.',
  },
  {
    icon: 'bi-shield-check',
    title: 'For HR',
    text: 'Maintain employee records, run leave and attendance operations, publish announcements and read the analytics.',
  },
]

const FEATURES = [
  {
    icon: 'bi-fingerprint',
    title: 'Attendance that adds up',
    text: 'One record per person per day, automatic late detection and monthly summaries for everyone.',
  },
  {
    icon: 'bi-calendar2-check',
    title: 'Leave without email chains',
    text: 'Requests route to the reporting manager, decisions notify the employee, and HR keeps the full history.',
  },
  {
    icon: 'bi-mortarboard',
    title: 'Training that is tracked',
    text: 'Publish a programme, enrol a team, then record progress and scores as the cohort moves through it.',
  },
  {
    icon: 'bi-graph-up-arrow',
    title: 'Analytics HR can use',
    text: 'Headcount, attendance trends, leave usage and completion rates, aggregated per department.',
  },
]

export default function Home() {
  const { token, user } = useSelector((state) => state.auth)

  return (
    <div className="landing">
      <div className="landing-wrap">
        <nav className="landing-nav">
          <div className="brand p-0">
            <span className="brand-mark">
              <i className="bi bi-people-fill" />
            </span>
            <div>
              <div className="brand-name">StaffSync</div>
              <div className="brand-tag">Human resource management</div>
            </div>
          </div>
          <div className="d-flex gap-2">
            {token ? (
              <Link to="/dashboard" className="btn btn-accent">
                Open dashboard <i className="bi bi-arrow-right ms-1" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost" style={{ color: '#e7ecf6', borderColor: 'rgba(255,255,255,0.22)' }}>
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-accent">
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>

        <section className="hero">
          <div>
            <span className="eyebrow">
              <i className="bi bi-stars" /> MERN stack HR platform
            </span>
            <h1>
              Every HR process,
              <br />
              <em>one calm workspace.</em>
            </h1>
            <p>
              StaffSync brings employee records, attendance, leave approvals, announcements and training
              into a single platform, with a separate view for employees, managers and HR.
            </p>
            <div className="d-flex gap-2 flex-wrap mt-4">
              <Link to={token ? '/dashboard' : '/login'} className="btn btn-accent btn-lg px-4">
                {token ? `Continue as ${user?.name?.split(' ')[0]}` : 'Sign in to StaffSync'}
              </Link>
              <Link
                to="/register"
                className="btn btn-lg px-4"
                style={{ border: '1px solid rgba(255,255,255,0.2)', color: '#e7ecf6' }}
              >
                Create an account
              </Link>
            </div>
            <div className="d-flex gap-4 mt-4 tiny" style={{ color: '#8c9bb4' }}>
              <span>
                <i className="bi bi-lock me-1" /> JWT + hashed passwords
              </span>
              <span>
                <i className="bi bi-shield-check me-1" /> Role-based access
              </span>
            </div>
          </div>

          <div className="hero-panel">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="tiny" style={{ color: '#93a2bb', letterSpacing: '0.1em' }}>
                TODAY AT A GLANCE
              </span>
              <span className="badge-soft badge-present">Live</span>
            </div>
            <div className="bar mb-2" style={{ height: 64 }} />
            <div className="d-flex gap-2">
              <div className="bar flex-grow-1" style={{ height: 28 }} />
              <div className="bar" style={{ height: 28, width: '38%' }} />
            </div>
            <div className="hero-kpis">
              <div>
                <strong>128</strong>
                <span>Employees</span>
              </div>
              <div>
                <strong>94%</strong>
                <span>Attendance</span>
              </div>
              <div>
                <strong>6</strong>
                <span>Pending</span>
              </div>
            </div>
            <div className="mt-3 tiny" style={{ color: '#8c9bb4' }}>
              <i className="bi bi-info-circle me-1" /> Sample figures from the demo workspace
            </div>
          </div>
        </section>

        <section className="role-grid">
          {ROLES.map((role) => (
            <article className="role-card" key={role.title}>
              <i className={`bi ${role.icon}`} />
              <h3>{role.title}</h3>
              <p>{role.text}</p>
            </article>
          ))}
        </section>

        <section className="feature-strip">
          {FEATURES.map((feature) => (
            <div key={feature.title}>
              <i className={`bi ${feature.icon}`} />
              <h4>{feature.title}</h4>
              <p>{feature.text}</p>
            </div>
          ))}
        </section>

        <footer className="landing-foot">
          <span>StaffSync · MERN stack human resource management</span>
          <span>Built with React, Express, MongoDB and JWT</span>
        </footer>
      </div>
    </div>
  )
}
