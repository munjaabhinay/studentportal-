import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Mail } from 'lucide-react'
import { homePathFor, useAuth } from '../../context/AuthContext'
import AuthLayout from '../../components/AuthLayout'
import PasswordInput, { passwordProblem } from '../../components/PasswordInput'
import FormAlert from '../../components/FormAlert'
import { useToast } from '../../components/Toast'

export default function Register() {
  const { signUp } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({
    email: location.state?.email || '',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))

  function validate() {
    const problem = passwordProblem(form.password)
    if (problem) return problem
    if (form.password !== form.confirm) return 'The two passwords don\'t match.'
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const problem = validate()
    if (problem) {
      setError({ message: problem })
      return
    }

    setError(null)
    setSubmitting(true)
    const { data, error: signUpError } = await signUp({
      email: form.email.trim(),
      password: form.password,
    })
    setSubmitting(false)

    if (signUpError) {
      setError(signUpError)
      return
    }
    toast.success('Welcome! Your account is ready.')
    navigate(homePathFor(data.user), { replace: true })
  }

  return (
    <AuthLayout title="Create your account" subtitle="Just your email and a password — you're in straight away.">
      <FormAlert>
        {error && (
          <>
            {error.message}
            {error.code === 'email_taken' && (
              <div className="mt-1">
                <Link to="/login" state={{ email: form.email }}>Go to sign in →</Link>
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
              value={form.email}
              onChange={(e) => set('email')(e.target.value)}
              autoComplete="email"
              maxLength={254}
              autoFocus
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            showStrength
            required
          />
          <span className="hint">At least 8 characters, with a letter and a number.</span>
        </div>

        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <PasswordInput id="confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <><span className="spinner" /> Creating account…</> : <>Create account <ArrowRight size={16} /></>}
        </button>
      </form>

      <p className="auth-switch">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
