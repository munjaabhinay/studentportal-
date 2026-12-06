import { BookOpen, CheckCircle2, GraduationCap } from 'lucide-react'

const highlights = [
  'Browse every course in one place',
  'Enroll with a single click and track your courses',
  'Your data stays private — email and password only',
]

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="row" style={{ color: '#fff', fontWeight: 700, fontSize: '1.1rem' }}>
          <GraduationCap size={26} /> CoursePortal
        </div>
        <div>
          <h2>Learning, organised.</h2>
          <p>One portal for students and administrators to manage courses and enrollments.</p>
          <ul>
            {highlights.map((text) => (
              <li key={text}><CheckCircle2 size={18} /> {text}</li>
            ))}
          </ul>
        </div>
        <p className="small" style={{ opacity: 0.7 }}>
          <BookOpen size={14} style={{ verticalAlign: '-2px' }} /> Student Course Portal
        </p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
