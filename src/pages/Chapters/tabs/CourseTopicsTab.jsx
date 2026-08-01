import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'

import { bulkDeleteContent, getTopicsByChapter } from '../../../api/students.api'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseTopicsTab = ({ chapter_id,  CourseID  }) => {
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
      if (!selectedRows.length || !window.confirm(`Delete ${selectedRows.length} selected topic(s)?`)) return
      setDeleting(true)
      try { await bulkDeleteContent('topics', selectedRows.map((row) => row.topic_id)); const selected = new Set(selectedRows.map((row) => Number(row.topic_id))); setData((rows) => rows.filter((row) => !selected.has(Number(row.topic_id)))); setSelectedRows([]) }
      catch (error) { window.alert(error.response?.data?.error || 'Unable to delete selected topics.') }
      finally { setDeleting(false) }
    }

  const columns = [
    { key: 'topic_id', label: 'Topic ID',
       onClick: (row) =>
      navigate(`/dashboard/courses/${CourseID}/chapters/${chapter_id}/topics/${row.topic_id}`)
     },
     {key: 'chapter_id', label: 'Chapter ID'},
    { key: 'topic_title', label: 'Title' },
    { key: 'topic_order', label: 'Order' },
    {
      key: 'is_active',
      label: 'Active',
      filterType: 'select',
      options: [{ label: 'Yes', value: '1' }, { label: 'No', value: '0' }],
      render: (val) => (val == 1 ? 'Yes' : 'No'),
    }
  ]

  useEffect(() => {
    const fetchTopics = async () => {
      setLoading(true)
      try {
        const res = await getTopicsByChapter(chapter_id)
        const rows = res.data?.topics || []
        setData(rows)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    if (chapter_id) fetchTopics()
  }, [chapter_id])


  const [showImport, setShowImport] =
      useState(false)
  const processedData = processTableData(data, columns, { search: searchTerm, filters, sortConfig })

  return (
    <>
    <TableToolbar
        title="Topics"
        count={processedData.length}
        selectedCount={selectedRows.length} // 🔥 NEW
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search topics..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
          { label: deleting ? 'Deleting...' : 'Delete selected', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || deleting, onClick: deleteSelected },
          {
            label: 'Add Topic',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () => navigate(`/dashboard/courses/${CourseID}/chapters/${chapter_id}/topics/new`),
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
                      'Topics'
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
    setSelectedRows={setSelectedRows}/>
  
  <ImportCsvModal
        show={showImport}
        onClose={() =>
          setShowImport(false)
        }
        uploadApi={(file) =>
          importCsv(
            'topics',
            'topic_id',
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

export default CourseTopicsTab
