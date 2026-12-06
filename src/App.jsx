import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute, GuestRoute, HomeRedirect, ProtectedRoute } from './components/RouteGuards'
import MainLayout from './layouts/MainLayout'

import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/Dashboard'
import Profile from './pages/Profile'
import NotFound from './pages/NotFound'
import CourseListing from './pages/courses/CourseListing'
import CourseDetail from './pages/courses/CourseDetail'
import AddCourse from './pages/courses/AddCourse'
import EditCourse from './pages/courses/EditCourse'
import AdminDashboard from './pages/admin/AdminDashboard'
import UserManagement from './pages/admin/UserManagement'
import ActivityLog from './pages/admin/ActivityLog'

const admin = (page) => <AdminRoute>{page}</AdminRoute>

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
      {/* old links */}
      <Route path="/signup" element={<Navigate to="/register" replace />} />
      <Route path="/admin/students" element={<Navigate to="/admin/users" replace />} />

      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="profile" element={<Profile />} />
        <Route path="courses" element={<CourseListing />} />
        <Route path="courses/new" element={admin(<AddCourse />)} />
        <Route path="courses/add" element={<Navigate to="/courses/new" replace />} />
        <Route path="courses/:id" element={<CourseDetail />} />
        <Route path="courses/:id/edit" element={admin(<EditCourse />)} />
        <Route path="admin" element={admin(<AdminDashboard />)} />
        <Route path="admin/users" element={admin(<UserManagement />)} />
        <Route path="admin/activity" element={admin(<ActivityLog />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
