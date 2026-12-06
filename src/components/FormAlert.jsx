import { AlertCircle, CheckCircle2 } from 'lucide-react'

export default function FormAlert({ type = 'error', children }) {
  if (!children) return null
  const Icon = type === 'error' ? AlertCircle : CheckCircle2
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} />
      <div>{children}</div>
    </div>
  )
}
