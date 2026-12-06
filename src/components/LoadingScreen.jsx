export default function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex items-center justify-center" role="status">
      <div className="flex items-center gap-3 text-secondary">
        <div className="spinner" />
        {message}
      </div>
    </div>
  )
}
