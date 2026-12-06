import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { homePathFor, useAuth } from '../../context/AuthContext'
import PasswordInput from '../../components/PasswordInput'
import FormAlert from '../../components/FormAlert'

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setError(null)
    setSubmitting(true)
    const { data, error: signInError } = await signIn(email.trim(), password)
    setSubmitting(false)

    if (signInError) {
      setError(signInError)
      setPassword('')
      return
    }
    const from = location.state?.from
    navigate(from && from !== '/login' ? from : homePathFor(data.user), { replace: true })
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="login-brand">🎓 CoursePortal</div>
          <p className="login-description">Sign in with your email and password.</p>
        </div>

        <FormAlert type="success">{location.state?.message}</FormAlert>
        <FormAlert>
          {error && (
            <>
              <p>{error.message}</p>
              {error.code === 'password_not_set' && (
                <p className="mt-2">
                  <Link to="/register" state={{ email }} className="font-medium">Create your password →</Link>
                </p>
              )}
            </>
          )}
        </FormAlert>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              className="form-input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              autoFocus
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={setPassword}
              placeholder="Your password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block w-full" disabled={submitting}>
            {submitting
              ? <><div className="spinner" /> Signing in...</>
              : <>Sign in <ChevronRight size={16} /></>}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-secondary">
          New here? <Link to="/register" className="font-medium">Create an account</Link>
        </p>
      </div>
    </div>
  )
}
