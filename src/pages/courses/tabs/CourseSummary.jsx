import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCoursePerformanceSummary } from '../../../api/students.api'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0)

const ProgressBlock = ({ label, value, detail, tone = 'blue' }) => (
  <article className="course-summary-progress-card">
    <div><span>{label}</span><strong>{value}%</strong></div>
    <div className="course-summary-progress-track"><span className={`is-${tone}`} style={{ width: `${Math.min(100, Math.max(0, Number(value) || 0))}%` }} /></div>
    <small>{detail}</small>
  </article>
)

const StudentRanking = ({ title, eyebrow, students, tone, navigate }) => (
  <section className="course-ranking-card">
    <header><div><span className="dashboard-kicker">{eyebrow}</span><h3>{title}</h3></div><span>{students.length} students</span></header>
    <div className="course-ranking-list">
      {students.map((student, index) => (
        <button type="button" key={student.student_id} onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)}>
          <span className={`course-rank-number is-${tone}`}>{index + 1}</span>
          <span className="course-rank-person"><strong>{student.student_name}</strong><small>{student.student_email}</small></span>
          <span className="course-rank-segments"><small>Attendance {student.attendance_percent}%</small><small>Assignments {student.assignment_percent}%</small><small>Ebooks {student.ebook_progress}%</small></span>
          <strong className={`course-rank-score is-${tone}`}>{student.overall_progress}%</strong>
        </button>
      ))}
      {!students.length && <div className="dashboard-empty"><strong>No student performance yet</strong></div>}
    </div>
  </section>
)

const CourseSummary = ({ CourseID }) => {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!CourseID) return
    setLoading(true)
    getCoursePerformanceSummary(CourseID)
      .then((response) => setData(response.data))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load course performance.'))
      .finally(() => setLoading(false))
  }, [CourseID])

  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading course performance...</div>
  if (error) return <div className="alert alert-warning">{error}</div>

  const summary = data?.summary || {}
  const isAdmin = JSON.parse(localStorage.getItem('auth') || '{}')?.role === 'ADMIN'
  const metrics = [
    ['Students enrolled', summary.total_students || 0, 'S', 'Active LMS enrollments'],
    ...(isAdmin ? [['Fees received', money(summary.fees_received), '₹', 'Paid registrations only']] : []),
    ['Planned lectures', summary.total_planned_lectures || 0, 'P', 'Complete course schedule'],
    ['Lectures delivered', summary.lectures_done || 0, 'L', 'Scheduled up to now'],
  ]

  return <div className="course-performance-summary">
    <section className="course-summary-hero">
      <div><span className="dashboard-kicker">Course intelligence</span><h2>{data?.course?.CourseTitle || 'Course'} performance</h2><p>A complete view of delivery, participation and student learning outcomes.</p></div>
      <div className="course-summary-overall"><strong>{summary.overall_progress || 0}%</strong><span>Average overall progress</span></div>
    </section>

    <section className="dashboard-metric-grid course-summary-metrics">
      {metrics.map(([label, value, mark, detail]) => <article className="dashboard-metric-card" key={label}><span className="dashboard-metric-mark">{mark}</span><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>)}
    </section>

    {isAdmin && <section className="course-monitor-summary">
      <header><div><span className="dashboard-kicker">Monitor coverage</span><h3>Monitors assigned to this course</h3><p>Open a monitor to review the combined performance of students under them.</p></div><span>{data?.monitors?.length || 0} monitors</span></header>
      <div className="course-monitor-grid">
        {(data?.monitors || []).map((monitor) => <button type="button" key={monitor.monitor_id} onClick={() => navigate(`/dashboard/monitors/${monitor.monitor_id}`)}><span className="course-monitor-mark">{String(monitor.monitor_name || 'M').charAt(0)}</span><span><strong>{monitor.monitor_name}</strong><small>{monitor.student_count} student{monitor.student_count === 1 ? '' : 's'} assigned</small></span><span><strong>{monitor.average_progress}%</strong><small>Average progress</small></span><b>View →</b></button>)}
        {!data?.monitors?.length && <div className="dashboard-empty"><strong>No monitors assigned</strong><span>Assign monitors from the Students tab.</span></div>}
      </div>
    </section>}

    <section className="course-summary-progress-grid">
      <ProgressBlock label="Lecture attendance" value={summary.average_attendance_percent} detail={`${summary.average_attended_lectures || 0} lectures attended on average from ${summary.lectures_done || 0} delivered`} tone="green" />
      <ProgressBlock label="Assignment completion" value={summary.average_assignment_percent} detail={`${summary.average_completed_assignments || 0} assignments completed on average from ${summary.total_assignments || 0} available`} tone="amber" />
      <ProgressBlock label="Ebook learning" value={summary.average_ebook_percent} detail={`${summary.average_completed_ebooks || 0}/${summary.total_ebooks || 0} completed · ${summary.average_ebook_expected_percent || 0}% expected today · ${summary.average_ebook_schedule_score || 0}% schedule score`} tone="purple" />
    </section>

    <section className="course-ranking-grid">
      <StudentRanking title="Top performers" eyebrow="Leading students" students={data?.top_students || []} tone="top" navigate={navigate} />
      <StudentRanking title="Needs attention" eyebrow="Low performance" students={data?.low_students || []} tone="low" navigate={navigate} />
    </section>

    <section className="course-student-detail-card">
      <header><div><span className="dashboard-kicker">Student breakdown</span><h3>Complete course performance</h3></div><span>{data?.students?.length || 0} enrolled students</span></header>
      <div className="tracker-table-scroll"><table className="table data-table"><thead><tr><th>Student</th><th>Attendance</th><th>Assignments / submitted / checked</th><th>Ebooks completed</th><th>Ebook actual / expected</th><th>Schedule</th><th>Overall progress</th></tr></thead><tbody>{data?.students?.map((student) => <tr key={student.student_id} onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)} className="course-student-row"><td><strong>{student.student_name}</strong><small>{student.student_email}</small></td><td><strong>{student.attended_lectures}/{summary.lectures_done || 0}</strong><small>{student.attendance_percent}%</small></td><td><strong>{summary.total_assignments || 0}/{student.completed_assignments}/{student.reviewed_assignments || 0}</strong><small>{student.assignment_percent}% submitted</small></td><td><strong>{student.completed_ebooks}/{summary.total_ebooks || 0}</strong></td><td><strong>{student.ebook_progress}% / {student.ebook_expected_progress}%</strong></td><td><strong>{student.ebook_schedule_score}%</strong><small>{String(student.ebook_schedule_status || '').replace('_', ' ')}</small></td><td><span className="course-overall-pill">{student.overall_progress}%</span></td></tr>)}</tbody></table></div>
    </section>
  </div>
}

export default CourseSummary
