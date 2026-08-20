import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'

import { bulkDeleteContent, getLecturesByCourse } from '../../../api/students.api'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseLecturesTab = ({ CourseID }) => {

  const navigate = useNavigate()

  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [filters, setFilters] = useState({})
  const [sortConfig, setSortConfig] = useState([{ key: 'lecture_date', direction: 'asc' }, { key: 'lecture_time', direction: 'asc' }])
  const deleteSelected = async () => {
    if (!selectedRows.length || !window.confirm(`Delete ${selectedRows.length} lecture(s) and all linked attendance/recording progress?`)) return
    setDeleting(true)
    try { await bulkDeleteContent('lectures', selectedRows.map((row) => row.lecture_id)); const selected = new Set(selectedRows.map((row) => Number(row.lecture_id))); setData((rows) => rows.filter((row) => !selected.has(Number(row.lecture_id)))); setSelectedRows([]) }
    catch (error) { window.alert(error.response?.data?.error || 'Unable to delete selected lectures.') }
    finally { setDeleting(false) }
  }

  const columns = [
    {
      key: 'lecture_id',
      label: 'Lecture ID',
      onClick: (row) =>
        navigate(`/dashboard/courses/${CourseID}/lectures/${row.lecture_id}`),
    },
    {key: 'CourseID', label: 'Course ID'},

    {
      key: 'lecture_title',
      label: 'Lecture Title',
    },

    {
      key: 'lecture_date',
      label: 'Date',
    },

    {
      key: 'lecture_time',
      label: 'Time',
    },

    {
      key: 'video_platform',
      label: 'Platform',
    },

    {
      key: 'tag',
      label: 'Tag',
    },
  ]
  const filteredData = processTableData(data.filter((lecture) => !selectedDate || lecture.lecture_date === selectedDate), columns, { search: searchValue, filters, sortConfig })

  useEffect(() => {

    const fetchLectures = async () => {

      setLoading(true)

      try {

        const res = await getLecturesByCourse(CourseID)

        const rows = res.data?.data
          ? Array.isArray(res.data.data)
            ? res.data.data
            : [res.data.data]
          : []

        setData(rows)

      } catch (err) {

        console.error('Failed to fetch lectures', err)

      } finally {

        setLoading(false)

      }

    }

    if (CourseID) {
      fetchLectures()
    }

  }, [CourseID])

   const [showImport, setShowImport] =
      useState(false)

  return (
    <>
      <TableToolbar
        title="Lectures"
        count={filteredData.length}
        selectedCount={selectedRows.length}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        searchPlaceholder="Search lecture name, tag or platform..."
        extraControls={<label className="table-toolbar-date"><span>Lecture date</span><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />{selectedDate && <button type="button" onClick={() => setSelectedDate('')} aria-label="Clear lecture date">×</button>}</label>}
        actions={[
          { label: deleting ? 'Deleting...' : 'Delete selected', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || deleting, onClick: deleteSelected },
          {
            label: 'Add Lecture',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () =>
              navigate(`/dashboard/courses/${CourseID}/lectures/new`),
          },
          {
            label: `Filters${Object.values(filters).filter(Boolean).length ? ` (${Object.values(filters).filter(Boolean).length})` : ''}`,
            icon: '☷',
            className: 'btn btn-light btn-sm',
            onClick: () => setShowSettings(true),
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
            filteredData,
            columns,
            'Lectures'
             ),
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filteredData}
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
            'lectures',
            'lecture_id',
            file,
      
          )
        }
        onSuccess={() =>
          getLecturesByCourse(CourseID)
          .then(res => {
          const rows = res.data?.data
          ? Array.isArray(res.data.data)
            ? res.data.data
            : [res.data.data]
          : []

        setData(rows)
        } ) }
      />
      <TableSettingsModal show={showSettings} onClose={() => setShowSettings(false)} columns={columns} filters={filters} setFilters={setFilters} sortConfig={sortConfig} setSortConfig={setSortConfig} />
    </>
  )
}

export default CourseLecturesTab
