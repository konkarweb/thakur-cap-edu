export const processTableData = (rows = [], columns = [], { search = '', filters = {}, sortConfig = [] } = {}) => {
  const query = search.trim().toLowerCase()
  const columnMap = Object.fromEntries(columns.map((column) => [column.key, column]))
  const sorts = Array.isArray(sortConfig) ? sortConfig : (sortConfig?.key ? [sortConfig] : [])
  return [...rows].filter((row) => {
    if (query && !columns.some((column) => String(row[column.key] ?? '').toLowerCase().includes(query))) return false
    return Object.entries(filters).every(([key, raw]) => {
      if (raw === '' || raw == null) return true
      const actual = String(row[key] ?? '').trim().toLowerCase()
      const expected = String(raw).trim().toLowerCase()
      return columnMap[key]?.filterType === 'select' ? actual === expected : actual.includes(expected)
    })
  }).sort((a, b) => {
    for (const sort of sorts) {
      if (!sort?.key) continue
      const left = a[sort.key] ?? ''
      const right = b[sort.key] ?? ''
      const result = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' })
      if (result) return sort.direction === 'desc' ? -result : result
    }
    return 0
  })
}
