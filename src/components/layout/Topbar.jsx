import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'

const pageTitle = (pathname) => {
  if (pathname === '/dashboard/registrations') return 'All Registrations'
  if (pathname.includes('lecture-recordings')) return 'Lecture Recordings'
  if (pathname.includes('lecture-attendance')) return 'Lecture Attendance'
  if (pathname.includes('ebook-progress')) return 'Ebooks'
  if (pathname.includes('trading-ledger')) return 'Trading ledger'
  if (pathname.includes('task-scheduler')) return 'Task scheduler'
  if (pathname.includes('courseswares')) return 'My learning'
  if (pathname.includes('course-templates')) return 'Course templates'
  if (pathname.includes('courses')) return 'Courses'
  if (pathname.includes('assignments')) return 'Assignments'
  if (pathname.includes('students')) return 'Students'
  if (pathname.includes('monitors')) return 'Monitors'
  if (pathname.includes('profile')) return 'My profile'
  if (pathname.includes('settings')) return 'Settings'
  return 'Dashboard'
}

const Topbar = ({ toggleSidebar }) => {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const user = JSON.parse(localStorage.getItem('auth')) || {}
  const displayName = user.full_name || user.name || user.email || 'Account'
  const initials = displayName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleBack = () => {
    const historyIndex = Number(window.history.state?.idx || 0)
    if (historyIndex > 0) navigate(-1)
    else navigate('/dashboard')
  }

  const isDashboardHome = location.pathname === '/dashboard'

  return (
    <header className="app-topbar">
      <div className="topbar-leading">
        {isDashboardHome ? (
          <button type="button" className="topbar-menu-button" onClick={toggleSidebar} aria-label="Open navigation menu">
            <span /><span /><span />
          </button>
        ) : (
          <button type="button" className="topbar-back-button" onClick={handleBack} aria-label="Go back" title="Go back">
            <span aria-hidden="true">&larr;</span>
            <b>Back</b>
          </button>
        )}
        <div><span className="topbar-eyebrow">Thakur Capital LMS</span><h1>{pageTitle(location.pathname)}</h1></div>
      </div>

      <div className="topbar-account dropdown">
        <button type="button" className="topbar-account-button" data-bs-toggle="dropdown" aria-expanded="false">
          <span className="topbar-avatar">{initials}</span>
          <span className="topbar-account-copy"><strong>{displayName}</strong><small>{user.role || 'User'}</small></span>
          <span className="topbar-chevron">&#8963;</span>
        </button>
        <ul className="dropdown-menu dropdown-menu-end shadow border-0">
          <li><button className="dropdown-item" onClick={() => navigate('/dashboard/profile')}>View profile</button></li>
          <li><button className="dropdown-item" onClick={() => navigate('/dashboard/profile/change-password')}>Change password</button></li>
          <li><hr className="dropdown-divider" /></li>
          <li><button className="dropdown-item text-danger" onClick={handleLogout}>Sign out</button></li>
        </ul>
      </div>
    </header>
  )
}

export default Topbar
