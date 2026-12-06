import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Mail } from 'lucide-react'
import { homePathFor, useAuth } from '../../context/AuthContext'
import AuthLayout from '../../components/AuthLayout'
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

  async function handleSubmit(event) {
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

    // Send people back to the page they originally asked for.
    const from = location.state?.from
    navigate(from && from !== '/login' ? from : homePathFor(data.user), { replace: true })
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in with your email and password.">
      <FormAlert>
        {error && (
          <>
            {error.message}
            {error.code === 'password_not_set' && (
              <div className="mt-1">
                <Link to="/register" state={{ email }}>Set your password now →</Link>
              </div>
            )}
          </>
        )}
      </FormAlert>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon">
            <Mail size={16} />
            <input
              id="email"
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={254}
              autoFocus
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" value={password} onChange={setPassword} required />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <><span className="spinner" /> Signing in…</> : <>Sign in <ArrowRight size={16} /></>}
        </button>
      </form>

      <p className="auth-switch">
        Don't have an account? <Link to="/register">Create one</Link>
      </p>
    </AuthLayout>
  )
}
