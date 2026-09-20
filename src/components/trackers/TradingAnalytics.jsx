import React, { useMemo } from 'react'

const amount = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0)
const percent = (value) => `${Number(value || 0).toFixed(1)}%`

const groupTrades = (trades, mode) => {
  const grouped = new Map()
  trades.forEach((trade) => {
    const date = new Date(`${trade.trade_date}T00:00:00`)
    if (Number.isNaN(date.getTime())) return
    let key
    let label
    if (mode === 'month') {
      key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      label = date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
    } else {
      const monday = new Date(date)
      monday.setDate(date.getDate() - ((date.getDay() + 6) % 7))
      key = monday.toISOString().slice(0, 10)
      label = `Week ${monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
    }
    const item = grouped.get(key) || { key, label, pnl: 0, trades: 0, wins: 0 }
    item.pnl += Number(trade.pnl || 0)
    item.trades += 1
    if (Number(trade.pnl || 0) > 0) item.wins += 1
    grouped.set(key, item)
  })
  return [...grouped.values()].sort((a, b) => a.key.localeCompare(b.key))
}

const LineChart = ({ points, valueKey = 'value', format = amount }) => {
  if (!points.length) return <div className="trade-chart-empty">Record trades to see this chart.</div>
  const width = 720
  const height = 210
  const padding = 22
  const values = points.map((point) => Number(point[valueKey] || 0))
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const range = Math.max(1, max - min)
  const coordinates = values.map((value, index) => ({
    x: padding + (index / Math.max(1, values.length - 1)) * (width - padding * 2),
    y: padding + ((max - value) / range) * (height - padding * 2),
    value,
  }))
  const zeroY = padding + ((max - 0) / range) * (height - padding * 2)
  return <div className="trade-svg-wrap"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Performance trend">
    <line x1={padding} y1={zeroY} x2={width - padding} y2={zeroY} className="trade-chart-zero" />
    <polyline points={coordinates.map(({ x, y }) => `${x},${y}`).join(' ')} className="trade-chart-line" />
    {coordinates.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="4"><title>{points[index].label}: {format(point.value)}</title></circle>)}
  </svg></div>
}

const BarChart = ({ items }) => {
  if (!items.length) return <div className="trade-chart-empty">No period data available.</div>
  const max = Math.max(1, ...items.map((item) => Math.abs(item.pnl)))
  return <div className="trade-period-bars">{items.slice(-12).map((item) => <div className="trade-period-bar" key={item.key} title={`${item.label}: ${amount(item.pnl)}`}>
    <div className="trade-period-bar-track"><i className={item.pnl >= 0 ? 'is-positive' : 'is-negative'} style={{ height: `${Math.max(5, Math.abs(item.pnl) / max * 100)}%` }} /></div>
    <strong>{amount(item.pnl)}</strong><span>{item.label}</span><small>{item.trades} trades · {percent(item.trades ? item.wins / item.trades * 100 : 0)} wins</small>
  </div>)}</div>
}

const TradingAnalytics = ({ trades = [], scripts = [] }) => {
  const analytics = useMemo(() => {
    const chronological = [...trades].sort((a, b) => `${a.trade_date} ${a.trade_time || ''}`.localeCompare(`${b.trade_date} ${b.trade_time || ''}`))
    const wins = chronological.filter((trade) => Number(trade.pnl || 0) > 0)
    const losses = chronological.filter((trade) => Number(trade.pnl || 0) < 0)
    const breakEven = chronological.length - wins.length - losses.length
    const grossProfit = wins.reduce((sum, trade) => sum + Number(trade.pnl || 0), 0)
    const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + Number(trade.pnl || 0), 0))
    const net = grossProfit - grossLoss
    const equity = []
    const drawdown = []
    let balance = 0
    let peak = 0
    let maxDrawdown = 0
    let winStreak = 0
    let lossStreak = 0
    let currentWins = 0
    let currentLosses = 0
    chronological.forEach((trade) => {
      const pnl = Number(trade.pnl || 0)
      balance += pnl
      peak = Math.max(peak, balance)
      const decline = peak - balance
      maxDrawdown = Math.max(maxDrawdown, decline)
      equity.push({ label: trade.trade_date, value: balance })
      drawdown.push({ label: trade.trade_date, value: -decline })
      currentWins = pnl > 0 ? currentWins + 1 : 0
      currentLosses = pnl < 0 ? currentLosses + 1 : 0
      winStreak = Math.max(winStreak, currentWins)
      lossStreak = Math.max(lossStreak, currentLosses)
    })
    const followed = chronological.filter((trade) => Number(trade.rules_followed) === 1).length
    const averages = ['calm_score', 'greedy_score', 'fearful_score', 'overconfident_score'].reduce((result, key) => {
      const values = chronological.map((trade) => Number(trade[key])).filter((value) => value > 0)
      result[key] = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
      return result
    }, {})
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((label, day) => {
      const dayTrades = chronological.filter((trade) => new Date(`${trade.trade_date}T00:00:00`).getDay() === day)
      return { label, trades: dayTrades.length, pnl: dayTrades.reduce((sum, trade) => sum + Number(trade.pnl || 0), 0) }
    }).filter((item) => item.trades)
    return { chronological, wins, losses, breakEven, grossProfit, grossLoss, net, equity, drawdown, maxDrawdown, winStreak, lossStreak, followed, averages, weekdays, weekly: groupTrades(chronological, 'week'), monthly: groupTrades(chronological, 'month') }
  }, [trades])

  const total = analytics.chronological.length
  const winRate = total ? analytics.wins.length / total * 100 : 0
  const profitFactor = analytics.grossLoss ? analytics.grossProfit / analytics.grossLoss : analytics.grossProfit ? analytics.grossProfit : 0
  const expectancy = total ? analytics.net / total : 0
  const discipline = total ? analytics.followed / total * 100 : 0
  const bestScript = [...scripts].sort((a, b) => Number(b.pnl) - Number(a.pnl))[0]
  const worstDay = [...analytics.weekdays].sort((a, b) => a.pnl - b.pnl)[0]
  const status = !total ? 'No data' : discipline >= 80 && profitFactor >= 1.5 ? 'Strong process' : discipline >= 60 && profitFactor >= 1 ? 'Developing' : 'Needs attention'

  return <section className="trade-performance-dashboard">
    <div className="trade-performance-heading"><div><span className="tracker-eyebrow">Progress analytics</span><h2>Trading performance</h2><p>Results, risk discipline and psychology for the selected period.</p></div><span className={`trade-health-badge ${status === 'Strong process' ? 'is-good' : status === 'Needs attention' ? 'is-alert' : ''}`}>{status}</span></div>

    <div className="trade-advanced-kpis">
      {[
        ['Net P&L', amount(analytics.net)], ['Profit factor', profitFactor.toFixed(2)], ['Expectancy / trade', amount(expectancy)],
        ['Maximum drawdown', amount(analytics.maxDrawdown)], ['Win / loss / BE', `${analytics.wins.length} / ${analytics.losses.length} / ${analytics.breakEven}`],
        ['Best streak', `${analytics.winStreak} wins`], ['Worst streak', `${analytics.lossStreak} losses`], ['Discipline', percent(discipline)],
      ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}
    </div>

    <div className="trade-chart-grid">
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Account curve</span><h3>Cumulative P&amp;L</h3></div><strong className={analytics.net >= 0 ? 'text-success' : 'text-danger'}>{amount(analytics.net)}</strong></header><LineChart points={analytics.equity} /></article>
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Risk</span><h3>Drawdown</h3></div><strong className="text-danger">-{amount(analytics.maxDrawdown)}</strong></header><LineChart points={analytics.drawdown} /></article>
    </div>

    <div className="trade-chart-grid">
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Period comparison</span><h3>Weekly progress</h3></div></header><BarChart items={analytics.weekly} /></article>
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Period comparison</span><h3>Monthly progress</h3></div></header><BarChart items={analytics.monthly} /></article>
    </div>

    <div className="trade-chart-grid trade-analysis-lower">
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Outcomes</span><h2>Win and loss distribution</h2></div></div><div className="trade-outcome-wrap"><div className="trade-donut" style={{ '--win': `${winRate * 3.6}deg`, '--break-even': `${(winRate + (total ? analytics.breakEven / total * 100 : 0)) * 3.6}deg` }}><strong>{percent(winRate)}</strong><small>Win rate</small></div><div className="trade-outcome-legend"><span><i className="is-win" />Wins <b>{analytics.wins.length}</b></span><span><i className="is-loss" />Losses <b>{analytics.losses.length}</b></span><span><i className="is-even" />Break-even <b>{analytics.breakEven}</b></span></div></div></article>
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Mindset</span><h2>Psychology profile</h2></div></div><div className="trade-score-list">{[['Calm', analytics.averages.calm_score], ['Greed', analytics.averages.greedy_score], ['Fear', analytics.averages.fearful_score], ['Overconfidence', analytics.averages.overconfident_score]].map(([label, value]) => <div key={label}><span>{label}</span><div><i style={{ width: `${Math.min(100, value * 10)}%` }} /></div><strong>{value.toFixed(1)}/10</strong></div>)}</div></article>
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Review</span><h2>Performance insights</h2></div></div><ul className="trade-insight-list"><li><span>Discipline</span><strong>{discipline >= 80 ? 'Rules are being followed consistently.' : 'Improve rule-following before increasing risk.'}</strong></li><li><span>Strategy</span><strong>{bestScript ? `${bestScript.script} currently has the strongest recorded P&L.` : 'More trades are needed for strategy analysis.'}</strong></li><li><span>Risk</span><strong>{analytics.maxDrawdown ? `Largest recorded drawdown is ${amount(analytics.maxDrawdown)}.` : 'No drawdown is recorded in this period.'}</strong></li><li><span>Timing</span><strong>{worstDay ? `${worstDay.label} is currently the weakest day by P&L.` : 'More trades are needed for weekday analysis.'}</strong></li></ul></article>
    </div>

    <article className="tracker-card trade-weekday-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Consistency</span><h2>Performance by weekday</h2></div></div><div className="trade-weekday-grid">{analytics.weekdays.map((day) => <div key={day.label}><span>{day.label.slice(0, 3)}</span><strong className={day.pnl >= 0 ? 'text-success' : 'text-danger'}>{amount(day.pnl)}</strong><small>{day.trades} trades</small></div>)}</div></article>
  </section>
}

export default TradingAnalytics
