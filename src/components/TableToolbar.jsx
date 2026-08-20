import React, { useRef } from 'react'

const TableToolbar = ({
  title,
  count,
  selectedCount = 0,
  actions = [],
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  extraControls = null,
  filterCount = 0,
  onFilterClick,
}) => {
  const actionMenuRef = useRef(null)
  const mobileActionMenuRef = useRef(null)
  const runAction = (action) => {
    actionMenuRef.current?.removeAttribute('open')
    mobileActionMenuRef.current?.removeAttribute('open')
    action.onClick?.()
  }

  const renderAction = (action, index, compact = false) => (
    <button
      type="button"
      key={index}
      className={compact ? `table-action-menu-item ${action.className || ''}` : (action.className || 'btn btn-light btn-sm')}
      onClick={() => compact ? runAction(action) : action.onClick?.()}
      disabled={action.disabled}
      title={action.tooltip}
    >
      {action.icon && <span className="me-1">{action.icon}</span>}
      <span>{action.label || action.tooltip || 'Action'}</span>
    </button>
  )
  const primaryActions = actions.slice(0, 2)
  const additionalActions = actions.slice(2)

  return (
  <div className="table-toolbar-sticky modern-table-toolbar">
    <div className="table-toolbar-heading">
      <div>
        <h6 className="table-toolbar-title">{title}</h6>
        <div className="table-toolbar-meta">
          <span>{count} record{count === 1 ? '' : 's'}</span>
          {selectedCount > 0 && (
            <span className="selected-count">{selectedCount} selected</span>
          )}
        </div>
      </div>
    </div>

    <div className="table-toolbar-controls">
      {onSearchChange && (
        <div className="table-search-box">
          <span className="table-search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
          {searchValue && (
            <button
              type="button"
              className="table-search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
      )}

      {extraControls && <div className="table-toolbar-extra">{extraControls}</div>}

      {onFilterClick && (
        <button type="button" className="btn table-filter-button" onClick={onFilterClick}>
          <span aria-hidden="true">☷</span>
          Filters
          {filterCount > 0 && <span className="filter-count">{filterCount}</span>}
        </button>
      )}

      <div className="table-toolbar-actions">
        {primaryActions.map((action, index) => renderAction(action, index))}
      </div>
      {additionalActions.length > 0 && <details className="table-actions-menu table-actions-overflow" ref={actionMenuRef}>
        <summary aria-label="More actions" title="More actions"><span aria-hidden="true">•••</span></summary>
        <div className="table-actions-menu-panel">{additionalActions.map((action, index) => renderAction(action, index, true))}</div>
      </details>}
      {actions.length > 0 && <details className="table-actions-menu table-actions-mobile" ref={mobileActionMenuRef}>
        <summary aria-label="Actions" title="Actions"><span aria-hidden="true">•••</span></summary>
        <div className="table-actions-menu-panel">{actions.map((action, index) => renderAction(action, index, true))}</div>
      </details>}
    </div>
  </div>
)
}

export default TableToolbar
