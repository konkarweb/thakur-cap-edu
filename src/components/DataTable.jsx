import React, { useState } from 'react'
import TableActionHandler from './TableActionHandler'

const DataTable = ({
  columns = [],
  data = [],
  loading = false,
  actions = [],
  selectable = false,
  selectedRows = [],
  setSelectedRows = () => {},
}) => {
  const [sort, setSort] = useState({ key: '', direction: 'asc' })

  const sortableColumns = columns.filter((column) => column.sortable !== false)
  const sortedData = sort.key
    ? [...data].sort((first, second) => {
        const column = sortableColumns.find((item) => item.key === sort.key)
        if (!column) return 0
        const resolveValue = (row) => column.sortValue ? column.sortValue(row) : row[column.key]
        const firstValue = resolveValue(first)
        const secondValue = resolveValue(second)
        if (firstValue === secondValue) return 0
        if (firstValue === null || firstValue === undefined || firstValue === '') return 1
        if (secondValue === null || secondValue === undefined || secondValue === '') return -1

        const firstText = String(firstValue).trim()
        const secondText = String(secondValue).trim()
        const numericPattern = /^-?\d+(\.\d+)?$/
        let comparison
        if (numericPattern.test(firstText) && numericPattern.test(secondText)) {
          comparison = Number(firstText) - Number(secondText)
        } else if (/^\d{4}-\d{2}-\d{2}/.test(firstText) && /^\d{4}-\d{2}-\d{2}/.test(secondText)) {
          comparison = new Date(firstText).getTime() - new Date(secondText).getTime()
        } else {
          comparison = firstText.localeCompare(secondText, undefined, { numeric: true, sensitivity: 'base' })
        }
        return sort.direction === 'asc' ? comparison : -comparison
      })
    : data

  const changeSort = (column) => {
    if (column.sortable === false) return
    setSort((current) => ({
      key: column.key,
      direction: current.key === column.key && current.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  if (loading) return (
    <div className="data-table-state">
      <span className="spinner-border spinner-border-sm" aria-hidden="true" />
      <span>Loading records...</span>
    </div>
  )

  if (!data.length) {
    return (
      <div className="data-table-state data-table-empty">
        <span className="data-table-empty-icon" aria-hidden="true">⌕</span>
        <strong>No records found</strong>
        <span>Try adjusting your search or filters.</span>
      </div>
    )
  }

  // ================= ROW SELECT =================

  const toggleRow = (row) => {
    const exists = selectedRows.includes(row)

    if (exists) {
      setSelectedRows(prev => prev.filter(r => r !== row))
    } else {
      setSelectedRows(prev => [...prev, row])
    }
  }

  const toggleAll = () => {
    if (selectedRows.length === data.length) {
      setSelectedRows([])
    } else {
      setSelectedRows(data)
    }
  }

  const hasRowActions = actions.some(a => a.type === 'row')

  return (
    <div className="data-table-scroll">
      <table className="table table-hover data-table">

        {/* ================= HEADER ================= */}

        <thead className="table-light">
          <tr>

            {selectable && (
              <th
                className="sticky-checkbox"
                style={{ width: '40px' }}
              >
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={
                    selectedRows.length === data.length &&
                    data.length > 0
                  }
                  onChange={toggleAll}
                />
              </th>
            )}

            {columns.map((col, index) => (
              <th
                key={col.key}
                className={
                  index === 0
                    ? selectable
                      ? 'sticky-first-col'
                      : 'sticky-first-col-no-checkbox'
                    : ''
                }
              >
                {col.sortable === false ? col.label : (
                  <button type="button" className={`data-table-sort${sort.key === col.key ? ' is-active' : ''}`} onClick={() => changeSort(col)}>
                    <span>{col.label}</span>
                    <small aria-hidden="true">{sort.key === col.key ? (sort.direction === 'asc' ? '↑' : '↓') : '↕'}</small>
                  </button>
                )}
              </th>
            ))}

            {hasRowActions && (
              <th>
                Actions
              </th>
            )}

          </tr>
        </thead>

        {/* ================= BODY ================= */}

        <tbody>

          {sortedData.map((row, rowIndex) => (
            <tr key={row.RegID ?? row.monitor_id ?? row.user_id ?? row.id ?? rowIndex} className={selectedRows.includes(row) ? 'is-selected' : ''}>

              {selectable && (
                <td className="sticky-checkbox">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={selectedRows.includes(row)}
                    onChange={() => toggleRow(row)}
                  />
                </td>
              )}

              {columns.map((col, index) => {

                const value = row[col.key]

                const stickyClass =
                  index === 0
                    ? selectable
                      ? 'sticky-first-col'
                      : 'sticky-first-col-no-checkbox'
                    : ''

                const clickableClass =
                  col.onClick
                    ? 'text-primary fw-semibold'
                    : ''

                return (
                  <td
                    key={col.key}
                    className={`${stickyClass} ${clickableClass}`}
                    onClick={() =>
                      col.onClick && col.onClick(row)
                    }
                    style={{
                      cursor: col.onClick
                        ? 'pointer'
                        : 'default',
                    }}
                  >
                    {col.render
                      ? col.render(value, row)
                      : value ?? '-'}
                  </td>
                )
              })}

              {hasRowActions && (
                <td>
                  {actions
                    .filter(a => a.type === 'row')
                    .map((action, idx) => (
                      <button
                        key={idx}
                        className={
                          action.className ||
                          'btn btn-sm btn-primary me-2'
                        }
                        onClick={() =>
                          TableActionHandler(action, row)
                        }
                      >
                        {action.icon && (
                          <span className="me-1">
                            {action.icon}
                          </span>
                        )}

                        {action.label}
                      </button>
                    ))}
                </td>
              )}

            </tr>
          ))}

        </tbody>

      </table>
    </div>
  )
}

export default DataTable
