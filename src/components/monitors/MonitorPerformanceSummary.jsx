import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMonitorPerformanceSummary } from '../../api/students.api'
import DataTable from '../DataTable'

const labels = { overall: 'Overall progress', attendance: 'Lecture attendance', recording: 'Lecture recordings', assignments: 'Assignments', ebooks: 'Ebook learning' }

const MonitorPerformanceSummary = ({ monitorId }) => {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => { setLoading(true); getMonitorPerformanceSummary(monitorId).then((response) => setData(response.data)).catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load monitor performance.')).finally(() => setLoading(false)) }, [monitorId])
  if (loading) return <div className="dashboard-loading"><span className="spinner-border" />Loading monitor performance...</div>
  if (error) return <div className="alert alert-warning">{error}</div>
  const counts = data?.counts || {}; const reviews = data?.assignment_reviews || {}; const mine = data?.monitor_average || {}; const all = data?.all_students_average || {}; const difference = data?.difference || {}
  const normalizedSearch=search.trim().toLowerCase();const students=(data?.students||[]).filter((student)=>!normalizedSearch||String(student.student_name||'').toLowerCase().includes(normalizedSearch)||String(student.student_email||'').toLowerCase().includes(normalizedSearch)).map((student)=>({...student,comparison_difference:Math.round((Number(student.overall_progress||0)-Number(all.overall||0))*10)/10}))
  const studentColumns=[
    {key:'student_name',label:'Student',onClick:(student)=>navigate(`/dashboard/students/${student.student_id}`),render:(_value,student)=><><strong>{student.student_name}</strong><small>{student.student_email}</small></>},
    {key:'courses',label:'Courses'},
    {key:'overall_progress',label:'Average progress',render:(value)=><span className="course-overall-pill">{value}%</span>},
    {key:'comparison_difference',label:'Compared with group',render:(value)=><span className={Number(value)>=0?'text-success':'text-danger'}>{Number(value)>=0?'+':''}{value}%</span>},
  ]
  return <div className="monitor-performance-summary">
    <section className="course-summary-hero"><div><span className="dashboard-kicker">Monitor intelligence</span><h2>Student group performance</h2><p>Comparison uses all students enrolled in the same courses, giving a fair view of how this monitor's group is performing.</p></div><div className="course-summary-overall"><strong>{mine.overall || 0}%</strong><span>Monitor group average</span></div></section>
    <section className="dashboard-metric-grid course-summary-metrics">{[['Students',counts.students||0,'S'],['Courses',counts.courses||0,'C'],['Enrollments',counts.enrollments||0,'E'],['Comparison group',counts.comparison_students||0,'A']].map(([label,value,mark])=><article className="dashboard-metric-card" key={label}><span className="dashboard-metric-mark">{mark}</span><div><span>{label}</span><strong>{value}</strong></div></article>)}</section>
    <section className="monitor-review-performance"><div><span className="dashboard-kicker">Review responsibility</span><h3>Assignment checking performance</h3><p>Tracks assignments for students assigned to this monitor.</p></div><article><span>Assignments / submitted / checked</span><strong>{reviews.total || 0}/{reviews.submitted || 0}/{reviews.reviewed || 0}</strong></article><article><span>Awaiting review</span><strong>{reviews.awaiting_review || 0}</strong></article><article><span>Review rate</span><strong>{reviews.review_rate || 0}%</strong></article></section>
    <section className="monitor-comparison-grid">{Object.keys(labels).map((key)=>{const diff=Number(difference[key]||0);return <article key={key}><header><span>{labels[key]}</span><strong className={diff>=0?'text-success':'text-danger'}>{diff>=0?'+':''}{diff}%</strong></header><div><span>Monitor students</span><b>{mine[key]||0}%</b></div><div><span>All comparable students</span><b>{all[key]||0}%</b></div><small>{diff>=0?'Performing above the comparison average':'Needs attention compared with the course average'}</small></article>})}</section>
    <section className="course-student-detail-card"><header><div><span className="dashboard-kicker">Student insight</span><h3>Students under this monitor</h3></div><span>{students.length} of {data?.students?.length||0} students</span></header><div className="course-student-filter"><label><span className="visually-hidden">Search monitor students</span><input type="search" value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search student name or email..." /></label>{search&&<button type="button" onClick={()=>setSearch('')}>Clear</button>}</div><DataTable columns={studentColumns} data={students} /></section>
  </div>
}
export default MonitorPerformanceSummary
