import React, { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import YouTube from 'react-youtube'
import Breadcrumbs from '../../components/Breadcrumbs'
import { recordingWatchTime } from '../../utils/recordingWatchTime'
import { reportLmsPlayback } from '../../utils/lmsUsageActivity'
import { getRecLecturePlayerData, updateRecLectureProgress } from '../../api/courseware.api'

const LectureRecording = () => {

  const { AttendanceId } = useParams()
  const auth = JSON.parse(localStorage.getItem('auth'))
  const studentId = auth?.user_id

  const [RecLecture, setRecLecture] = useState(null)
  const playback = useRef({ player: null, playing: false, previous: null, samples: [], duration: 0, position: 0 })
  const [watchTime, setWatchTime] = useState(null)
  const [watchPercent, setWatchPercent] = useState(null)
  const [saveError, setSaveError] = useState(false)

  /* ===============================
     Fetch Player Data
  =============================== */
  useEffect(() => {
    if (!AttendanceId|| !studentId) return

    getRecLecturePlayerData(AttendanceId, studentId)
      .then(res => {
        setRecLecture(res.data)
        setWatchTime(res.data.data?.rec_watch_seconds ?? null)
        setWatchPercent(res.data.data?.rec_watched_percent ?? 0)
      })
      .catch(err => {
        console.error('Error loading rec lecture player', err)
      })

  }, [AttendanceId, studentId])

  /* ===============================
     Start Tracking When Playing
  =============================== */
  useEffect(() => {
    const state = playback.current
    let stopped = false
    let sampling = false
    let sending = false
    const flush = async (final = false) => {
      if (sending || !state.samples.length) return
      sending = true
      const samples = state.samples.splice(0, 30)
      try {
        const { data } = await updateRecLectureProgress({
          attendance_id: AttendanceId, duration: state.duration, video_id: state.videoId,
          position: state.position, samples, flush: final,
        })
        if (!stopped) {
          setWatchTime(data.rec_watch_seconds)
          setWatchPercent(data.rec_watched_percent)
          setSaveError(false)
        }
      } catch {
        if (!stopped) setSaveError(true)
      } finally {
        sending = false
        if (stopped || !state.playing) void flush(true)
      }
    }
    state.flush = flush
    const timer = setInterval(async () => {
      if (stopped || sampling || !state.playing || !state.player) return
      sampling = true
      const previous = state.previous
      try {
        const [position, duration, rate] = await Promise.all([
          state.player.getCurrentTime(), state.player.getDuration(), state.player.getPlaybackRate(),
        ])
        if (stopped || !state.playing || state.previous !== previous || !duration) return
        const now = performance.now()
        state.previous = { position, now }
        state.position = position
        state.duration = duration
        if (!previous) return
        const elapsed = (now - previous.now) / 1000
        const advance = position - previous.position
        if (elapsed <= 2.5 && advance > 0 && advance <= elapsed * Math.min(rate || 1, 2) + 0.15) {
          state.samples.push([previous.position, position, Math.min(elapsed, advance / (rate || 1))])
          reportLmsPlayback()
        }
        if (state.samples.length >= 5) void flush()
      } catch {
        state.previous = null
      } finally {
        sampling = false
      }
    }, 1000)
    return () => {
      stopped = true
      clearInterval(timer)
      state.previous = null
      void flush(true)
    }
  }, [AttendanceId])

  /* ===============================
     YouTube Events
  =============================== */

  const onReady = (event) => {
    playback.current.player = event.target
    playback.current.videoId = String(RecLecture?.data?.video_id || '').trim()

    // Resume from last position
    if (RecLecture?.data.rec_last_watched_second > 0) {
      event.target.seekTo(RecLecture.data.rec_last_watched_second, true)
    }
  }

  const onStateChange = (event) => {

    const state = playback.current
    state.playing = event.data === 1
    state.previous = null
    if (!state.playing) void state.flush?.(true)
  }

  if (!RecLecture) return <div className="text-center p-5">Loading...</div>


  return (
     <div className="container-fluid p-4">
        <Breadcrumbs
        items={[
          { label: 'Home', to: '/dashboard' },
          { label: 'Courseware', to: '/dashboard/courseswares'},
          { label: RecLecture?.data?.lecture_title, active: true }
        ]}
      />

      <h4 className="fw-bold mb-3">{RecLecture?.data?.lecture_title} ( {RecLecture?.data?.lecture_date})</h4>
      <p>{watchPercent}% watched · {recordingWatchTime(watchTime)}{watchTime != null && ' spent watching'}</p>
      {saveError && <p className="text-danger" role="status">Some recording progress could not be saved.</p>}
      <div className="card shadow border-0">
        <div className="card-body">

          <div className="ratio ratio-16x9">

            <YouTube
              videoId={RecLecture?.data?.video_id}
              onReady={onReady}
              onStateChange={onStateChange}
              opts={{
                width: "100%",
                height: "100%",
                playerVars: {
                  modestbranding: 1,
                  rel: 0,
                  controls: 1,
                  disablekb: 0
                }
              }}
            />

          </div>

        </div>
      </div>

    </div>
  )
}

export default LectureRecording
