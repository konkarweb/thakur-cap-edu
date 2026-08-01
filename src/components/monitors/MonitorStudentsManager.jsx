import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DataTable from '../DataTable'
import TableToolbar from '../TableToolbar'
import { assignStudentMonitor, getMonitorAssignmentOptions, getStudentsByMonitor } from '../../api/students.api'

const MonitorStudentsManager = ({ monitorId, monitorName }) => {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [options, setOptions] = useState([])
  const [selectedEnrollment, setSelectedEnrollment] = useState('')
  const [courseQuery, setCourseQuery] = useState('')
  const [studentQuery, setStudentQuery] = useState('')
  const [search, setSearch] = useState('')
  const [showAssign, setShowAssign] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  const load = async () => {
    setLoading(true)
    setMessage(null)
    try {
      const [studentsResult, optionsResult] = await Promise.allSettled([
        getStudentsByMonitor(monitorId),
        getMonitorAssignmentOptions(),
      ])

      if (studentsResult.status === 'fulfilled') {
        setRows(studentsResult.value.data?.students || [])
      } else {
        setRows([])
        setMessage({
          type: 'danger',
          text: studentsResult.reason.response?.data?.error || 'Unable to load students assigned to this monitor.',
        })
      }

      if (optionsResult.status === 'fulfilled') {
        setOptions(optionsResult.value.data?.data || [])
      } else {
        setOptions([])
      }
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [monitorId])

  const filteredRows = useMemo(() => rows.filter((row) => [row.student_name, row.student_email, row.CourseTitle].some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))), [rows, search])
  const candidateOptions = useMemo(() => options.filter((option) => Number(option.monitor_id) !== Number(monitorId)), [options, monitorId])
  const courseOptions = useMemo(() => {
    const courses = new Map()
    candidateOptions.forEach((option) => courses.set(String(option.CourseID), option.CourseTitle))
    return [...courses].map(([id, title]) => ({ id, title }))
  }, [candidateOptions])
  const selectedCourse = useMemo(() => courseOptions.find((course) => course.title === courseQuery), [courseOptions, courseQuery])
  const studentOptions = useMemo(() => selectedCourse
    ? candidateOptions.filter((option) => String(option.CourseID) === selectedCourse.id)
    : [], [candidateOptions, selectedCourse])
  const studentLabel = (option) => `${option.student_name} (${option.student_email})${option.monitor_name ? ` — Current: ${option.monitor_name}` : ''}`

  useEffect(() => {
    const match = studentOptions.find((option) => studentLabel(option) === studentQuery)
    setSelectedEnrollment(match ? String(match.enrollment_id) : '')
  }, [studentQuery, studentOptions])

  const submitAssignment = async () => {
    if (!selectedEnrollment) return
    setSaving(true); setMessage(null)
    try {
      await assignStudentMonitor(selectedEnrollment, monitorId, false)
      setMessage({ type: 'success', text: 'Student assigned successfully.' }); setSelectedEnrollment(''); setCourseQuery(''); setStudentQuery(''); setShowAssign(false); await load()
    } catch (requestError) {
      const response = requestError.response?.data
      if (requestError.response?.status === 409 && response?.requires_confirmation) {
        const confirmed = window.confirm(`${response.student_name} is currently assigned to ${response.current_monitor} for ${response.course_title}. Change the assignment to ${response.new_monitor}?`)
        if (confirmed) {
          try { await assignStudentMonitor(selectedEnrollment, monitorId, true); setMessage({ type: 'success', text: 'Monitor assignment changed successfully.' }); setSelectedEnrollment(''); setCourseQuery(''); setStudentQuery(''); setShowAssign(false); await load() }
          catch (confirmError) { setMessage({ type: 'danger', text: confirmError.response?.data?.error || 'Unable to change monitor.' }) }
        }
      } else setMessage({ type: 'danger', text: response?.error || 'Unable to assign student.' })
    } finally { setSaving(false) }
  }

  const columns = [
    { key: 'student_id', label: 'Student ID', onClick: (row) => navigate(`/dashboard/students/${row.student_id}`) },
    { key: 'student_name', label: 'Student' }, { key: 'student_email', label: 'Email' },
    { key: 'CourseTitle', label: 'Course' }, { key: 'enrolled_on', label: 'Enrolled on' },
  ]

  return <section className="monitor-student-manager">
    <TableToolbar title={`Students under ${monitorName || 'monitor'}`} count={filteredRows.length} searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search student, email or course..." actions={[{ label: 'Assign student', icon: '+', className: 'btn btn-primary btn-sm', onClick: () => setShowAssign((value) => !value) }]} />
    {message && <div className={`alert alert-${message.type} py-2`}>{message.text}</div>}
    {showAssign && <div className="monitor-assignment-panel monitor-assignment-panel-stacked">
      <div><span className="dashboard-kicker">Enrollment assignment</span><h3>Assign a student to this monitor</h3><p>Search for a course first, then choose a student enrolled in that course.</p></div>
      <label className="monitor-assignment-field"><span>Course</span><input className="form-control" list="monitor-course-options" value={courseQuery} onChange={(event) => { setCourseQuery(event.target.value); setStudentQuery(''); setSelectedEnrollment('') }} placeholder="Type to search courses..." /><datalist id="monitor-course-options">{courseOptions.map((course) => <option key={course.id} value={course.title} />)}</datalist></label>
      <label className="monitor-assignment-field"><span>Student</span><input className="form-control" list="monitor-student-options" value={studentQuery} disabled={!selectedCourse} onChange={(event) => setStudentQuery(event.target.value)} placeholder={selectedCourse ? 'Type name or email...' : 'Select a course first'} /><datalist id="monitor-student-options">{studentOptions.map((option) => <option key={option.enrollment_id} value={studentLabel(option)} />)}</datalist></label>
      <div><button type="button" className="btn btn-light btn-sm" onClick={() => setShowAssign(false)}>Cancel</button><button type="button" className="btn btn-primary btn-sm" disabled={!selectedEnrollment || saving} onClick={submitAssignment}>{saving ? 'Assigning...' : 'Assign monitor'}</button></div>
    </div>}
    <DataTable columns={columns} data={filteredRows} loading={loading} />
  </section>
}
export default MonitorStudentsManager
