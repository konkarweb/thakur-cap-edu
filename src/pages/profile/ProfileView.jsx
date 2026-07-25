import React from 'react'
import { Link } from 'react-router-dom'
import Breadcrumbs from '../../components/Breadcrumbs'
import { getAuthUser } from '../../utils/auth'

const ProfileView = () => {
  const user = getAuthUser()
  const fullName = user?.full_name || 'User'
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((name) => name[0]).join('').toUpperCase()
  const role = user?.role_name || user?.role || 'Member'

  return (
    <div className="profile-page">
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'My Profile', active: true }]} />

      <section className="profile-hero">
        <div className="profile-identity">
          <div className="profile-avatar" aria-hidden="true">{initials || 'U'}</div>
          <div>
            <span className="profile-eyebrow">Personal account</span>
            <h1>{fullName}</h1>
            <p>{user?.email || 'No email address available'}</p>
            <span className="profile-role-badge">{role}</span>
          </div>
        </div>
        <div className="profile-actions">
          <Link to="/dashboard/profile/edit" className="btn btn-primary">Edit profile</Link>
          <Link to="/dashboard/profile/change-password" className="btn btn-light">Change password</Link>
        </div>
      </section>

      <div className="profile-content-grid">
        <section className="profile-details-card">
          <header>
            <div><span className="profile-eyebrow">Account details</span><h2>Profile information</h2></div>
            <span className="profile-status"><i /> Active account</span>
          </header>
          <div className="profile-detail-list">
            <div className="profile-detail-item"><span>Full name</span><strong>{fullName}</strong></div>
            <div className="profile-detail-item"><span>Email address</span><strong>{user?.email || 'Not provided'}</strong></div>
            <div className="profile-detail-item"><span>Account role</span><strong>{role}</strong></div>
            <div className="profile-detail-item"><span>User ID</span><strong>#{user?.user_id || '—'}</strong></div>
          </div>
        </section>

        <aside className="profile-security-card">
          <div className="profile-security-icon" aria-hidden="true">✓</div>
          <span className="profile-eyebrow">Security</span>
          <h2>Keep your account secure</h2>
          <p>Use a strong, unique password and update it regularly to protect your learning data.</p>
          <Link to="/dashboard/profile/change-password">Manage password <span aria-hidden="true">→</span></Link>
        </aside>
      </div>
    </div>
  )
}

export default ProfileView
