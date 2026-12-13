import { useHideFees, setHideFees } from '../../utils/feeVisibility'
import React, { useEffect, useState } from 'react'
import Breadcrumbs from '../../components/Breadcrumbs'
import { getDropdownOptions, saveDropdownOptions } from '../../api/settings.api'
import { defaultLecturePlatforms, defaultTradingEmotions, defaultTradingFeelings, defaultTradingSetups } from '../../config/tradingOptions'
import './dropdown-settings.css'

const definitions = [
  { group: 'trading_setup', title: 'Trading setups', description: 'Suggestions shown when recording a trade.', fallback: defaultTradingSetups },
  { group: 'trading_feeling', title: 'Trading feelings', description: 'How the student generally feels while recording a trade.', fallback: defaultTradingFeelings },
  { group: 'trading_emotion', title: 'Trading emotions', description: 'Primary emotion experienced during trade execution.', fallback: defaultTradingEmotions },
  { group: 'lecture_platform', title: 'Lecture platforms', description: 'Platforms available while creating or updating a lecture.', fallback: defaultLecturePlatforms },
]

const DropdownSettingsPage = () => {
  const hideFees = useHideFees()
  const [groups, setGroups] = useState({})
  const [drafts, setDrafts] = useState({})
  const [newValues, setNewValues] = useState({})
  const [saving, setSaving] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    getDropdownOptions().then(({ data }) => {
      const values = data?.data || {}
      const initial = Object.fromEntries(definitions.map((item) => [item.group, values[item.group]?.length ? values[item.group] : item.fallback]))
      setGroups(initial); setDrafts(initial)
    }).catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load dropdown settings.'))
  }, [])

  const add = (group) => {
    const value = (newValues[group] || '').trim()
    if (!value) return
    if ((drafts[group] || []).some((item) => item.toLowerCase() === value.toLowerCase())) { setError('This value already exists.'); return }
    setDrafts((current) => ({ ...current, [group]: [...(current[group] || []), value] }))
    setNewValues((current) => ({ ...current, [group]: '' })); setError('')
  }
  const remove = (group, index) => setDrafts((current) => ({ ...current, [group]: current[group].filter((_, itemIndex) => itemIndex !== index) }))
  const move = (group, index, direction) => {
    const target = index + direction
    if (target < 0 || target >= drafts[group].length) return
    const options = [...drafts[group]]; [options[index], options[target]] = [options[target], options[index]]
    setDrafts((current) => ({ ...current, [group]: options }))
  }
  const save = async (group) => {
    setSaving(group); setError(''); setMessage('')
    try { const { data } = await saveDropdownOptions(group, drafts[group]); setGroups((current) => ({ ...current, [group]: data.data })); setDrafts((current) => ({ ...current, [group]: data.data })); setMessage('Dropdown values saved successfully.') }
    catch (requestError) { setError(requestError.response?.data?.error || 'Unable to save dropdown values.') }
    finally { setSaving('') }
  }

  return <div className="dropdown-settings-page"><Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Dropdown settings', active: true }]} />
    <header className="settings-hero"><div><span>Administration</span><h1>Dropdown configuration</h1><p>Manage reusable values displayed across student and admin forms.</p></div></header>
    <section className="dropdown-settings-card p-3">
      <h2>Screen sharing</h2>
      <div className="form-check form-switch mt-2">
        <input id="hide-fees" className="form-check-input" type="checkbox" role="switch" checked={hideFees} onChange={event => setHideFees(event.target.checked)} />
        <label className="form-check-label" htmlFor="hide-fees">Hide fee amounts</label>
      </div>
      <p className="mt-2 mb-0">Hide fees on dashboards, course summaries, and registration screens in this browser.</p>
    </section>
    {error && <div className="alert alert-danger">{error}</div>}{message && <div className="alert alert-success">{message}</div>}
    <div className="dropdown-settings-grid">{definitions.map((definition) => <section className="dropdown-settings-card" key={definition.group}><header><div><span>Managed list</span><h2>{definition.title}</h2><p>{definition.description}</p></div><b>{drafts[definition.group]?.length || 0} values</b></header>
      <div className="dropdown-value-list">{(drafts[definition.group] || []).map((value, index) => <div key={`${value}-${index}`}><span className="dropdown-order">{index + 1}</span><input value={value} onChange={(event) => setDrafts((current) => ({ ...current, [definition.group]: current[definition.group].map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} /><div><button type="button" disabled={index === 0} onClick={() => move(definition.group, index, -1)} aria-label="Move up">↑</button><button type="button" disabled={index === drafts[definition.group].length - 1} onClick={() => move(definition.group, index, 1)} aria-label="Move down">↓</button><button type="button" className="is-remove" disabled={drafts[definition.group].length === 1} onClick={() => remove(definition.group, index)} aria-label="Remove">×</button></div></div>)}</div>
      <div className="dropdown-add-row"><input placeholder="Add another value" value={newValues[definition.group] || ''} onChange={(event) => setNewValues((current) => ({ ...current, [definition.group]: event.target.value }))} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(definition.group) } }} /><button type="button" onClick={() => add(definition.group)}>Add</button></div>
      <footer><button type="button" className="btn btn-outline-secondary" onClick={() => setDrafts((current) => ({ ...current, [definition.group]: groups[definition.group] || definition.fallback }))}>Discard</button><button type="button" className="btn btn-primary" disabled={saving === definition.group} onClick={() => save(definition.group)}>{saving === definition.group ? 'Saving...' : 'Save values'}</button></footer>
    </section>)}</div>
  </div>
}

export default DropdownSettingsPage
