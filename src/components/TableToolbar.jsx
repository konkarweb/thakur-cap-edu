import React from 'react'

const TableToolbar = ({
  title,
  count,
  selectedCount = 0,
  actions = [],
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filterCount = 0,
  onFilterClick,
}) => (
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

      {onFilterClick && (
        <button type="button" className="btn table-filter-button" onClick={onFilterClick}>
          <span aria-hidden="true">☷</span>
          Filters
          {filterCount > 0 && <span className="filter-count">{filterCount}</span>}
        </button>
      )}

      <div className="table-toolbar-actions">
        {actions.map((action, index) => (
          <button
            type="button"
            key={index}
            className={action.className || 'btn btn-light btn-sm'}
            onClick={action.onClick}
            disabled={action.disabled}
            title={action.tooltip}
          >
            {action.icon && <span className="me-1">{action.icon}</span>}
            {action.label}
          </button>
        ))}
      </div>
    </div>
  </div>
)

export default TableToolbar
