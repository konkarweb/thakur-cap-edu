import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentAssignments, getStudentAttendance, getStudentEbooksPrgs } from '../../api/students.api'
import DataTable from '../DataTable'
import TableToolbar from '../TableToolbar'

const normalizeRows = (response) => {
  const payload = response?.data?.data
  return Array.isArray(payload) ? payload : payload ? [payload] : []
}

const statusText = (value) => String(value || 'Not started').replaceAll('_', ' ')

const StudentProgressDrilldownModal = ({ student, type, onClose }) => {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!student?.enrollment_id || !type) return
    setLoading(true); setError(''); setSearch('')
    const request = type === 'assignments' ? getStudentAssignments(student.enrollment_id) : type === 'ebooks' ? getStudentEbooksPrgs(student.enrollment_id) : getStudentAttendance(student.enrollment_id)
    request.then((response) => {
      let nextRows = normalizeRows(response)
      if (type === 'attendance') {
        const now = new Date()
        nextRows = nextRows.filter((row) => !row.lecture_date || new Date(`${row.lecture_date}T${row.lecture_time || '00:00:00'}`) <= now)
      }
      if (type === 'recordings') nextRows = nextRows.filter((row) => String(row.video_id || '').trim())
      setRows(nextRows)
    }).catch((requestError) => {
      if (requestError.response?.status === 404) setRows([])
      else setError(requestError.response?.data?.error || 'Unable to load progress details.')
    }).finally(() => setLoading(false))
  }, [student?.enrollment_id, type])

  const modalConfig = useMemo(() => {
    if (type === 'attendance') return { title: 'Lecture attendance', placeholder: 'Search lecture, date or attendance status...', columns: [
      { key: 'lecture_title', label: 'Lecture', onClick: (row) => navigate(`/dashboard/attendance/${row.attendance_id}`) }, { key: 'lecture_date', label: 'Date' }, { key: 'lecture_time', label: 'Time' }, { key: 'attendance_status', label: 'Attendance', render: (value) => statusText(value) }, { key: 'marked_on', label: 'Marked on' },
    ] }
    if (type === 'assignments') return { title: 'Assignment progress', placeholder: 'Search assignment, chapter or status...', columns: [
      { key: 'assignment_title', label: 'Assignment', onClick: (row) => row.submission_id && navigate(`/dashboard/assignment-submissions/${row.submission_id}`) }, { key: 'chapter_title', label: 'Chapter' }, { key: 'due_date', label: 'Due date' }, { key: 'submission_status', label: 'Status', render: (value) => value ? statusText(value) : 'Not submitted' }, { key: 'submitted_on', label: 'Submitted on' },
    ] }
    if (type === 'recordings') return { title: 'Recording watch progress', placeholder: 'Search recording, date, platform or progress...', columns: [
      { key: 'lecture_title', label: 'Recording', onClick: (row) => navigate(`/dashboard/attendance/${row.attendance_id}`) }, { key: 'lecture_date', label: 'Lecture date' }, { key: 'video_platform', label: 'Platform' }, { key: 'rec_watched_percent', label: 'Watched', sortValue: (row) => Number(row.rec_watched_percent || 0), render: (value) => `${Math.round(Number(value) || 0)}%` }, { key: 'rec_is_completed', label: 'Status', sortValue: (row) => Number(row.rec_is_completed || 0), render: (value, row) => Number(value) === 1 ? 'Completed' : Number(row.rec_watched_percent) > 0 ? 'In progress' : 'Not started' },
    ] }
    return { title: 'Ebook progress', placeholder: 'Search ebook, progress or completion status...', columns: [
      { key: 'book_name', label: 'Ebook' }, { key: 'watched_percent', label: 'Actual', sortValue: (row) => Number(row.watched_percent || 0), render: (value) => `${Math.round(Number(value) || 0)}%` }, { key: 'expected_percent', label: 'Expected', sortValue: (row) => Number(row.expected_percent || 0), render: (value) => `${Math.round(Number(value) || 0)}%` }, { key: 'schedule_score', label: 'Schedule', sortValue: (row) => Number(row.schedule_score || 0), render: (value, row) => `${Math.round(Number(value) || 0)}% · ${statusText(row.schedule_status)}` }, { key: 'is_completed', label: 'Status', sortValue: (row) => Number(row.is_completed || 0), render: (value, row) => Number(value) === 1 ? 'Completed' : Number(row.watched_percent) > 0 ? 'In progress' : 'Not started' }, { key: 'updated_at', label: 'Last updated' },
    ] }
  }, [navigate, type])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return query ? rows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(query))) : rows
  }, [rows, search])

  return <div className="course-progress-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="course-progress-modal" role="dialog" aria-modal="true" aria-labelledby="course-progress-modal-title">
    <header className="course-progress-modal-header"><div><span className="dashboard-kicker">Student progress detail</span><h3 id="course-progress-modal-title">{modalConfig.title}</h3><p>{student.student_name} · {student.student_email}</p></div><button type="button" onClick={onClose} aria-label="Close">×</button></header>
    <TableToolbar title={modalConfig.title} count={filteredRows.length} searchValue={search} onSearchChange={setSearch} searchPlaceholder={modalConfig.placeholder} />
    {error ? <div className="alert alert-warning m-3">{error}</div> : <DataTable columns={modalConfig.columns} data={filteredRows} loading={loading} />}
    <footer><button type="button" className="btn btn-light btn-sm" onClick={() => navigate(`/dashboard/students/${student.student_id}/enrollment/${student.enrollment_id}`)}>Open enrollment</button><button type="button" className="btn btn-primary btn-sm" onClick={onClose}>Close</button></footer>
  </section></div>
}

export default StudentProgressDrilldownModal
