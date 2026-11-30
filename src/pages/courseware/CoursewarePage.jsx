import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Breadcrumbs from '../../components/Breadcrumbs'
import CourseSelector from '../../components/courseware/CourseSelector'
import ChapterTabs from '../../components/courseware/ChapterTabs'
import TopicCard from '../../components/courseware/TopicCard'
import AssignmentCard from '../../components/courseware/AssignmentCard'
import EbookSection from '../../components/courseware/Ebook'
import LiveClassSection from '../../components/courseware/LiveClassSection'
import { hasLmsFeature } from '../../utils/lmsFeatures'
import {
  getEnrolledCoursesByStudent,
  getChaptersByCourse,
  getChapterContentById,
  getAssignmentsByStudentByCourse,
  getEbooksByStudentByCourse,
  getLecturesWithAttendance,
} from '../../api/courseware.api'

const toArray = (value) => !value ? [] : Array.isArray(value) ? value : [value]

const CoursewarePage = () => {
  const auth = JSON.parse(localStorage.getItem('auth'))
  const [searchParams] = useSearchParams()
  const userId = auth?.user_id
  const [requestedTab, setActiveTab] = useState('chapters')
  const [courses, setCourses] = useState([])
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [chapters, setChapters] = useState([])
  const [selectedChapter, setSelectedChapter] = useState(null)
  const [topics, setTopics] = useState([])
  const [allAssignments, setAllAssignments] = useState([])
  const [ebooks, setEbooks] = useState([])
  const [liveLectures, setLiveLectures] = useState([])
  const [pageLoading, setPageLoading] = useState(true)
  const [contentLoading, setContentLoading] = useState(false)
  const [ebooksLoading, setEbooksLoading] = useState(false)
  const [liveLoading, setLiveLoading] = useState(false)
  const [error, setError] = useState('')

  const enrollmentId = selectedCourse?.enrollmentId
  const flags = selectedCourse?.features
  const written = hasLmsFeature(flags, 1)
  const assignments = hasLmsFeature(flags, 2)
  const tabOptions = [
    ...(written || assignments ? [['chapters', written ? 'Study materials' : 'Assignments',
      written && assignments ? 'Chapters, topics and assignments' : written ? 'Chapters and topics' : 'Course assignments']] : []),
    ...(hasLmsFeature(flags, 4) ? [['live', 'Classes & recordings', 'Upcoming and recorded lectures']] : []),
    ...(hasLmsFeature(flags, 8) ? [['ebooks', 'Ebook library', 'Digital course resources']] : []),
  ]
  const activeTab = tabOptions.some(([key]) => key === requestedTab) ? requestedTab : tabOptions[0]?.[0]

  useEffect(() => {
    if (!userId) {
      setPageLoading(false)
      setError('Your student profile could not be identified. Please sign in again.')
      return
    }

    setPageLoading(true)
    getEnrolledCoursesByStudent(userId)
      .then((response) => {
        const enrolledCourses = toArray(response.data?.data).map((course) => ({
          id: course.CourseID,
          enrollmentId: course.enrollment_id,
          title: course.CourseTitle,
          type: course.CourseType,
          date: course.CourseDate,
          features: course.lms_features,
        }))
        setCourses(enrolledCourses)
        const requestedEnrollment = searchParams.get('enrollment')
        setSelectedCourse(enrolledCourses.find(
          (course) => String(course.enrollmentId) === String(requestedEnrollment)
        ) || enrolledCourses[0] || null)
      })
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load your courses.'))
      .finally(() => setPageLoading(false))
  }, [userId, searchParams])

  useEffect(() => {
    if (!selectedCourse?.id || !written) return
    setContentLoading(true)
    setChapters([])
    setSelectedChapter(null)
    setTopics([])

    getChaptersByCourse(selectedCourse.id)
      .then((response) => {
        const formatted = toArray(response.data?.data)
          .filter((chapter) => Number(chapter.is_active) === 1)
          .sort((a, b) => Number(a.chapter_order) - Number(b.chapter_order))
          .map((chapter) => ({
            id: chapter.chapter_id,
            title: chapter.chapter_title,
            subTitle: chapter.chapter_sub_title,
            order: chapter.chapter_order,
          }))
        setChapters(formatted)
        setSelectedChapter(formatted[0] || null)
      })
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load course chapters.'))
      .finally(() => setContentLoading(false))
  }, [selectedCourse, written])

  useEffect(() => {
    setAllAssignments([])
    if (!enrollmentId || !assignments) return
    getAssignmentsByStudentByCourse(enrollmentId)
      .then((response) => {
        setAllAssignments(toArray(response.data?.data)
          .filter((assignment) => Number(assignment.assignment_id) > 0 && Number(assignment.assignment_is_active) === 1)
          .map((assignment) => ({
            id: assignment.assignment_id,
            chapterId: assignment.chapter_id,
            title: assignment.assignment_title,
            dueDate: assignment.due_date,
            status: assignment.submission_status,
            submission_id: assignment.submission_id,
          })))
      })
      .catch((requestError) => {
        if (requestError.response?.status !== 404) setError(requestError.response?.data?.error || 'Unable to load assignments.')
        setAllAssignments([])
      })
  }, [enrollmentId, assignments])

  useEffect(() => {
    if (!selectedChapter?.id || !written) return
    setTopics([])
    getChapterContentById(selectedChapter.id)
      .then((response) => {
        setTopics(toArray(response.data?.topics)
          .filter((topic) => Number(topic.is_active) === 1)
          .sort((a, b) => Number(a.topic_order) - Number(b.topic_order))
          .map((topic) => ({
            id: topic.topic_id,
            title: topic.topic_title,
            pdfUrl: topic.pdf_url,
            order: topic.topic_order,
          })))
      })
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load chapter topics.'))
  }, [selectedChapter, written])

  useEffect(() => {
    if (!enrollmentId || activeTab !== 'ebooks') return
    setEbooksLoading(true)
    getEbooksByStudentByCourse(enrollmentId)
      .then((response) => setEbooks(toArray(response.data?.data)
        .filter((book) => Number(book.is_active) === 1)
        .sort((a, b) => Number(a.ebook_order) - Number(b.ebook_order))
        .map((book) => ({
          id: book.ebook_id,
          title: book.book_name,
          progress: Number(book.watched_percent) || 0,
          progress_id: book.progress_id,
          completed: Number(book.is_completed) === 1,
          hindiVideoId: book.video_id,
          englishVideoId: book.video_id_english,
          videoPlatform: book.video_platform,
        }))))
      .catch(() => setEbooks([]))
      .finally(() => setEbooksLoading(false))
  }, [enrollmentId, activeTab])

  useEffect(() => {
    if (!enrollmentId || activeTab !== 'live') return
    setLiveLoading(true)
    getLecturesWithAttendance(enrollmentId)
      .then((response) => setLiveLectures(toArray(response.data?.data).map((lecture) => ({
        attendance_id: lecture.attendance_id,
        id: lecture.lecture_id,
        title: lecture.lecture_title,
        date: lecture.lecture_date,
        time: lecture.lecture_time,
        attendanceStatus: lecture.attendance_status,
        tag: lecture.tag,
        videoId: lecture.video_id,
        progress: Number(lecture.rec_watched_percent) || 0,
        rec_watch_seconds: lecture.rec_watch_seconds,
        completed: Number(lecture.rec_is_completed) === 1,
      }))))
      .catch(() => setLiveLectures([]))
      .finally(() => setLiveLoading(false))
  }, [enrollmentId, activeTab])

  const chapterAssignments = useMemo(() => allAssignments.filter(
    (assignment) => String(assignment.chapterId) === String(selectedChapter?.id)
  ), [allAssignments, selectedChapter])

  const submittedAssignments = allAssignments.filter((assignment) =>
    ['SUBMITTED', 'EVALUATED'].includes(String(assignment.status).toUpperCase())
  ).length

  if (pageLoading) return <div className="lms-page-state"><span className="spinner-border" /><strong>Preparing your classroom...</strong></div>

  return (
    <div className="lms-courseware-page">
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Courseware', active: true }]} />

      {error && <div className="alert alert-warning alert-dismissible fade show"><span>{error}</span><button type="button" className="btn-close" onClick={() => setError('')} /></div>}

      {!selectedCourse ? (
        <div className="lms-empty-state"><strong>No active courses</strong><span>Your active courses will appear here.</span></div>
      ) : (
        <>
          <section className="lms-course-summary">
            <div className="lms-course-summary-main">
              {courses.length > 1 && <CourseSelector courses={courses} selectedCourse={selectedCourse} onSelect={setSelectedCourse} />}
              <div>
                <span className="lms-eyebrow">Current course</span>
                <h1>{selectedCourse.title}</h1>
                <div className="lms-course-meta">
                  {selectedCourse.type && <span>{selectedCourse.type}</span>}
                  {selectedCourse.date && <span>Started {selectedCourse.date}</span>}
                </div>
              </div>
            </div>
            <div className="lms-summary-stats">
              {written && <span><strong>{chapters.length}</strong> Chapters</span>}
              {assignments && <><span><strong>{allAssignments.length}</strong> Assignments</span>
              <span><strong>{submittedAssignments}/{allAssignments.length}</strong> Completed</span></>}
            </div>
          </section>

          <nav className="lms-primary-tabs" aria-label="Course sections">
            {tabOptions.map(([key, label, description]) => (
              <button type="button" key={key} className={activeTab === key ? 'is-active' : ''} onClick={() => setActiveTab(key)}>
                <strong>{label}</strong><span>{description}</span>
              </button>
            ))}
          </nav>

          <main className="lms-course-content">
            {!activeTab && <div className="lms-empty-state">No learning modules are enabled for this course.</div>}
            {activeTab === 'chapters' && !written && <section className="lms-content-section">
              <h3>Course assignments</h3>
              {allAssignments.length ? allAssignments.map(assignment => <AssignmentCard key={assignment.id} assignment={assignment} />)
                : <div className="lms-inline-empty">No assignments available.</div>}
            </section>}
            {activeTab === 'chapters' && written && (
              contentLoading ? <div className="lms-empty-state"><span className="spinner-border" />Loading curriculum...</div> :
              !chapters.length ? <div className="lms-empty-state"><strong>No study material available yet</strong><span>Your instructor is preparing this course.</span></div> :
              <div className="lms-study-layout">
                <ChapterTabs chapters={chapters} selectedChapter={selectedChapter} onSelect={setSelectedChapter} />
                <div className="lms-chapter-workspace">
                  <header className="lms-chapter-header">
                    <span className="lms-eyebrow">Current chapter</span>
                    <h2>{selectedChapter?.title}</h2>
                    {selectedChapter?.subTitle && <p>{selectedChapter.subTitle}</p>}
                  </header>

                  <section className="lms-content-section">
                    <div className="lms-section-heading"><div><span className="lms-eyebrow">Learn</span><h3>Study topics</h3></div><span>{topics.length} resource{topics.length === 1 ? '' : 's'}</span></div>
                    {topics.length ? topics.map((topic, index) => <TopicCard key={topic.id} topic={topic} index={index} />) : <div className="lms-inline-empty">No topics have been published for this chapter.</div>}
                  </section>

                  {assignments && <section className="lms-content-section">
                    <div className="lms-section-heading"><div><span className="lms-eyebrow">Practise</span><h3>Chapter assignments</h3></div><span>{chapterAssignments.length} task{chapterAssignments.length === 1 ? '' : 's'}</span></div>
                    {chapterAssignments.length ? chapterAssignments.map((assignment) => <AssignmentCard key={assignment.id} assignment={assignment} />) : <div className="lms-inline-empty">No assignments are linked to this chapter.</div>}
                  </section>}
                </div>
              </div>
            )}

            {activeTab === 'live' && <LiveClassSection lectures={liveLectures} loading={liveLoading} />}
            {activeTab === 'ebooks' && <EbookSection ebooks={ebooks} loading={ebooksLoading} />}
          </main>
        </>
      )}
    </div>
  )
}

export default CoursewarePage
