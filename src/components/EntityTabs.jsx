import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

const EntityTabs = ({ tabs }) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab') || (searchParams.get('progress') ? 'summary' : '')
  const initialTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : tabs[0]?.key
  const [active, setActive] = useState(initialTab)

  useEffect(() => {
    const nextTab = searchParams.get('tab') || (searchParams.get('progress') ? 'summary' : '')
    if (tabs.some((tab) => tab.key === nextTab) && nextTab !== active) setActive(nextTab)
  }, [active, searchParams, tabs])

  const selectTab = (tabKey) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('tab', tabKey)
    if (tabKey !== 'summary') {
      nextParams.delete('progress')
      nextParams.delete('progress_enrollment')
    }
    setSearchParams(nextParams, { replace: true, preventScrollReset: true })
    setActive(tabKey)
  }

  return (
    <div className="entity-tabs">
      <div className="entity-tabs-scroll">
      <ul className="nav entity-tabs-nav" role="tablist">
        {tabs.map(tab => (
          <li className="nav-item" key={tab.key} role="presentation">
            <button
              className={`nav-link ${active === tab.key ? 'active' : ''}`}
              onClick={() => selectTab(tab.key)}
              type="button"
              role="tab"
              aria-selected={active === tab.key}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>
      </div>

      <div className="tab-content entity-tab-content">
        {tabs.map(
          tab =>
            tab.key === active && (
              <div key={tab.key}>{tab.render()}</div>
            )
        )}
      </div>
    </div>
  )
}

export default EntityTabs
