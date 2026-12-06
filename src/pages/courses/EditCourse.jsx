import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import { useToast } from '../../components/Toast'
import PageHeader from '../../components/PageHeader'
import CourseForm from '../../components/CourseForm'
import FormAlert from '../../components/FormAlert'
import { LoadingBlock } from '../../components/LoadingScreen'

export default function EditCourse() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data: course, error, loading } = useAsync(() => api.get(`/courses/${id}`).then((r) => r.course), [id])

  async function save(values) {
    await api.patch(`/courses/${id}`, values)
    toast.success('Changes saved')
    navigate(`/courses/${id}`)
  }

  return (
    <>
      <Link to={`/courses/${id}`} className="back-link"><ArrowLeft size={15} /> Back to course</Link>
      <PageHeader title="Edit course" subtitle={course?.course_name} />
      {loading && <LoadingBlock message="Loading course…" />}
      <FormAlert>{error?.message}</FormAlert>
      {course && (
        <CourseForm initial={course} submitLabel="Save changes" onSubmit={save} onCancel={() => navigate(-1)} />
      )}
    </>
  )
}
