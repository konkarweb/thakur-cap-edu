import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentDashboard } from '../api/students.api'

const sum = (courses, key) => courses.reduce((total, course) => total + Number(course[key] || 0), 0)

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
                <div><span>Ebook learning</span><strong>{course.completed_ebooks}/{course.total_ebooks}</strong><small>{course.ongoing_ebooks} ongoing · {course.ebook_progress_percent}% progress</small></div>
                <div><span>Assignments</span><strong>{course.submitted_assignments}/{course.total_assignments}</strong><small>{course.pending_assignments} pending</small></div>
              </div>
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
