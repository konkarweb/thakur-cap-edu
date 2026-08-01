import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'
import { bulkDeleteContent, getEbooksByCourse } from '../../../api/students.api'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseEbooksTab = ({ CourseID }) => {
  const navigate = useNavigate()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [deleting, setDeleting] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [filters, setFilters] = useState({})
  const [sortConfig, setSortConfig] = useState([])
  const deleteSelected = async () => {
    if (!selectedRows.length || !window.confirm(`Delete ${selectedRows.length} ebook(s) and all student ebook progress for them?`)) return
    setDeleting(true)
    try { await bulkDeleteContent('ebooks', selectedRows.map((row) => row.ebook_id)); const selected = new Set(selectedRows.map((row) => Number(row.ebook_id))); setData((rows) => rows.filter((row) => !selected.has(Number(row.ebook_id)))); setSelectedRows([]) }
    catch (error) { window.alert(error.response?.data?.error || 'Unable to delete selected ebooks.') }
    finally { setDeleting(false) }
  }

  const columns = [
    {
      key: 'ebook_id',
      label: 'Ebook ID',
      onClick: (row) =>
        navigate(`/dashboard/courses/${CourseID}/ebooks/${row.ebook_id}`),
    },
    {key: 'CourseID', label: 'Course ID'},
    { key: 'book_name', label: 'Book Name' },
    { key: 'video_platform', label: 'Platform' },
    { key: 'duration_seconds', label: 'Duration (sec)' },
    { key: 'ebook_order', label: 'Order' },
    {
      key: 'is_active',
      label: 'Active',
      filterType: 'select',
      options: [{ label: 'Yes', value: '1' }, { label: 'No', value: '0' }],
      render: (val) => (val == 1 ? 'Yes' : 'No'),
    },
  ]

  useEffect(() => {
    const fetchEbooks = async () => {
      setLoading(true)
      try {
        const res = await getEbooksByCourse(CourseID)

        const rows = res.data?.data
          ? Array.isArray(res.data.data)
            ? res.data.data
            : [res.data.data]
          : []

        setData(rows)
      } catch (err) {
        console.error('Failed to fetch ebooks', err)
      } finally {
        setLoading(false)
      }
    }

    if (CourseID) fetchEbooks()
  }, [CourseID])

  const [showImport, setShowImport] =
      useState(false)
  const processedData = processTableData(data, columns, { search: searchTerm, filters, sortConfig })

  return (
    <>
      <TableToolbar
        title="Ebooks"
        count={processedData.length}
        selectedCount={selectedRows.length}
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search ebooks..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
          { label: deleting ? 'Deleting...' : 'Delete selected', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || deleting, onClick: deleteSelected },
          {
            label: 'Add Ebook',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () =>
              navigate(`/dashboard/courses/${CourseID}/ebooks/new`),
          },
          {
                                label: 'Import',
                                icon: '⬆️',
                                className: 'btn btn-warning btn-sm',
                                onClick: () =>
                                setShowImport(true),
                              },
                            // 🔥 BULK ACTION
                              {
                                label: 'Export',
                                icon: '⬇️',
                                className: 'btn btn-success btn-sm',
                                onClick: () =>
                                exportToCsv(
                                processedData,
                                columns,
                                'Ebooks'
                                 ),
                              },
        ]}
      />

      <DataTable
        columns={columns}
        data={processedData}
        loading={loading}
        selectable={true}
        selectedRows={selectedRows}
        setSelectedRows={setSelectedRows}
      />
      <TableSettingsModal show={showSettings} onClose={() => setShowSettings(false)} columns={columns} filters={filters} setFilters={setFilters} sortConfig={sortConfig} setSortConfig={setSortConfig} />

      <ImportCsvModal
        show={showImport}
        onClose={() =>
          setShowImport(false)
        }
        uploadApi={(file) =>
          importCsv(
            'course_ebooks',
            'ebook_id',
            file,
      
          )
        }
        onSuccess={() =>
          fetchCourses(filters)
        }
      />
    </>
  )
}

export default CourseEbooksTab
