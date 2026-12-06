import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Plus, Search } from 'lucide-react'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import PageHeader from '../../components/PageHeader'
import CourseCard from '../../components/CourseCard'
import EmptyState from '../../components/EmptyState'
import FormAlert from '../../components/FormAlert'
import { LoadingBlock } from '../../components/LoadingScreen'

const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  name: (a, b) => a.course_name.localeCompare(b.course_name),
  popular: (a, b) => b.enrolled_count - a.enrolled_count,
}

export default function CourseListing() {
  const { isAdmin, isStudent } = useAuth()
  const { data: courses, setData, error, loading } = useAsync(() => api.get('/courses').then((r) => r.courses))

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [level, setLevel] = useState('')
  const [sort, setSort] = useState('newest')
  const [mineOnly, setMineOnly] = useState(false)

  const categories = useMemo(
    () => [...new Set((courses || []).map((c) => c.category).filter(Boolean))].sort(),
    [courses]
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (courses || [])
      .filter((c) => !term || [c.course_name, c.trainer_name, c.category, c.description]
        .some((text) => text?.toLowerCase().includes(term)))
      .filter((c) => !category || c.category === category)
      .filter((c) => !level || c.level === level)
      .filter((c) => !mineOnly || c.is_enrolled)
      .sort(SORTS[sort])
  }, [courses, search, category, level, mineOnly, sort])

  const replaceCourse = (updated) =>
    setData((list) => list.map((c) => (c.id === updated.id ? updated : c)))

  const filtersActive = search || category || level || mineOnly

  return (
    <>
      <PageHeader
        title="Courses"
        subtitle={courses ? `${courses.length} course${courses.length === 1 ? '' : 's'} available` : 'Browse the catalogue'}
      >
        {isAdmin && (
          <Link to="/courses/new" className="btn btn-primary"><Plus size={16} /> New course</Link>
        )}
      </PageHeader>

      <div className="toolbar">
        <div className="input-icon">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search by name, trainer or topic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {categories.length > 0 && (
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        )}
        <select className="select" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="popular">Most popular</option>
        </select>
        {isStudent && (
          <label className="row small">
            <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
            My courses only
          </label>
        )}
      </div>

      <FormAlert>{error?.message}</FormAlert>
      {loading && !courses && <LoadingBlock message="Loading courses…" />}

      {courses && visible.length === 0 && (
        <div className="card">
          {filtersActive ? (
            <EmptyState icon={Search} title="No matching courses">Try a different search or clear the filters.</EmptyState>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No courses yet"
              action={isAdmin && <Link to="/courses/new" className="btn btn-primary"><Plus size={16} /> Add the first course</Link>}
            >
              {isAdmin ? 'Create a course and it will show up here.' : 'Check back soon — new courses are on the way.'}
            </EmptyState>
          )}
        </div>
      )}

      <div className="course-grid">
        {visible.map((course) => (
          <CourseCard key={course.id} course={course} onChange={replaceCourse} />
        ))}
      </div>
    </>
  )
}
