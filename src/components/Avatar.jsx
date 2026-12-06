import { initials } from '../lib/format'

export default function Avatar({ user, size }) {
  return (
    <div className={`avatar ${size === 'lg' ? 'lg' : ''}`} aria-hidden="true">
      {initials(user?.full_name, user?.email)}
    </div>
  )
}
