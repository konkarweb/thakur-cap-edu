import React, { useEffect, useState } from 'react'

const TableSettingsModal = ({
  show,
  onClose,
  columns,
  filters,
  setFilters,
  sortConfig,
  setSortConfig,
}) => {
  const [localFilters, setLocalFilters] = useState(filters)
  const [localSort, setLocalSort] = useState(sortConfig)

  useEffect(() => {
    setLocalFilters(filters)
    setLocalSort(sortConfig)
  }, [filters, sortConfig, show])

  if (!show) return null

  const activeCount = Object.values(localFilters).filter(Boolean).length

  const applySettings = () => {
    setFilters(localFilters)
    setSortConfig(localSort)
    onClose()
  }

  const resetSettings = () => {
    setLocalFilters(Object.fromEntries(columns.map((column) => [column.key, ''])))
    setLocalSort({ key: '', direction: 'asc' })
  }

  return (
    <div className="modal d-block modern-table-modal" role="dialog" aria-modal="true">
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <div>
              <h5 className="modal-title">Filter and sort</h5>
              <p className="modal-subtitle">Narrow the table using one or more fields.</p>
            </div>
            <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />
          </div>

          <div className="modal-body">
            <div className="filter-section-heading">
              <span>Field filters</span>
              {activeCount > 0 && <span className="filter-count">{activeCount} active</span>}
            </div>

            <div className="table-filter-grid">
              {columns.map((column) => (
                <label className="table-filter-field" key={column.key}>
                  <span>{column.label}</span>
                  <input
                    type="search"
                    className="form-control"
                    value={localFilters[column.key] || ''}
                    placeholder={`Filter by ${column.label.toLowerCase()}`}
                    onChange={(event) => setLocalFilters((current) => ({
                      ...current,
                      [column.key]: event.target.value,
                    }))}
                  />
                </label>
              ))}
            </div>

            <div className="table-sort-panel">
              <div className="filter-section-heading">Sort records</div>
              <div className="row g-3">
                <label className="col-md-7 table-filter-field">
                  <span>Sort field</span>
                  <select
                    className="form-select"
                    value={localSort.key}
                    onChange={(event) => setLocalSort((current) => ({ ...current, key: event.target.value }))}
                  >
                    <option value="">Default order</option>
                    {columns.map((column) => (
                      <option key={column.key} value={column.key}>{column.label}</option>
                    ))}
                  </select>
                </label>

                <label className="col-md-5 table-filter-field">
                  <span>Direction</span>
                  <select
                    className="form-select"
                    value={localSort.direction}
                    onChange={(event) => setLocalSort((current) => ({ ...current, direction: event.target.value }))}
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-link text-secondary me-auto" onClick={resetSettings}>
              Reset all
            </button>
            <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary px-4" onClick={applySettings}>
              Apply filters
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TableSettingsModal
