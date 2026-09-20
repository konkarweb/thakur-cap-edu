import React, { useMemo } from 'react'
import './task-progress-analytics.css'

const pct = (value) => `${Number(value || 0).toFixed(1)}%`
const groupDaily = (daily, mode) => {
  const groups = new Map()
  daily.forEach((day) => {
    const date = new Date(`${day.date}T00:00:00`)
    let key
    let label
    if (mode === 'month') { key = day.date.slice(0, 7); label = date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) }
    else { const monday = new Date(date); monday.setDate(date.getDate() - ((date.getDay() + 6) % 7)); key = monday.toISOString().slice(0, 10); label = monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) }
    const item = groups.get(key) || { key, label, expected: 0, done: 0, weightedExpected: 0, weightedDone: 0 }
    item.expected += Number(day.expected || 0); item.done += Number(day.done || 0); item.weightedExpected += Number(day.weighted_expected || 0); item.weightedDone += Number(day.weighted_done || 0)
    groups.set(key, item)
  })
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key)).map((item) => ({ ...item, achievement: item.expected ? item.done / item.expected * 100 : 0, weightedAchievement: item.weightedExpected ? item.weightedDone / item.weightedExpected * 100 : 0 }))
}

const TaskProgressAnalytics = ({ payload, periodLabel }) => {
  const summary = payload?.summary || {}
  const daily = summary.daily || []
  const tasks = summary.task_performance || []
  const analysis = useMemo(() => {
    const successfulDays = daily.filter((day) => Number(day.weighted_achievement) >= 70).length
    let longestStreak = 0; let currentStreak = 0; let running = 0
    daily.forEach((day) => { if (Number(day.weighted_achievement) >= 70) { running++; longestStreak = Math.max(longestStreak, running) } else running = 0 })
    for (let index = daily.length - 1; index >= 0 && Number(daily[index].weighted_achievement) >= 70; index--) currentStreak++
    const weeks = groupDaily(daily, 'week'); const months = groupDaily(daily, 'month')
    const strongest = [...tasks].sort((a, b) => Number(b.achievement) - Number(a.achievement))[0]
    const weakest = [...tasks].filter((task) => Number(task.expected) > 0).sort((a, b) => Number(a.achievement) - Number(b.achievement))[0]
    const trend = weeks.length > 1 ? weeks[weeks.length - 1].achievement - weeks[weeks.length - 2].achievement : 0
    return { successfulDays, longestStreak, currentStreak, weeks, months, strongest, weakest, trend }
  }, [daily, tasks])
  const achievement = Number(summary.weighted_achievement || 0)
  const status = achievement >= 85 ? 'Excellent consistency' : achievement >= 70 ? 'On track' : achievement >= 50 ? 'Building momentum' : 'Needs attention'
  const maxBar = Math.max(1, ...tasks.map((task) => Number(task.achievement || 0)))

  return <section className="task-progress-dashboard">
    <header className="task-progress-header"><div><span className="tracker-eyebrow">Personal productivity</span><h2>Progress and consistency</h2><p>{periodLabel} · Progress includes every scheduled task, including unmarked days.</p></div><span className={`task-progress-status ${achievement >= 70 ? 'is-good' : achievement < 50 ? 'is-alert' : ''}`}>{status}</span></header>
    <div className="task-progress-kpis">{[
      ['Weighted progress', pct(summary.weighted_achievement)], ['Completed', `${summary.done || 0}/${summary.expected || 0}`], ['Unmarked', summary.unmarked || 0], ['Successful days', `${analysis.successfulDays}/${summary.scheduled_days || 0}`], ['Current streak', `${analysis.currentStreak} days`], ['Longest streak', `${analysis.longestStreak} days`], ['Weekly change', `${analysis.trend >= 0 ? '+' : ''}${analysis.trend.toFixed(1)}%`], ['Missed', summary.missed || 0],
    ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
    <div className="task-progress-chart-grid">
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Trend</span><h2>Weekly progress</h2></div></div><div className="task-trend-bars">{analysis.weeks.slice(-14).map((week) => <div key={week.key} title={`${week.label}: ${pct(week.achievement)}`}><div><i style={{ height: `${Math.max(3, week.achievement)}%` }} /></div><strong>{pct(week.achievement)}</strong><span>{week.label}</span></div>)}</div></article>
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Long view</span><h2>Monthly progress</h2></div></div><div className="task-trend-bars">{analysis.months.slice(-12).map((month) => <div key={month.key} title={`${month.label}: ${pct(month.achievement)}`}><div><i style={{ height: `${Math.max(3, month.achievement)}%` }} /></div><strong>{pct(month.achievement)}</strong><span>{month.label}</span></div>)}</div></article>
    </div>
    <div className="task-progress-chart-grid">
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Habit balance</span><h2>Progress by task</h2></div></div><div className="task-performance-bars">{tasks.map((task) => <div key={task.task_id}><span>{task.task_name}</span><div><i style={{ width: `${Number(task.achievement || 0) / maxBar * 100}%` }} /></div><strong>{pct(task.achievement)}</strong><small>{task.done}/{task.expected}</small></div>)}</div></article>
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Calendar</span><h2>Daily consistency</h2></div></div><div className="task-heatmap">{daily.map((day) => <span key={day.date} className={Number(day.weighted_achievement) >= 85 ? 'is-high' : Number(day.weighted_achievement) >= 60 ? 'is-medium' : Number(day.weighted_achievement) > 0 ? 'is-low' : 'is-empty'} title={`${day.date}: ${pct(day.weighted_achievement)}`}><b>{new Date(`${day.date}T00:00:00`).getDate()}</b></span>)}</div><div className="task-heatmap-legend"><span>Less</span><i className="is-empty"/><i className="is-low"/><i className="is-medium"/><i className="is-high"/><span>More</span></div></article>
    </div>
    <article className="tracker-card task-insights-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Coach-style review</span><h2>Your progress insights</h2></div></div><div className="task-insight-grid"><div className="is-positive"><span>Doing well</span><strong>{analysis.strongest ? `${analysis.strongest.task_name} is your strongest routine at ${pct(analysis.strongest.achievement)}.` : 'Start marking tasks to identify your strongest routine.'}</strong></div><div className="is-improve"><span>Focus next</span><strong>{analysis.weakest ? `${analysis.weakest.task_name} needs attention at ${pct(analysis.weakest.achievement)}. Start with one consistent completion at a time.` : 'No weak routine is identifiable yet.'}</strong></div><div><span>Consistency</span><strong>{analysis.currentStreak ? `You currently have a ${analysis.currentStreak}-day successful streak. Keep it going.` : 'Complete at least 70% of scheduled task weight today to begin a streak.'}</strong></div><div><span>Unmarked work</span><strong>{summary.unmarked ? `${summary.unmarked} scheduled items are unmarked. Updating them will make your progress more accurate.` : 'All scheduled items in this period are accounted for.'}</strong></div></div></article>
  </section>
}

export default TaskProgressAnalytics
