import { recordingWatchTime } from '../../utils/recordingWatchTime'
import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const LiveClassSection = ({ lectures = [], loading = false }) => {
  const navigate = useNavigate()
  const [status, setStatus] = useState('ALL')
  const [selectedDate, setSelectedDate] = useState('')
  const [sortDirection, setSortDirection] = useState('ASC')
  const [searchTerm, setSearchTerm] = useState('')

  const filteredLectures = useMemo(() => {
    const now = new Date()
    return lectures
      .filter((lecture) => {
        const lectureDate = lecture.date || lecture.lecture_date
        const lectureTitle = lecture.title || lecture.lecture_title || ''
        if (searchTerm.trim() && !lectureTitle.toLowerCase().includes(searchTerm.trim().toLowerCase())) return false
        if (selectedDate && lectureDate !== selectedDate) return false
        if (status === 'ALL') return true
        const date = new Date(`${lecture.date || lecture.lecture_date}T${lecture.time || lecture.lecture_time}`)
        return status === 'UPCOMING' ? date > now : date <= now
      })
      .sort((a, b) => {
        const dateA = new Date(`${a.date || a.lecture_date}T${a.time || a.lecture_time}`)
        const dateB = new Date(`${b.date || b.lecture_date}T${b.time || b.lecture_time}`)
        return sortDirection === 'ASC' ? dateA - dateB : dateB - dateA
      })
  }, [lectures, status, selectedDate, sortDirection, searchTerm])

  if (loading) return <div className="lms-empty-state"><span className="spinner-border" />Loading class schedule...</div>

  return (
    <div>
      <div className="lms-section-toolbar">
        <div>
          <span className="lms-eyebrow">Classroom</span>
          <h2>Lectures and recordings</h2>
        </div>
        <div className="lms-lecture-filters">
          <label className="lms-lecture-search">
            <span>Search by name</span>
            <input
              type="search"
              className="form-control"
              value={searchTerm}
              placeholder="Type lecture name..."
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
          <label>
            <span>Date</span>
            <input type="date" className="form-control" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          <label>
            <span>Sort</span>
            <select className="form-select" value={sortDirection} onChange={(event) => setSortDirection(event.target.value)}>
              <option value="DESC">Newest first</option>
              <option value="ASC">Oldest first</option>
            </select>
          </label>
          <div className="lms-segmented-control">
            {['ALL', 'UPCOMING', 'COMPLETED'].map((item) => (
              <button type="button" key={item} className={status === item ? 'is-active' : ''} onClick={() => setStatus(item)}>
                {item.charAt(0) + item.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          {(searchTerm || selectedDate || status !== 'ALL') && (
            <button type="button" className="btn btn-link btn-sm" onClick={() => { setSearchTerm(''); setSelectedDate(''); setStatus('ALL') }}>
              Clear
            </button>
          )}
        </div>
      </div>

      {!filteredLectures.length ? (
        <div className="lms-empty-state"><strong>No lectures found</strong><span>Try another schedule filter.</span></div>
      ) : (
        <div className="lms-lecture-grid">
          {filteredLectures.map((lecture) => {
            const lectureDate = lecture.date || lecture.lecture_date
            const lectureTime = lecture.time || lecture.lecture_time
            const isUpcoming = new Date(`${lectureDate}T${lectureTime}`) > new Date()
            const progress = Number(lecture.progress || lecture.rec_watched_percent) || 0
            const hasRecording = Boolean(lecture.videoId || lecture.video_id)

            return (
              <article key={lecture.attendance_id || lecture.id} className="lms-lecture-card">
                <div className={`lms-lecture-date ${isUpcoming ? 'is-upcoming' : ''}`}>
                  <strong>{lectureDate ? new Date(`${lectureDate}T00:00:00`).getDate() : '--'}</strong>
                  <span>{lectureDate ? new Date(`${lectureDate}T00:00:00`).toLocaleString('en', { month: 'short' }) : 'TBA'}</span>
                </div>
                <div className="lms-lecture-content">
                  <div className="lms-lecture-topline">
                    <span className={`lms-status-pill ${isUpcoming ? 'is-pending' : 'is-submitted'}`}>
                      {isUpcoming ? 'Upcoming' : hasRecording ? 'Recording available' : 'Completed'}
                    </span>
                    <span>{lectureTime || 'Time to be announced'}</span>
                  </div>
                  <h3>{lecture.title || lecture.lecture_title}</h3>
                  <p>{isUpcoming ? 'Join the scheduled class and learn with your instructor.' : 'Review this class and continue from where you stopped.'}</p>
                  {hasRecording && (
                    <>
                      <div className="lms-progress-label"><span>{recordingWatchTime(lecture.rec_watch_seconds)}</span><strong>{Math.round(progress)}%</strong></div>
                      <div className="lms-progress-track"><span style={{ width: `${progress}%` }} /></div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/dashboard/lecture-recording/${lecture.attendance_id}`, { state: { lecture } })}>
                        {progress > 0 ? 'Continue recording' : 'Watch recording'}
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default LiveClassSection
