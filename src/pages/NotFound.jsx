import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import EmptyState from '../components/EmptyState'

export default function NotFound() {
  return (
    <div className="card">
      <EmptyState
        icon={Compass}
        title="Page not found"
        action={<Link to="/" className="btn btn-primary">Back to home</Link>}
      >
        The page you're looking for doesn't exist or was moved.
      </EmptyState>
    </div>
  )
}
