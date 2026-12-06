import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Pencil, Trash2, Users } from 'lucide-react'
import { api } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { formatDate } from '../../lib/format'
import { downloadCsv } from '../../lib/csv'
import { useConfirm } from '../../components/ConfirmDialog'
import { useToast } from '../../components/Toast'
import PageHeader from '../../components/PageHeader'
import EnrollButton from '../../components/EnrollButton'
import { SeatInfo } from '../../components/CourseCard'
import EmptyState from '../../components/EmptyState'
import FormAlert from '../../components/FormAlert'
import Avatar from '../../components/Avatar'
import { LoadingBlock } from '../../components/LoadingScreen'

function Roster({ course }) {
  const { data: students, error, loading } = useAsync(
    () => api.get(`/courses/${course.id}/students`).then((r) => r.students),
    [course.id, course.enrolled_count]
  )

  function exportRoster() {
    downloadCsv(`${course.course_name.replace(/[^\w-]+/g, '_')}_students.csv`, [
      { label: 'Name', value: (s) => s.full_name },
      { label: 'Email', value: (s) => s.email },
      { label: 'Enrolled on', value: (s) => new Date(s.enrolled_at).toISOString().slice(0, 10) },
    ], students)
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>Enrolled students</h2>
        {students?.length > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={exportRoster}><Download size={14} /> Export CSV</button>
        )}
      </div>
      <FormAlert>{error?.message}</FormAlert>
      {loading && !students && <LoadingBlock />}
      {students?.length === 0 && <EmptyState icon={Users} title="Nobody has enrolled yet" />}
      {students?.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Student</th><th>Enrolled</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="user-cell">
                      <Avatar user={s} />
                      <div>
                        <div>{s.full_name}</div>
                        <div className="muted">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="muted">{formatDate(s.enrolled_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function CourseDetail() {
  const { id } = useParams()
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const { data: course, setData, error, loading } = useAsync(
    () => api.get(`/courses/${id}`).then((r) => r.course),
    [id]
  )

  async function remove() {
    const ok = await confirm({
      title: 'Delete this course?',
      message: `"${course.course_name}" and its ${course.enrolled_count} enrollment(s) will be removed permanently.`,
      confirmLabel: 'Delete course',
      danger: true,
    })
    if (!ok) return
    try {
      await api.delete(`/courses/${id}`)
      toast.success('Course deleted')
      navigate('/courses', { replace: true })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <>
      <Link to="/courses" className="back-link"><ArrowLeft size={15} /> All courses</Link>
      {loading && !course && <LoadingBlock message="Loading course…" />}
      <FormAlert>{error?.message}</FormAlert>

      {course && (
        <>
          <PageHeader title={course.course_name} subtitle={`Taught by ${course.trainer_name}`}>
            <EnrollButton course={course} onChange={setData} />
            {isAdmin && (
              <>
                <Link to={`/courses/${id}/edit`} className="btn btn-secondary"><Pencil size={15} /> Edit</Link>
                <button className="btn btn-danger" onClick={remove}><Trash2 size={15} /> Delete</button>
              </>
            )}
          </PageHeader>

          <section className="card">
            <div className="card-body">
              <dl className="detail-list mb-2">
                <div><dt>Duration</dt><dd>{course.duration}</dd></div>
                <div><dt>Category</dt><dd>{course.category || '—'}</dd></div>
                <div><dt>Level</dt><dd style={{ textTransform: 'capitalize' }}>{course.level || 'Any'}</dd></div>
                <div><dt>Added</dt><dd>{formatDate(course.created_at)}</dd></div>
              </dl>
              <div className="row mb-2"><SeatInfo course={course} /></div>
              <p style={{ whiteSpace: 'pre-wrap' }} className={course.description ? '' : 'muted'}>
                {course.description || 'No description yet.'}
              </p>
            </div>
          </section>

          {isAdmin && <Roster course={course} />}
        </>
      )}
    </>
  )
}
