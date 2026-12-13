import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getLmsUsage } from '../../api/usage.api'
import './lms-usage.css'

const zone = 'Asia/Kolkata'
const periods = [['today', 'Today'], ['week', 'This week'], ['month', 'This month']]
const dateKey = now => new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now)
const lastActivity = new Intl.DateTimeFormat('en-IN', { timeZone: zone, hour: 'numeric', minute: '2-digit' })
const dateLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
const duration = value => {
  const minutes = Number(value) || 0
  return minutes >= 60 ? `${Math.floor(minutes / 60).toLocaleString('en-IN')}h ${minutes % 60}m` : `${minutes}m`
}

function useUsageReport(params) {
  const key = JSON.stringify(params)
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getLmsUsage(JSON.parse(key), controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ key, revision, data })
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ key, revision, error: error.response?.status === 422
        ? error.response.data.error : 'LMS usage could not be loaded. Please try again.' })
    })
    return () => controller.abort()
  }, [key, revision])
  const current = result?.key === key && result?.revision === revision ? result : null
  return { data: current?.data, error: current?.error, loading: !current, refresh: () => setRevision(previous => previous + 1) }
}

function UsageMetrics({ items }) {
  return <div className="lms-usage-metrics">{items.map(([label, minutes]) => <div key={label}>
    <span>{label}</span><strong>{duration(minutes)}</strong>
  </div>)}</div>
}

function UsageDuration({ minutes, max }) {
  return <div className="lms-usage-duration">
    <strong>{duration(minutes)}</strong>
    <span className="lms-usage-bar" aria-hidden="true"><i style={{ width: `${max ? Number(minutes) / max * 100 : 0}%` }} /></span>
  </div>
}

function UsageStatus({ report }) {
  if (report.loading) return <p className="lms-usage-state" role="status">Loading LMS usage…</p>
  if (report.error) return <p className="lms-usage-state lms-usage-error" role="alert">{report.error}</p>
  return null
}

export function AdminLmsUsage() {
  const [period, setPeriod] = useState('week')
  const report = useUsageReport({ period })
  const users = report.data?.top_users || []
  const max = Number(users[0]?.active_minutes) || 0
  return <section className="lms-usage-card lms-usage-overview" aria-labelledby="admin-lms-usage">
    <header className="lms-usage-heading lms-usage-hero">
      <div><span className="lms-usage-kicker">Platform activity · IST</span><h2 id="admin-lms-usage">LMS Usage</h2><p>Active time across all courses and LMS tools.</p></div>
      <button type="button" className="btn btn-light btn-sm" onClick={report.refresh} disabled={report.loading}>Refresh</button>
    </header>
    {report.data && <UsageMetrics items={periods.map(([key, label]) => [label, report.data.totals[key]])} />}
    <div className="lms-usage-heading lms-usage-ranking-heading">
      <div><h3>Top 10 users</h3><p>Ranked by active time. Administrators are excluded.</p></div>
      <div className="lms-usage-periods" role="group" aria-label="Ranking period">
        {periods.map(([key, label]) => <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
      </div>
    </div>
    <UsageStatus report={report} />
    {report.data && (users.length ? <div className="lms-usage-table"><table className="table table-sm align-middle mb-0">
      <thead><tr><th scope="col">Rank</th><th scope="col">User</th><th scope="col">Active time</th></tr></thead>
      <tbody>{users.map((user, index) => <tr key={user.user_id}><td><span className="lms-usage-rank" data-leading={index < 3}>{index + 1}</span></td>
        <th scope="row">{user.role_name === 'STUDENT' ? <Link to={`/dashboard/students/${user.user_id}?tab=usage`}>{user.full_name}</Link> : user.full_name}
          <span className="lms-usage-role text-capitalize">{user.role_name.toLowerCase().replaceAll('_', ' ')}</span></th>
        <td><UsageDuration minutes={user.active_minutes} max={max} /></td>
      </tr>)}</tbody>
    </table></div> : <p className="lms-usage-state">No active time has been recorded for this period.</p>)}
  </section>
}

export function StudentLmsUsage({ studentId }) {
  const today = dateKey(new Date())
  const [range, setRange] = useState({ from: `${today.slice(0, 7)}-01`, to: today })
  const [draft, setDraft] = useState(range)
  const report = useUsageReport({ student_id: studentId, ...range })
  const days = report.data?.days || []
  const max = days.reduce((highest, day) => Math.max(highest, day.active_minutes), 0)
  return <section className="lms-usage-card" aria-labelledby="student-lms-usage">
    <div className="lms-usage-heading"><div><h2 id="student-lms-usage">LMS usage by date</h2><p>Estimated active time, in India time. Days without recorded activity are omitted.</p></div></div>
    <form className="lms-usage-filters" onSubmit={event => {
      event.preventDefault()
      setRange(draft)
      if (draft.from === range.from && draft.to === range.to) report.refresh()
    }}>
      <label className="small">From<input className="form-control form-control-sm" type="date" required value={draft.from}
        max={draft.to || today} onChange={event => setDraft(previous => ({ ...previous, from: event.target.value }))} /></label>
      <label className="small">To<input className="form-control form-control-sm" type="date" required value={draft.to}
        min={draft.from} max={today} onChange={event => setDraft(previous => ({ ...previous, to: event.target.value }))} /></label>
      <button type="submit" className="btn btn-primary btn-sm" disabled={report.loading}>Apply dates</button>
    </form>
    <UsageStatus report={report} />
    {report.data && <>
      <UsageMetrics items={ [['Selected period', report.data.total_minutes], ['All recorded time', report.data.all_time_minutes]] } />
      {days.length ? <div className="lms-usage-table"><table className="table table-sm align-middle mb-0">
        <thead><tr><th scope="col">Date</th><th scope="col">Active time</th><th scope="col">Last activity</th></tr></thead>
        <tbody>{days.map(day => <tr key={day.date}><th scope="row">{dateLabel.format(new Date(`${day.date}T00:00:00Z`))}</th>
          <td><UsageDuration minutes={day.active_minutes} max={max} /></td><td>{lastActivity.format(new Date(day.last_active * 1000))}</td></tr>)}</tbody>
      </table></div> : <p className="lms-usage-state">No active time has been recorded for these dates.</p>}
    </>}
  </section>
}
