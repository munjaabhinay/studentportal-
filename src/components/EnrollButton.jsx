import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useConfirm } from './ConfirmDialog'
import { useToast } from './Toast'

/** Enroll / drop toggle. Renders nothing for admins. */
export default function EnrollButton({ course, onChange, small }) {
  const { isStudent } = useAuth()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  if (!isStudent) return null

  const full = course.capacity && course.enrolled_count >= course.capacity
  const size = small ? 'btn-sm' : ''

  async function toggle() {
    if (course.is_enrolled) {
      const ok = await confirm({
        title: 'Drop this course?',
        message: `You'll be removed from "${course.course_name}". You can enroll again later if seats are available.`,
        confirmLabel: 'Drop course',
        danger: true,
      })
      if (!ok) return
    }

    setBusy(true)
    try {
      const path = `/courses/${course.id}/enrollment`
      const { course: updated } = course.is_enrolled ? await api.delete(path) : await api.post(path)
      toast.success(updated.is_enrolled ? `Enrolled in ${updated.course_name}` : `Dropped ${updated.course_name}`)
      onChange?.(updated)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (course.is_enrolled) {
    return (
      <button className={`btn btn-secondary ${size}`} onClick={toggle} disabled={busy}>
        {busy ? <span className="spinner" /> : <Check size={15} />} Enrolled
      </button>
    )
  }
  return (
    <button className={`btn btn-primary ${size}`} onClick={toggle} disabled={busy || full}>
      {busy ? <span className="spinner" /> : <Plus size={15} />} {full ? 'Full' : 'Enroll'}
    </button>
  )
}
