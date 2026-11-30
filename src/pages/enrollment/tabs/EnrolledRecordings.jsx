import { recordingWatchTime } from '../../../utils/recordingWatchTime'
import React, { useEffect, useMemo, useState } from 'react'
import { getStudentAttendance } from '../../../api/students.api'
import './enrolled-recordings.css'

const EnrolledRecordings = ({ enrollment_id }) => {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enrollment_id) return
    setLoading(true); setError('')
    getStudentAttendance(enrollment_id)
      .then((response) => {
        const data = Array.isArray(response.data?.data) ? response.data.data : response.data?.data ? [response.data.data] : []
        setRows(data.filter((lecture) => lecture.video_id))
      })
      .catch((requestError) => {
        if (requestError.response?.status === 404) setRows([])
        else setError(requestError.response?.data?.error || 'Unable to load recording progress.')
      })
      .finally(() => setLoading(false))
  }, [enrollment_id])

  const summary = useMemo(() => {
    const completed = rows.filter((row) => Number(row.rec_is_completed) === 1).length
    const started = rows.filter((row) => Number(row.rec_watched_percent) > 0).length
    const average = rows.length ? Math.round(rows.reduce((total, row) => total + Number(row.rec_watched_percent || 0), 0) / rows.length) : 0
    const tracked = rows.filter(row => row.rec_watch_seconds != null)
    const seconds = tracked.length ? tracked.reduce((sum, row) => sum + Number(row.rec_watch_seconds), 0) : null
    return { completed, started, average, seconds }
  }, [rows])

  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading recording progress...</div>
  if (error) return <div className="alert alert-warning">{error}</div>

  return <div className="enrollment-recordings">
    <section className="dashboard-metric-grid enrollment-recording-metrics">
      {[['Recorded lectures', rows.length, 'R'], ['Started', summary.started, 'S'], ['Completed', summary.completed, 'C'], ['Average watched', `${summary.average}%`, '%'], ['Time spent watching', recordingWatchTime(summary.seconds), 'T']].map(([label, value, mark]) => <article className="dashboard-metric-card" key={label}><span className="dashboard-metric-mark">{mark}</span><div><span>{label}</span><strong>{value}</strong></div></article>)}
    </section>
    <section className="enrollment-recording-list">
      <header><div><span className="dashboard-kicker">Recorded learning</span><h3>Lecture recording progress</h3><p>Progress for every recorded lecture available in this course.</p></div><span>{rows.length} recordings</span></header>
      {rows.map((lecture, index) => {
        const progress = Math.min(100, Math.max(0, Number(lecture.rec_watched_percent) || 0))
        const status = Number(lecture.rec_is_completed) === 1 ? 'Completed' : progress > 0 ? 'In progress' : 'Not started'
        return <article className="enrollment-recording-row" key={lecture.lecture_id}>
          <span className="enrollment-recording-number">{index + 1}</span>
          <div><strong>{lecture.lecture_title}</strong><small>{lecture.lecture_date || 'Date not set'} {lecture.lecture_time ? `· ${lecture.lecture_time}` : ''} · {lecture.video_platform || 'Recording'}</small></div>
          <span className={`tracker-pill ${status === 'Completed' ? 'is-good' : progress > 0 ? '' : 'is-bad'}`}>{status}</span>
          <div className="enrollment-recording-progress"><div className="admin-progress-track"><span className="is-success" style={{ width: `${progress}%` }} /></div><strong>{Math.round(progress)}%</strong><small>{recordingWatchTime(lecture.rec_watch_seconds)}</small></div>
        </article>
      })}
      {!rows.length && <div className="dashboard-empty"><strong>No recorded lectures</strong><span>Recording progress will appear when lectures are uploaded.</span></div>}
    </section>
  </div>
}

export default EnrolledRecordings
