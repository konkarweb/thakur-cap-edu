import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentDashboard } from '../../api/students.api'
import { getAssignmentsByStudentByCourse, getEbooksByStudentByCourse, getEnrolledCoursesByStudent, getLecturesWithAttendance } from '../../api/courseware.api'
import './student-portal-assistant.css'

const suggestions = ['My summary', 'Continue ebook', 'Next lecture', 'Pending assignments', 'Unwatched recordings']
const array = (value) => !value ? [] : Array.isArray(value) ? value : [value]
const clean = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const has = (text, words) => words.some((word) => text.includes(word))
const initialMessages = [{ from: 'bot', text: 'Hi! I can find your courses, ebooks, assignments, recordings, next lecture, attendance, and progress. What do you need?' }]

const StudentPortalAssistant = () => {
  const navigate = useNavigate()
  const auth = JSON.parse(localStorage.getItem('auth') || '{}')
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy, open])

  const addBot = (text, actions = []) => setMessages((current) => [...current, { from: 'bot', text, actions }])
  const openPath = (path, state) => { setOpen(false); navigate(path, state ? { state } : undefined) }

  const loadCourses = async () => array((await getEnrolledCoursesByStudent(auth.user_id)).data?.data)
  const loadAll = async (loader) => {
    const courses = await loadCourses()
    const results = await Promise.all(courses.map(async (course) => {
      try { return { course, rows: array((await loader(course.enrollment_id)).data?.data) } } catch { return { course, rows: [] } }
    }))
    return results.flatMap(({ course, rows }) => rows.map((row) => ({ ...row, _course: course })))
  }

  const ebookAction = (book) => ({
    label: `${Number(book.watched_percent) > 0 ? 'Continue' : 'Open'}: ${book.book_name}`,
    onClick: () => openPath(`/dashboard/ebook-player/${book.progress_id}`, { book: { id: book.ebook_id, title: book.book_name, progress_id: book.progress_id, progress: book.watched_percent, hindiVideoId: book.video_id, englishVideoId: book.video_id_english } }),
  })

  const answer = async (rawQuestion) => {
    const question = clean(rawQuestion)
    if (!question) return
    setMessages((current) => [...current, { from: 'user', text: rawQuestion }]); setInput(''); setBusy(true)
    try {
      if (has(question, ['help', 'what can', 'options', 'menu'])) {
        addBot('I can show your summary, courses, ebooks, next lecture, pending assignments, unwatched recordings, and attendance. I can also open Courseware or continue an ebook.'); return
      }

      if (has(question, ['summary', 'progress', 'performance', 'how am i'])) {
        const courses = array((await getStudentDashboard()).data?.courses)
        if (!courses.length) { addBot('You do not have an active course enrollment right now.'); return }
        const total = (key) => courses.reduce((sum, course) => sum + Number(course[key] || 0), 0)
        const average = Math.round(total('overall_progress') / courses.length)
        addBot(`You have ${courses.length} active course${courses.length === 1 ? '' : 's'} with ${average}% average overall progress. Attendance: ${total('attended_lectures')}/${total('lectures_done')}. Recordings: ${total('completed_lectures')}/${total('uploaded_recordings')}. Assignments: ${total('submitted_assignments')}/${total('total_assignments')}.`, [{ label: 'Open full dashboard', onClick: () => openPath('/dashboard') }]); return
      }

      if (has(question, ['ebook', 'e book', 'book', 'reading'])) {
        const books = await loadAll(getEbooksByStudentByCourse)
        if (!books.length) { addBot('No ebooks are currently available in your active courses.'); return }
        const wantsContinue = has(question, ['continue', 'resume', 'ongoing', 'unfinished'])
        const number = Number(question.match(/\b\d+\b/)?.[0] || 0)
        let matches = books
        if (wantsContinue) matches = books.filter((book) => Number(book.watched_percent) > 0 && Number(book.is_completed) !== 1).sort((a, b) => Number(b.watched_percent) - Number(a.watched_percent))
        else if (number > 0) matches = books.filter((_, index) => index + 1 === number)
        else {
          const named = books.filter((book) => question.includes(clean(book.book_name)))
          if (named.length) matches = named
        }
        if (!matches.length) { addBot(wantsContinue ? 'You have no partially completed ebook. Choose one from your ebook library to begin.' : 'I could not find that ebook. Here are your available books.', books.slice(0, 6).map(ebookAction)); return }
        addBot(wantsContinue ? `Your best ebook to continue is ${matches[0].book_name} at ${Math.round(Number(matches[0].watched_percent) || 0)}%.` : `I found ${matches.length} ebook${matches.length === 1 ? '' : 's'}. Choose one to open.`, matches.slice(0, 6).map(ebookAction)); return
      }

      if (has(question, ['next lecture', 'upcoming lecture', 'next class', 'upcoming class', 'when is'])) {
        const lectures = await loadAll(getLecturesWithAttendance)
        const now = new Date()
        const upcoming = lectures.filter((lecture) => new Date(`${lecture.lecture_date}T${lecture.lecture_time || '00:00:00'}`) >= now).sort((a, b) => new Date(`${a.lecture_date}T${a.lecture_time || '00:00:00'}`) - new Date(`${b.lecture_date}T${b.lecture_time || '00:00:00'}`))
        if (!upcoming.length) { addBot('There is no upcoming lecture scheduled in your active courses.'); return }
        const lecture = upcoming[0]
        addBot(`Your next lecture is “${lecture.lecture_title}” for ${lecture._course.CourseTitle} on ${lecture.lecture_date}${lecture.lecture_time ? ` at ${lecture.lecture_time}` : ''}.`, [{ label: 'Open classes', onClick: () => openPath(`/dashboard/courseswares?enrollment=${lecture._course.enrollment_id}`) }]); return
      }

      if (has(question, ['assignment', 'homework', 'pending work', 'not submitted'])) {
        const assignments = await loadAll(getAssignmentsByStudentByCourse)
        const pending = assignments.filter((item) => Number(item.assignment_id) > 0 && !['submitted', 'approved', 'incorrect answer', 'needs changes'].includes(clean(item.submission_status || item.status)))
        if (!pending.length) { addBot('Great—there are no pending assignments in your active courses.'); return }
        addBot(`You have ${pending.length} pending assignment${pending.length === 1 ? '' : 's'}.`, pending.slice(0, 6).map((item) => ({ label: item.assignment_title || item.title, onClick: () => openPath(`/dashboard/courseswares?enrollment=${item._course.enrollment_id}`) }))); return
      }

      if (has(question, ['recording', 'recorded', 'unwatched', 'watch lecture'])) {
        const lectures = await loadAll(getLecturesWithAttendance)
        const recordings = lectures.filter((item) => item.video_id && Number(item.rec_is_completed) !== 1)
        if (!recordings.length) { addBot('You have no unwatched lecture recordings available.'); return }
        addBot(`You have ${recordings.length} recording${recordings.length === 1 ? '' : 's'} to watch or continue.`, recordings.slice(0, 6).map((item) => ({ label: `${item.lecture_title} (${Math.round(Number(item.rec_watched_percent) || 0)}%)`, onClick: () => openPath(`/dashboard/lecture-recording/${item.attendance_id}`) }))); return
      }

      if (has(question, ['attendance', 'attended', 'present'])) {
        const lectures = await loadAll(getLecturesWithAttendance)
        const held = lectures.filter((item) => new Date(`${item.lecture_date}T${item.lecture_time || '00:00:00'}`) <= new Date())
        const present = held.filter((item) => clean(item.status) === 'present').length
        addBot(`You attended ${present} of ${held.length} lectures held so far${held.length ? ` (${Math.round(present / held.length * 100)}%)` : ''}.`, [{ label: 'Open courseware', onClick: () => openPath('/dashboard/courseswares') }]); return
      }

      if (has(question, ['course', 'courseware', 'learning', 'study material'])) {
        const courses = await loadCourses()
        addBot(`You have ${courses.length} active course${courses.length === 1 ? '' : 's'}.`, courses.map((course) => ({ label: course.CourseTitle, onClick: () => openPath(`/dashboard/courseswares?enrollment=${course.enrollment_id}`) }))); return
      }

      addBot('I did not understand that request yet. Try “my summary”, “continue ebook”, “next lecture”, “pending assignments”, or “unwatched recordings”.')
    } catch (error) { addBot(error.response?.data?.error || 'I could not retrieve that information right now. Please try again.') }
    finally { setBusy(false) }
  }

  const submit = (event) => { event.preventDefault(); if (!busy) answer(input) }

  return <div className={`student-assistant ${open ? 'is-open' : ''}`}>
    {open && <section className="student-assistant-panel" aria-label="Student portal assistant">
      <header><div><span>Portal assistant</span><strong>How can I help?</strong></div><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">×</button></header>
      <div className="student-assistant-messages">{messages.map((message, index) => <div className={`assistant-message is-${message.from}`} key={index}><p>{message.text}</p>{message.actions?.length > 0 && <div className="assistant-message-actions">{message.actions.map((action, actionIndex) => <button type="button" key={actionIndex} onClick={action.onClick}>{action.label}</button>)}</div>}</div>)}{busy && <div className="assistant-message is-bot is-typing"><span /><span /><span /></div>}<div ref={endRef} /></div>
      <div className="student-assistant-suggestions">{suggestions.map((item) => <button type="button" key={item} disabled={busy} onClick={() => answer(item)}>{item}</button>)}</div>
      <form onSubmit={submit}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about your learning..." aria-label="Ask portal assistant" /><button type="submit" disabled={!input.trim() || busy}>Send</button></form>
      <small className="assistant-disclaimer">Portal data assistant · No AI service used</small>
    </section>}
    <button type="button" className="student-assistant-launcher" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close portal assistant' : 'Open portal assistant'}>{open ? '×' : '?'}<span>{open ? 'Close' : 'Ask assistant'}</span></button>
  </div>
}

export default StudentPortalAssistant
