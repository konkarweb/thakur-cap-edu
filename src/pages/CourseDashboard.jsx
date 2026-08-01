import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentDashboard } from '../api/students.api'

const sum = (courses, key) => courses.reduce((total, course) => total + Number(course[key] || 0), 0)

const CourseBenchmark = ({ benchmark }) => {
  if (!benchmark?.student_count) return null
  const you = benchmark.your_progress || {}
  const average = benchmark.course_average || {}
  const high = benchmark.high_performance || {}
  const low = benchmark.low_performance || {}
  const difference = Math.round((Number(you.overall) || 0) - (Number(average.overall) || 0))
  const segments = [['Recording', 'recording'], ['Attendance', 'attendance'], ['Assignments', 'assignments'], ['Ebooks', 'ebooks']]

  return <section className="student-course-benchmark">
    <header>
      <div><span className="dashboard-kicker">Anonymous comparison</span><h4>How your progress compares</h4><p>Compared with {benchmark.student_count} students enrolled in this course. Student identities remain private.</p></div>
      <span className={`student-benchmark-difference ${difference >= 0 ? 'is-positive' : 'is-negative'}`}>{difference >= 0 ? '+' : ''}{difference}% vs average</span>
    </header>
    <div className="student-benchmark-overview">
      <article className="is-you"><span>Your progress</span><strong>{you.overall || 0}%</strong></article>
      <article><span>Course average</span><strong>{average.overall || 0}%</strong></article>
      <article className="is-high"><span>Highest benchmark</span><strong>{high.overall || 0}%</strong><small>Anonymous high performer</small></article>
      <article className="is-low"><span>Lower benchmark</span><strong>{low.overall || 0}%</strong><small>Anonymous lower performer</small></article>
    </div>
    <div className="student-benchmark-segments">
      <div className="student-benchmark-segment-head"><span>Learning segment</span><span>You</span><span>Average</span><span>High</span><span>Lower</span></div>
      {segments.map(([label, key]) => <div className="student-benchmark-segment" key={key}><span>{label}</span><strong>{you[key] || 0}%</strong><strong>{average[key] || 0}%</strong><strong className="is-high">{high[key] || 0}%</strong><strong className="is-low">{low[key] || 0}%</strong></div>)}
    </div>
  </section>
}

export default function CourseDashboard() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStudentDashboard().then((response) => setCourses(response?.data?.courses || [])).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Preparing your dashboard...</div>
  if (!courses.length) return <div className="dashboard-empty"><strong>No enrolled courses yet</strong><span>Your learning dashboard will appear after enrollment.</span></div>

  const average = Math.round(sum(courses, 'overall_progress') / courses.length)
  const ebookAverage = Math.round(sum(courses, 'ebook_progress_percent') / courses.length)
  const metrics = [
    ['Active courses', courses.length, 'C'],
    ['Overall progress', `${average}%`, '%'],
    ['Recordings watched', `${sum(courses, 'completed_lectures')}/${sum(courses, 'uploaded_recordings')}`, 'R'],
    ['Lecture attendance', `${sum(courses, 'attended_lectures')}/${sum(courses, 'lectures_done')}`, 'L'],
    ['Ebook progress', `${ebookAverage}%`, 'B'],
  ]

  return (
    <div className="role-dashboard student-dashboard">
      <section className="dashboard-welcome student-welcome">
        <div><span className="dashboard-kicker">Your learning journey</span><h2>Welcome back</h2><p>Continue your courses, complete assignments, and stay ready for upcoming classes.</p></div>
        <button className="btn btn-light" onClick={() => navigate('/dashboard/courseswares')}>Open my learning</button>
      </section>

      <section className="dashboard-metric-grid student-metrics">
        {metrics.map(([label, value, mark]) => <article className="dashboard-metric-card" key={label}><span className="dashboard-metric-mark">{mark}</span><div><span>{label}</span><strong>{value}</strong></div></article>)}
      </section>

      <div className="dashboard-section-heading"><div><span className="dashboard-kicker">Continue learning</span><h3>My courses</h3></div><span>{courses.length} enrolled</span></div>
      <section className="student-course-grid">
        {courses.map((course) => {
          const progress = Math.min(100, Math.max(0, Number(course.overall_progress) || 0))
          return (
            <article className="student-course-card" key={course.enrollment_id || course.course_id}>
              <div className="student-course-accent" />
              <div className="student-course-head"><div><span className="dashboard-kicker">{course.course_type || 'Course'}</span><h3>{course.course_title}</h3><p>{course.course_subtitle}</p></div><strong className="student-progress-number">{progress}%</strong></div>
              <div className="lms-progress-track"><span style={{ width: `${progress}%` }} /></div>
              <div className="student-performance-grid">
                <div><span>Planned lectures</span><strong>{course.total_lectures}</strong><small>Total course schedule</small></div>
                <div><span>Recordings watched</span><strong>{course.completed_lectures}/{course.uploaded_recordings}</strong><small>{course.started_recordings} started · {course.recording_progress_percent}% progress</small></div>
                <div><span>Lecture attendance</span><strong>{course.attended_lectures}/{course.lectures_done}</strong><small>{course.attendance_percent}% attended till today</small></div>
                <div><span>Ebook learning</span><strong>{course.completed_ebooks}/{course.total_ebooks}</strong><small>{course.ebook_progress_percent}% read · {course.ebook_expected_percent || 0}% expected · {course.ebook_schedule_score || 0}% on schedule</small></div>
                <div><span>Assignments / submitted / checked</span><strong>{course.total_assignments}/{course.submitted_assignments}/{course.reviewed_assignments || 0}</strong><small>{course.pending_assignments} not submitted</small></div>
              </div>
              {Array.isArray(course.ebook_details) && course.ebook_details.length > 0 && (
                <section className="admin-ebook-breakdown student-ebook-breakdown">
                  <div className="admin-ebook-breakdown-heading">
                    <div><span className="dashboard-kicker">Ebook detail</span><strong>Individual ebook progress</strong></div>
                    <span>{course.ebook_details.filter((book) => book.schedule_status === 'behind').length} behind schedule</span>
                  </div>
                  <div className="admin-ebook-progress-list">
                    {course.ebook_details.map((book) => {
                      const actual = Math.min(100, Math.max(0, Number(book.progress_percent) || 0))
                      const expected = Math.min(100, Math.max(0, Number(book.expected_percent) || 0))
                      const status = String(book.schedule_status || 'not_started').replace('_', ' ')
                      return <div className="admin-ebook-progress-item" key={book.ebook_id}>
                        <div><strong>{book.book_name}</strong><span>{book.reading_start_date && book.reading_due_date ? `${book.reading_start_date} to ${book.reading_due_date}` : 'Reading schedule not set'} · {status}</span></div>
                        <div className="admin-ebook-progress-value"><div className="admin-progress-track"><span className="is-purple" style={{ width: `${actual}%` }} /></div><strong>{Math.round(actual)}% / {Math.round(expected)}% expected</strong></div>
                      </div>
                    })}
                  </div>
                </section>
              )}
              <CourseBenchmark benchmark={course.anonymous_benchmark} />
              <div className="student-course-next">
                <div><span>Next up</span><strong>{course.next_assignment?.title || course.next_lecture?.lecture_title || course.continue_learning?.lecture_title || 'Explore course materials'}</strong></div>
                <button className="btn btn-primary" onClick={() => navigate(`/dashboard/courseswares?enrollment=${course.enrollment_id}`)}>Continue</button>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
