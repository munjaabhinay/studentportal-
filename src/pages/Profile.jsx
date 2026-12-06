import { useState } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { formatDate, timeAgo } from '../lib/format'
import { useToast } from '../components/Toast'
import PageHeader from '../components/PageHeader'
import Avatar from '../components/Avatar'
import FormAlert from '../components/FormAlert'
import PasswordInput, { passwordProblem } from '../components/PasswordInput'

function ProfileForm() {
  const { user, updateProfile } = useAuth()
  const toast = useToast()
  const [fullName, setFullName] = useState(user.full_name)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const { error: saveError } = await updateProfile(fullName.trim())
    setSaving(false)
    if (saveError) setError(saveError.message)
    else toast.success('Profile updated')
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-header"><h2>Personal details</h2></div>
      <div className="card-body">
        <FormAlert>{error}</FormAlert>
        <div className="field">
          <label htmlFor="fullName">Full name</label>
          <input id="fullName" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} required />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" value={user.email} disabled />
          <span className="hint">Your email is your sign-in name and can't be changed here.</span>
        </div>
        <button className="btn btn-primary" disabled={saving || fullName.trim() === user.full_name || !fullName.trim()}>
          {saving ? <span className="spinner" /> : <Save size={16} />} Save
        </button>
      </div>
    </form>
  )
}

function PasswordForm() {
  const { changePassword } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  async function handleSubmit(event) {
    event.preventDefault()
    const problem = passwordProblem(form.next) || (form.next !== form.confirm ? "The new passwords don't match." : '')
    if (problem) {
      setError(problem)
      return
    }
    setSaving(true)
    setError('')
    const { error: changeError } = await changePassword(form.current, form.next)
    setSaving(false)
    if (changeError) {
      setError(changeError.message)
      return
    }
    setForm({ current: '', next: '', confirm: '' })
    toast.success('Password changed. Other devices have been signed out.')
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-header"><h2>Change password</h2></div>
      <div className="card-body">
        <FormAlert>{error}</FormAlert>
        <div className="field">
          <label htmlFor="current">Current password</label>
          <PasswordInput id="current" value={form.current} onChange={set('current')} required />
        </div>
        <div className="field">
          <label htmlFor="next">New password</label>
          <PasswordInput id="next" value={form.next} onChange={set('next')} autoComplete="new-password" showStrength required />
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <PasswordInput id="confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required />
        </div>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? <span className="spinner" /> : <KeyRound size={16} />} Update password
        </button>
      </div>
    </form>
  )
}

export default function Profile() {
  const { user } = useAuth()

  return (
    <>
      <PageHeader title="Your profile" subtitle="Manage your details and password." />

      <section className="card mb-2">
        <div className="card-body row" style={{ gap: '1rem', flexWrap: 'wrap' }}>
          <Avatar user={user} size="lg" />
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 600 }}>{user.full_name}</div>
            <div className="muted">{user.email}</div>
          </div>
          <dl className="detail-list" style={{ flex: 2, minWidth: 280 }}>
            <div><dt>Role</dt><dd style={{ textTransform: 'capitalize' }}>{user.role}</dd></div>
            <div><dt>Member since</dt><dd>{formatDate(user.created_at)}</dd></div>
            <div><dt>Last sign-in</dt><dd>{timeAgo(user.last_login_at)}</dd></div>
          </dl>
        </div>
      </section>

      <div className="grid grid-2">
        <ProfileForm />
        <PasswordForm />
      </div>
    </>
  )
}
