import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, GraduationCap, History, LayoutDashboard, LogOut, Menu, Moon, Sun, User, Users,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../hooks/useTheme'
import Avatar from '../components/Avatar'

const studentLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/courses', label: 'Courses', icon: BookOpen },
]

const adminLinks = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/activity', label: 'Activity log', icon: History },
]

export default function MainLayout() {
  const { user, isAdmin, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Close the mobile menu whenever the page changes.
  useEffect(() => setMenuOpen(false), [location.pathname])

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  const links = isAdmin ? adminLinks : studentLinks

  return (
    <div className="shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="logo"><GraduationCap size={18} /></span>
          CoursePortal
        </div>

        <nav>
          <div className="nav-section">{isAdmin ? 'Administration' : 'Learning'}</div>
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link">
              <Icon size={18} /> {label}
            </NavLink>
          ))}
          <div className="nav-section">Account</div>
          <NavLink to="/profile" className="nav-link">
            <User size={18} /> Profile
          </NavLink>
        </nav>

        <div className="sidebar-user">
          <Avatar user={user} />
          <div className="details">
            <div className="name">{user.full_name}</div>
            <div className="email">{user.email}</div>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={handleSignOut} title="Sign out" style={{ color: '#94a3b8' }}>
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className={`backdrop ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost btn-icon menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar-actions">
            <span className={`badge ${isAdmin ? 'badge-brand' : 'badge-green'}`}>{user.role}</span>
            <button
              className="btn btn-ghost btn-icon"
              onClick={toggle}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
