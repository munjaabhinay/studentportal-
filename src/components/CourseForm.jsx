import { useState } from 'react'
import FormAlert from './FormAlert'

const LEVELS = ['beginner', 'intermediate', 'advanced']

const emptyCourse = {
  course_name: '',
  trainer_name: '',
  duration: '',
  category: '',
  level: '',
  capacity: '',
  description: '',
}

export default function CourseForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => ({
    ...emptyCourse,
    ...Object.fromEntries(Object.entries(initial || {}).map(([k, v]) => [k, v ?? ''])),
  }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const field = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  })

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSubmit({
        course_name: values.course_name.trim(),
        trainer_name: values.trainer_name.trim(),
        duration: values.duration.trim(),
        category: values.category.trim(),
        level: values.level || null,
        capacity: values.capacity === '' ? null : Number(values.capacity),
        description: values.description.trim(),
      })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-body">
        <FormAlert>{error}</FormAlert>

        <div className="field">
          <label htmlFor="course_name">Course name *</label>
          <input className="input" maxLength={160} required placeholder="e.g. Full-Stack Web Development" {...field('course_name')} />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="trainer_name">Trainer *</label>
            <input className="input" maxLength={160} required placeholder="Who teaches it?" {...field('trainer_name')} />
          </div>
          <div className="field">
            <label htmlFor="duration">Duration *</label>
            <input className="input" maxLength={160} required placeholder="e.g. 8 weeks" {...field('duration')} />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="category">Category</label>
            <input className="input" maxLength={60} placeholder="e.g. Programming" {...field('category')} />
          </div>
          <div className="field">
            <label htmlFor="level">Level</label>
            <select className="select" {...field('level')}>
              <option value="">Any level</option>
              {LEVELS.map((level) => (
                <option key={level} value={level}>{level[0].toUpperCase() + level.slice(1)}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="capacity">Seat limit</label>
            <input className="input" type="number" min={1} max={10000} placeholder="Unlimited" {...field('capacity')} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea className="textarea" maxLength={5000} placeholder="What will students learn?" {...field('description')} />
          <span className="hint">{values.description.length} / 5000</span>
        </div>
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving && <span className="spinner" />} {submitLabel}
        </button>
      </div>
    </form>
  )
}
