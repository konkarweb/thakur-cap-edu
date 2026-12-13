import React, { useRef, useState } from 'react'
import { getTradingLedger, saveTrade } from '../../api/tracker.api'
import { exportToCsv } from '../../utils/exportToCsv'
import { tradeFormFields as fields } from '../../utils/tradeFields'
const exportFields = fields.flatMap(key => key === 'target_price' ? [key, 'risk_reward']
  : key === 'rules_followed' ? [key, 'gross_pnl'] : [key])

function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  let closed = false
  for (let i = 0; i <= source.length; i++) {
    const char = source[i] ?? '\n'
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++ }
      else if (char === '"') { quoted = false; closed = true }
      else cell += char
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(closed ? cell : cell.trim())
      cell = ''
      closed = false
      if (char !== ',') {
        if (row.some(value => value.trim())) rows.push(row)
        row = []
        if (char === '\r' && source[i + 1] === '\n') i++
      }
    } else if (char === '"' && !cell && !closed) quoted = true
    else if (char === '"' || closed) throw new Error('Invalid CSV quotes.')
    else cell += char
  }
  if (quoted) throw new Error('A quoted CSV field was left open.')
  return rows
}

const dateMasks = ['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY', 'YYYY/MM/DD']
const timeMasks = ['HH:mm', 'HH:mm:ss', 'hh:mm AM/PM', 'hh:mm:ss AM/PM']

function normalizeDate(value, mask) {
  const tokens = mask.match(/YYYY|MM|DD/g)
  const separator = mask.match(/[^YMD]/)[0]
  const parts = String(value ?? '').trim().split(separator)
  if (parts.length !== 3 || parts.some((part, i) =>
    !(tokens[i] === 'YYYY' ? /^\d{4}$/ : /^\d{1,2}$/).test(part))) return ''
  const values = Object.fromEntries(tokens.map((token, i) => [token, parts[i].padStart(2, '0')]))
  return `${values.YYYY}-${values.MM}-${values.DD}`
}

function normalizeTime(value, mask) {
  const clock12 = mask.includes('AM/PM')
  const seconds = mask.includes(':ss')
  const pattern = new RegExp(`^(\\d{1,2}):(\\d{2})${seconds ? ':(\\d{2})' : ''}${clock12 ? '\\s+(AM|PM)' : ''}$`, 'i')
  const parts = String(value).trim().match(pattern)
  if (!parts) return null
  let hour = Number(parts[1])
  const minute = Number(parts[2])
  const second = seconds ? Number(parts[3]) : 0
  if (minute > 59 || second > 59 || (clock12 ? hour < 1 || hour > 12 : hour > 23)) return null
  if (clock12) hour = hour % 12 + (parts.at(-1).toUpperCase() === 'PM' ? 12 : 0)
  return [hour, minute, second].map(part => String(part).padStart(2, '0')).join(':')
}

function readTrades(text, dateMask, timeMask) {
  const [header, ...records] = parseCsv(text)
  const required = ['trade_date', 'script_name', 'trade_direction', 'quantity', 'actual_entry', 'actual_exit']
  if (!header || required.some(field => !header.includes(field)) || new Set(header).size !== header.length) {
    throw new Error('The CSV headers are invalid. Download the template for the required fields.')
  }
  if (!records.length || records.length > 200) throw new Error('Upload between 1 and 200 trades per file.')
  return records.map((values, index) => {
    const row = index + 2
    const fail = message => { throw new Error(`CSV row ${row}: ${message}`) }
    if (values.length !== header.length) fail('column count does not match the header.')
    const entry = Object.fromEntries(header.map((key, i) => [key, values[i]]))
    const trade = Object.fromEntries(fields.filter(key => entry[key] != null && entry[key] !== '').map(key => [key, entry[key]]))
    trade.trade_date = normalizeDate(trade.trade_date, dateMask)
    const date = new Date(`${trade.trade_date}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trade.trade_date || '') || Number.isNaN(+date) ||
      date.toISOString().slice(0, 10) !== trade.trade_date) fail(`enter a valid date in ${dateMask} format.`)
    if (trade.trade_time) {
      trade.trade_time = normalizeTime(trade.trade_time, timeMask)
      if (!trade.trade_time) fail(`enter a valid time in ${timeMask} format.`)
    }
    trade.trade_direction = trade.trade_direction?.trim().toUpperCase()
    if (!trade.script_name?.trim() || !['BUY', 'SELL'].includes(trade.trade_direction)) fail('enter a script and BUY or SELL.')
    for (const key of ['quantity', 'actual_entry', 'actual_exit']) {
      if (!Number.isFinite(Number(trade[key])) || Number(trade[key]) <= 0) fail(`${key} must be positive.`)
    }
    for (const key of ['stop_loss', 'target_price']) {
      if (trade[key] != null && (!Number.isFinite(Number(trade[key])) || Number(trade[key]) <= 0)) fail(`${key} must be positive when provided.`)
    }
    for (const key of ['target_hit', 'stop_loss_hit', 'rules_followed']) {
      if (trade[key] != null && !['0', '1'].includes(trade[key])) fail(`${key} must be 0 or 1.`)
      trade[key] = Number(trade[key] ?? (key === 'rules_followed' ? 1 : 0))
    }
    for (const key of fields.filter(field => field.endsWith('_score'))) {
      if (trade[key] != null && !/^(?:[1-9]|10)$/.test(trade[key])) fail(`${key} must be between 1 and 10.`)
      trade[key] = Number(trade[key] ?? 5)
    }
    return { row, trade }
  })
}

export default function TradeTransfers({ isStudent, onImported }) {
  const actionsRef = useRef(null)
  const uploadDialog = useRef(null)
  const [downloadError, setDownloadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState([])
  const [dateMask, setDateMask] = useState('YYYY-MM-DD')
  const [timeMask, setTimeMask] = useState('HH:mm')
  const [source, setSource] = useState('')

  const prepare = (text, dateFormat, timeFormat) => {
    setPending([])
    setMessage('')
    if (!text) return
    try { setPending(readTrades(text, dateFormat, timeFormat)) }
    catch (error) { setMessage(error.message) }
  }

  const download = async () => {
    setBusy(true)
    setDownloadError('')
    actionsRef.current.open = false
    actionsRef.current.querySelector('summary')?.focus()
    try {
      const { data } = await getTradingLedger()
      if (!Array.isArray(data?.data)) throw new Error('Invalid trades response')
      exportToCsv(data.data, exportFields.map(key => ({ key })), 'Trading-Ledger-All-Trades', { allowEmpty: true })
    } catch { setDownloadError('Unable to download trades.') }
    finally { setBusy(false) }
  }

  const chooseFile = async event => {
    const file = event.target.files[0]
    setSource('')
    setPending([])
    setMessage('')
    if (!file) return
    try {
      if (file.size > 256 * 1024) throw new Error('The CSV must be 256 KB or smaller.')
      const text = await file.text()
      setSource(text)
      prepare(text, dateMask, timeMask)
    } catch (error) { setMessage(error.message) }
  }

  const upload = async () => {
    if (!isStudent || busy || !pending.length) return
    setBusy(true)
    setSource('')
    const failed = []
    let saved = 0
    for (const item of pending) {
      try {
        await saveTrade(item.trade)
        saved++
      } catch (error) {
        failed.push({ ...item, error: error.response?.data?.error || 'Save could not be confirmed. Check Trade History before retrying.' })
      }
    }
    setPending(failed)
    setMessage(`${saved} trades imported. ${failed.length} could not be confirmed.`)
    setBusy(false)
    if (saved) onImported()
  }

  return <>
    <details ref={actionsRef} className="trade-history-menu" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
    }} onKeyDown={event => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.querySelector('summary')?.focus()
        event.currentTarget.open = false
      }
    }}>
      <summary className="btn btn-outline-primary btn-sm">Actions <span aria-hidden="true">▾</span></summary>
      <div className="trade-history-menu-items">
        {isStudent && <button type="button" disabled={busy} aria-haspopup="dialog" onClick={() => {
          actionsRef.current.open = false
          actionsRef.current.querySelector('summary')?.focus()
          uploadDialog.current.showModal()
        }}>Upload CSV</button>}
        <button type="button" disabled={busy} onClick={download}>Download all trades</button>
      </div>
    </details>
    {downloadError && <span className="small text-danger" role="status">{downloadError}</span>}
    {isStudent && <dialog ref={uploadDialog} className="trade-dialog" aria-labelledby="trade-upload-title" onCancel={event => { if (busy) event.preventDefault() }}>
      <div className="trade-dialog-header">
        <div><h3 id="trade-upload-title">Upload trades</h3><p>Import multiple trades from a CSV file.</p></div>
        <button type="button" className="btn-close" aria-label="Close upload" disabled={busy} onClick={() => uploadDialog.current.close()} />
      </div>
      <div className="trade-dialog-body">
      <button type="button" className="btn btn-link p-0 mb-2" onClick={() => exportToCsv([], fields.map(key => ({ key })), 'Trading-Ledger-Template', { allowEmpty: true })}>Download CSV template</button>
      <p className="small">Match the formats in your CSV. Time is optional. Use BUY or SELL, positive quantity and prices, 0 or 1 for checkboxes, and 1–10 for mindset scores.</p>
      <p className="small">Gross P&amp;L is calculated automatically. Provide Stop Loss and Target to calculate Risk/Reward. You do not need either calculated column in your CSV.</p>
      <div className="row g-2 mb-2">
        <label className="col-sm-6">Date format
          <select className="form-select" value={dateMask} disabled={busy} onChange={event => {
            setDateMask(event.target.value)
            if (source) prepare(source, event.target.value, timeMask)
          }}>{dateMasks.map(mask => <option key={mask}>{mask}</option>)}</select>
        </label>
        <label className="col-sm-6">Time format
          <select className="form-select" value={timeMask} disabled={busy} onChange={event => {
            setTimeMask(event.target.value)
            if (source) prepare(source, dateMask, event.target.value)
          }}>{timeMasks.map(mask => <option key={mask}>{mask}</option>)}</select>
        </label>
      </div>
      <label className="form-label">Trading Ledger CSV
        <input type="file" accept=".csv,text/csv" className="form-control" disabled={busy} onChange={chooseFile} />
      </label>
      <div><button type="button" className="btn btn-primary btn-sm" disabled={busy || !pending.length} onClick={upload}>
        {busy ? 'Working…' : `Import ${pending.length} trades`}
      </button></div>
      {pending.some(item => item.error) && <ul className="small mt-2">{pending.filter(item => item.error).map(item =>
        <li key={item.row}>Row {item.row}: {item.error}</li>)}</ul>}
      {message && <div className="small mt-2" role="status">{message}</div>}
      </div>
    </dialog>}
  </>
}
