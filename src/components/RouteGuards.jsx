import { Navigate, useLocation } from 'react-router-dom'
import { homePathFor, useAuth } from '../context/AuthContext'
import LoadingScreen from './LoadingScreen'

function ServiceUnavailable({ message }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card" style={{ maxWidth: '32rem' }}>
        <div className="card-body text-center">
          <h1 className="text-xl font-semibold text-danger mb-2">Portal service unavailable</h1>
          <p className="text-secondary mb-4">{message}</p>
          <div className="flex gap-2 justify-center">
            <button className="btn btn-outline" onClick={() => window.location.reload()}>Try again</button>
            <a className="btn btn-outline" href="/api/health" target="_blank" rel="noreferrer">Check status</a>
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

  if (loading) return <LoadingScreen message="Loading your account..." />
  if (!user && serviceError) return <ServiceUnavailable message={serviceError} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Admins only. The server enforces this too; this is just for UX. */
export function AdminRoute({ children }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return (
      <div className="p-6">
        <div className="card">
          <div className="card-body text-center">
            <h1 className="text-xl font-semibold text-danger mb-2">Access denied</h1>
            <p className="text-secondary">This page is available to administrators only.</p>
          </div>
        </div>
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
