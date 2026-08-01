import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import StudentPortalAssistant from '../assistant/StudentPortalAssistant'

const DashboardLayout = () => {
  const auth = JSON.parse(localStorage.getItem('auth') || '{}')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleSidebar = () => window.innerWidth < 768
    ? setMobileOpen((open) => !open)
    : setCollapsed((value) => !value)

  return (
    <div className="app-shell">
      {mobileOpen && <button type="button" className="app-sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} />
      <div className="app-main">
        <Topbar toggleSidebar={toggleSidebar} />
        <div className="app-content"><Outlet /></div>
      </div>
      {auth.role === 'STUDENT' && <StudentPortalAssistant />}
    </div>
  )
}

export default DashboardLayout
