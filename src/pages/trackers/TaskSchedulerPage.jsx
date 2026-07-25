import React, { useEffect, useMemo, useState } from 'react'
import Breadcrumbs from '../../components/Breadcrumbs'
import StudentPicker from '../../components/trackers/StudentPicker'
import { deleteSchedulerTask, getTaskScheduler, markSchedulerTask, saveSchedulerTask } from '../../api/tracker.api'

const currentMonth = new Date().toISOString().slice(0, 7)
const daysInMonth = (month) => { const [year, value] = month.split('-').map(Number); return new Date(year, value, 0).getDate() }
const dayLabel = (month, day) => new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00`).toLocaleDateString('en', { weekday: 'short' })

const TaskSchedulerPage = () => {
  const auth = JSON.parse(localStorage.getItem('auth') || '{}')
  const isStudent = auth.role === 'STUDENT'
  const [studentId, setStudentId] = useState('')
  const [month, setMonth] = useState(currentMonth)
  const [payload, setPayload] = useState({ data: [], logs: [], summary: null })
  const [form, setForm] = useState({ task_name: '', weight: 3, schedule_type: 'WEEKDAY' })
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = () => { setLoading(true); getTaskScheduler({ student_id: studentId, month }).then((response) => setPayload(response.data || {})).catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load task scheduler.')).finally(() => setLoading(false)) }
  useEffect(load, [studentId, month])
  const days = useMemo(() => Array.from({ length: daysInMonth(month) }, (_, index) => index + 1), [month])
  const logs = useMemo(() => Object.fromEntries((payload.logs || []).map((log) => [`${log.task_id}-${log.log_date}`, log.status])), [payload.logs])
  const summary = payload.summary || {}
  const saveTask = async (event) => { event.preventDefault(); try { await saveSchedulerTask(form); setForm({ task_name: '', weight: 3, schedule_type: 'WEEKDAY' }); setShowForm(false); load() } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to save task.') } }
  const mark = async (task, day) => { if (!isStudent) return; const date = `${month}-${String(day).padStart(2, '0')}`; const current = logs[`${task.task_id}-${date}`]; const status = current === 'DONE' ? 'MISSED' : 'DONE'; await markSchedulerTask({ task_id: task.task_id, log_date: date, status }); load() }
  const remove = async (taskId) => { if (!window.confirm('Remove this task from your scheduler?')) return; await deleteSchedulerTask(taskId); load() }
  const allowed = (task, day) => { const weekday = new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00`).getDay(); return task.schedule_type === 'DAILY' || (task.schedule_type === 'WEEKDAY' ? weekday >= 1 && weekday <= 5 : weekday === 0 || weekday === 6) }
  const bestTasks = summary.task_performance?.slice(0, 5) || []
  const weakTasks = [...(summary.task_performance || [])].sort((a, b) => a.achievement - b.achievement).slice(0, 5)

  return <div className="tracker-page">
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Task Scheduler', active: true }]} />
    <header className="tracker-page-hero scheduler-hero"><div><span className="tracker-eyebrow">Consistency system</span><h1>Task Scheduler</h1><p>Plan high-value habits, mark daily execution, and improve your weighted monthly achievement.</p></div>{isStudent && <button className="btn btn-light" onClick={() => setShowForm(!showForm)}>{showForm ? 'Close' : '+ Add task'}</button>}</header>
    <section className="tracker-filter-bar">{!isStudent && <StudentPicker value={studentId} onChange={setStudentId} />}<label className="tracker-filter-field"><span>Month</span><input type="month" className="form-control" value={month} onChange={(event) => setMonth(event.target.value)} /></label><div className="tracker-legend"><span><i className="is-done"/>Done</span><span><i className="is-missed"/>Missed</span><span><i/>Not marked</span></div></section>
    {error && <div className="alert alert-danger">{error}</div>}
    {!isStudent && !studentId ? <div className="tracker-empty"><strong>Select a student</strong><span>Choose a student to see their monthly scheduler, achievement summary, and task details.</span></div> : <>
      {showForm && isStudent && <form className="task-entry-panel" onSubmit={saveTask}><div className="tracker-section-title"><div><span className="tracker-eyebrow">New routine</span><h2>Add scheduler task</h2></div></div><div className="tracker-form-grid task-form-grid"><label className="span-2"><span>Task name</span><input className="form-control" required value={form.task_name} onChange={(e) => setForm({ ...form, task_name: e.target.value })} placeholder="Example: Review trading journal" /></label><label><span>Priority weight</span><select className="form-select" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })}>{[1,2,3,4,5].map(weight=><option key={weight} value={weight}>{weight} — {weight===5?'Critical':weight===4?'High':weight===3?'Medium':weight===2?'Low':'Optional'}</option>)}</select></label><label><span>Schedule</span><select className="form-select" value={form.schedule_type} onChange={(e) => setForm({ ...form, schedule_type: e.target.value })}><option value="WEEKDAY">Monday–Friday</option><option value="WEEKEND">Saturday–Sunday</option><option value="DAILY">Every day</option></select></label></div><button className="btn btn-primary">Add task</button></form>}
      <section className="tracker-kpi-grid scheduler-kpis">{[['Weighted achievement',`${summary.weighted_achievement||0}%`],['Tasks completed',summary.done||0],['Tasks missed',summary.missed||0],['Days active',summary.active_days||0],['Unweighted score',`${summary.achievement||0}%`]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
      <section className="tracker-card scheduler-grid-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Monthly tracker</span><h2>{new Date(`${month}-01T00:00:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2></div><span>{payload.data?.length||0} active tasks</span></div>{loading?<div className="data-table-state"><span className="spinner-border spinner-border-sm"/>Loading scheduler...</div>:<div className="scheduler-table-scroll"><table className="scheduler-table"><thead><tr><th className="task-col">Task</th><th>Wt</th>{days.map(day=><th key={day}><small>{dayLabel(month,day)}</small>{day}</th>)}<th>Done</th><th>Achv.</th>{isStudent&&<th/>}</tr></thead><tbody>{payload.data?.map(task=>{const performance=summary.task_performance?.find(item=>Number(item.task_id)===Number(task.task_id))||{};return <tr key={task.task_id}><td className="task-col"><strong>{task.task_name}</strong><small>{task.schedule_type.toLowerCase()}</small></td><td><span className={`task-weight is-${task.weight}`}>{task.weight}</span></td>{days.map(day=>{const date=`${month}-${String(day).padStart(2,'0')}`;const status=logs[`${task.task_id}-${date}`];const enabled=allowed(task,day);return <td key={day}><button type="button" disabled={!enabled||!isStudent} onClick={()=>mark(task,day)} className={`task-status-cell ${!enabled?'is-disabled':status==='DONE'?'is-done':status==='MISSED'?'is-missed':''}`} title={!enabled?'Not scheduled':status||'Click to mark'}>{!enabled?'—':status==='DONE'?'✓':status==='MISSED'?'×':'·'}</button></td>})}<td><strong>{performance.done||0}</strong></td><td><strong>{performance.achievement||0}%</strong></td>{isStudent&&<td><button className="btn btn-link text-danger btn-sm" onClick={()=>remove(task.task_id)}>Remove</button></td>}</tr>})}</tbody></table></div>}</section>
      <section className="tracker-analytics-grid"><article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Needs improvement</span><h2>Lowest-performing tasks</h2></div></div><div className="tracker-ranking">{weakTasks.map(task=><div key={task.task_id}><span><strong>{task.task_name}</strong><small>Weight {task.weight} · {task.marked} marked days</small></span><b className="text-danger">{task.achievement}%</b></div>)}</div></article><article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Strong habits</span><h2>Top-performing tasks</h2></div></div><div className="tracker-ranking">{bestTasks.map(task=><div key={task.task_id}><span><strong>{task.task_name}</strong><small>Weight {task.weight} · {task.done} completed</small></span><b className="text-success">{task.achievement}%</b></div>)}</div></article></section>
    </>}
  </div>
}
export default TaskSchedulerPage
