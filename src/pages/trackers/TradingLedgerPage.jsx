import React, { useEffect, useMemo, useRef, useState } from 'react'
import Breadcrumbs from '../../components/Breadcrumbs'
import StudentPicker from '../../components/trackers/StudentPicker'
import TradingAnalytics from '../../components/trackers/TradingAnalytics'
import ShareTradingInsights from '../../components/trackers/ShareTradingInsights'
import { deleteTrade, getTradingLedger, saveTrade } from '../../api/tracker.api'
import { getDropdownOptions } from '../../api/settings.api'
import { defaultTradingEmotions, defaultTradingFeelings, defaultTradingSetups } from '../../config/tradingOptions'
import TradeHistory from './TradeHistory'
import TradeTransfers from './TradeTransfers'

const blankTrade = { trade_date: new Date().toISOString().slice(0, 10), trade_time: '', quantity: '', script_name: '', setup_name: '', trade_direction: 'BUY', planned_entry: '', stop_loss: '', target_price: '', trade_logic: '', risk_reward: '', position_size: '', actual_entry: '', actual_exit: '', gross_pnl: '', timing_status: 'ON_TIME', target_hit: false, stop_loss_hit: false, exit_type: '', pnl: '', rules_followed: true, rule_break: '', feeling: '', emotion: '', calm_score: 5, greedy_score: 5, fearful_score: 5, overconfident_score: 5, notes: '' }
const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(value) || 0)
const ledgerTabs = [['history', 'Trading History'], ['performance', 'Trading Performance']]
const fetchTradingStudents = () => getTradingLedger({ view: 'students' }).then(response => {
  if ('summary' in (response.data || {})) throw new Error('Trading student list is not available')
  return response
})

const TradingLedgerPage = () => {
  const auth = JSON.parse(localStorage.getItem('auth') || '{}')
  const isStudent = auth.role === 'STUDENT'
  const [studentId, setStudentId] = useState('')
  const [activeTab, setActiveTab] = useState('history')
  const [filters, setFilters] = useState({ date_from: '', date_to: '', search: '' })
  const [payload, setPayload] = useState({ data: [], summary: {}, weekly: [], scripts: [] })
  const [loadedFilterKey, setLoadedFilterKey] = useState(null)
  const [form, setForm] = useState(blankTrade)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [journalOptions, setJournalOptions] = useState({ feelings: defaultTradingFeelings, setups: defaultTradingSetups, emotions: defaultTradingEmotions })
  const formRef = useRef(null)
  const loadSequence = useRef(0)
  const filterKey = JSON.stringify([studentId, filters.date_from, filters.date_to, filters.search])

  const applyPeriod = (period) => {
    if (period === 'overall') { setFilters((current) => ({ ...current, date_from: '', date_to: '' })); return }
    const today = new Date()
    const from = new Date(today)
    if (period === 'week') from.setDate(today.getDate() - ((today.getDay() + 6) % 7))
    if (period === 'month') from.setDate(1)
    if (period === 'quarter') { from.setMonth(Math.floor(today.getMonth() / 3) * 3, 1) }
    const localDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    setFilters((current) => ({ ...current, date_from: localDate(from), date_to: localDate(today) }))
  }

  const load = () => {
    const requestId = ++loadSequence.current
    setLoading(true)
    getTradingLedger({ ...filters, student_id: studentId }).then(response => {
      if (requestId !== loadSequence.current) return
      setPayload(response.data || {})
      setLoadedFilterKey(filterKey)
    }).catch(requestError => {
      if (requestId !== loadSequence.current) return
      setLoadedFilterKey(null)
      setError(requestError.response?.data?.error || 'Unable to load trading ledger.')
    }).finally(() => { if (requestId === loadSequence.current) setLoading(false) })
  }
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer) }, [studentId, filters.date_from, filters.date_to, filters.search])
  useEffect(() => { getDropdownOptions().then(({ data }) => setJournalOptions({ feelings: data?.data?.trading_feeling?.length ? data.data.trading_feeling : defaultTradingFeelings, setups: data?.data?.trading_setup?.length ? data.data.trading_setup : defaultTradingSetups, emotions: data?.data?.trading_emotion?.length ? data.data.trading_emotion : defaultTradingEmotions })).catch(() => {}) }, [])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const tradeCalculation = useMemo(() => {
    const entry = Number(form.actual_entry) || 0
    const exit = Number(form.actual_exit) || 0
    const quantity = Number(form.quantity) || 0
    const priceDifference = form.trade_direction === 'SELL' ? entry - exit : exit - entry
    const gross = entry && exit && quantity ? priceDifference * quantity : 0
    return { gross }
  }, [form.actual_entry, form.actual_exit, form.quantity, form.trade_direction])
  const side = form.trade_direction === 'SELL' ? -1 : 1
  const risk = (Number(form.actual_entry) - Number(form.stop_loss)) * side
  const reward = (Number(form.target_price) - Number(form.actual_entry)) * side
  const riskReward = [form.actual_entry, form.stop_loss, form.target_price].every(value => Number(value) > 0) && risk > 0 && reward > 0
    ? `1:${(reward / risk).toFixed(2)}` : ''
  const submit = async (event) => { event.preventDefault(); setError(''); try { setSaving(true); await saveTrade({ ...form, stop_loss: form.stop_loss || null, target_price: form.target_price || null, risk_reward: riskReward || null, gross_pnl: tradeCalculation.gross.toFixed(2), pnl: tradeCalculation.gross.toFixed(2) }); setForm(blankTrade); setShowForm(false); load() } catch (requestError) { setError(requestError.response?.data?.error || 'Unable to save trade.') } finally { setSaving(false) } }
  const edit = (trade) => {
    setForm({ ...trade, trade_direction: trade.trade_direction === 'SELL' ? 'SELL' : 'BUY', target_hit: Number(trade.target_hit) === 1, stop_loss_hit: Number(trade.stop_loss_hit) === 1, rules_followed: Number(trade.rules_followed) === 1 })
    setShowForm(true)
  }
  useEffect(() => {
    if (!showForm || !formRef.current) return
    formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [showForm, form.trade_id])
  const remove = async (id) => { if (!window.confirm('Delete this trade permanently?')) return; await deleteTrade(id); load() }
  const summary = payload.summary || {}

  return <div className="tracker-page">
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Trading Ledger', active: true }]} />
    <header className="tracker-page-hero trading-hero"><div><span className="tracker-eyebrow">Performance discipline</span><h1>Trading Ledger</h1><p>Record your trades and review how execution and mindset relate to your results.</p></div>{isStudent && <button className="btn btn-light" onClick={() => { setForm(blankTrade); setShowForm(!showForm) }}>{showForm ? 'Close entry' : '+ Record trade'}</button>}</header>
    <section className="tracker-period-tools"><div><button type="button" onClick={() => applyPeriod('week')}>This week</button><button type="button" onClick={() => applyPeriod('month')}>This month</button><button type="button" onClick={() => applyPeriod('quarter')}>This quarter</button><button type="button" onClick={() => applyPeriod('overall')}>Overall</button></div><span>{filters.date_from ? `${filters.date_from} to ${filters.date_to || 'today'}` : 'All recorded trades'}</span></section>
    <section className="tracker-filter-bar">{!isStudent && <StudentPicker value={studentId} onChange={setStudentId} allowAll allLabel="All students with trades" fetchStudents={fetchTradingStudents} />}<label className="tracker-filter-field"><span>From</span><input type="date" className="form-control" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} /></label><label className="tracker-filter-field"><span>To</span><input type="date" className="form-control" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} /></label><label className="tracker-filter-field tracker-search-field"><span>Search</span><input className="form-control" placeholder="Script, setup or logic..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></label></section>
    {error && <div className="alert alert-danger">{error}</div>}
    {showForm && isStudent && <form ref={formRef} className="trade-entry-panel" onSubmit={submit}><div className="tracker-section-title"><div><span className="tracker-eyebrow">Trade journal</span><h2>{form.trade_id ? 'Edit trade' : 'Record a new trade'}</h2></div><span>Fields marked * are required</span></div>
      <div className="tracker-form-grid">
        <label><span>Date *</span><input type="date" className="form-control" required value={form.trade_date} onChange={(e) => update('trade_date', e.target.value)} /></label>
        <label><span>Time</span><input type="time" className="form-control" value={form.trade_time || ''} onChange={(e) => update('trade_time', e.target.value)} /></label>
        <label><span>Script *</span><input className="form-control" required value={form.script_name} onChange={(e) => update('script_name', e.target.value)} /></label>
        <label><span>Setup</span><input className="form-control" list="trade-setup-options" value={form.setup_name || ''} onChange={(e) => update('setup_name', e.target.value)} /><datalist id="trade-setup-options">{journalOptions.setups.map(setup => <option key={setup} value={setup} />)}</datalist></label>
        <label><span>Direction</span><select className="form-select" value={form.trade_direction || 'BUY'} onChange={(e) => update('trade_direction', e.target.value)}><option value="BUY">Buy / Long</option><option value="SELL">Sell / Short</option></select></label>
        <label><span>Quantity *</span><input type="number" required min="0" step="any" className="form-control" value={form.quantity || ''} onChange={(e) => update('quantity', e.target.value)} /></label>
        <label><span>Entry *</span><input type="number" required min="0" step="any" className="form-control" value={form.actual_entry || ''} onChange={(e) => update('actual_entry', e.target.value)} /></label>
        <label><span>Exit *</span><input type="number" required min="0" step="any" className="form-control" value={form.actual_exit || ''} onChange={(e) => update('actual_exit', e.target.value)} /></label>
        <label><span>Stop Loss</span><input type="number" min="0" step="any" className="form-control" value={form.stop_loss ?? ''} onChange={(e) => update('stop_loss', e.target.value)} /></label>
        <label><span>Target</span><input type="number" min="0" step="any" className="form-control" value={form.target_price ?? ''} onChange={(e) => update('target_price', e.target.value)} /></label>
        <label><span>Risk / Reward</span><input className="form-control" readOnly value={riskReward} placeholder="Calculated from entry, stop and target" />{Number(form.stop_loss) > 0 && Number(form.target_price) > 0 && !riskReward && <small>For a buy, put the stop below entry and target above it. Reverse this for a sell.</small>}</label>
        <div className="trade-form-checks d-flex flex-wrap gap-3" style={{ gridColumn: '1 / -1' }}>
          <label className="tracker-check p-0"><input type="checkbox" checked={form.target_hit} onChange={(e) => update('target_hit', e.target.checked)} />Target hit</label>
          <label className="tracker-check p-0"><input type="checkbox" checked={form.stop_loss_hit} onChange={(e) => update('stop_loss_hit', e.target.checked)} />Stop loss hit</label>
          <label className="tracker-check p-0"><input type="checkbox" checked={form.rules_followed} onChange={(e) => update('rules_followed', e.target.checked)} />Rules followed</label>
        </div>
      </div>
      <div className="trade-calculation-summary">
        <article><span>Gross P&amp;L</span><strong>{money(tradeCalculation.gross)}</strong></article>
      </div>
      <div className="trade-form-section"><h3>Mindset</h3><div className="tracker-form-grid"><label><span>Feeling</span><select className="form-select" value={form.feeling || ''} onChange={(e) => update('feeling', e.target.value)}><option value="">Select feeling</option>{journalOptions.feelings.map((feeling) => <option key={feeling} value={feeling}>{feeling}</option>)}</select></label><label><span>Primary emotion</span><select className="form-select" value={form.emotion || ''} onChange={(e) => update('emotion', e.target.value)}><option value="">Select emotion</option>{journalOptions.emotions.map((emotion) => <option key={emotion} value={emotion}>{emotion}</option>)}</select></label>{[['calm_score','Calm'],['greedy_score','Greedy'],['fearful_score','Fearful'],['overconfident_score','Overconfident']].map(([key,label]) => <label key={key}><span>{label} (1–10)</span><select className="form-select" value={form[key] || 5} onChange={(e) => update(key, e.target.value)}>{Array.from({ length: 10 }, (_, i) => i + 1).map(score => <option key={score}>{score}</option>)}</select></label>)}<label className="span-2"><span>Logic</span><textarea className="form-control" value={form.trade_logic || ''} onChange={(e) => update('trade_logic', e.target.value)} /></label><label className="span-2"><span>Notes</span><textarea className="form-control" value={form.notes || ''} onChange={(e) => update('notes', e.target.value)} /></label></div></div><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save trade'}</button>
    </form>}
    <div className="nav nav-tabs" role="tablist" aria-label="Trading ledger views">
      {ledgerTabs.map(([key, label], index) => <button key={key} type="button" role="tab" id={`ledger-tab-${key}`}
        className={`nav-link${activeTab === key ? ' active' : ''}`} aria-selected={activeTab === key}
        aria-controls={`ledger-panel-${key}`} tabIndex={activeTab === key ? 0 : -1}
        onClick={() => setActiveTab(key)} onKeyDown={(event) => {
          const nextIndex = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key]
          if (typeof nextIndex !== 'number') return
          event.preventDefault()
          const next = ledgerTabs[nextIndex][0]
          setActiveTab(next)
          document.getElementById(`ledger-tab-${next}`)?.focus()
        }}>{label}</button>)}
    </div>
    <div id="ledger-panel-history" role="tabpanel" aria-labelledby="ledger-tab-history" hidden={activeTab !== 'history'} tabIndex={0} style={{ minWidth: 0 }}>
      <TradeHistory trades={payload.data || []} loading={loading} isStudent={isStudent} userId={auth.user_id} money={money} edit={edit} remove={remove}
        transfers={<TradeTransfers isStudent={isStudent} onImported={load} />} />
    </div>
    <div id="ledger-panel-performance" role="tabpanel" aria-labelledby="ledger-tab-performance" hidden={activeTab !== 'performance'} tabIndex={0} style={{ minWidth: 0 }}>
      {activeTab === 'performance' && (loading ? <div className="data-table-state" role="status">Loading trading performance…</div> : <div className="d-grid gap-3">
        <section className="tracker-kpi-grid">{[['Total trades',summary.total_trades||0],['Win rate',`${summary.win_rate||0}%`],['Total Gross P&L',money(summary.total_pnl)],['Average trade',money(summary.average_pnl)],['Rules followed',`${summary.rules_followed||0}/${summary.total_trades||0}`],['Average calm',`${summary.average_calm||0}/10`]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
        <TradingAnalytics trades={payload.data || []} shareAction={loadedFilterKey === filterKey ? <ShareTradingInsights
          trades={payload.data || []} from={filters.date_from} to={filters.date_to}
          mode={isStudent ? 'self' : studentId ? 'coach' : 'cohort'} /> : null} />
      </div>)}
    </div>
  </div>
}
export default TradingLedgerPage
