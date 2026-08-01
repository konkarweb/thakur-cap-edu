import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'
import { bulkDeleteContent, getAssignmentsByChapter } from '../../../api/students.api'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseAssignmentsTab = ({ chapter_id, CourseID }) => {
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
    if (!selectedRows.length || !window.confirm(`Delete ${selectedRows.length} assignment(s), including all submissions and review messages?`)) return
    setDeleting(true)
    try { await bulkDeleteContent('assignments', selectedRows.map((row) => row.assignment_id)); const selected = new Set(selectedRows.map((row) => Number(row.assignment_id))); setData((rows) => rows.filter((row) => !selected.has(Number(row.assignment_id)))); setSelectedRows([]) }
    catch (error) { window.alert(error.response?.data?.error || 'Unable to delete selected assignments.') }
    finally { setDeleting(false) }
  }

  const columns = [
    {
      key: 'assignment_id',
      label: 'Assignment ID',
      onClick: (row) =>
        navigate(
          `/dashboard/courses/${CourseID}/chapters/${chapter_id}/assignments/${row.assignment_id}`
        ),
    },
    {key: 'chapter_id', label: 'Chapter ID'},
    { key: 'title', label: 'Title' },
    { key: 'due_date', label: 'Due Date' },
    {
      key: 'is_active',
      label: 'Active',
      filterType: 'select',
      options: [{ label: 'Yes', value: '1' }, { label: 'No', value: '0' }],
      render: (val) => (val == 1 ? 'Yes' : 'No'),
    },
  ]

  useEffect(() => {
    const fetchAssignments = async () => {
      setLoading(true)
      try {
        const res = await getAssignmentsByChapter(chapter_id)

        const rows = res.data?.assignments || []
        setData(rows)
      } catch (err) {
        console.error('Failed to fetch assignments', err)
      } finally {
        setLoading(false)
      }
    }

    if (chapter_id) fetchAssignments()
  }, [chapter_id])

  const [showImport, setShowImport] =
    useState(false)
  const processedData = processTableData(data, columns, { search: searchTerm, filters, sortConfig })

  return (
    <>
      <TableToolbar
        title="Assignments"
        count={processedData.length}
        selectedCount={selectedRows.length}
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search assignments..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
          { label: deleting ? 'Deleting...' : 'Delete selected', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || deleting, onClick: deleteSelected },
          {
            label: 'Add Assignment',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () =>
              navigate(
                `/dashboard/courses/${CourseID}/chapters/${chapter_id}/assignments/new`
              ),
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
                      'Assignments'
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
            'assignments',
            'assignment_id',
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

export default CourseAssignmentsTab
