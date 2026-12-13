import React, { useEffect, useRef, useState } from 'react'
import './trade-history.css'
import { getTradeGross as getGross } from '../../utils/tradeGross'

const defaults = ['date', 'scriptName', 'entry', 'exit', 'gross']
const adminDefaults = ['studentName', ...defaults]
const ratings = [['calm_score', 'Calm'], ['greedy_score', 'Greed'], ['fearful_score', 'Fear'], ['overconfident_score', 'Overconfidence']]

export default function TradeHistory({ trades, loading, isStudent, userId, money, edit, remove, transfers }) {
  const columnsDialog = useRef(null)
  const toolbarRef = useRef(null)
  useEffect(() => {
    const toolbar = toolbarRef.current
    const card = toolbar.parentElement
    const measure = () => card.style.setProperty('--trade-history-toolbar-height', `${toolbar.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [])
  const previousKey = `trade-grid-columns:${userId ?? 'guest'}`
  const storageKey = isStudent ? previousKey : `${previousKey}:admin-v2`
  const defaultColumns = isStudent ? defaults : adminDefaults
  const [selected, setSelected] = useState(() => {
    try {
      const current = localStorage.getItem(storageKey)
      const saved = JSON.parse(current ?? localStorage.getItem(previousKey))
      return Array.isArray(saved) && saved.length
        ? [...new Set([
          ...(!isStudent && current == null ? ['studentName'] : []),
          ...saved.flatMap(key => {
            if (key === 'script') return ['scriptName']
            if (key === 'student' || key === 'studentEmail') return isStudent ? [] : ['studentName']
            return key === 'setup' ? [] : [key]
          }),
        ])]
        : defaultColumns
    } catch { return defaultColumns }
  })
  const save = keys => {
    setSelected(keys)
    localStorage.setItem(storageKey, JSON.stringify(keys))
  }
  const amount = value => value == null || value === '' ? '—' : money(value)
  const columns = [
    ...(!isStudent ? [
      ['studentName', 'Name', row => <><strong>{row.student_name || '—'}</strong><small>{row.student_email}</small></>],
    ] : []),
    ['date', 'Date', row => <>{row.trade_date}<small>{row.trade_time}</small></>],
    ['scriptName', 'Script', row => <strong>{row.script_name}</strong>],
    ['entry', 'Entry', row => <>{amount(row.actual_entry)}{Number(row.stop_loss) > 0 && <small>Stop Loss: {amount(row.stop_loss)}</small>}</>],
    ['exit', 'Exit', row => amount(row.actual_exit)],
    ['gross', 'Gross P&L', row => amount(getGross(row))],
    ['target', 'Target', row => amount(row.target_price)],
    ['riskReward', 'Risk / Reward', row => row.risk_reward || '—'],
    ['quantity', 'Quantity', row => row.quantity],
    ['direction', 'Direction', row => row.trade_direction],
    ['rules', 'Rules', row => Number(row.rules_followed) ? 'Followed' : 'Broken'],
    ['feeling', 'Feeling', row => row.feeling],
    ['emotion', 'Emotion', row => row.emotion],
    ['notes', 'Notes', row => row.notes],
    ...ratings.map(([key, label]) => [key, label, row => row[key]]),
  ]
  const active = columns.filter(([key]) => selected.includes(key))
  const visible = active.length ? active : columns.filter(([key]) => defaultColumns.includes(key))
  return <section className="tracker-card trade-history">
    <div ref={toolbarRef} className="trade-history-toolbar">
      <h2>Trade History <span>({trades.length})</span></h2>
      <div className="trade-history-tools">
        {transfers}
        <button type="button" className="btn btn-outline-secondary btn-sm trade-columns-trigger" title="Column settings" aria-label="Column settings" aria-haspopup="dialog" onClick={() => columnsDialog.current.showModal()}><span aria-hidden="true">⚙</span></button>
      </div>
    </div>
    <dialog ref={columnsDialog} className="trade-dialog" aria-labelledby="trade-columns-title">
      <div className="trade-dialog-header">
        <div><h3 id="trade-columns-title">Column settings</h3><p>Choose what appears in Trade History. Changes are saved automatically.</p></div>
        <button type="button" className="btn-close" aria-label="Close column settings" onClick={() => columnsDialog.current.close()} />
      </div>
      <div className="trade-dialog-body trade-columns-options">
          {columns.map(([key, label]) => <label key={key} className="small">
            <input className="me-1" type="checkbox" checked={visible.some(([id]) => id === key)}
              disabled={visible.length === 1 && visible[0][0] === key}
              onChange={event => save(event.target.checked ? [...visible.map(([id]) => id), key] : visible.map(([id]) => id).filter(id => id !== key))} />
            {label}
          </label>)}
      </div>
      <div className="trade-dialog-footer">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => save(defaultColumns)}>Reset columns</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => columnsDialog.current.close()}>Done</button>
      </div>
    </dialog>
    {loading ? <div className="data-table-state">Loading trades…</div> : !trades.length
      ? <div className="data-table-state">No trades found</div>
      : <div className="trade-history-grid">
        <table className="table data-table" role="table">
          <thead><tr>{visible.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
            {isStudent && <th scope="col">Actions</th>}</tr></thead>
          <tbody>{trades.map(trade => {
            const mindset = ratings.filter(([key]) => Number(trade[key]) > 0)
              .map(([key, label]) => `${label} ${trade[key]}/10`).join(', ')
            const gross = getGross(trade)
            return <React.Fragment key={trade.trade_id}>
              <tr className="trade-history-main" role="row">{visible.map(([key, label, render]) => <td role="cell" key={key} className={key === 'gross' && gross ? (gross > 0 ? 'text-success fw-semibold' : 'text-danger fw-semibold') : undefined}><span className="trade-history-label" aria-hidden="true">{label}</span><div>{render(trade) ?? '—'}</div></td>)}
                {isStudent && <td role="cell" className="trade-history-actions"><div><button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => edit(trade)}>Edit</button>
                  <button type="button" className="btn btn-link text-danger btn-sm" onClick={() => remove(trade.trade_id)}>Delete</button></div></td>}
              </tr>
              <tr className="trade-history-detail" role="row"><td role="cell" colSpan={visible.length + Number(isStudent)}>
                {trade.setup_name && <span><b>Setup:</b> {trade.setup_name}</span>}
                <span>{mindset || 'No mindset ratings recorded'}</span>
              </td></tr>
            </React.Fragment>
          })}</tbody>
        </table>
      </div>}
  </section>
}
