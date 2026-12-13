import { useHideFees } from '../utils/feeVisibility'
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAdminDashboard } from '../api/students.api'
import { AdminLmsUsage } from '../components/usage/LmsUsageReports'

const labels = {
  total_students: ['Students', 'S'], total_courses: ['Courses', 'C'], total_enrollments: ['Enrollments', 'E'],
  total_lectures: ['Lectures', 'L'], total_ebooks: ['Ebooks', 'B'], total_assignments: ['Assignments', 'A'],
  submitted_assignments: ['Submitted', '✓'], reviewed_assignments: ['Checked', 'R'], pending_assignments: ['Not submitted', '!'], total_fees: ['Fees collected', '₹'],
}

export default function AdminDashboard() {
  const hideFees = useHideFees()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [courseType, setCourseType] = useState('')
  const [courseId, setCourseId] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async (type = courseType, id = courseId) => {
    setLoading(true)
    try { setData((await getAdminDashboard({ course_type: type, course_id: id })).data) }
    finally { setLoading(false) }
  }

  useEffect(() => { load('', '') }, [])

  if (!data && loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading workspace...</div>
  const summary = data?.summary || {}
  const assignmentKeys = new Set(['total_assignments', 'submitted_assignments', 'reviewed_assignments'])
  const displayMetric = (key, value) => key === 'total_fees'
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0)
    : value ?? 0

  return (
    <div className="role-dashboard">
      <section className="dashboard-welcome">
        <div><span className="dashboard-kicker">Administration overview</span><h2>Good to see you again</h2><p>Track learning operations and manage your academy from one place.</p></div>
        <div className="dashboard-quick-actions">
          <button className="btn btn-light" onClick={() => navigate('/dashboard/students')}>View students</button>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard/courses')}>Manage courses</button>
        </div>
      </section>

      <section className="dashboard-filter-bar">
        <div><span className="dashboard-kicker">Dashboard scope</span><strong>Filter performance</strong></div>
        <label><span>Course type</span><select className="form-select" value={courseType} onChange={(event) => { setCourseType(event.target.value); setCourseId(''); load(event.target.value, '') }}><option value="">All types</option>{data.course_types.map((item) => <option key={item.CourseType} value={item.CourseType}>{item.CourseType}</option>)}</select></label>
        <label><span>Course</span><select className="form-select" value={courseId} onChange={(event) => { setCourseId(event.target.value); load(courseType, event.target.value) }}><option value="">All courses</option>{data.courses.map((item) => <option key={item.CourseID} value={item.CourseID}>{item.CourseTitle}</option>)}</select></label>
        {loading && <span className="spinner-border spinner-border-sm" />}
      </section>

      <section className="dashboard-metric-grid">
        <article className="dashboard-metric-card"><span className="dashboard-metric-mark">A</span><div><span>Assignments / submitted / checked</span><strong>{summary.total_assignments || 0}/{summary.submitted_assignments || 0}/{summary.reviewed_assignments || 0}</strong></div></article>
        {Object.entries(summary).filter(([key]) => !assignmentKeys.has(key) && (!hideFees || key !== 'total_fees')).map(([key, value]) => {
          const [label, mark] = labels[key] || [key.replaceAll('_', ' '), '•']
          return <article className="dashboard-metric-card" key={key}><span className="dashboard-metric-mark">{mark}</span><div><span>{label}</span><strong>{displayMetric(key, value)}</strong></div></article>
        })}
      </section>
      <AdminLmsUsage />
    </div>
  )
}
