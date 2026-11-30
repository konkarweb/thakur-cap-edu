import React, { useEffect, useRef, useState } from 'react'
import YouTube from 'react-youtube'
import { hasLmsFeature } from '../../utils/lmsFeatures'
import api from '../../api/axios'
import { getCourseTypes, getCoursesByType } from '../../api/dropdown.api'
import { recordingWatchTime } from '../../utils/recordingWatchTime'
import Breadcrumbs from '../../components/Breadcrumbs'
import '../assignments/assignments-dashboard.css'

const studentStatus = student => Number(student.rec_is_completed) === 1
  ? 'Completed'
  : Number(student.rec_watched_percent) > 0 || Number(student.rec_watch_seconds) > 0
    ? 'In progress'
    : 'Not started'

const studentColumns = [
  ['student_name', 'Student', student => student.student_name || ''],
  ['rec_watched_percent', 'Watched', student => Number(student.rec_watched_percent || 0)],
  ['rec_watch_seconds', 'Total watch time (incl. replays)', student => student.rec_watch_seconds == null ? null : Number(student.rec_watch_seconds)],
  ['status', 'Status', studentStatus],
]

const compare = (left, right) => typeof left === 'number'
  ? left - right
  : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' })

function RecordingLengthPreview({ lecture, onSaved, onClose }) {
  const saving = useRef(false)
  const [message, setMessage] = useState('Loading video details…')
  const readDuration = async ({ target }) => {
    if (saving.current) return
    saving.current = true
    try {
      const duration = Math.round(await target.getDuration())
      if (!duration) {
        setMessage('Press Play to let YouTube load the recording length.')
        return
      }
      setMessage('Saving recording length…')
      const { data } = await api.post('/data/get_course_recording_dashboard', {
        lecture_id: lecture.lecture_id, video_id: lecture.video_id, duration,
      })
      onSaved(data.recording_duration_seconds)
    } catch (error) {
      setMessage(error.response?.data?.error || 'Unable to load or save recording length. Close and try again.')
    } finally {
      saving.current = false
    }
  }
  return <div className="course-progress-modal-backdrop">
    <section className="course-progress-modal" role="dialog" aria-modal="true" aria-label="Load recording length">
      <header className="course-progress-modal-header">
        <h3>{lecture.lecture_title}</h3>
        <button type="button" autoFocus onClick={onClose} aria-label="Close">×</button>
      </header>
      <div className="p-3">
        <p role="status">{message}</p>
        <YouTube videoId={lecture.video_id} className="ratio ratio-16x9" onReady={readDuration} onPlay={readDuration}
          onError={() => setMessage('YouTube could not open this recording. Check the lecture’s video ID and embed permissions.')} />
      </div>
    </section>
  </div>
}

const attendanceStatus = student => {
  const status = String(student.attendance_status || '').trim().toUpperCase()
  return status && status !== 'NOT_MARKED' && status !== 'PENDING' ? status.toLowerCase().replaceAll('_', ' ') : 'Not marked'
}

const dashboardModes = {
  recordings: { title: 'Lecture Recordings', item: 'Lecture', plural: 'recordings', date: 'Lecture date', progress: 'watched' },
  ebooks: { title: 'Ebooks', item: 'Ebook', plural: 'ebooks', date: 'Reading due date', progress: 'progress' },
  attendance: { title: 'Lecture Attendance', item: 'Lecture', plural: 'lectures', date: 'Lecture date' },
}

function AttendanceControl({ student, onSave }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const current = String(student.attendance_status || '').toUpperCase()
  const status = ['PRESENT', 'ABSENT'].includes(current) ? current : ''

  const changeStatus = async event => {
    setSaving(true)
    setError('')
    try { await onSave(student.student_id, event.target.value) }
    catch (requestError) { setError(requestError.response?.data?.error || 'Unable to save attendance.') }
    finally { setSaving(false) }
  }

  return <>
    <select className="form-select form-select-sm w-auto" aria-label={`Attendance for ${student.student_name}`}
      value={status} onChange={changeStatus} disabled={saving}>
      <option value="">Not marked</option>
      <option value="PRESENT">Present</option>
      <option value="ABSENT">Absent</option>
    </select>
    {saving && <small role="status">Saving…</small>}
    {error && <small className="text-danger" role="alert">{error}</small>}
  </>
}

function StudentProgressTable({ students, mode, onSaveAttendance }) {
  const columns = mode === 'attendance'
    ? [studentColumns[0], ['status', 'Attendance', attendanceStatus]]
    : mode === 'ebooks'
      ? [studentColumns[0], ['rec_watched_percent', 'Progress', studentColumns[1][2]], studentColumns[3]]
      : studentColumns
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: 'student_name', direction: 1 })
  const [, , sortValue] = columns.find(([key]) => key === sort.key)
  const filtered = students.filter(student =>
    (student.student_name || '').toLowerCase().includes(search.trim().toLowerCase())
  ).sort((a, b) => {
    const left = sortValue(a)
    const right = sortValue(b)
    if (left == null || right == null) return Number(left == null) - Number(right == null)
    return sort.direction * compare(left, right)
  })

  return <div className="assignment-student-drilldown">
    <header>
      <div><h3>Student progress</h3><span>{filtered.length} of {students.length} students</span></div>
      <div><input type="search" aria-label="Search students by name" placeholder="Search students by name" value={search} onChange={event => setSearch(event.target.value)} /></div>
    </header>
    <div className="assignment-students-scroll"><table>
      <thead><tr>{columns.map(([key, label]) => {
        const active = sort.key === key
        return <th key={key} scope="col" aria-sort={active ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>
          <button type="button" className="btn btn-link p-0 text-nowrap" onClick={() => setSort(current => ({
            key, direction: current.key === key ? -current.direction : 1,
          }))}>{label} <span aria-hidden="true">{active ? (sort.direction === 1 ? '↑' : '↓') : '↕'}</span></button>
        </th>
      })}</tr></thead>
      <tbody>{filtered.map(student => <tr key={student.student_id}>
        <td>{student.student_name}</td>
        {mode !== 'attendance' && <td>{Number(student.rec_watched_percent || 0)}%</td>}
        {mode === 'recordings' && <td>{recordingWatchTime(student.rec_watch_seconds)}</td>}
        <td>{mode === 'attendance'
          ? <AttendanceControl student={student} onSave={onSaveAttendance} />
          : <span className={`submission-status ${studentStatus(student) === 'Completed' ? 'is-approved' : studentStatus(student) === 'In progress' ? 'is-submitted' : ''}`}>{studentStatus(student)}</span>}</td>
      </tr>)}</tbody>
    </table></div>
    {!filtered.length && <div className="assignment-empty">{search.trim() ? 'No students match that name.' : 'No active students in this course.'}</div>}
  </div>
}

export default function RecordingsDashboard({ mode = 'recordings' }) {
  const { title, item, plural, date, progress } = dashboardModes[mode]
  const [types, setTypes] = useState([])
  const [courses, setCourses] = useState([])
  const [type, setType] = useState('')
  const [course, setCourse] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recordingSearch, setRecordingSearch] = useState('')
  const [recordingDate, setRecordingDate] = useState('')
  const [recordingSort, setRecordingSort] = useState('date-asc')
  const [expandedId, setExpandedId] = useState(null)
  const [durationLecture, setDurationLecture] = useState(null)

  useEffect(() => { getCourseTypes().then(setTypes) }, [])
  useEffect(() => {
    if (!type) return
    let current = true
    getCoursesByType(type).then(data => { if (current) setCourses(data) })
    return () => { current = false }
  }, [type])
  useEffect(() => {
    if (!course) return
    const controller = new AbortController()
    setLoading(true)
    api.get(mode === 'recordings' ? '/data/get_course_recording_dashboard' : '/data/get_course_learning_dashboard', {
      params: { course_id: course, mode }, signal: controller.signal,
    }).then(({ data }) => {
      if (!Array.isArray(data?.data)) throw new Error('Invalid recording progress response')
      setRows(data.data)
    })
      .catch(() => { if (!controller.signal.aborted) setError(`Unable to load ${title.toLowerCase()}.`) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [course, mode, title])

  const selectCourse = (value) => {
    setCourse(value)
    setRows([])
    setError('')
    setLoading(false)
    setRecordingSearch('')
    setRecordingDate('')
    setExpandedId(null)
    setDurationLecture(null)
  }

  const [sortField, sortDirection] = recordingSort.split('-')
  const saveAttendance = async (lectureId, studentId, status) => {
    const { data } = await api.post('/admin/save_lecture_attendance', {
      lecture_id: lectureId, student_id: studentId, status,
    })
    setRows(current => current.map(lecture => lecture.lecture_id === lectureId ? {
      ...lecture,
      students: lecture.students.map(student => student.student_id === studentId
        ? { ...student, attendance_status: data.attendance_status }
        : student),
    } : lecture))
  }
  const filteredRecordings = rows.filter(lecture =>
    (lecture.lecture_title || '').toLowerCase().includes(recordingSearch.trim().toLowerCase()) &&
    (!recordingDate || String(lecture.lecture_date || '').slice(0, 10) === recordingDate)
  ).sort((a, b) => {
    const key = sortField === 'name' ? 'lecture_title' : 'lecture_date'
    return (sortDirection === 'asc' ? 1 : -1) * compare(a[key] || '', b[key] || '')
  })

  return <section className="assignments-dashboard-page">
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: title, active: true }]} />
    <header className="assignment-workspace-hero">
      <h1>{title}</h1>
      <p>{mode === 'attendance' ? 'Review attendance by lecture and student.' : mode === 'ebooks' ? 'Track ebook progress and completion by student.' : 'Track recording completion and watch time by lecture and student.'}</p>
    </header>
    <div className="assignment-course-selector">
      <label>Course type
        <select className="form-select" value={type} onChange={event => {
          setType(event.target.value)
          setCourses([])
          selectCourse('')
        }}>
          <option value="">Select course type</option>
          {types.filter(item => hasLmsFeature(item.lms_features, mode === 'ebooks' ? 8 : 4))
            .map(item => <option key={item.CourseType}>{item.CourseType}</option>)}
        </select>
      </label>
      <label>Course
        <select className="form-select" value={course} disabled={!type} onChange={event => selectCourse(event.target.value)}>
          <option value="">Select course</option>
          {courses.map(item => <option key={item.CourseID} value={item.CourseID}>{item.CourseTitle}</option>)}
        </select>
      </label>
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {loading && <div className="data-table-state" role="status"><span className="spinner-border spinner-border-sm" /> Loading {plural}…</div>}
    {!course && <div className="assignment-empty"><strong>Select a course</strong><span>Choose a course type and course to view {plural}.</span></div>}
    {course && !loading && !error && !rows.length && <div className="assignment-empty">No {plural} available for this course.</div>}
    {rows.length > 0 && <section className="assignment-list-card">
    <header><div><span>Course {plural}</span><h2>{courses.find(item => String(item.CourseID) === course)?.CourseTitle || title}</h2></div><b>{filteredRecordings.length} of {rows.length} {plural}</b></header>
    <div className="row g-3 px-3 py-3">
      <label className="col-md-5">Search {plural} by name
        <input type="search" className="form-control" value={recordingSearch} onChange={event => setRecordingSearch(event.target.value)} />
      </label>
      <div className="col-md-3"><label className="d-block">{date}
        <input type="date" className="form-control" value={recordingDate} onChange={event => setRecordingDate(event.target.value)} />
        </label>
        {recordingDate && <button type="button" className="btn btn-link p-0" onClick={() => setRecordingDate('')}>Clear date</button>}
      </div>
      <label className="col-md-4">Sort {plural}
        <select className="form-select" value={recordingSort} onChange={event => setRecordingSort(event.target.value)}>
          <option value="date-asc">Date (oldest first)</option>
          <option value="date-desc">Date (newest first)</option>
          <option value="name-asc">Name (A–Z)</option>
          <option value="name-desc">Name (Z–A)</option>
        </select>
      </label>
    </div>
    {!filteredRecordings.length ? <div className="assignment-empty">No {plural} match these filters.</div> :
    <div className="assignment-list-scroll"><table>
      <thead><tr>{[item, date, ...(mode === 'recordings' ? ['Recording length'] : []), ...(mode === 'attendance' ? ['Present', 'Absent', 'Not marked'] : ['Started', 'Completed', `Average ${progress}`]), ...(mode === 'recordings' ? ['Total student watch time'] : []), 'Students'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>
    {filteredRecordings.map(lecture => {
      const students = lecture.students
      const started = students.filter(student => Number(student.rec_watch_seconds) > 0 || Number(student.rec_watched_percent) > 0).length
      const completed = students.filter(student => Number(student.rec_is_completed) === 1).length
      const average = students.length ? students.reduce((sum, student) => sum + Number(student.rec_watched_percent || 0), 0) / students.length : 0
      const tracked = students.filter(student => student.rec_watch_seconds != null)
      const present = students.filter(student => attendanceStatus(student) === 'present').length
      const absent = students.filter(student => attendanceStatus(student) === 'absent').length
      const unmarked = students.filter(student => attendanceStatus(student) === 'Not marked').length
      const expanded = expandedId === lecture.lecture_id
      return <React.Fragment key={lecture.lecture_id}>
        <tr className={expanded ? 'is-expanded' : undefined}>
          <td><strong>{lecture.lecture_title}</strong></td>
          <td>{lecture.lecture_date || '—'}</td>
          {mode === 'recordings' && <td>{lecture.recording_duration_seconds == null
            ? /^[A-Za-z0-9_-]{11}$/.test(lecture.video_id || '')
              ? <button type="button" onClick={() => setDurationLecture(lecture)}>Load length</button>
              : 'Length unavailable'
            : recordingWatchTime(lecture.recording_duration_seconds)}</td>}
          {mode === 'attendance' ? <><td>{present}/{students.length}</td><td>{absent}</td><td>{unmarked}</td></> : <>
          <td>{started}/{students.length}</td>
          <td>{completed}</td>
          <td><div className="assignment-progress-cell">
            <div aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, average))}%` }} /></div>
            <strong>{average.toFixed(1)}%</strong>
          </div></td>
          </>}
          {mode === 'recordings' && <td>{recordingWatchTime(tracked.length ? tracked.reduce((sum, student) => sum + Number(student.rec_watch_seconds), 0) : null)}</td>}
          <td><button type="button" aria-expanded={expanded} onClick={() => setExpandedId(expanded ? null : lecture.lecture_id)}>{expanded ? 'Close' : 'Students'}</button></td>
        </tr>
        {expanded && <tr className="assignment-drilldown-row"><td colSpan={mode === 'recordings' ? 8 : 6}>
          <StudentProgressTable students={students} mode={mode}
            onSaveAttendance={(studentId, status) => saveAttendance(lecture.lecture_id, studentId, status)} />
        </td></tr>}
      </React.Fragment>
    })}
      </tbody>
    </table></div>}
    </section>}
    {durationLecture && <RecordingLengthPreview lecture={durationLecture} onClose={() => setDurationLecture(null)}
      onSaved={duration => {
        setRows(current => current.map(row => row.lecture_id === durationLecture.lecture_id
          ? { ...row, recording_duration_seconds: duration } : row))
        setDurationLecture(current => current === durationLecture ? null : current)
      }} />}
  </section>
}
