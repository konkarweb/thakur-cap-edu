import { hasLmsFeature } from '../../../utils/lmsFeatures'
import { useHideFees } from '../../../utils/feeVisibility'
import { recordingWatchTime } from '../../../utils/recordingWatchTime'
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

const StudentRanking = ({ title, eyebrow, students, allStudents, tone, navigate, features }) => {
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
          <span className="course-rank-segments">
            {hasLmsFeature(features, 4) && <><small>Attendance {student.attendance_percent}%</small>
            <small>Recordings {student.recording_progress ?? 0}%</small></>}
            {hasLmsFeature(features, 2) && <small>Assignments {student.assignment_percent}%</small>}
            {hasLmsFeature(features, 8) && <small>Ebooks {student.ebook_progress}%</small>}
          </span>
          <strong className={`course-rank-score is-${tone}`}>{student.overall_progress}%</strong>
        </button>
      ))}
      {!visibleStudents.length && <div className="dashboard-empty"><strong>{normalizedSearch ? 'No matching student found' : 'No student performance yet'}</strong></div>}
    </div>
  </section>
}

const periodLabels = { all: 'Full course', week: 'This week', month: 'This month', custom: 'Custom range' }

function currentPeriodRanges() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(new Date()).map(({ type, value }) => [type, Number(value)]))
  const today = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  const monday = new Date(today)
  monday.setUTCDate(today.getUTCDate() - (today.getUTCDay() + 6) % 7)
  const sunday = new Date(monday)
  sunday.setUTCDate(monday.getUTCDate() + 6)
  const date = value => value.toISOString().slice(0, 10)
  return {
    all: {},
    week: { date_from: date(monday), date_to: date(sunday) },
    month: {
      date_from: date(new Date(Date.UTC(parts.year, parts.month - 1, 1))),
      date_to: date(new Date(Date.UTC(parts.year, parts.month, 0))),
    },
  }
}

const CourseSummary = ({ CourseID }) => {
  const hideFees = useHideFees()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [results, setResults] = useState({})
  const [ranges] = useState(currentPeriodRanges)
  const periodParam = searchParams.get('period')
  const period = Object.hasOwn(periodLabels, periodParam) ? periodParam : 'all'
  const from = searchParams.get('date_from') || ''
  const to = searchParams.get('date_to') || ''
  const validCustom = Boolean(from && to && from <= to)
  const range = period === 'custom' ? { date_from: from, date_to: to } : ranges[period]
  const customKey = `${from}/${to}`
  const result = results[period === 'custom' ? customKey : period]
  const data = result?.courseId === CourseID ? result.data : null
  const error = result?.courseId === CourseID ? result.error : ''
  const loading = !data && !error && (period !== 'custom' || validCustom)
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
    const controller = new AbortController()
    for (const [key, dates] of Object.entries(ranges)) {
      getCoursePerformanceSummary(CourseID, dates, controller.signal)
        .then(({ data }) => {
          if (!controller.signal.aborted) setResults(previous => ({ ...previous, [key]: { courseId: CourseID, data } }))
        })
        .catch(requestError => {
          if (!controller.signal.aborted) setResults(previous => ({ ...previous, [key]: {
            courseId: CourseID, error: requestError.response?.data?.error || 'Unable to load course performance.',
          } }))
        })
    }
    return () => controller.abort()
  }, [CourseID, ranges])

  useEffect(() => {
    if (!CourseID || period !== 'custom' || !validCustom) return
    const controller = new AbortController()
    const save = result => {
      if (!controller.signal.aborted) setResults(previous => ({ ...previous, [customKey]: { courseId: CourseID, ...result } }))
    }
    getCoursePerformanceSummary(CourseID, { date_from: from, date_to: to }, controller.signal)
      .then(({ data }) => save({ data }))
      .catch(requestError => save({ error: requestError.response?.data?.error || 'Unable to load course performance.' }))
    return () => controller.abort()
  }, [CourseID, period, from, to, customKey, validCustom])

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

  const setPeriodFilters = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('progress')
    next.delete('progress_enrollment')
    setDrilldown(null)
    setSearchParams(next, { replace: true })
  }

  const summary = data?.summary || {}
  const features = data?.course?.lms_features
  const lecturesEnabled = hasLmsFeature(features, 4)
  const assignmentsEnabled = hasLmsFeature(features, 2)
  const ebooksEnabled = hasLmsFeature(features, 8)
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
    ...(isAdmin && !hideFees ? [['Fees received', money(summary.fees_received), '₹', 'Full course total']] : []),
    ...(lecturesEnabled ? [
      ['Planned lectures', summary.total_planned_lectures || 0, 'P', period === 'all' ? 'Complete course schedule' : 'Scheduled in selected period'],
      ['Lectures delivered', summary.lectures_done || 0, 'L', 'Scheduled up to now'],
    ] : []),
  ]

  return <div className="course-performance-summary">
    <section className="dashboard-filter-bar">
      <label><span>Progress period</span><select className="form-select" value={period} onChange={event => setPeriodFilters('period', event.target.value)}>
        {Object.entries(periodLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {period === 'custom' && <>
        <label><span>From</span><input className="form-control" type="date" value={from} max={to || undefined} onChange={event => setPeriodFilters('date_from', event.target.value)} /></label>
        <label><span>To</span><input className="form-control" type="date" value={to} min={from || undefined} onChange={event => setPeriodFilters('date_to', event.target.value)} /></label>
      </>}
      {range.date_from && range.date_to && <small>{range.date_from} to {range.date_to}</small>}
      <small>Ranges use lecture dates, assignment due dates, and any ebook reading schedule that overlaps the selected dates.</small>
    </section>
    <section className="dashboard-metric-grid" aria-label="Best performers">
      {['week', 'month', 'all'].map(key => {
        const entry = results[key]?.courseId === CourseID ? results[key] : null
        const winner = entry?.data?.top_students?.[0]
        return <article className="dashboard-metric-card" key={key}>
          <div><span>Best performer · {periodLabels[key]}</span>
            {winner && Number(winner.overall_progress) > 0
              ? <strong>{winner.student_name} · {winner.overall_progress}%</strong>
              : <strong>{!entry ? 'Loading…' : entry.error ? 'Unavailable' : 'No scored progress'}</strong>}
          </div>
        </article>
      })}
    </section>
    {loading && <div className="dashboard-loading" role="status"><span className="spinner-border" />Loading course performance…</div>}
    {error && <div className="alert alert-warning" role="alert">{error}</div>}
    {period === 'custom' && !validCustom && <div className="dashboard-empty">Choose a start and end date in chronological order.</div>}
    {data && <>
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
      {lecturesEnabled && <ProgressBlock label="Lecture attendance" value={summary.average_attendance_percent} detail={`${summary.average_attended_lectures || 0} lectures attended on average from ${summary.lectures_done || 0} delivered`} tone="green" />}
      {assignmentsEnabled && <ProgressBlock label="Assignment completion" value={summary.average_assignment_percent} detail={`${summary.average_completed_assignments || 0} assignments completed on average from ${summary.total_assignments || 0} available`} tone="amber" />}
      {lecturesEnabled && <ProgressBlock label="Lecture recordings" value={summary.average_recording_percent} detail={`${summary.total_recordings || 0} uploaded recordings`} tone="blue" />}
      {ebooksEnabled && <ProgressBlock label="Ebook progress recorded to date" value={summary.average_ebook_percent ?? 0}
        detail={summary.total_ebooks
          ? `${summary.average_completed_ebooks || 0} of ${summary.total_ebooks} completed per student on average · ${summary.average_ebook_expected_percent || 0}% expected through ${summary.ebook_expected_as_of || 'today'}`
          : 'No ebook reading schedules match this period.'} tone="purple" />}
    </section>

    <section className="course-ranking-grid">
      <StudentRanking title={`Top performers · ${periodLabels[period]}`} eyebrow="Leading students" students={data?.top_students || []} allStudents={data?.students || []} tone="top" navigate={navigate} features={features} />
      <StudentRanking title="Needs attention" eyebrow="Low performance" students={data?.low_students || []} allStudents={data?.students || []} tone="low" navigate={navigate} features={features} />
    </section>

    <section className="course-student-detail-card">
      <header><div><span className="dashboard-kicker">Student breakdown</span><h3>Complete course performance</h3></div><span>{studentRows.length} of {data?.students?.length || 0} students</span></header>
      <div className="course-student-filter"><label><span className="visually-hidden">Search students</span><input type="search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search student name or email..." /></label>{studentSearch && <button type="button" onClick={() => setStudentSearch('')}>Clear</button>}</div>
      <div className="course-summary-table-scroll"><table className="table data-table course-performance-table"><thead><tr><th>{sortableHeading('Student', 'student_name')}</th>{lecturesEnabled && <th>{sortableHeading('Attendance', 'attendance_percent')}</th>}{assignmentsEnabled && <th>{sortableHeading('Assignments / submitted / checked', 'assignment_percent')}</th>}{lecturesEnabled && <th>{sortableHeading('Recordings watched', 'recording_progress')}</th>}{ebooksEnabled && <th>{sortableHeading('Ebooks completed', 'completed_ebooks')}</th>}{ebooksEnabled && <th>{sortableHeading('Ebook actual / expected', 'ebook_progress')}</th>}{ebooksEnabled && <th>{sortableHeading('Schedule', 'ebook_schedule_score')}</th>}<th>{sortableHeading('Overall progress', 'overall_progress')}</th></tr></thead><tbody>{studentRows.map((student) => <tr key={student.student_id}><td><button type="button" className="course-student-link" onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)}><strong>{student.student_name}</strong><small>{student.student_email}</small></button></td>{lecturesEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'attendance')}><strong>{student.attended_lectures}/{summary.lectures_done || 0}</strong><small>{student.attendance_percent}%</small></button></td>}{assignmentsEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'assignments')}><strong>{summary.total_assignments || 0}/{student.completed_assignments}/{student.reviewed_assignments || 0}</strong><small>{student.assignment_percent}% submitted</small></button></td>}{lecturesEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'recordings')}><strong>{student.completed_recordings || 0}/{summary.total_recordings || 0}</strong><small>{student.recording_progress || 0}% watched · {recordingWatchTime(student.rec_watch_seconds)}</small></button></td>}{ebooksEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.completed_ebooks}/{summary.total_ebooks || 0}</strong></button></td>}{ebooksEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.ebook_progress}% / {student.ebook_expected_progress}%</strong></button></td>}{ebooksEnabled && <td><button type="button" className="course-progress-cell" onClick={() => openDrilldown(student, 'ebooks')}><strong>{student.ebook_schedule_score}%</strong><small>{String(student.ebook_schedule_status || '').replace('_', ' ')}</small></button></td>}<td><span className="course-overall-pill">{student.overall_progress}%</span></td></tr>)}</tbody></table>{!studentRows.length && <div className="dashboard-empty"><strong>No matching students found</strong><span>Try a different name or email address.</span></div>}</div>
    </section>
    {drilldown && <StudentProgressDrilldownModal student={drilldown.student} type={drilldown.type} dateFrom={range.date_from} dateTo={range.date_to} ebookAsOf={summary.ebook_expected_as_of} onClose={closeDrilldown} />}
    </>}
  </div>
}

export default CourseSummary
