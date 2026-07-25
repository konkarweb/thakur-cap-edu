import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'

const pageTitle = (pathname) => {
  if (pathname.includes('trading-ledger')) return 'Trading ledger'
  if (pathname.includes('task-scheduler')) return 'Task scheduler'
  if (pathname.includes('courseswares')) return 'My learning'
  if (pathname.includes('course-templates')) return 'Course templates'
  if (pathname.includes('courses')) return 'Courses'
  if (pathname.includes('students')) return 'Students'
  if (pathname.includes('monitors')) return 'Monitors'
  if (pathname.includes('profile')) return 'My profile'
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

  return (
    <header className="app-topbar">
      <div className="topbar-leading">
        <button type="button" className="topbar-menu-button" onClick={toggleSidebar} aria-label="Toggle navigation">
          <span /><span /><span />
        </button>
        <div><span className="topbar-eyebrow">Thakur Capital LMS</span><h1>{pageTitle(location.pathname)}</h1></div>
      </div>

      <div className="topbar-account dropdown">
        <button type="button" className="topbar-account-button" data-bs-toggle="dropdown" aria-expanded="false">
          <span className="topbar-avatar">{initials}</span>
          <span className="topbar-account-copy"><strong>{displayName}</strong><small>{user.role || 'User'}</small></span>
          <span className="topbar-chevron">⌄</span>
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
