import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { homePathFor, useAuth } from '../../context/AuthContext'
import PasswordInput, { passwordProblem } from '../../components/PasswordInput'
import FormAlert from '../../components/FormAlert'

export default function Register() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({
    fullName: '',
    email: location.state?.email || '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setError(null)

    const fullName = form.fullName.trim()
    const email = form.email.trim()
    const problem = !fullName
      ? 'Please enter your full name.'
      : passwordProblem(form.password) ||
        (form.password !== form.confirmPassword ? 'Passwords do not match.' : '')
    if (problem) {
      setError({ message: problem })
      return
    }

    setSubmitting(true)
    const { data, error: signUpError } = await signUp({ fullName, email, password: form.password })
    setSubmitting(false)

    if (signUpError) {
      setError(signUpError)
      return
    }
    navigate(homePathFor(data.user), { replace: true, state: { success: 'Welcome! Your account is ready.' } })
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="login-brand">🎓 CoursePortal</div>
          <p className="login-description">Create your student account.</p>
        </div>

        <FormAlert>
          {error && (
            <>
              <p>{error.message}</p>
              {error.code === 'email_taken' && (
                <p className="mt-2">
                  <Link to="/login" state={{ email: form.email }} className="font-medium">Go to sign in →</Link>
                </p>
              )}
            </>
          )}
        </FormAlert>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-group">
            <label className="form-label" htmlFor="register-name">Full name</label>
            <input
              id="register-name"
              className="form-input"
              type="text"
              placeholder="Your full name"
              value={form.fullName}
              onChange={(event) => update('fullName')(event.target.value)}
              autoComplete="name"
              maxLength={120}
              autoFocus
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-email">Email address</label>
            <input
              id="register-email"
              className="form-input"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) => update('email')(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-password">Password</label>
            <PasswordInput
              id="register-password"
              value={form.password}
              onChange={update('password')}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
            <p className="hint">8–72 characters, including at least one letter and one number.</p>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-confirm">Confirm password</label>
            <PasswordInput
              id="register-confirm"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block w-full" disabled={submitting}>
            {submitting
              ? <><div className="spinner" /> Creating account...</>
              : <>Create account <ChevronRight size={16} /></>}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-secondary">
          Already have an account? <Link to="/login" className="font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
