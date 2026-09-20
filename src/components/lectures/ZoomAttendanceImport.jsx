import React, { useState } from 'react'
import { importZoomAttendance } from '../../api/students.api'

const ZoomAttendanceImport = ({ lectureId, lectureTitle }) => {
  const [file, setFile] = useState(null)
  const [duration, setDuration] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(null)

  const handleImport = async (event) => {
    event.preventDefault()
    setError('')
    setReport(null)

    if (!file) return setError('Please select the Zoom participant CSV file.')
    if (!duration || Number(duration) <= 0) return setError('Enter the total lecture duration in minutes.')

    try {
      setLoading(true)
      const response = await importZoomAttendance(lectureId, duration, file)
      setReport(response.data)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to import Zoom attendance.')
    } finally {
      setLoading(false)
    }
  }

  const summary = report?.summary

  return (
    <div className="zoom-attendance-import">
      <section className="zoom-import-intro">
        <div>
          <span className="zoom-import-mark" aria-hidden="true">Z</span>
          <div><span className="profile-eyebrow">Automated attendance</span><h2>Import Zoom participant report</h2><p>Match enrolled students and calculate attendance for {lectureTitle || 'this lecture'}.</p></div>
        </div>
        <span className="zoom-threshold-badge">70% attendance required</span>
      </section>

      <form className="zoom-import-form" onSubmit={handleImport}>
        <div className="zoom-import-fields">
          <label>
            <span>Total lecture duration</span>
            <div className="zoom-duration-input"><input type="number" min="1" step="1" className="form-control" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="e.g. 90" /><small>minutes</small></div>
          </label>
          <label>
            <span>Zoom participant report</span>
            <input type="file" accept=".csv,text/csv" className="form-control" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </label>
        </div>

        <div className="zoom-import-note">
          <strong>How matching works</strong>
          <span>Email is matched first. If it is missing or does not match, a close name match is used only when confidence is high and the result is not ambiguous. Multiple Zoom sessions for the same participant are combined.</span>
        </div>

        {error && <div className="alert alert-danger mb-0">{error}</div>}
        <button type="submit" className="btn btn-primary zoom-import-button" disabled={loading}>
          {loading ? <><span className="spinner-border spinner-border-sm" /> Processing report...</> : 'Upload and mark attendance'}
        </button>
      </form>

      {summary && (
        <section className="zoom-import-results">
          <header><div><span className="profile-eyebrow">Import completed</span><h3>Attendance results</h3></div><span>{summary.students} enrolled students</span></header>
          <div className="zoom-summary-grid">
            <article className="is-present"><span>Present</span><strong>{summary.present}</strong></article>
            <article className="is-absent"><span>Absent</span><strong>{summary.absent}</strong></article>
            <article><span>Email matches</span><strong>{summary.matched_by_email}</strong></article>
            <article><span>Exact name matches</span><strong>{summary.matched_by_exact_name ?? summary.matched_by_name}</strong></article>
            <article><span>Fuzzy name matches</span><strong>{summary.matched_by_fuzzy_name ?? 0}</strong></article>
            <article><span>Unmatched</span><strong>{summary.unmatched_students}</strong></article>
          </div>

          <div className="zoom-results-table">
            <table className="table data-table">
              <thead><tr><th>Student</th><th>Matched by</th><th>Time attended</th><th>Attendance</th><th>Status</th></tr></thead>
              <tbody>{report.results?.map((result) => (
                <tr key={result.student_id}>
                  <td><strong>{result.student_name}</strong><small>{result.student_email}</small></td>
                  <td>
                    <strong>{result.matched_by || 'Not matched'}</strong>
                    {result.matched_participant_name && result.matched_by !== 'Email' && <small>Zoom: {result.matched_participant_name}</small>}
                    {result.match_confidence != null && result.matched_by === 'Fuzzy name' && <small>{result.match_confidence}% confidence</small>}
                    {result.match_warning && <small>{result.match_warning}</small>}
                  </td>
                  <td>{result.attended_minutes} / {report.lecture_duration_minutes} min</td>
                  <td>{result.attendance_percent}%</td>
                  <td><span className={`zoom-status is-${result.status.toLowerCase()}`}>{result.status}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

export default ZoomAttendanceImport
