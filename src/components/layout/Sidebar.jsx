import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

const Sidebar = ({ collapsed, mobileOpen, closeMobile }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const user = JSON.parse(localStorage.getItem('auth'))
  const role = user?.role

  const menuItems = [
    { label: 'Dashboard', mark: 'D', path: '/dashboard', roles: ['ADMIN', 'MONITOR', 'STUDENT'], exact: true },
    { label: 'My learning', mark: 'L', path: '/dashboard/courseswares', roles: ['STUDENT'] },
    { label: 'Trading ledger', mark: '₹', path: '/dashboard/trading-ledger', roles: ['ADMIN', 'STUDENT'] },
    { label: 'Task scheduler', mark: '✓', path: '/dashboard/task-scheduler', roles: ['ADMIN', 'STUDENT'] },
    { label: 'Courses', mark: 'C', path: '/dashboard/courses', roles: ['ADMIN', 'MONITOR'] },
    { label: 'Course Offerings', mark: 'O', path: '/dashboard/course-offerings', roles: ['ADMIN'] },
    { label: 'Assignments', mark: 'A', path: '/dashboard/assignments', roles: ['ADMIN'] },
    { label: 'Templates', mark: 'T', path: '/dashboard/course-templates', roles: ['ADMIN'] },
    { label: 'Students', mark: 'S', path: '/dashboard/students', roles: ['ADMIN', 'MONITOR'] },
    { label: 'Monitors', mark: 'M', path: '/dashboard/monitors', roles: ['ADMIN'] },
    { label: 'Settings', mark: 'S', path: '/dashboard/settings/dropdowns', roles: ['ADMIN'] },
  ]

  return (
    <aside className={`app-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}>
      <button type="button" className="app-brand" onClick={() => navigate('/dashboard')} aria-label="Dashboard">
        <span className="app-brand-mark">TC</span>
        {!collapsed && <span className="app-brand-copy"><strong>Thakur Capital</strong><small>Learning platform</small></span>}
      </button>

      {!collapsed && <div className="sidebar-section-label">Workspace</div>}
      <nav className="sidebar-navigation">
        {menuItems.filter((item) => item.roles.includes(role)).map((item) => {
          const active = item.exact ? location.pathname === item.path : location.pathname.startsWith(item.path)
          return (
            <button
              type="button"
              key={item.path}
              className={`sidebar-nav-item ${active ? 'is-active' : ''}`}
              title={collapsed ? item.label : undefined}
              onClick={() => { navigate(item.path); closeMobile() }}
            >
              <span className="sidebar-nav-mark">{item.mark}</span>
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <span className="sidebar-role-dot" />
        {!collapsed && <div><strong>{role === 'STUDENT' ? 'Student portal' : `${role || 'User'} workspace`}</strong><small>Secure session</small></div>}
      </div>
    </aside>
  )
}

export default Sidebar
