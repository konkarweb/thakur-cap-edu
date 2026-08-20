import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getCoursePerformanceSummary } from '../../../api/students.api'
import StudentProgressDrilldownModal from '../../../components/courses/StudentProgressDrilldownModal'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0)

const ProgressBlock = ({ label, value, detail, tone = 'blue' }) => (
  <article className="course-summary-progress-card">
    <div><span>{label}</span><strong>{value}%</strong></div>
    <div className="course-summary-progress-track"><span className={`is-${tone}`} style={{ width: `${Math.min(100, Math.max(0, Number(value) || 0))}%` }} /></div>
    <small>{detail}</small>
  </article>
)

const StudentRanking = ({ title, eyebrow, students, allStudents, tone, navigate }) => {
  const [showAll, setShowAll] = useState(false)
  const [search, setSearch] = useState('')
  const normalizedSearch = search.trim().toLowerCase()
  const rankedStudents = [...(allStudents || [])].sort((first, second) => {
    const difference = Number(second.overall_progress || 0) - Number(first.overall_progress || 0)
    if (difference !== 0) return tone === 'low' ? -difference : difference
    return String(first.student_name || '').localeCompare(String(second.student_name || ''))
  })
  const visibleStudents = (normalizedSearch || showAll ? rankedStudents : students).filter((student) =>
    !normalizedSearch ||
    String(student.student_name || '').toLowerCase().includes(normalizedSearch) ||
    String(student.student_email || '').toLowerCase().includes(normalizedSearch),
  )

  return <section className="course-ranking-card">
    <header><div><span className="dashboard-kicker">{eyebrow}</span><h3>{title}</h3></div><span>{visibleStudents.length} of {rankedStudents.length} students</span></header>
    <div className="course-ranking-tools">
      <label><span className="visually-hidden">Search {title}</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student..." /></label>
      {rankedStudents.length > students.length && <button type="button" onClick={() => setShowAll((value) => !value)}>{showAll ? 'Show highlights' : 'View all'}</button>}
    </div>
    <div className={`course-ranking-list${showAll || normalizedSearch ? ' is-expanded' : ''}`}>
      {visibleStudents.map((student, index) => (
        <button type="button" key={student.student_id} onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)}>
          <span className={`course-rank-number is-${tone}`}>{index + 1}</span>
          <span className="course-rank-person"><strong>{student.student_name}</strong><small>{student.student_email}</small></span>
          <span className="course-rank-segments"><small>Attendance {student.attendance_percent}%</small><small>Assignments {student.assignment_percent}%</small><small>Ebooks {student.ebook_progress}%</small></span>
          <strong className={`course-rank-score is-${tone}`}>{student.overall_progress}%</strong>
        </button>
      ))}
      {!visibleStudents.length && <div className="dashboard-empty"><strong>{normalizedSearch ? 'No matching student found' : 'No student performance yet'}</strong></div>}
    </div>
  </section>
}

const CourseSummary = ({ CourseID }) => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [studentSort, setStudentSort] = useState({ key: 'overall_progress', direction: 'desc' })
  const [drilldown, setDrilldown] = useState(null)
  const restoredDrilldownRef = useRef('')
  const scrollStorageKey = `course-summary-scroll-${CourseID}`

  const getScrollContainer = () => document.querySelector('.app-content')
  const restoreSummaryScroll = (position) => {
    const scrollTop = Number(position)
    if (!Number.isFinite(scrollTop)) return
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const container = getScrollContainer()
      if (container) container.scrollTop = scrollTop
    }))
  }

  useEffect(() => {
    if (!CourseID) return
    setLoading(true)
    getCoursePerformanceSummary(CourseID)
      .then((response) => setData(response.data))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load course performance.'))
      .finally(() => setLoading(false))
  }, [CourseID])

  useEffect(() => {
    if (!data?.students?.length) return
    const type = searchParams.get('progress')
    const enrollmentId = Number(searchParams.get('progress_enrollment'))
    if (!['attendance', 'assignments', 'recordings', 'ebooks'].includes(type) || !enrollmentId) return
    const student = data.students.find((item) => Number(item.enrollment_id) === enrollmentId)
    if (student) {
      setDrilldown((current) => current?.type === type && Number(current.student?.enrollment_id) === enrollmentId ? current : { student, type })
      const restorationId = `${type}-${enrollmentId}`
      if (restoredDrilldownRef.current !== restorationId) {
        restoredDrilldownRef.current = restorationId
        restoreSummaryScroll(sessionStorage.getItem(scrollStorageKey))
      }
    }
  }, [data, searchParams])

  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading course performance...</div>
  if (error) return <div className="alert alert-warning">{error}</div>

  const summary = data?.summary || {}
  const normalizedStudentSearch = studentSearch.trim().toLowerCase()
  const studentRows = [...(data?.students || [])]
    .filter((student) =>
      !normalizedStudentSearch ||
      String(student.student_name || '').toLowerCase().includes(normalizedStudentSearch) ||
      String(student.student_email || '').toLowerCase().includes(normalizedStudentSearch),
    )
    .sort((first, second) => {
      const firstValue = studentSort.key === 'student_name'
        ? String(first.student_name || '').toLowerCase()
        : Number(first[studentSort.key] || 0)
      const secondValue = studentSort.key === 'student_name'
        ? String(second.student_name || '').toLowerCase()
        : Number(second[studentSort.key] || 0)
      const comparison = typeof firstValue === 'string'
        ? firstValue.localeCompare(secondValue)
        : firstValue - secondValue
      return studentSort.direction === 'asc' ? comparison : -comparison
    })
  const changeStudentSort = (key) => setStudentSort((current) => ({
    key,
    direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
  }))
  const sortableHeading = (label, key) => (
    <button type="button" className={studentSort.key === key ? 'is-active' : ''} onClick={() => changeStudentSort(key)}>
      <span>{label}</span><small aria-hidden="true">{studentSort.key === key ? (studentSort.direction === 'asc' ? '↑' : '↓') : '↕'}</small>
    </button>
  )
  const isAdmin = JSON.parse(localStorage.getItem('auth') || '{}')?.role === 'ADMIN'
  const openDrilldown = (student, type) => {
    const container = getScrollContainer()
    if (container) sessionStorage.setItem(scrollStorageKey, String(container.scrollTop))
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('progress', type)
    nextParams.set('progress_enrollment', student.enrollment_id)
    setSearchParams(nextParams, { replace: true, preventScrollReset: true })
    setDrilldown({ student, type })
  }
  const closeDrilldown = () => {
    const container = getScrollContainer()
    const currentScrollTop = container?.scrollTop ?? sessionStorage.getItem(scrollStorageKey)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('progress')
    nextParams.delete('progress_enrollment')
    setSearchParams(nextParams, { replace: true, preventScrollReset: true })
    setDrilldown(null)
    restoredDrilldownRef.current = ''
    restoreSummaryScroll(currentScrollTop)
  }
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
      <StudentRanking title="Top performers" eyebrow="Leading students" students={data?.top_students || []} allStudents={data?.students || []} tone="top" navigate={navigate} />
      <StudentRanking title="Needs attention" eyebrow="Low performance" students={data?.low_students || []} allStudents={data?.students || []} tone="low" navigate={navigate} />
    </section>

    <section className="course-student-detail-card">
      <header><div><span className="dashboard-kicker">Student breakdown</span><h3>Complete course performance</h3></div><span>{studentRows.length} of {data?.students?.length || 0} students</span></header>
      <div className="course-student-filter"><label><span className="visually-hidden">Search students</span><input type="search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search student name or email..." /></label>{studentSearch && <button type="button" onClick={() => setStudentSearch('')}>Clear</button>}</div>
      <div className="course-summary-table-scroll"><table className="table data-table course-performance-table"><thead><tr><th>{sortableHeading('Student', 'student_name')}</th><th>{sortableHeading('Attendance', 'attendance_percent')}</th><th>{sortableHeading('Assignments / submitted / checked', 'assignment_percent')}</th><th>{sortableHeading('Recordings watched', 'recording_progress')}</th><th>{sortableHeading('Ebooks completed', 'completed_ebooks')}</th><th>{sortableHeading('Ebook actual / expected', 'ebook_progress')}</th><th>{sortableHeading('Schedule', 'ebook_schedule_score')}</th><th>{sortableHeading('Overall progress', 'overall_progress')}</th></tr></thead><tbody>{studentRows.map((student) => <tr key={student.student_id}><td><button type="button" className="course-student-link" onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)}><strong>{student.student_name}</strong><small>{student.student_email}</small></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'attendance')}><strong>{student.attended_lectures}/{summary.lectures_done || 0}</strong><small>{student.attendance_percent}%</small></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'assignments')}><strong>{summary.total_assignments || 0}/{student.completed_assignments}/{student.reviewed_assignments || 0}</strong><small>{student.assignment_percent}% submitted</small></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'recordings')}><strong>{student.completed_recordings || 0}/{summary.total_recordings || 0}</strong><small>{student.recording_progress || 0}% watched</small></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.completed_ebooks}/{summary.total_ebooks || 0}</strong></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.ebook_progress}% / {student.ebook_expected_progress}%</strong></button></td><td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.ebook_schedule_score}%</strong><small>{String(student.ebook_schedule_status || '').replace('_', ' ')}</small></button></td><td><span className="course-overall-pill">{student.overall_progress}%</span></td></tr>)}</tbody></table>{!studentRows.length && <div className="dashboard-empty"><strong>No matching students found</strong><span>Try a different name or email address.</span></div>}</div>
    </section>
    {drilldown && <StudentProgressDrilldownModal student={drilldown.student} type={drilldown.type} onClose={closeDrilldown} />}
  </div>
}

export default CourseSummary
