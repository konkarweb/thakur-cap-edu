import { recordingWatchTime } from '../../utils/recordingWatchTime'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStudentDashboard } from '../../api/students.api'
import { getAssignmentsByStudentByCourse, getEbooksByStudentByCourse, getEnrolledCoursesByStudent, getLecturesWithAttendance } from '../../api/courseware.api'
import { getTaskScheduler, getTradingLedger } from '../../api/tracker.api'
import './student-portal-assistant.css'

const quickPrompts = ['What should I do next?', 'My progress', 'Continue learning', 'Upcoming class', 'Pending work', 'Habit summary', 'Trading insights']
const array = (value) => !value ? [] : Array.isArray(value) ? value : [value]
const clean = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const contains = (text, phrases) => phrases.some((phrase) => text.includes(phrase))
const percent = (value) => `${Math.round(Number(value) || 0)}%`
const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0)
const courseTitle = (course) => course.CourseTitle || course.course_title || 'Course'
const initialMessages = [{ from: 'bot', title: 'Welcome to your learning companion', text: 'Ask me naturally about your progress, what to study next, upcoming classes, assignments, ebooks, recordings, attendance, habits, or trading performance.' }]

const StudentPortalAssistant = () => {
  const navigate = useNavigate()
  const auth = JSON.parse(localStorage.getItem('auth') || '{}')
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [context, setContext] = useState({ lastIntent: '', course: null })
  const cache = useRef({})
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy, open])

  const addBot = (text, options = {}) => setMessages((current) => [...current, { from: 'bot', text, ...options }])
  const openPath = (path, state) => { setOpen(false); navigate(path, state ? { state } : undefined) }
  const cached = async (key, loader) => {
    if (cache.current[key]) return cache.current[key]
    const value = await loader(); cache.current[key] = value; return value
  }
  const loadCourses = () => cached('courses', async () => array((await getEnrolledCoursesByStudent(auth.user_id)).data?.data))
  const loadDashboard = () => cached('dashboard', async () => array((await getStudentDashboard()).data?.courses))
  const loadAll = async (type, loader) => cached(type, async () => {
    const courses = await loadCourses()
    const results = await Promise.all(courses.map(async (course) => {
      try { return { course, rows: array((await loader(course.enrollment_id)).data?.data) } } catch { return { course, rows: [] } }
    }))
    return results.flatMap(({ course, rows }) => rows.map((row) => ({ ...row, _course: course })))
  })
  const selectCourse = (question, courses) => {
    const exact = courses.find((course) => question.includes(clean(courseTitle(course))))
    if (exact) return exact
    const numbered = Number(question.match(/(?:course|batch)\s*(\d+)/)?.[1] || 0)
    if (numbered && courses[numbered - 1]) return courses[numbered - 1]
    return context.course && courses.find((course) => Number(course.enrollment_id) === Number(context.course.enrollment_id))
  }
  const setIntent = (lastIntent, course = context.course) => setContext({ lastIntent, course })
  const ebookAction = (book) => ({ label: `${Number(book.watched_percent) > 0 ? 'Continue' : 'Open'} · ${book.book_name}`, detail: `${percent(book.watched_percent)} complete`, onClick: () => openPath(`/dashboard/ebook-player/${book.progress_id}`, { book: { id: book.ebook_id, title: book.book_name, progress_id: book.progress_id, progress: book.watched_percent, hindiVideoId: book.video_id, englishVideoId: book.video_id_english } }) })

  const answer = async (rawQuestion) => {
    const question = clean(rawQuestion)
    if (!question) return
    setMessages((current) => [...current, { from: 'user', text: rawQuestion }]); setInput(''); setBusy(true)
    try {
      if (contains(question, ['hello', ' hi ', 'hey', 'good morning', 'good evening']) || question === 'hi') {
        addBot(`Hello${auth.full_name ? ` ${String(auth.full_name).split(' ')[0]}` : ''}! I’m ready. Would you like a progress check, a study recommendation, or today’s priorities?`, { title: 'Good to see you', prompts: ['What should I do next?', 'Show my progress', 'Any pending work?'] }); return
      }
      if (contains(question, ['help', 'what can you', 'options', 'menu', 'commands'])) {
        addBot('I can analyse your live portal data and help you decide what to do next.', { title: 'Things you can ask', actions: [
          { label: 'Learning progress', detail: 'Overall, course-wise and comparison', onClick: () => answer('My progress') },
          { label: 'Study priorities', detail: 'Pending and behind-schedule work', onClick: () => answer('What should I do next?') },
          { label: 'Classes & attendance', detail: 'Upcoming, attended and missed', onClick: () => answer('Upcoming class') },
          { label: 'Habit performance', detail: 'Monthly completion and weak habits', onClick: () => answer('Habit summary') },
          { label: 'Trading insights', detail: 'Gross P&L, win rate, discipline and mindset', onClick: () => answer('Trading insights') },
        ] }); return
      }

      if (contains(question, ['what should i do', 'what next', 'study plan', 'priority', 'recommend', 'continue learning', 'today plan'])) {
        const [dashboard, assignments, books, lectures] = await Promise.all([loadDashboard(), loadAll('assignments', getAssignmentsByStudentByCourse), loadAll('ebooks', getEbooksByStudentByCourse), loadAll('lectures', getLecturesWithAttendance)])
        const pending = assignments.filter((item) => item.assignment_id && !['submitted', 'approved', 'incorrect answer', 'needs changes'].includes(clean(item.submission_status || item.status)))
        const behindBooks = books.filter((book) => clean(book.schedule_status) === 'behind').sort((a, b) => Number(a.schedule_score) - Number(b.schedule_score))
        const recordings = lectures.filter((item) => item.video_id && Number(item.rec_is_completed) !== 1).sort((a, b) => Number(b.rec_watched_percent) - Number(a.rec_watched_percent))
        const weakest = [...dashboard].sort((a, b) => Number(a.overall_progress) - Number(b.overall_progress))[0]
        const actions = []
        if (pending[0]) actions.push({ label: `Submit · ${pending[0].assignment_title}`, detail: `Priority assignment in ${courseTitle(pending[0]._course)}`, onClick: () => openPath(`/dashboard/courseswares?enrollment=${pending[0]._course.enrollment_id}`) })
        if (behindBooks[0]) actions.push(ebookAction(behindBooks[0]))
        if (recordings[0]) actions.push({ label: `${Number(recordings[0].rec_watched_percent) ? 'Continue' : 'Watch'} · ${recordings[0].lecture_title}`, detail: `${percent(recordings[0].rec_watched_percent)} watched`, onClick: () => openPath(`/dashboard/lecture-recording/${recordings[0].attendance_id}`) })
        if (!actions.length) actions.push({ label: 'Explore my learning', detail: 'Review chapters and study material', onClick: () => openPath('/dashboard/courseswares') })
        setIntent('recommendation')
        addBot(actions.length > 1 ? `I found ${actions.length} useful priorities. Start with the first item, then continue in order.${weakest ? ` Your lowest-progress course is ${courseTitle(weakest)} at ${percent(weakest.overall_progress)}.` : ''}` : 'You are currently caught up. A quick review of your course material is the best next step.', { title: 'Recommended next steps', actions, metrics: [{ label: 'Pending', value: pending.length }, { label: 'Books behind', value: behindBooks.length }, { label: 'Recordings left', value: recordings.length }] }); return
      }

      if (contains(question, ['summary', 'progress', 'performance', 'how am i', 'compare', 'average', 'rank'])) {
        const courses = await loadDashboard()
        if (!courses.length) { addBot('You do not have an active course enrollment right now.'); return }
        const selected = selectCourse(question, courses)
        const target = selected ? [selected] : courses
        const sum = (key) => target.reduce((total, course) => total + Number(course[key] || 0), 0)
        const avg = (key) => Math.round(sum(key) / target.length)
        const comparison = selected?.anonymous_benchmark
        const difference = comparison ? Math.round(Number(comparison.your_progress?.overall || 0) - Number(comparison.course_average?.overall || 0)) : null
        setIntent('progress', selected)
        addBot(`${selected ? courseTitle(selected) : `Across ${courses.length} active courses`}, your overall progress is ${avg('overall_progress')}%. ${difference !== null ? `You are ${Math.abs(difference)}% ${difference >= 0 ? 'above' : 'below'} the anonymous course average.` : 'Open your dashboard for the complete course comparison.'}`, { title: 'Your learning snapshot', metrics: [
          { label: 'Overall', value: `${avg('overall_progress')}%` }, { label: 'Attendance', value: `${sum('attended_lectures')}/${sum('lectures_done')}` }, { label: 'Recordings', value: `${sum('completed_lectures')}/${sum('uploaded_recordings')}` }, { label: 'Assignments', value: `${sum('submitted_assignments')}/${sum('total_assignments')}` }, { label: 'Ebooks', value: `${avg('ebook_progress_percent')}%` },
        ], actions: [{ label: 'Open complete dashboard', detail: 'View course detail and anonymous comparison', onClick: () => openPath('/dashboard') }], prompts: selected ? ['What should I improve?', 'Show pending assignments', 'Books behind schedule'] : courses.slice(0, 3).map((course) => `Progress for ${courseTitle(course)}`) }); return
      }

      if (contains(question, ['ebook', 'e book', 'book', 'reading'])) {
        const books = await loadAll('ebooks', getEbooksByStudentByCourse)
        if (!books.length) { addBot('No ebooks are currently available in your active courses.'); return }
        const selectedCourse = selectCourse(question, await loadCourses())
        let matches = selectedCourse ? books.filter((book) => Number(book._course.enrollment_id) === Number(selectedCourse.enrollment_id)) : books
        const wantsContinue = contains(question, ['continue', 'resume', 'ongoing', 'unfinished'])
        const wantsBehind = contains(question, ['behind', 'late', 'schedule', 'expected'])
        const number = Number(question.match(/(?:ebook|book)\s*(\d+)/)?.[1] || 0)
        if (wantsContinue) matches = matches.filter((book) => Number(book.watched_percent) > 0 && Number(book.is_completed) !== 1).sort((a, b) => Number(b.watched_percent) - Number(a.watched_percent))
        if (wantsBehind) matches = matches.filter((book) => clean(book.schedule_status) === 'behind').sort((a, b) => Number(a.schedule_score) - Number(b.schedule_score))
        if (number > 0) matches = matches.filter((_, index) => index + 1 === number)
        const named = matches.filter((book) => question.includes(clean(book.book_name)))
        if (named.length) matches = named
        setIntent('ebooks', selectedCourse)
        addBot(matches.length ? `I found ${matches.length} matching ebook${matches.length === 1 ? '' : 's'}.${wantsBehind ? ' These need attention against their reading schedule.' : ''}` : 'I could not find a matching ebook in your active courses.', { title: wantsBehind ? 'Ebooks behind schedule' : wantsContinue ? 'Continue reading' : 'Your ebook library', actions: matches.slice(0, 7).map(ebookAction), prompts: ['Books behind schedule', 'Show all ebooks'] }); return
      }

      if (contains(question, ['next lecture', 'upcoming lecture', 'next class', 'upcoming class', 'when is', 'zoom', 'live class'])) {
        const lectures = await loadAll('lectures', getLecturesWithAttendance); const now = new Date()
        const upcoming = lectures.filter((lecture) => new Date(`${lecture.lecture_date}T${lecture.lecture_time || '00:00:00'}`) >= now).sort((a, b) => new Date(`${a.lecture_date}T${a.lecture_time || '00:00:00'}`) - new Date(`${b.lecture_date}T${b.lecture_time || '00:00:00'}`))
        if (!upcoming.length) { addBot('There is no upcoming lecture scheduled in your active courses.', { title: 'Schedule is clear', actions: [{ label: 'Open courseware', onClick: () => openPath('/dashboard/courseswares') }] }); return }
        const lecture = upcoming[0]; setIntent('lectures', lecture._course)
        addBot(`Your next class is “${lecture.lecture_title}” for ${courseTitle(lecture._course)} on ${lecture.lecture_date}${lecture.lecture_time ? ` at ${lecture.lecture_time}` : ''}.`, { title: 'Next live class', actions: [{ label: 'Open classes', detail: `${upcoming.length} upcoming class${upcoming.length === 1 ? '' : 'es'}`, onClick: () => openPath(`/dashboard/courseswares?enrollment=${lecture._course.enrollment_id}`) }], prompts: ['My attendance', 'Unwatched recordings'] }); return
      }

      if (contains(question, ['assignment', 'homework', 'pending work', 'not submitted', 'checked', 'reviewed'])) {
        const assignments = await loadAll('assignments', getAssignmentsByStudentByCourse)
        const submitted = assignments.filter((item) => ['submitted', 'approved', 'incorrect answer', 'needs changes'].includes(clean(item.submission_status || item.status)))
        const reviewed = assignments.filter((item) => ['approved', 'incorrect answer', 'needs changes'].includes(clean(item.submission_status || item.status)))
        const pending = assignments.filter((item) => item.assignment_id && !submitted.includes(item))
        const wantsReviewed = contains(question, ['checked', 'reviewed', 'feedback', 'approved'])
        const rows = wantsReviewed ? reviewed : pending
        setIntent('assignments')
        addBot(wantsReviewed ? `${reviewed.length} of ${submitted.length} submitted assignments have been checked.` : pending.length ? `You have ${pending.length} assignment${pending.length === 1 ? '' : 's'} still to submit.` : 'Excellent—there are no pending assignments.', { title: wantsReviewed ? 'Assignment reviews' : 'Pending assignments', metrics: [{ label: 'Total', value: assignments.length }, { label: 'Submitted', value: submitted.length }, { label: 'Checked', value: reviewed.length }], actions: rows.slice(0, 7).map((item) => ({ label: item.assignment_title || item.title, detail: `${courseTitle(item._course)} · ${item.submission_status || 'Not submitted'}`, onClick: () => item.submission_id ? openPath(`/dashboard/assignment-submissions/${item.submission_id}`) : openPath(`/dashboard/courseswares?enrollment=${item._course.enrollment_id}`) })) }); return
      }

      if (contains(question, ['recording', 'recorded', 'unwatched', 'watch lecture', 'resume lecture'])) {
        const lectures = await loadAll('lectures', getLecturesWithAttendance)
        const recordings = lectures.filter((item) => item.video_id && Number(item.rec_is_completed) !== 1).sort((a, b) => Number(b.rec_watched_percent) - Number(a.rec_watched_percent))
        setIntent('recordings')
        addBot(recordings.length ? `You have ${recordings.length} recording${recordings.length === 1 ? '' : 's'} left. I placed partially watched recordings first so you can resume quickly.` : 'You have completed all currently uploaded recordings.', { title: 'Recording queue', actions: recordings.slice(0, 7).map((item) => ({ label: item.lecture_title, detail: `${courseTitle(item._course)} · ${percent(item.rec_watched_percent)} watched · ${recordingWatchTime(item.rec_watch_seconds)}`, onClick: () => openPath(`/dashboard/lecture-recording/${item.attendance_id}`) })) }); return
      }

      if (contains(question, ['attendance', 'attended', 'present', 'missed', 'absent'])) {
        const lectures = await loadAll('lectures', getLecturesWithAttendance); const now = new Date()
        const held = lectures.filter((item) => new Date(`${item.lecture_date}T${item.lecture_time || '00:00:00'}`) <= now)
        const present = held.filter((item) => clean(item.attendance_status || item.status) === 'present')
        const absent = held.filter((item) => !present.includes(item))
        const wantsMissed = contains(question, ['missed', 'absent'])
        setIntent('attendance')
        addBot(`You attended ${present.length} of ${held.length} classes held so far${held.length ? `—an attendance rate of ${Math.round(present.length / held.length * 100)}%.` : '.'}`, { title: 'Attendance overview', metrics: [{ label: 'Held', value: held.length }, { label: 'Present', value: present.length }, { label: 'Missed', value: absent.length }], actions: (wantsMissed ? absent : []).slice(0, 6).map((item) => ({ label: item.lecture_title, detail: `${item.lecture_date} · ${courseTitle(item._course)}`, onClick: () => openPath(`/dashboard/courseswares?enrollment=${item._course.enrollment_id}`) })), prompts: ['Show missed classes', 'Next class'] }); return
      }

      if (contains(question, ['habit', 'routine', 'task', 'scheduler', 'discipline', 'daily completion'])) {
        const payload = (await getTaskScheduler()).data || {}; const summary = payload.summary || {}; const tasks = array(payload.data)
        const weak = array(summary.task_performance).sort((a, b) => Number(a.achievement) - Number(b.achievement))[0]
        setIntent('habits')
        addBot(tasks.length ? `Your monthly habit achievement is ${percent(summary.achievement)} across ${summary.active_days || 0} active days.${weak ? ` “${weak.task_name}” needs the most attention at ${percent(weak.achievement)} completion.` : ''}` : 'You have not added any active habits yet. Start with a small daily routine and track it consistently.', { title: 'Habit & routine insight', metrics: [{ label: 'Tasks', value: tasks.length }, { label: 'Done', value: summary.done || 0 }, { label: 'Missed', value: summary.missed || 0 }, { label: 'Achievement', value: percent(summary.achievement) }], actions: [{ label: tasks.length ? 'Open task scheduler' : 'Create my first task', detail: 'Manage routines and daily completion', onClick: () => openPath('/dashboard/task-scheduler') }], prompts: ['What should I do next?', 'Trading insights'] }); return
      }

      if (contains(question, ['trading', 'trade', 'ledger', 'pnl', 'profit', 'loss', 'win rate', 'mindset', 'rules'])) {
        const payload = (await getTradingLedger()).data || {}; const summary = payload.summary || {}; const trades = array(payload.data)
        const bestScript = array(payload.scripts).sort((a, b) => Number(b.pnl) - Number(a.pnl))[0]
        const ruleRate = summary.total_trades ? Math.round(Number(summary.rules_followed || 0) / Number(summary.total_trades) * 100) : 0
        setIntent('trading')
        addBot(trades.length ? `You recorded ${summary.total_trades} trades with a ${percent(summary.win_rate)} win rate and ${money(summary.total_pnl)} total Gross P&L.${bestScript ? ` Your strongest script by Gross P&L is ${bestScript.script} (${money(bestScript.pnl)}).` : ''} Rules were followed in ${ruleRate}% of trades.` : 'Your trading ledger has no entries yet. Recording each trade will unlock performance and mindset insights.', { title: 'Trading performance insight', metrics: [{ label: 'Gross P&L', value: money(summary.total_pnl) }, { label: 'Win rate', value: percent(summary.win_rate) }, { label: 'Best trade', value: money(summary.best_trade) }, { label: 'Rule discipline', value: `${ruleRate}%` }, { label: 'Calm score', value: `${Number(summary.average_calm || 0).toFixed(1)}/10` }], actions: [{ label: trades.length ? 'Open trading ledger' : 'Record first trade', detail: 'Review entries, setups and mindset', onClick: () => openPath('/dashboard/trading-ledger') }], prompts: ['Habit summary', 'My progress'] }); return
      }

      if (contains(question, ['course', 'courseware', 'learning', 'study material', 'chapter', 'topic'])) {
        const courses = await loadCourses(); const selected = selectCourse(question, courses); setIntent('courses', selected)
        const rows = selected ? [selected] : courses
        addBot(rows.length ? `You have ${courses.length} active course${courses.length === 1 ? '' : 's'}. Choose where you want to continue.` : 'No active course is currently available.', { title: 'My learning', actions: rows.map((course) => ({ label: courseTitle(course), detail: course.CourseSubTitle || course.course_subtitle || 'Open course material', onClick: () => openPath(`/dashboard/courseswares?enrollment=${course.enrollment_id}`) })), prompts: ['What should I do next?', 'My progress'] }); return
      }

      if (contains(question, ['profile', 'account', 'password', 'change password'])) {
        addBot('You can manage your account details from My Profile. For password help, use the password option available there or the Forgot Password link on login.', { title: 'Account help', actions: [{ label: 'Open My Profile', onClick: () => openPath('/dashboard/profile') }] }); return
      }

      addBot('I’m not fully sure what you mean yet. Choose a related option below, or include words such as progress, assignment, ebook, recording, attendance, habit, or trading.', { title: 'Let’s narrow it down', prompts: context.lastIntent ? ['What should I do next?', `More about ${context.lastIntent}`, 'Show help'] : ['What should I do next?', 'My progress', 'Show help'] })
    } catch (error) { addBot(error.response?.data?.error || 'I could not retrieve that portal information right now. Please try again.', { title: 'Unable to complete that request' }) }
    finally { setBusy(false) }
  }

  const visiblePrompts = useMemo(() => messages[messages.length - 1]?.prompts || quickPrompts, [messages])
  const submit = (event) => { event.preventDefault(); if (!busy) answer(input) }

  return <div className={`student-assistant ${open ? 'is-open' : ''}`}>
    {open && <section className="student-assistant-panel" aria-label="Smart student assistant">
      <header><div className="assistant-avatar">TC</div><div><span>Smart learning assistant</span><strong>Your personal study companion</strong><small><i /> Connected to live portal data</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">×</button></header>
      <div className="student-assistant-messages">{messages.map((message, index) => <div className={`assistant-message is-${message.from}`} key={index}>{message.title && <strong className="assistant-message-title">{message.title}</strong>}<p>{message.text}</p>{message.metrics?.length > 0 && <div className="assistant-message-metrics">{message.metrics.map((metric) => <span key={metric.label}><small>{metric.label}</small><b>{metric.value}</b></span>)}</div>}{message.actions?.length > 0 && <div className="assistant-message-actions">{message.actions.map((action, actionIndex) => <button type="button" key={actionIndex} onClick={action.onClick}><span>{action.label}</span>{action.detail && <small>{action.detail}</small>}<b>›</b></button>)}</div>}</div>)}{busy && <div className="assistant-message is-bot is-typing"><div><span /><span /><span /></div><small>Analysing your portal data…</small></div>}<div ref={endRef} /></div>
      <div className="student-assistant-suggestions">{visiblePrompts.map((item) => <button type="button" key={item} disabled={busy} onClick={() => answer(item)}>{item}</button>)}</div>
      <form onSubmit={submit}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask anything about your learning…" aria-label="Ask smart learning assistant" /><button type="submit" disabled={!input.trim() || busy} aria-label="Send question">➜</button></form>
      <small className="assistant-disclaimer">Smart answers generated securely from your portal data · No external AI service</small>
    </section>}
    <button type="button" className="student-assistant-launcher" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close smart assistant' : 'Open smart assistant'}><b>{open ? '×' : '✦'}</b><span>{open ? 'Close' : 'Ask assistant'}</span></button>
  </div>
}

export default StudentPortalAssistant
