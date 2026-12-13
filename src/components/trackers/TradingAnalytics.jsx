import React, { useMemo, useState } from 'react'
import './trading-analytics.css'
import { getTradeGross } from '../../utils/tradeGross'

const amount = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(Number(value) || 0)
const percent = (value) => `${Number(value || 0).toFixed(1)}%`

const groupTrades = (trades, mode) => {
  const grouped = new Map()
  trades.forEach((trade) => {
    const date = new Date(`${trade.trade_date}T00:00:00`)
    if (Number.isNaN(date.getTime())) return
    let key
    let label
    if (mode === 'day') {
      key = trade.trade_date
      label = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    } else if (mode === 'month') {
      key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      label = date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
    } else {
      const monday = new Date(date)
      monday.setDate(date.getDate() - ((date.getDay() + 6) % 7))
      key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
      label = `Week ${monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
    }
    const item = grouped.get(key) || { key, label, pnl: 0, trades: 0, wins: 0 }
    item.pnl += Number(trade.gross_pnl || 0)
    item.trades += 1
    if (Number(trade.gross_pnl || 0) > 0) item.wins += 1
    grouped.set(key, item)
  })
  return [...grouped.values()].sort((a, b) => a.key.localeCompare(b.key))
}

const LineChart = ({ points, valueKey = 'value', format = amount }) => {
  if (!points.length) return <div className="trade-chart-empty">Record trades to see this chart.</div>
  const width = 720
  const height = 210
  const padding = 22
  const left = 105
  const values = points.map((point) => Number(point[valueKey] || 0))
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const range = Math.max(1, max - min)
  const coordinates = values.map((value, index) => ({
    x: left + (index / Math.max(1, values.length - 1)) * (width - left - padding),
    y: padding + ((max - value) / range) * (height - padding * 2),
    value,
  }))
  const zeroY = padding + ((max - 0) / range) * (height - padding * 2)
  return <div className="trade-svg-wrap"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Performance trend">
    {[0, .25, .5, .75, 1].map(tick => {
      const y = padding + tick * (height - padding * 2)
      return <g key={tick}><line x1={left} y1={y} x2={width - padding} y2={y} className="trade-chart-zero" />
        <text x={left - 9} y={y + 4} textAnchor="end" className="trade-axis-label">{format(max - tick * range)}</text></g>
    })}
    <line x1={left} y1={zeroY} x2={width - padding} y2={zeroY} className="trade-chart-zero" />
    <polyline points={coordinates.map(({ x, y }) => `${x},${y}`).join(' ')} className="trade-chart-line" />
    {coordinates.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="4"><title>{points[index].label}: {format(point.value)}</title></circle>)}
  </svg><div className="trade-chart-dates"><span>{points[0].label}</span><span>{points.at(-1).label}</span></div></div>
}

const BarChart = ({ items }) => {
  if (!items.length) return <div className="trade-chart-empty">No period data available.</div>
  const max = Math.max(1, ...items.map((item) => Math.abs(item.pnl)))
  return <div className="trade-period-bars">{items.slice(-12).map((item) => <div className="trade-period-bar" key={item.key} title={`${item.label}: ${amount(item.pnl)}`}>
    <div className="trade-signed-track"><i className={item.pnl >= 0 ? 'is-positive' : 'is-negative'} style={{ height: `${Math.abs(item.pnl) / max * 50}%` }} /></div>
    <strong>{amount(item.pnl)}</strong><span>{item.label}</span><small>{item.trades} trades · {percent(item.trades ? item.wins / item.trades * 100 : 0)} wins</small>
  </div>)}</div>
}

const TradingAnalytics = ({ trades = [], shareAction }) => {
  const [period, setPeriod] = useState('weekly')
  const [breakdown, setBreakdown] = useState('setup')
  const analytics = useMemo(() => {
    const chronological = trades.map(trade => ({ ...trade, gross_pnl: getTradeGross(trade) }))
      .filter(trade => trade.gross_pnl !== null).sort((a, b) => `${a.trade_date} ${a.trade_time || ''}`.localeCompare(`${b.trade_date} ${b.trade_time || ''}`))
    const wins = chronological.filter((trade) => Number(trade.gross_pnl || 0) > 0)
    const losses = chronological.filter((trade) => Number(trade.gross_pnl || 0) < 0)
    const breakEven = chronological.length - wins.length - losses.length
    const grossProfit = wins.reduce((sum, trade) => sum + Number(trade.gross_pnl || 0), 0)
    const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + Number(trade.gross_pnl || 0), 0))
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
      const pnl = Number(trade.gross_pnl || 0)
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
      const values = trades.map((trade) => Number(trade[key])).filter((value) => value >= 1 && value <= 10)
      result[key] = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
      return result
    }, {})
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((label, day) => {
      const dayTrades = chronological.filter((trade) => new Date(`${trade.trade_date}T00:00:00`).getDay() === day)
      return { label, trades: dayTrades.length, pnl: dayTrades.reduce((sum, trade) => sum + Number(trade.gross_pnl || 0), 0) }
    }).filter((item) => item.trades)
    return { chronological, wins, losses, breakEven, grossProfit, grossLoss, net, equity, drawdown, maxDrawdown, winStreak, lossStreak, followed, averages, weekdays, daily: groupTrades(chronological, 'day'), weekly: groupTrades(chronological, 'week'), monthly: groupTrades(chronological, 'month') }
  }, [trades])

  const total = analytics.chronological.length
  const winRate = total ? analytics.wins.length / total * 100 : 0
  const profitFactor = analytics.grossLoss ? analytics.grossProfit / analytics.grossLoss : null
  const expectancy = total ? analytics.net / total : 0
  const discipline = total ? analytics.followed / total * 100 : 0
  const setups = new Map()
  let bestTrade = null
  let worstTrade = null
  for (const trade of analytics.chronological) {
    if (!bestTrade || trade.gross_pnl > bestTrade.gross_pnl) bestTrade = trade
    if (!worstTrade || trade.gross_pnl < worstTrade.gross_pnl) worstTrade = trade
    const label = trade.setup_name?.trim()
    if (!label) continue
    const group = setups.get(label) || { label, gross: 0, count: 0 }
    group.gross += trade.gross_pnl
    group.count++
    setups.set(label, group)
  }
  const topSetup = [...setups.values()].sort((a, b) => b.gross - a.gross || b.count - a.count)[0]
  const targetHits = trades.filter(trade => Number(trade.target_hit) === 1).length
  const stopHits = trades.filter(trade => Number(trade.stop_loss_hit) === 1).length
  const mindset = [['Calm', 'calm_score'], ['Greed', 'greedy_score'], ['Fear', 'fearful_score'], ['Overconfidence', 'overconfident_score']]
    .map(([label, key]) => [label, analytics.averages[key]]).filter(([, score]) => score > 0)
  const reviewSignal = mindset.filter(([label, score]) => label !== 'Calm' && score >= 6).sort((a, b) => b[1] - a[1])[0]
  const describeTrade = trade => trade ? `${trade.script_name || 'Unnamed script'} · ${trade.trade_date}` : 'No calculable Gross P&L.'
  const groups = new Map()
  for (const trade of trades) {
    const label = breakdown === 'setup' ? trade.setup_name || 'No setup'
      : breakdown === 'script' ? trade.script_name || 'No script'
        : Number(trade.rules_followed) === 1 ? 'Rules followed' : 'Rules not followed'
    const group = groups.get(label) || { label, pnl: 0, trades: 0, scored: 0, wins: 0 }
    const gross = getTradeGross(trade)
    group.trades++
    if (gross !== null) {
      group.scored++
      group.pnl += gross
      group.wins += Number(gross > 0)
    }
    groups.set(label, group)
  }
  const breakdownRows = [...groups.values()].sort((a, b) => b.pnl - a.pnl)
  const maxGroup = Math.max(1, ...breakdownRows.map(row => Math.abs(row.pnl)))

  return <section className="trade-performance-dashboard">
    <article className="tracker-card trade-insights">
      <header className="trade-insights-header">
        <div><span className="tracker-eyebrow">Trading review</span><h2>Performance insights</h2><p>Based on your current filters.</p></div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="trade-insights-count">{trades.length} {trades.length === 1 ? 'trade' : 'trades'} in view</span>
          {shareAction}
        </div>
      </header>
      {!trades.length ? <p className="trade-insights-empty">No trades match the current filters.</p> : <ul className="trade-insights-grid" role="list">
        <li><h3>Top setup</h3><strong>{topSetup?.label || '—'}</strong><p>{topSetup ? `${amount(topSetup.gross)} gross across ${topSetup.count} ${topSetup.count === 1 ? 'trade' : 'trades'}.${topSetup.gross <= 0 ? ' No scored setup was profitable.' : ''}` : 'No named setup has calculable Gross P&L.'}</p></li>
        <li><h3>Best trade</h3><strong className={bestTrade?.gross_pnl > 0 ? 'text-success' : undefined}>{bestTrade ? amount(bestTrade.gross_pnl) : '—'}</strong><p>{describeTrade(bestTrade)}</p></li>
        <li><h3>Worst trade</h3><strong className={worstTrade?.gross_pnl < 0 ? 'text-danger' : undefined}>{worstTrade ? amount(worstTrade.gross_pnl) : '—'}</strong><p>{describeTrade(worstTrade)}</p></li>
        <li><h3>Stop-loss hits</h3><strong>{stopHits}<small> / {trades.length}</small></strong><progress value={stopHits} max={trades.length} aria-label="Stop-loss hits" /></li>
        <li><h3>Target hits</h3><strong>{targetHits}<small> / {trades.length}</small></strong><progress value={targetHits} max={trades.length} aria-label="Target hits" /></li>
        <li className="trade-insights-mindset"><h3>Mindset overview <small>Average ratings</small></h3>
          {mindset.length ? <div className="trade-insights-ratings">{mindset.map(([label, score]) => <div key={label}><span>{label}</span><b>{score.toFixed(1)}<small>/10</small></b></div>)}</div> : <p>No mindset ratings recorded.</p>}
          {reviewSignal && <p className="trade-insights-prompt"><b>Review prompt:</b> {reviewSignal[0]} stood out. Revisit the notes on trades where you rated it highest.</p>}
        </li>
      </ul>}
    </article>
    <div className="trade-performance-heading"><div><h2>Trading performance</h2><p>{total} trades with Gross P&L{trades.length > total ? ` · ${trades.length - total} without Gross P&L` : ''}</p></div></div>

    <div className="trade-advanced-kpis">
      {[
        ['Total Gross P&L', amount(analytics.net)], ['Profit factor', profitFactor?.toFixed(2) ?? '—'], ['Average Gross P&L', amount(expectancy)],
        ['Maximum drawdown', amount(analytics.maxDrawdown)], ['Win / loss / BE', `${analytics.wins.length} / ${analytics.losses.length} / ${analytics.breakEven}`],
        ['Best streak', `${analytics.winStreak} wins`], ['Worst streak', `${analytics.lossStreak} losses`], ['Discipline', percent(discipline)],
      ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}
    </div>

    <div className="trade-chart-grid">
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Account curve</span><h3>Cumulative Gross P&amp;L</h3></div><strong className={analytics.net >= 0 ? 'text-success' : 'text-danger'}>{amount(analytics.net)}</strong></header><LineChart points={analytics.equity} /></article>
      <article className="tracker-card trade-chart-card"><header><div><span className="tracker-eyebrow">Risk</span><h3>Drawdown</h3></div><strong className="text-danger">-{amount(analytics.maxDrawdown)}</strong></header><LineChart points={analytics.drawdown} /></article>
    </div>

    <article className="tracker-card trade-chart-card"><header><h3>Gross P&amp;L by period</h3>
      <select className="form-select form-select-sm w-auto" aria-label="Chart period" value={period} onChange={event => setPeriod(event.target.value)}>
        <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
      </select>
    </header><BarChart items={analytics[period]} /></article>

    <article className="tracker-card trade-chart-card"><header><h3>Performance breakdown</h3>
      <select className="form-select form-select-sm w-auto" aria-label="Break down trades by" value={breakdown} onChange={event => setBreakdown(event.target.value)}>
        <option value="setup">By setup</option><option value="script">By script</option><option value="rules">By rule adherence</option>
      </select>
    </header>
      {!breakdownRows.length ? <div className="trade-chart-empty">No trades match the current filters.</div> :
        <div className="trade-breakdown-scroll"><table className="table table-sm align-middle mb-0">
          <thead><tr><th scope="col">Group</th><th scope="col">Trades</th><th scope="col">Win rate</th><th scope="col">Gross P&amp;L</th><th scope="col">Average per trade</th></tr></thead>
          <tbody>{breakdownRows.map(row => <tr key={row.label}>
            <th scope="row">{row.label}</th><td>{row.trades}{row.scored < row.trades && <small className="d-block text-secondary">{row.scored} with Gross P&amp;L</small>}</td><td>{row.scored ? percent(row.wins / row.scored * 100) : '—'}</td>
            <td>{row.scored ? <><strong className={row.pnl >= 0 ? 'text-success' : 'text-danger'}>{amount(row.pnl)}</strong>
              <div className="trade-breakdown-bar" aria-hidden="true"><i className={row.pnl >= 0 ? 'bg-success' : 'bg-danger'} style={{ width: `${Math.abs(row.pnl) / maxGroup * 100}%` }} /></div></> : '—'}</td>
            <td>{row.scored ? amount(row.pnl / row.scored) : '—'}</td>
          </tr>)}</tbody>
        </table></div>}
    </article>

    <div className="trade-chart-grid trade-analysis-lower">
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Outcomes</span><h2>Win and loss distribution</h2></div></div><div className="trade-outcome-wrap"><div className="trade-donut" style={{ '--win': `${winRate * 3.6}deg`, '--break-even': `${(winRate + (total ? analytics.breakEven / total * 100 : 0)) * 3.6}deg` }}><strong>{percent(winRate)}</strong><small>Win rate</small></div><div className="trade-outcome-legend"><span><i className="is-win" />Wins <b>{analytics.wins.length}</b></span><span><i className="is-loss" />Losses <b>{analytics.losses.length}</b></span><span><i className="is-even" />Break-even <b>{analytics.breakEven}</b></span></div></div></article>
      <article className="tracker-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Mindset</span><h2>Psychology profile</h2></div></div><div className="trade-score-list">{[['Calm', analytics.averages.calm_score], ['Greed', analytics.averages.greedy_score], ['Fear', analytics.averages.fearful_score], ['Overconfidence', analytics.averages.overconfident_score]].map(([label, value]) => <div key={label}><span>{label}</span><div><i style={{ width: `${Math.min(100, value * 10)}%` }} /></div><strong>{value.toFixed(1)}/10</strong></div>)}</div></article>
    </div>

    <article className="tracker-card trade-weekday-card"><div className="tracker-section-title"><div><span className="tracker-eyebrow">Consistency</span><h2>Performance by weekday</h2></div></div><div className="trade-weekday-grid">{analytics.weekdays.map((day) => <div key={day.label}><span>{day.label.slice(0, 3)}</span><strong className={day.pnl >= 0 ? 'text-success' : 'text-danger'}>{amount(day.pnl)}</strong><small>{day.trades} trades</small></div>)}</div></article>
  </section>
}

export default TradingAnalytics
