import { useState } from 'react'
import { History } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import PageHeader from '../../components/PageHeader'
import FormAlert from '../../components/FormAlert'
import EmptyState from '../../components/EmptyState'
import ActivityFeed from '../../components/ActivityFeed'
import { LoadingBlock } from '../../components/LoadingScreen'

const PAGE_SIZE = 30

export default function ActivityLog() {
  const [page, setPage] = useState(0)
  const { data: logs, error, loading } = useAsync(
    () => api.get(`/admin/audit-logs?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`).then((r) => r.logs),
    [page]
  )

  return (
    <>
      <PageHeader title="Activity log" subtitle="Sign-ins, account changes and course updates, newest first." />
      <FormAlert>{error?.message}</FormAlert>

      <section className="card">
        <div className="card-body" style={{ paddingTop: 0, paddingBottom: 0 }}>
          {loading && <LoadingBlock />}
          {!loading && logs?.length === 0 && <EmptyState icon={History} title="No activity recorded yet" />}
          {!loading && logs?.length > 0 && <ActivityFeed logs={logs} />}
        </div>
        <div className="pagination">
          <span>Page {page + 1}</span>
          <div className="row">
            <button className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Newer</button>
            <button className="btn btn-secondary btn-sm" disabled={(logs?.length || 0) < PAGE_SIZE} onClick={() => setPage((p) => p + 1)}>Older</button>
          </div>
        </div>
      </section>
    </>
  )
}
