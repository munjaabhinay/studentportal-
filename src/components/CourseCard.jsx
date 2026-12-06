import { Link } from 'react-router-dom'
import { Clock, User, Users } from 'lucide-react'
import EnrollButton from './EnrollButton'

export function SeatInfo({ course }) {
  if (!course.capacity) {
    return <span className="small muted">{course.enrolled_count} enrolled · no seat limit</span>
  }
  const percent = Math.min(100, Math.round((course.enrolled_count / course.capacity) * 100))
  const full = course.enrolled_count >= course.capacity
  return (
    <div style={{ flex: 1 }}>
      <div className="spread small muted" style={{ marginBottom: 4 }}>
        <span>{course.enrolled_count} / {course.capacity} seats</span>
        {full && <span className="badge badge-red">Full</span>}
      </div>
      <div className={`seat-bar ${full ? 'full' : ''}`}><div style={{ width: `${percent}%` }} /></div>
    </div>
  )
}

export default function CourseCard({ course, onChange }) {
  return (
    <article className="card course-card">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {course.category && <span className="badge badge-brand">{course.category}</span>}
        {course.level && <span className="badge">{course.level}</span>}
        {course.is_enrolled && <span className="badge badge-green">Enrolled</span>}
      </div>

      <h3><Link to={`/courses/${course.id}`}>{course.course_name}</Link></h3>
      {course.description && <p className="description">{course.description}</p>}

      <div className="course-meta">
        <span><User size={14} /> {course.trainer_name}</span>
        <span><Clock size={14} /> {course.duration}</span>
        <span><Users size={14} /> {course.enrolled_count}</span>
      </div>

      <footer>
        <SeatInfo course={course} />
        <EnrollButton course={course} onChange={onChange} small />
      </footer>
    </article>
  )
}
