import { Navigate, useLocation } from 'react-router-dom'
import { homePathFor, useAuth } from '../context/AuthContext'
import { ShieldAlert } from 'lucide-react'
import LoadingScreen from './LoadingScreen'
import EmptyState from './EmptyState'

function ServiceUnavailable({ message }) {
  return (
    <div className="center-screen">
      <div className="card" style={{ maxWidth: '32rem' }}>
        <div className="card-body">
          <h1 className="mb-2" style={{ fontSize: '1.2rem' }}>The portal can't reach its server</h1>
          <p className="muted mb-2">{message}</p>
          <div className="row">
            <button className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
            <a className="btn btn-secondary" href="/api/health" target="_blank" rel="noreferrer">Check status</a>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Signed-in users only; remembers where they were going. */
export function ProtectedRoute({ children }) {
  const { user, loading, serviceError } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen message="Loading your account…" />
  if (!user && serviceError) return <ServiceUnavailable message={serviceError} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Admins only. The server enforces this too; this is just for UX. */
export function AdminRoute({ children }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return (
      <div className="card">
        <EmptyState icon={ShieldAlert} title="Administrators only">
          You don't have permission to view this page.
        </EmptyState>
      </div>
    )
  }
  return children
}

/** Login / register: signed-in users are sent to their home page. */
export function GuestRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (user) return <Navigate to={homePathFor(user)} replace />
  return children
}

export function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  return <Navigate to={user ? homePathFor(user) : '/login'} replace />
}
