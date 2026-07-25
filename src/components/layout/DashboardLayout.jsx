import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

const DashboardLayout = () => {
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
    </div>
  )
}

export default DashboardLayout
