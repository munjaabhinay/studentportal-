import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../../services/api'
import { useToast } from '../../components/Toast'
import PageHeader from '../../components/PageHeader'
import CourseForm from '../../components/CourseForm'

export default function AddCourse() {
  const navigate = useNavigate()
  const toast = useToast()

  async function create(values) {
    const { course } = await api.post('/courses', values)
    toast.success('Course created')
    navigate(`/courses/${course.id}`)
  }

  return (
    <>
      <Link to="/courses" className="back-link"><ArrowLeft size={15} /> All courses</Link>
      <PageHeader title="New course" subtitle="Students will see it straight away." />
      <CourseForm submitLabel="Create course" onSubmit={create} onCancel={() => navigate('/courses')} />
    </>
  )
}
