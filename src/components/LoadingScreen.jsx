export default function LoadingScreen({ message = 'Loading…' }) {
  return (
    <div className="center-screen" role="status">
      <div className="row muted">
        <span className="spinner lg" />
        {message}
      </div>
    </div>
  )
}

export function LoadingBlock({ message = 'Loading…' }) {
  return (
    <div className="loading-block" role="status">
      <span className="spinner" /> {message}
    </div>
  )
}
