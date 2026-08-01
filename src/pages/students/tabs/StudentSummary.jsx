import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentProgressTrend, getStudentSummary } from '../../../api/students.api'

const sum = (courses, key) => courses.reduce((total, course) => total + Number(course[key] || 0), 0)

const ProgressMetric = ({ label, value, detail, percent, tone = 'primary' }) => (
  <div className="admin-progress-segment">
    <div className="admin-progress-heading"><span>{label}</span><strong>{value}</strong></div>
    <div className="admin-progress-track"><span className={`is-${tone}`} style={{ width: `${Math.min(100, Math.max(0, Number(percent) || 0))}%` }} /></div>
    <small>{detail}</small>
  </div>
)

const StudentSummary = ({ studentId, enrollmentId = '' }) => {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [trendData, setTrendData] = useState({ daily: [], weekly: [], monthly: [] })
  const [trendMode, setTrendMode] = useState('weekly')
  const [trendCourse, setTrendCourse] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    if (!studentId) return
    setLoading(true)
    getStudentSummary(studentId, enrollmentId)
      .then((response) => setCourses(response?.data?.courses || []))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load student performance.'))
      .finally(() => setLoading(false))
  }, [studentId, enrollmentId])

  useEffect(() => {
    const scopedCourseId = enrollmentId ? courses[0]?.course_id : trendCourse
    if (!studentId || (enrollmentId && !scopedCourseId)) return
    getStudentProgressTrend(studentId, scopedCourseId || '', dateFrom, dateTo)
      .then((response) => setTrendData(response.data || { daily: [], weekly: [], monthly: [] }))
      .catch(() => setTrendData({ daily: [], weekly: [], monthly: [] }))
  }, [studentId, enrollmentId, courses, trendCourse, dateFrom, dateTo])

  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading performance summary...</div>
  if (error) return <div className="alert alert-warning">{error}</div>
  if (!courses.length) return <div className="dashboard-empty"><strong>No enrolled courses</strong><span>Performance will appear after course enrollment.</span></div>

  const averageProgress = Math.round(sum(courses, 'overall_progress') / courses.length)
  const averageAttendance = Math.round(sum(courses, 'attendance_percent') / courses.length)
  const averageEbookProgress = Math.round(sum(courses, 'ebook_progress_percent') / courses.length)
  const averageEbookExpected = Math.round(sum(courses, 'ebook_expected_percent') / courses.length)
  const overview = [
    [enrollmentId ? 'Enrollment' : 'Enrolled courses', enrollmentId ? `#${enrollmentId}` : courses.length, 'C'],
    ['Overall progress', `${averageProgress}%`, '%'],
    ['Attendance', `${averageAttendance}%`, 'L'],
    ['Recordings watched', `${sum(courses, 'completed_lectures')}/${sum(courses, 'uploaded_recordings')}`, 'R'],
    ['Ebook progress', `${averageEbookProgress}% / ${averageEbookExpected}% expected`, 'B'],
    ['Assignments / submitted / checked', `${sum(courses, 'total_assignments')}/${sum(courses, 'submitted_assignments')}/${sum(courses, 'reviewed_assignments')}`, 'A'],
  ]
  const trendPoints = trendMode === 'overall' ? trendData.daily : trendData[trendMode] || []

  return (
    <div className="admin-student-summary">
      <section className="dashboard-metric-grid admin-student-overview">
        {overview.map(([label, value, mark]) => (
          <article className="dashboard-metric-card" key={label}>
            <span className="dashboard-metric-mark">{mark}</span>
            <div><span>{label}</span><strong>{value}</strong></div>
          </article>
        ))}
      </section>

      <section className="admin-progress-trend">
        <div className="admin-progress-trend-header">
          <div><span className="dashboard-kicker">Progress tracking</span><h3>Learning progress over time</h3><p>Daily snapshots grouped into weekly or monthly performance.</p></div>
          <div className="admin-trend-controls">
            <label><span>From</span><input type="date" className="form-control" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} /></label>
            <label><span>To</span><input type="date" className="form-control" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} /></label>
            {!enrollmentId && <select className="form-select" value={trendCourse} onChange={(event) => setTrendCourse(event.target.value)}>
              <option value="">All courses</option>
              {courses.map((course) => <option key={course.course_id} value={course.course_id}>{course.course_title}</option>)}
            </select>}
            <div className="lms-segmented-control">
              {['weekly', 'monthly', 'overall'].map((mode) => <button type="button" key={mode} className={trendMode === mode ? 'is-active' : ''} onClick={() => setTrendMode(mode)}>{mode.charAt(0).toUpperCase() + mode.slice(1)}</button>)}
            </div>
            {(dateFrom || dateTo) && <button type="button" className="btn btn-link btn-sm" onClick={() => { setDateFrom(''); setDateTo('') }}>Clear dates</button>}
          </div>
        </div>
        {trendPoints.length ? (
          <div className="admin-trend-chart">
            {trendPoints.map((point) => {
              const progress = Number(point.overall_progress) || 0
              const ebookSchedule = Number(point.ebook_schedule_score ?? point.ebook_progress) || 0
              return <div className="admin-trend-column" key={`${point.label || point.snapshot_date}-${point.period_start || ''}`}><div className="admin-trend-value">{Math.round(progress)}%</div><div className="admin-trend-bar"><span style={{ height: `${Math.max(3, progress)}%` }} /></div><small>{point.label || point.snapshot_date}</small><small>Ebook schedule {Math.round(ebookSchedule)}%</small></div>
            })}
          </div>
        ) : <div className="admin-trend-empty">Tracking has started. More comparison points will appear as the student makes progress.</div>}
      </section>

      <div className="dashboard-section-heading"><div><span className="dashboard-kicker">{enrollmentId ? 'Enrollment performance' : 'Course performance'}</span><h3>Detailed learning summary</h3></div><span>{enrollmentId ? `Enrollment #${enrollmentId}` : `${courses.length} course${courses.length === 1 ? '' : 's'}`}</span></div>

      <section className="admin-course-performance-list">
        {courses.map((course) => (
          <article className="admin-course-performance" key={course.enrollment_id || course.course_id}>
            <header>
              <div><span className="dashboard-kicker">{course.course_type || 'Course'} · Enrollment #{course.enrollment_id}</span><h3>{course.course_title}</h3><p>{course.course_subtitle}</p></div>
              <div className="admin-overall-score"><strong>{course.overall_progress}%</strong><span>Overall</span></div>
            </header>

            <div className="admin-progress-grid">
              <ProgressMetric label="Recording learning" value={`${course.completed_lectures}/${course.uploaded_recordings}`} percent={course.recording_progress_percent} detail={`${course.started_recordings} started · ${course.total_lectures} lectures planned`} />
              <ProgressMetric label="Lecture attendance" value={`${course.attended_lectures}/${course.lectures_done}`} percent={course.attendance_percent} detail={`${course.attendance_percent}% of lectures held till today`} tone="success" />
              <ProgressMetric label="Ebook learning" value={`${course.completed_ebooks}/${course.total_ebooks}`} percent={course.ebook_progress_percent} detail={`${course.ebook_progress_percent}% read · ${course.ebook_expected_percent || 0}% expected today · ${course.ebook_schedule_score || 0}% schedule score`} tone="purple" />
              <ProgressMetric label="Assignments / submitted / checked" value={`${course.total_assignments}/${course.submitted_assignments}/${course.reviewed_assignments || 0}`} percent={course.total_assignments ? (course.submitted_assignments / course.total_assignments) * 100 : 0} detail={`${course.pending_assignments} not submitted`} tone="warning" />
            </div>

            {Array.isArray(course.ebook_details) && course.ebook_details.length > 0 && (
              <section className="admin-ebook-breakdown">
                <div className="admin-ebook-breakdown-heading">
                  <div><span className="dashboard-kicker">Ebook detail</span><strong>Individual ebook progress</strong></div>
                  <span>{course.ebook_details.filter((book) => Number(book.progress_percent) > 0 && Number(book.is_completed) !== 1).length} ongoing</span>
                </div>
                <div className="admin-ebook-progress-list">
                  {course.ebook_details.map((book) => {
                    const progress = Math.min(100, Math.max(0, Number(book.progress_percent) || 0))
                    return (
                      <div className="admin-ebook-progress-item" key={book.ebook_id}>
                        <div><strong>{book.book_name}</strong><span>{book.reading_start_date && book.reading_due_date ? `${book.reading_start_date} to ${book.reading_due_date}` : 'Schedule not set'} · {String(book.schedule_status || '').replace('_', ' ')}</span></div>
                        <div className="admin-ebook-progress-value"><div className="admin-progress-track"><span className="is-purple" style={{ width: `${progress}%` }} /></div><strong>{Math.round(progress)}% / {Math.round(Number(book.expected_percent) || 0)}% expected</strong></div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            <footer>
              <span>{course.total_chapters} chapters · {course.total_topics} topics</span>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => navigate(`/dashboard/students/${studentId}/enrollment/${course.enrollment_id}`)}>View enrollment details</button>
            </footer>
          </article>
        ))}
      </section>
    </div>
  )
}

export default StudentSummary
