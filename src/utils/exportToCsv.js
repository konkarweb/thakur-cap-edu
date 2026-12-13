export const exportToCsv = (
  data = [],
  columns = [],
  fileName = 'Export',
  { allowEmpty = false } = {}
) => {

  if (!data.length && !allowEmpty) {
    alert('No data available')
    return
  }

  const headers = columns.map(col => col.key)

  const rows = data.map(row =>
    columns.map(col => {

      const value = row[col.key]

      if (value === null || value === undefined) {
        return ''
      }

      const text = String(value)
      const safeText = /^[\s\uFEFF]*[=+\-@]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)
        ? `'${text}`
        : text
      return `"${safeText.replace(/"/g, '""')}"`
    })
  )

  const csvContent = [
    headers.join(','),
    ...rows.map(r => r.join(','))
  ].join('\n')

  const blob = new Blob(
    [csvContent],
    {
      type: 'text/csv;charset=utf-8;'
    }
  )

  const url = window.URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = `${fileName}.csv`

  document.body.appendChild(link)

  link.click()

  document.body.removeChild(link)

  window.URL.revokeObjectURL(url)
}
