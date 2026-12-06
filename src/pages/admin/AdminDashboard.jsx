import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BookOpen, GraduationCap, ShieldCheck, UserX, Users } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import PageHeader from '../../components/PageHeader'
import FormAlert from '../../components/FormAlert'
import EmptyState from '../../components/EmptyState'
import ActivityFeed from '../../components/ActivityFeed'
import { LoadingBlock } from '../../components/LoadingScreen'

function Stat({ icon: Icon, tone = '', value, label }) {
  return (
    <div className="card stat">
      <div className={`stat-icon ${tone}`}><Icon size={22} /></div>
      <div>
        <div className="stat-value">{value ?? '—'}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const stats = useAsync(() => api.get('/admin/stats'))
  const activity = useAsync(() => api.get('/admin/audit-logs?limit=8').then((r) => r.logs))
  const courses = useAsync(() => api.get('/courses').then((r) => r.courses))

  const popular = [...(courses.data || [])]
    .sort((a, b) => b.enrolled_count - a.enrolled_count)
    .slice(0, 5)
  const s = stats.data || {}

  return (
    <>
      <PageHeader title="Overview" subtitle="How the portal is doing right now.">
        <Link to="/courses/new" className="btn btn-primary"><BookOpen size={16} /> New course</Link>
      </PageHeader>

      <FormAlert>{stats.error?.message}</FormAlert>

      <div className="stats">
        <Stat icon={BookOpen} value={s.courses} label="Courses" />
        <Stat icon={GraduationCap} tone="green" value={s.students} label="Students" />
        <Stat icon={Users} tone="amber" value={s.enrollments} label="Enrollments" />
        <Stat icon={Activity} value={s.active_last_7_days} label="Active this week" />
        <Stat icon={ShieldCheck} value={s.admins} label="Administrators" />
        <Stat icon={UserX} tone="red" value={s.disabled} label="Disabled accounts" />
      </div>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Most popular courses</h2>
            <Link to="/courses" className="small">All courses</Link>
          </div>
          {courses.loading && !courses.data && <LoadingBlock />}
          {courses.data?.length === 0 && <EmptyState icon={BookOpen} title="No courses yet" />}
          {popular.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Course</th><th>Enrolled</th><th /></tr></thead>
                <tbody>
                  {popular.map((c) => (
                    <tr key={c.id}>
                      <td>{c.course_name}</td>
                      <td>{c.enrolled_count}{c.capacity ? ` / ${c.capacity}` : ''}</td>
                      <td className="actions">
                        <Link to={`/courses/${c.id}`} className="btn btn-ghost btn-sm"><ArrowRight size={15} /></Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Recent activity</h2>
            <Link to="/admin/activity" className="small">View all</Link>
          </div>
          <div className="card-body" style={{ paddingTop: 0, paddingBottom: 0 }}>
            {activity.loading && !activity.data && <LoadingBlock />}
            {activity.data?.length === 0 && <EmptyState icon={Activity} title="Nothing yet" />}
            {activity.data?.length > 0 && <ActivityFeed logs={activity.data} />}
          </div>
        </section>
      </div>
    </>
  )
}
