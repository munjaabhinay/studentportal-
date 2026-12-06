export function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

const units = [
  ['year', 31536000], ['month', 2592000], ['week', 604800],
  ['day', 86400], ['hour', 3600], ['minute', 60],
]

export function timeAgo(value) {
  if (!value) return 'never'
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000)
  if (seconds < 45) return 'just now'
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, size] of units) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit)
  }
  return 'just now'
}

export function initials(name, fallback = '?') {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback.charAt(0).toUpperCase()
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const auditLabels = {
  'auth.registered': 'created an account',
  'auth.account_claimed': 'set a password for a migrated account',
  'auth.login': 'signed in',
  'auth.login_failed': 'had a failed sign-in',
  'auth.account_locked': 'was locked out after failed sign-ins',
  'auth.password_changed': 'changed their password',
  'admin.user_updated': 'updated a user',
  'admin.password_set': "reset a user's password",
  'admin.user_deleted': 'deleted a user',
  'course.created': 'created a course',
  'course.updated': 'edited a course',
  'course.deleted': 'deleted a course',
  'course.enrolled': 'enrolled in a course',
  'course.dropped': 'dropped a course',
}

export function describeAudit(entry) {
  const who = entry.actor_name || entry.actor_email || 'Someone'
  const what = auditLabels[entry.action] || entry.action
  const detail = entry.metadata?.course_name || entry.metadata?.email
  return `${who} ${what}${detail ? ` — ${detail}` : ''}`
}
