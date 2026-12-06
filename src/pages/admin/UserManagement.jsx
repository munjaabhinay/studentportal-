import { useEffect, useState } from 'react'
import { Download, KeyRound, MoreHorizontal, Pencil, Search, Trash2, Users } from 'lucide-react'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { formatDate, timeAgo } from '../../lib/format'
import { downloadCsv } from '../../lib/csv'
import { useConfirm } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import PageHeader from '../../components/PageHeader'
import FormAlert from '../../components/FormAlert'
import EmptyState from '../../components/EmptyState'
import Avatar from '../../components/Avatar'
import Modal from '../../components/Modal'
import PasswordInput, { passwordProblem } from '../../components/PasswordInput'
import { LoadingBlock } from '../../components/LoadingScreen'

const PAGE_SIZE = 20

function buildQuery({ search, role, status, limit, offset }) {
  const params = new URLSearchParams({ limit, offset })
  if (search) params.set('search', search)
  if (role) params.set('role', role)
  if (status) params.set('status', status)
  return params.toString()
}

function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

function SetPasswordModal({ user, onClose }) {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save() {
    const problem = passwordProblem(password)
    if (problem) return setError(problem)
    setSaving(true)
    try {
      await api.post(`/admin/users/${user.id}/password`, { password })
      toast.success(`Password updated for ${user.full_name}`)
      onClose(true)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title={`Set a new password for ${user.full_name}`}
      onClose={() => onClose(false)}
      footer={(
        <>
          <button className="btn btn-secondary" onClick={() => onClose(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving && <span className="spinner" />} Set password
          </button>
        </>
      )}
    >
      <p className="mb-2">They'll be signed out everywhere and can sign in with the new password straight away. Share it with them in person or over a channel you trust.</p>
      <FormAlert>{error}</FormAlert>
      <PasswordInput id="new-password" value={password} onChange={setPassword} autoComplete="new-password" showStrength autoFocus />
    </Modal>
  )
}

function EditUserModal({ user, isSelf, onClose }) {
  const toast = useToast()
  const [values, setValues] = useState({
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }))

  async function save(event) {
    event.preventDefault()
    // Only send what actually changed.
    const changes = Object.fromEntries(
      Object.entries({ ...values, full_name: values.full_name.trim(), email: values.email.trim().toLowerCase() })
        .filter(([key, value]) => value !== user[key])
    )
    if (Object.keys(changes).length === 0) return onClose(false)

    setSaving(true)
    try {
      await api.patch(`/admin/users/${user.id}`, changes)
      toast.success('User updated')
      onClose(true)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Edit user"
      onClose={() => onClose(false)}
      footer={(
        <>
          <button className="btn btn-secondary" onClick={() => onClose(false)}>Cancel</button>
          <button className="btn btn-primary" form="edit-user" disabled={saving}>
            {saving && <span className="spinner" />} Save changes
          </button>
        </>
      )}
    >
      <form id="edit-user" onSubmit={save}>
        <FormAlert>{error}</FormAlert>
        <div className="field">
          <label htmlFor="edit-name">Name</label>
          <input id="edit-name" className="input" value={values.full_name} maxLength={120} required
            onChange={(e) => set('full_name', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-email">Email</label>
          <input id="edit-email" className="input" type="email" value={values.email} maxLength={254} required
            onChange={(e) => set('email', e.target.value)} />
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="edit-role">Role</label>
            <select id="edit-role" className="select" value={values.role} disabled={isSelf}
              onChange={(e) => set('role', e.target.value)}>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-status">Status</label>
            <select id="edit-status" className="select" value={values.is_active ? 'active' : 'disabled'} disabled={isSelf}
              onChange={(e) => set('is_active', e.target.value === 'active')}>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
        </div>
        {isSelf && <p className="hint">You can't change your own role or status.</p>}
      </form>
    </Modal>
  )
}

function RowMenu({ user, isSelf, onAction }) {
  // Position of the open menu (null = closed). It's fixed to the viewport so
  // the table's horizontal scroll container can't clip it.
  const [anchor, setAnchor] = useState(null)

  useEffect(() => {
    if (!anchor) return
    const close = () => setAnchor(null)
    window.addEventListener('click', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [anchor])

  function toggle(event) {
    event.stopPropagation()
    if (anchor) return setAnchor(null)
    const rect = event.currentTarget.getBoundingClientRect()
    const openUp = rect.bottom + 180 > window.innerHeight
    setAnchor({
      right: window.innerWidth - rect.right,
      ...(openUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    })
  }

  const items = [
    { key: 'edit', label: 'Edit details', icon: Pencil },
    { key: 'password', label: 'Set password', icon: KeyRound },
    !isSelf && { key: 'role', label: user.role === 'admin' ? 'Make student' : 'Make admin' },
    !isSelf && { key: 'status', label: user.is_active ? 'Disable account' : 'Enable account' },
    !isSelf && { key: 'delete', label: 'Delete', icon: Trash2, danger: true },
  ].filter(Boolean)

  return (
    <>
      <button
        className="btn btn-ghost btn-icon"
        aria-label={`Actions for ${user.full_name}`}
        aria-expanded={Boolean(anchor)}
        onClick={toggle}
      >
        <MoreHorizontal size={18} />
      </button>
      {anchor && (
        <div className="card" role="menu" style={{ position: 'fixed', ...anchor, zIndex: 60, minWidth: 180, padding: 4, boxShadow: 'var(--shadow)' }}>
          {items.map(({ key, label, icon: Icon, danger }) => (
            <button
              key={key}
              role="menuitem"
              className="btn btn-ghost btn-sm btn-block"
              style={{ justifyContent: 'flex-start', color: danger ? 'var(--danger)' : undefined }}
              onClick={() => onAction(key, user)}
            >
              {Icon && <Icon size={14} />} {label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export default function UserManagement() {
  const { user: me } = useAuth()
  const confirm = useConfirm()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [passwordFor, setPasswordFor] = useState(null)
  const [editing, setEditing] = useState(null)
  const debouncedSearch = useDebounced(search.trim())

  // Any filter change goes back to the first page.
  useEffect(() => setPage(0), [debouncedSearch, role, status])

  const filters = { search: debouncedSearch, role, status }
  const { data, error, loading, reload } = useAsync(
    () => api.get(`/admin/users?${buildQuery({ ...filters, limit: PAGE_SIZE, offset: page * PAGE_SIZE })}`),
    [debouncedSearch, role, status, page]
  )

  async function handleAction(action, user) {
    try {
      if (action === 'edit') {
        setEditing(user)
        return
      }
      if (action === 'password') {
        setPasswordFor(user)
        return
      }
      if (action === 'role') {
        const nextRole = user.role === 'admin' ? 'student' : 'admin'
        const ok = await confirm({
          title: nextRole === 'admin' ? 'Give admin access?' : 'Remove admin access?',
          message: nextRole === 'admin'
            ? `${user.full_name} will be able to manage courses and users.`
            : `${user.full_name} will become a regular student.`,
          confirmLabel: nextRole === 'admin' ? 'Make admin' : 'Make student',
        })
        if (!ok) return
        await api.patch(`/admin/users/${user.id}`, { role: nextRole })
        toast.success(`${user.full_name} is now ${nextRole === 'admin' ? 'an admin' : 'a student'}`)
      }
      if (action === 'status') {
        if (user.is_active) {
          const ok = await confirm({
            title: 'Disable this account?',
            message: `${user.full_name} will be signed out and won't be able to sign in until you enable the account again.`,
            confirmLabel: 'Disable',
            danger: true,
          })
          if (!ok) return
        }
        await api.patch(`/admin/users/${user.id}`, { is_active: !user.is_active })
        toast.success(user.is_active ? 'Account disabled' : 'Account enabled')
      }
      if (action === 'delete') {
        const ok = await confirm({
          title: 'Delete this user?',
          message: `${user.full_name} (${user.email}) and their enrollments will be removed permanently.`,
          confirmLabel: 'Delete user',
          danger: true,
        })
        if (!ok) return
        await api.delete(`/admin/users/${user.id}`)
        toast.success('User deleted')
      }
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function exportCsv() {
    // Walk through every page that matches the current filters.
    const rows = []
    for (let offset = 0; ; offset += 100) {
      const result = await api.get(`/admin/users?${buildQuery({ ...filters, limit: 100, offset })}`)
      rows.push(...result.users)
      if (rows.length >= result.total || result.users.length === 0) break
    }
    downloadCsv('users.csv', [
      { label: 'Name', value: (u) => u.full_name },
      { label: 'Email', value: (u) => u.email },
      { label: 'Role', value: (u) => u.role },
      { label: 'Status', value: (u) => (u.is_active ? 'active' : 'disabled') },
      { label: 'Joined', value: (u) => u.created_at?.slice(0, 10) },
      { label: 'Last sign-in', value: (u) => u.last_login_at?.slice(0, 10) || '' },
    ], rows)
  }

  const users = data?.users || []
  const total = data?.total || 0

  return (
    <>
      <PageHeader title="Users" subtitle={data ? `${total} account${total === 1 ? '' : 's'}` : 'Manage accounts and access'}>
        <button className="btn btn-secondary" onClick={() => exportCsv().catch((e) => toast.error(e.message))} disabled={!total}>
          <Download size={16} /> Export CSV
        </button>
      </PageHeader>

      <div className="toolbar">
        <div className="input-icon">
          <Search size={16} />
          <input className="input" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          <option value="student">Students</option>
          <option value="admin">Admins</option>
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      <FormAlert>{error?.message}</FormAlert>

      <section className="card">
        {loading && !data && <LoadingBlock message="Loading users…" />}
        {data && users.length === 0 && (
          <EmptyState icon={Users} title="No users found">
            {search || role || status ? 'Try a different search or filter.' : 'People who sign up will appear here.'}
          </EmptyState>
        )}
        {users.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Last sign-in</th><th /></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ opacity: loading ? 0.6 : 1 }}>
                    <td>
                      <div className="user-cell">
                        <Avatar user={u} />
                        <div>
                          <div>{u.full_name}{u.id === me.id && <span className="muted small"> (you)</span>}</div>
                          <div className="muted">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge ${u.role === 'admin' ? 'badge-brand' : ''}`}>{u.role}</span></td>
                    <td>
                      {!u.is_active
                        ? <span className="badge badge-red">Disabled</span>
                        : u.needs_password
                          ? <span className="badge badge-amber" title="This account has no password yet. Use Set password, or the person can sign up with this email.">No password</span>
                          : <span className="badge badge-green">Active</span>}
                    </td>
                    <td className="muted">{formatDate(u.created_at)}</td>
                    <td className="muted">{u.last_login_at ? timeAgo(u.last_login_at) : 'Never'}</td>
                    <td className="actions"><RowMenu user={u} isSelf={u.id === me.id} onAction={handleAction} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE_SIZE && (
          <div className="pagination">
            <span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}</span>
            <div className="row">
              <button className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <button className="btn btn-secondary btn-sm" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <EditUserModal
          user={editing}
          isSelf={editing.id === me.id}
          onClose={(changed) => {
            setEditing(null)
            if (changed) reload()
          }}
        />
      )}

      {passwordFor && (
        <SetPasswordModal
          user={passwordFor}
          onClose={(changed) => {
            setPasswordFor(null)
            if (changed) reload()
          }}
        />
      )}
    </>
  )
}
