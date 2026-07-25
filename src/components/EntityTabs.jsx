import React, { useState } from 'react'

const EntityTabs = ({ tabs }) => {
  const [active, setActive] = useState(tabs[0]?.key)

  return (
    <div className="entity-tabs">
      <div className="entity-tabs-scroll">
      <ul className="nav entity-tabs-nav" role="tablist">
        {tabs.map(tab => (
          <li className="nav-item" key={tab.key} role="presentation">
            <button
              className={`nav-link ${active === tab.key ? 'active' : ''}`}
              onClick={() => setActive(tab.key)}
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
