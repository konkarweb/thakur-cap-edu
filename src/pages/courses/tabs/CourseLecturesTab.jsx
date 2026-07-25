import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import TableToolbar from '../../../components/TableToolbar'
import DataTable from '../../../components/DataTable'

import { getLecturesByCourse } from '../../../api/students.api'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'

const CourseLecturesTab = ({ CourseID }) => {

  const navigate = useNavigate()

  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [sortDirection, setSortDirection] = useState('ASC')

  const filteredData = useMemo(() => {
    const query = searchValue.trim().toLowerCase()

    return data
      .filter((lecture) => {
        if (selectedDate && lecture.lecture_date !== selectedDate) return false
        if (!query) return true

        return [
          lecture.lecture_id,
          lecture.lecture_title,
          lecture.video_platform,
          lecture.tag,
        ].some((value) => String(value ?? '').toLowerCase().includes(query))
      })
      .sort((a, b) => {
        const dateA = new Date(`${a.lecture_date || '1970-01-01'}T${a.lecture_time || '00:00:00'}`)
        const dateB = new Date(`${b.lecture_date || '1970-01-01'}T${b.lecture_time || '00:00:00'}`)
        return sortDirection === 'ASC' ? dateA - dateB : dateB - dateA
      })
  }, [data, searchValue, selectedDate, sortDirection])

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
        actions={[
          {
            label: 'Add Lecture',
            icon: '➕',
            className: 'btn btn-primary btn-sm',
            onClick: () =>
              navigate(`/dashboard/courses/${CourseID}/lectures/new`),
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

      <div className="table-inline-filters">
        <label>
          <span>Lecture date</span>
          <input type="date" className="form-control" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </label>
        <label>
          <span>Sort by schedule</span>
          <select className="form-select" value={sortDirection} onChange={(event) => setSortDirection(event.target.value)}>
            <option value="ASC">Oldest first</option>
            <option value="DESC">Newest first</option>
          </select>
        </label>
        {(searchValue || selectedDate || sortDirection !== 'ASC') && (
          <button type="button" className="btn btn-link btn-sm" onClick={() => { setSearchValue(''); setSelectedDate(''); setSortDirection('ASC') }}>
            Clear filters
          </button>
        )}
      </div>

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
    </>
  )
}

export default CourseLecturesTab
