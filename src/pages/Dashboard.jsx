import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, BookOpen, CheckCircle2, Clock, Sparkles } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import FormAlert from '../components/FormAlert'
import CourseCard from '../components/CourseCard'
import { LoadingBlock } from '../components/LoadingScreen'

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const { data: courses, setData, error, loading } = useAsync(() => api.get('/courses').then((r) => r.courses))

  // Admins have their own overview page.
  if (isAdmin) return <Navigate to="/admin" replace />

  const mine = (courses || []).filter((c) => c.is_enrolled)
  const suggestions = (courses || [])
    .filter((c) => !c.is_enrolled && !(c.capacity && c.enrolled_count >= c.capacity))
    .slice(0, 3)
  const replaceCourse = (updated) => setData((list) => list.map((c) => (c.id === updated.id ? updated : c)))

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.full_name.split(' ')[0]}`}
        subtitle="Here's what's happening with your learning."
      >
        <Link to="/courses" className="btn btn-primary">Browse courses <ArrowRight size={16} /></Link>
      </PageHeader>

      <FormAlert>{error?.message}</FormAlert>
      {loading && !courses && <LoadingBlock message="Loading your dashboard…" />}

      {courses && (
        <>
          <div className="stats">
            <div className="card stat">
              <div className="stat-icon green"><CheckCircle2 size={22} /></div>
              <div><div className="stat-value">{mine.length}</div><div className="stat-label">Courses enrolled</div></div>
            </div>
            <div className="card stat">
              <div className="stat-icon"><BookOpen size={22} /></div>
              <div><div className="stat-value">{courses.length}</div><div className="stat-label">Courses available</div></div>
            </div>
            <div className="card stat">
              <div className="stat-icon amber"><Clock size={22} /></div>
              <div>
                <div className="stat-value">{courses.length - mine.length}</div>
                <div className="stat-label">Still to explore</div>
              </div>
            </div>
          </div>

          <div className="spread mb-2">
            <h2 style={{ fontSize: '1.1rem' }}>My courses</h2>
            {mine.length > 0 && <Link to="/courses" className="small">See all courses</Link>}
          </div>
          {mine.length === 0 ? (
            <div className="card mb-2">
              <EmptyState
                icon={BookOpen}
                title="You haven't enrolled in anything yet"
                action={<Link to="/courses" className="btn btn-primary">Find a course</Link>}
              >
                Pick a course from the catalogue to get started.
              </EmptyState>
            </div>
          ) : (
            <div className="course-grid mb-2">
              {mine.map((course) => <CourseCard key={course.id} course={course} onChange={replaceCourse} />)}
            </div>
          )}

          {suggestions.length > 0 && (
            <>
              <h2 className="row mt-2 mb-2" style={{ fontSize: '1.1rem' }}>
                <Sparkles size={18} /> You might like
              </h2>
              <div className="course-grid">
                {suggestions.map((course) => <CourseCard key={course.id} course={course} onChange={replaceCourse} />)}
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}
