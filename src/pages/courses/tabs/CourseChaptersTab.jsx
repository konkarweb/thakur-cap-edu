import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'
import { bulkDeleteContent, getChaptersByCourse } from '../../../api/students.api'

import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseChaptersTab = ({ CourseID }) => {
  const navigate = useNavigate()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
   // ✅ NEW: selection state
  const [selectedRows, setSelectedRows] = useState([])
  const [deleting, setDeleting] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [filters, setFilters] = useState({})
  const [sortConfig, setSortConfig] = useState([])

  const deleteSelected = async () => {
    if (!selectedRows.length || !window.confirm(`Delete ${selectedRows.length} chapter(s), including their topics, assignments and submissions?`)) return
    setDeleting(true)
    try { await bulkDeleteContent('chapters', selectedRows.map((row) => row.chapter_id)); const selected = new Set(selectedRows.map((row) => Number(row.chapter_id))); setData((rows) => rows.filter((row) => !selected.has(Number(row.chapter_id)))); setSelectedRows([]) }
    catch (error) { window.alert(error.response?.data?.error || 'Unable to delete selected chapters.') }
    finally { setDeleting(false) }
  }

  const columns = [
   {
    key: 'chapter_id',
    label: 'Chapter ID',
    onClick: (row) =>
      navigate(`/dashboard/courses/${CourseID}/chapters/${row.chapter_id}`),
    },
    {key: 'CourseID', label: 'Course ID'},
    { key: 'chapter_title', label: 'Title' },
    { key: 'chapter_sub_title', label: 'Subtitle' },
    { key: 'chapter_order', label: 'Order' },
    {
      key: 'is_active',
      label: 'Active',
      filterType: 'select',
      options: [{ label: 'Yes', value: '1' }, { label: 'No', value: '0' }],
      render: (val) => (val == 1 ? 'Yes' : 'No'),
    },
  ]

  useEffect(() => {
    const fetchChapters = async () => {
      setLoading(true)
      try {
        const res = await getChaptersByCourse(CourseID)

        const rows = res.data?.data
          ? Array.isArray(res.data.data)
            ? res.data.data
            : [res.data.data]
          : []

        setData(rows)
      } catch (err) {
        console.error('Failed to fetch chapters', err)
      } finally {
        setLoading(false)
      }
    }

    if (CourseID) {
      fetchChapters()
    }
  }, [CourseID])

  const [showImport, setShowImport] =
    useState(false)
  const processedData = processTableData(data, columns, { search: searchTerm, filters, sortConfig })

  return (
    <>
     <TableToolbar
        title="Chapters"
        count={processedData.length}
        selectedCount={selectedRows.length} // 🔥 NEW
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search chapters..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
          { label: deleting ? 'Deleting...' : 'Delete selected', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || deleting, onClick: deleteSelected },
          {
            label: 'Add Chapter',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () => navigate(`/dashboard/courses/${CourseID}/chapters/new`),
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
                      'Chapters'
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

        <ImportCsvModal
        show={showImport}
        onClose={() =>
          setShowImport(false)
        }
        uploadApi={(file) =>
          importCsv(
            'chapters',
            'chapter_id',
            file,
      
          )
        }
        onSuccess={() =>
          fetchCourses(filters)
        }
      />
      <TableSettingsModal show={showSettings} onClose={() => setShowSettings(false)} columns={columns} filters={filters} setFilters={setFilters} sortConfig={sortConfig} setSortConfig={setSortConfig} />
    </>

    
  )
}

export default CourseChaptersTab
