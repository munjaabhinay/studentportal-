import { describeAudit, formatDateTime, timeAgo } from '../lib/format'

export default function ActivityFeed({ logs }) {
  return (
    <ul className="activity">
      {logs.map((entry) => (
        <li key={entry.id}>
          <span className="dot" />
          <span>{describeAudit(entry)}</span>
          <time dateTime={entry.created_at} title={formatDateTime(entry.created_at)}>{timeAgo(entry.created_at)}</time>
        </li>
      ))}
    </ul>
  )
}
