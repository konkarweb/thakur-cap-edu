import React, { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Breadcrumbs from '../../components/Breadcrumbs'
import { getCourseTypes, getCoursesByType } from '../../api/dropdown.api'
import { hasLmsFeature } from '../../utils/lmsFeatures'
import { getCourseAssignmentDashboard } from '../../api/students.api'
import './assignments-dashboard.css'

const submittedStatuses = ['Submitted', 'APPROVED', 'INCORRECT_ANSWER', 'NEEDS_CHANGES']
const checkedStatuses = ['APPROVED', 'INCORRECT_ANSWER', 'NEEDS_CHANGES']
const statusLabel = (status) => String(status || 'New').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
const dashboardStateKey = 'assignment-dashboard-return-state'

const AssignmentsDashboardPage = () => {
  const navigate = useNavigate()
  const [types, setTypes] = useState([])
  const [courses, setCourses] = useState([])
  const [courseType, setCourseType] = useState('')
  const [courseId, setCourseId] = useState('')
  const [payload, setPayload] = useState({ data: [], summary: null, course: null })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const assignmentListRef = useRef(null)
  const studentListRef = useRef(null)
  const pageRef = useRef(null)

  React.useEffect(() => {
    let cancelled = false
    const initialize = async () => {
      try {
        const availableTypes = (await getCourseTypes()).filter(type => hasLmsFeature(type.lms_features, 2))
        if (cancelled) return
        setTypes(availableTypes)

        const saved = JSON.parse(sessionStorage.getItem(dashboardStateKey) || 'null')
        if (!saved?.courseType || !saved?.courseId || !availableTypes.some(type => type.CourseType === saved.courseType)) return

        setLoading(true)
        const [availableCourses, dashboardResponse] = await Promise.all([
          getCoursesByType(saved.courseType),
          getCourseAssignmentDashboard(saved.courseId),
        ])
        if (cancelled) return
        setCourseType(saved.courseType)
        setCourseId(String(saved.courseId))
        setCourses(availableCourses)
        setPayload(dashboardResponse.data || {})
        setExpandedId(saved.expandedId || null)
        setSearch(saved.search || '')
        setStatusFilter(saved.statusFilter || 'ALL')

        const restoreScrollPosition = () => {
          const contentScroller = pageRef.current?.closest('.app-content')
          if (contentScroller) contentScroller.scrollTop = Number(saved.contentScrollTop ?? saved.windowScrollY) || 0
          else window.scrollTo({ top: Number(saved.windowScrollY) || 0, left: 0, behavior: 'auto' })
          if (assignmentListRef.current) assignmentListRef.current.scrollLeft = Number(saved.assignmentScrollLeft) || 0
          if (studentListRef.current) {
            studentListRef.current.scrollTop = Number(saved.studentScrollTop) || 0
            studentListRef.current.scrollLeft = Number(saved.studentScrollLeft) || 0
          }
        }
        // The expanded student row changes the document height after React
        // commits. Restore once immediately and once after layout settles.
        window.requestAnimationFrame(() => window.requestAnimationFrame(restoreScrollPosition))
        window.setTimeout(restoreScrollPosition, 250)
      } catch (requestError) {
        if (!cancelled) setError(requestError.response?.data?.error || 'Unable to restore the assignments view.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    initialize()
    return () => { cancelled = true }
  }, [])

  const openStudentSubmission = (submissionId) => {
    const contentScroller = pageRef.current?.closest('.app-content')
    sessionStorage.setItem(dashboardStateKey, JSON.stringify({
      courseType,
      courseId,
      expandedId,
      search,
      statusFilter,
      contentScrollTop: contentScroller?.scrollTop || 0,
      windowScrollY: window.scrollY,
      assignmentScrollLeft: assignmentListRef.current?.scrollLeft || 0,
      studentScrollTop: studentListRef.current?.scrollTop || 0,
      studentScrollLeft: studentListRef.current?.scrollLeft || 0,
    }))
    navigate(`/dashboard/assignment-submissions/${submissionId}`)
  }
  const selectType = async (value) => { setCourseType(value); setCourseId(''); setPayload({ data: [], summary: null, course: null }); setExpandedId(null); setCourses(value ? await getCoursesByType(value) : []) }
  const selectCourse = async (value) => { setCourseId(value); setExpandedId(null); setError(''); if (!value) { setPayload({ data: [], summary: null, course: null }); return } setLoading(true); try { const { data } = await getCourseAssignmentDashboard(value); setPayload(data || {}) } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to load assignments.') } finally { setLoading(false) } }
  const summary = payload.summary || {}
  const selectedAssignment = payload.data?.find((item) => Number(item.assignment_id) === Number(expandedId))
  const filteredStudents = useMemo(() => (selectedAssignment?.students || []).filter((student) => {
    const matchesSearch = !search || `${student.student_name} ${student.student_email}`.toLowerCase().includes(search.toLowerCase())
    const status = student.status || 'New'
    const matchesStatus = statusFilter === 'ALL' || (statusFilter === 'SUBMITTED' && submittedStatuses.includes(status)) || (statusFilter === 'CHECKED' && checkedStatuses.includes(status)) || (statusFilter === 'AWAITING' && status === 'Submitted') || (statusFilter === 'NOT_SUBMITTED' && !submittedStatuses.includes(status))
    return matchesSearch && matchesStatus
  }), [selectedAssignment, search, statusFilter])

  return <div className="assignments-dashboard-page" ref={pageRef}><Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Assignments', active: true }]} />
    <header className="assignment-workspace-hero"><div><span>Review workspace</span><h1>Assignments</h1><p>Select a course, monitor expected submissions, and open student work for checking.</p></div></header>
    <section className="assignment-course-selector"><label><span>Course type *</span><select value={courseType} onChange={(event) => selectType(event.target.value)}><option value="">Select course type</option>{types.map((type) => <option key={type.CourseType} value={type.CourseType}>{type.CourseType}</option>)}</select></label><label><span>Course *</span><select value={courseId} disabled={!courseType} onChange={(event) => selectCourse(event.target.value)}><option value="">Select course</option>{courses.map((course) => <option key={course.CourseID} value={course.CourseID}>{course.CourseTitle}</option>)}</select></label></section>
    {error && <div className="alert alert-danger">{error}</div>}{loading && <div className="data-table-state"><span className="spinner-border spinner-border-sm" />Loading assignments...</div>}
    {!loading && payload.summary && <>
      <section className="assignment-summary-grid">{[['Assignments',summary.total_assignments],['Expected submissions',summary.expected_submissions],['Submitted',summary.submitted],['Checked',summary.checked],['Awaiting review',summary.awaiting_review],['Submission rate',`${summary.submission_rate||0}%`],['Check rate',`${summary.check_rate||0}%`]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value||0}</strong></article>)}</section>
      <section className="assignment-list-card"><header><div><span>Course assignments</span><h2>{payload.course?.CourseTitle}</h2></div><b>{payload.data?.length || 0} assignments</b></header><div className="assignment-list-scroll" ref={assignmentListRef}><table><thead><tr><th>Assignment</th><th>Chapter</th><th>Due date</th><th>Expected</th><th>Submitted</th><th>Checked</th><th>Awaiting</th><th>Progress</th><th /></tr></thead><tbody>{payload.data?.map((assignment) => <React.Fragment key={assignment.assignment_id}><tr className={Number(expandedId) === Number(assignment.assignment_id) ? 'is-expanded' : ''}><td><strong>{assignment.assignment_title}</strong><small>#{assignment.assignment_id}</small></td><td>{assignment.chapter_title}</td><td>{assignment.due_date || 'Not set'}</td><td>{assignment.expected_submissions}</td><td>{assignment.submitted}</td><td>{assignment.checked}</td><td><span className={assignment.awaiting_review ? 'assignment-awaiting-pill' : ''}>{assignment.awaiting_review}</span></td><td><div className="assignment-progress-cell"><div><i style={{width:`${assignment.submission_rate}%`}} /></div><strong>{assignment.submission_rate}%</strong></div></td><td><button type="button" onClick={() => { setExpandedId(Number(expandedId) === Number(assignment.assignment_id) ? null : assignment.assignment_id); setSearch(''); setStatusFilter('ALL') }}>{Number(expandedId) === Number(assignment.assignment_id) ? 'Close' : 'Students'}</button></td></tr>{Number(expandedId) === Number(assignment.assignment_id) && <tr className="assignment-drilldown-row"><td colSpan="9"><div className="assignment-student-drilldown"><header><div><span>Student breakdown</span><h3>{assignment.assignment_title}</h3></div><div><input placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">All statuses</option><option value="SUBMITTED">Submitted</option><option value="CHECKED">Checked</option><option value="AWAITING">Awaiting review</option><option value="NOT_SUBMITTED">Not submitted</option></select></div></header><div className="assignment-students-scroll" ref={studentListRef}><table><thead><tr><th>Student</th><th>Email</th><th>Status</th><th>Answers submitted</th><th>Submitted on</th><th>Enrollment</th><th /></tr></thead><tbody>{filteredStudents.map((student) => <tr key={student.submission_id}><td><strong>{student.student_name}</strong></td><td>{student.student_email}</td><td><span className={`submission-status is-${String(student.status||'new').toLowerCase()}`}>{statusLabel(student.status)}</span></td><td>{student.submitted_answer_count ?? '—'}</td><td>{student.submitted_on || 'Not submitted'}</td><td>{Number(student.enrollment_active) === 1 ? 'Active' : 'Inactive'}</td><td><button type="button" onClick={() => openStudentSubmission(student.submission_id)}>{submittedStatuses.includes(student.status) ? 'Open submission' : 'View assignment'}</button></td></tr>)}</tbody></table>{!filteredStudents.length && <div className="assignment-empty">No students match the selected filters.</div>}</div></div></td></tr>}</React.Fragment>)}</tbody></table></div></section>
    </>}
    {!loading && courseType && courseId && payload.summary && !payload.data?.length && <div className="assignment-empty">No active assignments are available for this course.</div>}
    {!courseId && <div className="assignment-empty"><strong>Select a course</strong><span>Course type and course are required to load assignment progress.</span></div>}
  </div>
}
export default AssignmentsDashboardPage
