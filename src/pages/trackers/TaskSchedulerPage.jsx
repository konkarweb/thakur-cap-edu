import React, { useEffect, useMemo, useRef, useState } from 'react'
import Breadcrumbs from '../../components/Breadcrumbs'
import StudentPicker from '../../components/trackers/StudentPicker'
import { deleteSchedulerTask, getTaskScheduler, getTaskSchedulerAnalytics, markSchedulerTask, reorderSchedulerTasks, saveSchedulerTask } from '../../api/tracker.api'
import TaskProgressAnalytics from '../../components/trackers/TaskProgressAnalytics'
import './task-scheduler-drag.css'

const currentMonth = new Date().toISOString().slice(0, 7)
const daysInMonth = (month) => { const [year, value] = month.split('-').map(Number); return new Date(year, value, 0).getDate() }
const dayLabel = (month, day) => new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00`).toLocaleDateString('en', { weekday: 'short' })
const localDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const periodRange = (period) => { const to = new Date(); const from = new Date(to); if (period === 'week') from.setDate(to.getDate() - 6); else if (period === 'quarter') from.setMonth(to.getMonth() - 3); else from.setMonth(to.getMonth() - 1); return { date_from: localDate(from), date_to: localDate(to) } }
const priorities = ['Optional', 'Low', 'Medium', 'High', 'Critical']
const schedules = [['WEEKDAY', 'Monday–Friday'], ['WEEKEND', 'Saturday–Sunday'], ['DAILY', 'Every day']]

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
  const [analyticsPeriod, setAnalyticsPeriod] = useState('month')
  const [analyticsRange, setAnalyticsRange] = useState(periodRange('month'))
  const [analyticsPayload, setAnalyticsPayload] = useState({ data: [], logs: [], summary: null })
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [draggedTaskId, setDraggedTaskId] = useState(null)
  const [reordering, setReordering] = useState(false)
  const [editing, setEditing] = useState(null)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [analyticsRevision, setAnalyticsRevision] = useState(0)
  const editDialog = useRef(null)
  const schedulerScrollRef = useRef(null)
  const savedScrollLeftRef = useRef(0)
  const load = ({ silent = false, restoreScroll = false } = {}) => {
    if (!silent) setLoading(true)
    getTaskScheduler({ student_id: studentId, month }).then((response) => {
      setPayload(response.data || {})
      if (restoreScroll) requestAnimationFrame(() => {
        if (schedulerScrollRef.current) schedulerScrollRef.current.scrollLeft = savedScrollLeftRef.current
      })
    }).catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load task scheduler.')).finally(() => { if (!silent) setLoading(false) })
  }
  useEffect(load, [studentId, month])
  useEffect(() => {
    if (!isStudent && !studentId) { setAnalyticsPayload({ data: [], logs: [], summary: null }); return }
    setAnalyticsLoading(true)
    let cancelled = false
    getTaskSchedulerAnalytics({ student_id: studentId, ...analyticsRange }).then((response) => {
      if (!cancelled) setAnalyticsPayload(response.data || {})
    }).catch((requestError) => {
      if (!cancelled) setError(requestError.response?.data?.error || 'Unable to load progress analytics.')
    }).finally(() => { if (!cancelled) setAnalyticsLoading(false) })
    return () => { cancelled = true }
  }, [studentId, analyticsRange.date_from, analyticsRange.date_to, analyticsRevision])
  const selectAnalyticsPeriod = (period) => { setAnalyticsPeriod(period); if (period !== 'custom') setAnalyticsRange(periodRange(period)) }
  const days = useMemo(() => Array.from({ length: daysInMonth(month) }, (_, index) => index + 1), [month])
  const logs = useMemo(() => Object.fromEntries((payload.logs || []).map((log) => [`${log.task_id}-${log.log_date}`, log.status])), [payload.logs])
  const summary = payload.summary || {}
  const saveTask = async (event) => { event.preventDefault(); try { await saveSchedulerTask(form); setForm({ task_name: '', weight: 3, schedule_type: 'WEEKDAY' }); setShowForm(false); load() } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to save task.') } }
  const openTaskEditor = task => {
    setEditing({ task_id: task.task_id, task_name: task.task_name, weight: task.weight, schedule_type: task.schedule_type })
    setEditError('')
  }
  const editingId = editing?.task_id
  useEffect(() => {
    if (editingId == null || !editDialog.current) return
    editDialog.current.showModal()
    editDialog.current.querySelector('input')?.focus()
  }, [editingId])
  const updateTask = async event => {
    event.preventDefault()
    if (!isStudent || !editing || editSaving) return
    const task_name = editing.task_name.trim()
    if (!task_name) { setEditError('Enter a task name.'); return }
    setEditSaving(true)
    setEditError('')
    try {
      await saveSchedulerTask({ ...editing, task_name })
      savedScrollLeftRef.current = schedulerScrollRef.current?.scrollLeft || 0
      editDialog.current.close()
      load({ silent: true, restoreScroll: true })
      setAnalyticsRevision(value => value + 1)
    } catch (requestError) {
      setEditError(requestError.response?.data?.error || 'Unable to update the task.')
    } finally {
      setEditSaving(false)
    }
  }
  const taskTitle = task => <span className="task-edit-title"><strong>{task.task_name}</strong>{isStudent &&
    <button type="button" className="task-edit-button" aria-label={`Edit ${task.task_name}`} title="Edit task" aria-haspopup="dialog" onClick={() => openTaskEditor(task)}>✎</button>
  }</span>
  const mark = async (task, day) => {
    if (!isStudent) return
    const date = `${month}-${String(day).padStart(2, '0')}`
    const current = logs[`${task.task_id}-${date}`]
    const status = current === 'DONE' ? 'MISSED' : 'DONE'
    savedScrollLeftRef.current = schedulerScrollRef.current?.scrollLeft || 0
    setPayload((existing) => ({
      ...existing,
      logs: [...(existing.logs || []).filter((log) => !(Number(log.task_id) === Number(task.task_id) && log.log_date === date)), { task_id: task.task_id, log_date: date, status }],
    }))
    try {
      await markSchedulerTask({ task_id: task.task_id, log_date: date, status })
      load({ silent: true, restoreScroll: true })
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update task status.')
      load({ silent: true, restoreScroll: true })
    }
  }
  const remove = async (taskId) => { if (!window.confirm('Remove this task from your scheduler?')) return; await deleteSchedulerTask(taskId); load() }
  const allowed = (task, day) => { const weekday = new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00`).getDay(); return task.schedule_type === 'DAILY' || (task.schedule_type === 'WEEKDAY' ? weekday >= 1 && weekday <= 5 : weekday === 0 || weekday === 6) }
  const dropTask = async (targetTaskId) => {
    if (!isStudent || !draggedTaskId || Number(draggedTaskId) === Number(targetTaskId) || reordering) return
    const previous = [...(payload.data || [])]
    const sourceIndex = previous.findIndex((task) => Number(task.task_id) === Number(draggedTaskId))
    const targetIndex = previous.findIndex((task) => Number(task.task_id) === Number(targetTaskId))
    if (sourceIndex < 0 || targetIndex < 0) return
    const reordered = [...previous]
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(targetIndex, 0, moved)
    setPayload((current) => ({ ...current, data: reordered }))
    setDraggedTaskId(null); setReordering(true); setError('')
    try { await reorderSchedulerTasks(reordered.map((task) => task.task_id)) }
    catch (requestError) { setPayload((current) => ({ ...current, data: previous })); setError(requestError.response?.data?.error || 'Unable to save task order.') }
    finally { setReordering(false) }
  }
  const moveTask = async (taskId, direction) => {
    if (!isStudent || reordering) return
    const previous = [...(payload.data || [])]
    const sourceIndex = previous.findIndex((task) => Number(task.task_id) === Number(taskId))
    const targetIndex = sourceIndex + direction
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= previous.length) return
    const reordered = [...previous]
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(targetIndex, 0, moved)
    setPayload((current) => ({ ...current, data: reordered })); setReordering(true); setError('')
    try { await reorderSchedulerTasks(reordered.map((task) => task.task_id)) }
    catch (requestError) { setPayload((current) => ({ ...current, data: previous })); setError(requestError.response?.data?.error || 'Unable to save task order.') }
    finally { setReordering(false) }
  }
  const bestTasks = summary.task_performance?.slice(0, 5) || []
  const weakTasks = [...(summary.task_performance || [])].sort((a, b) => a.achievement - b.achievement).slice(0, 5)

  return <div className="tracker-page">
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Task Scheduler', active: true }]} />
    <header className="tracker-page-hero scheduler-hero"><div><span className="tracker-eyebrow">Consistency system</span><h1>Task Scheduler</h1><p>Plan high-value habits, mark daily execution, and improve your weighted monthly achievement.</p></div>{isStudent && <button className="btn btn-light" onClick={() => setShowForm(!showForm)}>{showForm ? 'Close' : '+ Add task'}</button>}</header>
    <section className="tracker-filter-bar">{!isStudent && <StudentPicker value={studentId} onChange={setStudentId} />}<label className="tracker-filter-field"><span>Month</span><input type="month" className="form-control" value={month} onChange={(event) => setMonth(event.target.value)} /></label><div className="tracker-legend"><span><i className="is-done"/>Done</span><span><i className="is-missed"/>Missed</span><span><i/>Not marked</span></div></section>
    {error && <div className="alert alert-danger">{error}</div>}
    {isStudent && <dialog ref={editDialog} className="task-edit-dialog" aria-labelledby="task-edit-heading"
      onCancel={event => { if (editSaving) event.preventDefault() }} onClose={() => setEditing(null)}>
      {editing && <form onSubmit={updateTask}>
        <header><h2 id="task-edit-heading">Edit task</h2><button type="button" className="btn-close" aria-label="Close task editor" disabled={editSaving} onClick={() => editDialog.current.close()} /></header>
        <div className="task-edit-fields">
          <label>Task name<input required maxLength={255} className="form-control" value={editing.task_name} disabled={editSaving} onChange={event => setEditing(current => ({ ...current, task_name: event.target.value }))} /></label>
          <label>Priority weight<select className="form-select" value={editing.weight} disabled={editSaving} onChange={event => setEditing(current => ({ ...current, weight: Number(event.target.value) }))}>
            {priorities.map((label, index) => <option key={label} value={index + 1}>{index + 1} — {label}</option>)}
          </select></label>
          <label>Schedule<select className="form-select" value={editing.schedule_type} disabled={editSaving} onChange={event => setEditing(current => ({ ...current, schedule_type: event.target.value }))}>
            {schedules.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          {editError && <p className="text-danger mb-0" role="alert">{editError}</p>}
        </div>
        <footer><button type="button" className="btn btn-outline-secondary btn-sm" disabled={editSaving} onClick={() => editDialog.current.close()}>Cancel</button><button type="submit" className="btn btn-primary btn-sm" disabled={editSaving}>{editSaving ? 'Saving…' : 'Save changes'}</button></footer>
      </form>}
    </dialog>}
    {!isStudent && !studentId ? <div className="tracker-empty"><strong>Select a student</strong><span>Choose a student to see their monthly scheduler, achievement summary, and task details.</span></div> : <>
      {showForm && isStudent && <form className="task-entry-panel" onSubmit={saveTask}><div className="tracker-section-title"><div><span className="tracker-eyebrow">New routine</span><h2>Add scheduler task</h2></div></div><div className="tracker-form-grid task-form-grid"><label className="span-2"><span>Task name</span><input className="form-control" required value={form.task_name} onChange={(e) => setForm({ ...form, task_name: e.target.value })} placeholder="Example: Review trading journal" /></label><label><span>Priority weight</span><select className="form-select" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })}>{[1,2,3,4,5].map(weight=><option key={weight} value={weight}>{weight} — {weight===5?'Critical':weight===4?'High':weight===3?'Medium':weight===2?'Low':'Optional'}</option>)}</select></label><label><span>Schedule</span><select className="form-select" value={form.schedule_type} onChange={(e) => setForm({ ...form, schedule_type: e.target.value })}><option value="WEEKDAY">Monday–Friday</option><option value="WEEKEND">Saturday–Sunday</option><option value="DAILY">Every day</option></select></label></div><button className="btn btn-primary">Add task</button></form>}
      <section className="tracker-kpi-grid scheduler-kpis">{[['Weighted achievement',`${summary.weighted_achievement||0}%`],['Tasks completed',summary.done||0],['Tasks missed',summary.missed||0],['Days active',summary.active_days||0],['Unweighted score',`${summary.achievement||0}%`]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
      <section className="task-analytics-period"><div><button type="button" className={analyticsPeriod === 'week' ? 'is-active' : ''} onClick={() => selectAnalyticsPeriod('week')}>Weekly</button><button type="button" className={analyticsPeriod === 'month' ? 'is-active' : ''} onClick={() => selectAnalyticsPeriod('month')}>Monthly</button><button type="button" className={analyticsPeriod === 'quarter' ? 'is-active' : ''} onClick={() => selectAnalyticsPeriod('quarter')}>Quarterly</button><button type="button" className={analyticsPeriod === 'custom' ? 'is-active' : ''} onClick={() => selectAnalyticsPeriod('custom')}>Custom</button></div>{analyticsPeriod === 'custom' && <div className="task-custom-range"><label><span>From</span><input type="date" value={analyticsRange.date_from} max={analyticsRange.date_to} onChange={(event) => setAnalyticsRange((range) => ({ ...range, date_from: event.target.value }))} /></label><label><span>To</span><input type="date" value={analyticsRange.date_to} min={analyticsRange.date_from} onChange={(event) => setAnalyticsRange((range) => ({ ...range, date_to: event.target.value }))} /></label></div>}</section>
      {analyticsLoading ? <div className="data-table-state"><span className="spinner-border spinner-border-sm" />Loading progress analytics...</div> : analyticsPayload.summary && <TaskProgressAnalytics payload={analyticsPayload} periodLabel={`${analyticsRange.date_from} to ${analyticsRange.date_to}`} />}
      <section className="tracker-card scheduler-grid-card">
        <div className="tracker-section-title"><div><span className="tracker-eyebrow">Monthly tracker</span><h2>{new Date(`${month}-01T00:00:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2></div><span>{reordering ? 'Saving order...' : `${payload.data?.length || 0} active tasks`}</span></div>
        {loading ? <div className="data-table-state"><span className="spinner-border spinner-border-sm" />Loading scheduler...</div> : <><div ref={schedulerScrollRef} className="scheduler-table-scroll scheduler-desktop-view"><table className="scheduler-table"><thead><tr><th className="task-col">Task</th><th>Wt</th>{days.map((day) => <th key={day}><small>{dayLabel(month, day)}</small>{day}</th>)}<th>Done</th><th>Achv.</th>{isStudent && <th />}</tr></thead><tbody>
          {payload.data?.map((task) => {
            const performance = summary.task_performance?.find((item) => Number(item.task_id) === Number(task.task_id)) || {}
            return <tr key={task.task_id} className={Number(draggedTaskId) === Number(task.task_id) ? 'is-dragging' : ''} onDragOver={(event) => { if (isStudent) event.preventDefault() }} onDrop={(event) => { event.preventDefault(); dropTask(task.task_id) }}>
              <td className="task-col">{isStudent && <span className="task-drag-handle" draggable={!reordering} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; setDraggedTaskId(task.task_id) }} onDragEnd={() => setDraggedTaskId(null)} title="Drag to rearrange" aria-label={`Rearrange ${task.task_name}`}>⋮⋮</span>}<span className="task-title-content">{taskTitle(task)}<small>{task.schedule_type.toLowerCase()}</small></span></td>
              <td><span className={`task-weight is-${task.weight}`}>{task.weight}</span></td>
              {days.map((day) => { const date = `${month}-${String(day).padStart(2, '0')}`; const status = logs[`${task.task_id}-${date}`]; const enabled = allowed(task, day); return <td key={day}><button type="button" disabled={!enabled || !isStudent} onClick={() => mark(task, day)} className={`task-status-cell ${!enabled ? 'is-disabled' : status === 'DONE' ? 'is-done' : status === 'MISSED' ? 'is-missed' : ''}`} title={!enabled ? 'Not scheduled' : status || 'Click to mark'}>{!enabled ? '—' : status === 'DONE' ? '✓' : status === 'MISSED' ? '×' : '·'}</button></td> })}
              <td><strong>{performance.done || 0}</strong></td><td><strong>{performance.achievement || 0}%</strong></td>{isStudent && <td><button type="button" className="btn btn-link text-danger btn-sm" onClick={() => remove(task.task_id)}>Remove</button></td>}
            </tr>
          })}
        </tbody></table></div>
        <div className="scheduler-mobile-view">
          {(payload.data || []).map((task, taskIndex) => {
            const performance = summary.task_performance?.find((item) => Number(item.task_id) === Number(task.task_id)) || {}
            return <article className="mobile-task-card" key={task.task_id}>
              <header><div>{taskTitle(task)}<span>{task.schedule_type.toLowerCase()} · Weight {task.weight}</span></div>{isStudent && <div className="mobile-task-actions"><button type="button" disabled={taskIndex === 0 || reordering} onClick={() => moveTask(task.task_id, -1)} aria-label="Move task up">↑</button><button type="button" disabled={taskIndex === payload.data.length - 1 || reordering} onClick={() => moveTask(task.task_id, 1)} aria-label="Move task down">↓</button><button type="button" className="is-remove" onClick={() => remove(task.task_id)} aria-label="Remove task">×</button></div>}</header>
              <div className="mobile-task-progress"><span><b>{performance.done || 0}</b> completed</span><span><b>{performance.achievement || 0}%</b> achievement</span></div>
              <div className="mobile-days-grid">{days.map((day) => { const date = `${month}-${String(day).padStart(2, '0')}`; const status = logs[`${task.task_id}-${date}`]; const enabled = allowed(task, day); return <button type="button" key={day} disabled={!enabled || !isStudent} onClick={() => mark(task, day)} className={`${!enabled ? 'is-disabled' : status === 'DONE' ? 'is-done' : status === 'MISSED' ? 'is-missed' : ''}`}><small>{dayLabel(month, day)}</small><b>{day}</b><i>{!enabled ? '—' : status === 'DONE' ? '✓' : status === 'MISSED' ? '×' : '·'}</i></button> })}</div>
            </article>
          })}
        </div></>}
      </section>
      <section className="tracker-analytics-grid"><article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Needs improvement</span><h2>Lowest-performing tasks</h2></div></div><div className="tracker-ranking">{weakTasks.map(task=><div key={task.task_id}><span><strong>{task.task_name}</strong><small>Weight {task.weight} · {task.marked} marked days</small></span><b className="text-danger">{task.achievement}%</b></div>)}</div></article><article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Strong habits</span><h2>Top-performing tasks</h2></div></div><div className="tracker-ranking">{bestTasks.map(task=><div key={task.task_id}><span><strong>{task.task_name}</strong><small>Weight {task.weight} · {task.done} completed</small></span><b className="text-success">{task.achievement}%</b></div>)}</div></article></section>
    </>}
  </div>
}
export default TaskSchedulerPage
