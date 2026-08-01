import React, { useEffect, useState } from 'react'
import { deleteRegistration, sync_lms_student } from '../../../api/students.api'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import { getRegistrationsByCourse } from '../../../api/students.api'
import DataTable from '../../../components/DataTable'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseRegistrationsTab = ({ CourseID }) => {
  const navigate = useNavigate()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [bulkProcessing, setBulkProcessing] = useState(false)

  const fetchCourseRegistrations = async () => {
    setLoading(true)
    try {
      const res = await getRegistrationsByCourse(CourseID)
      const rows = res.data?.data
        ? Array.isArray(res.data.data)
          ? res.data.data
          : [res.data.data]
        : []

      setData(rows)
    } finally {
      setLoading(false)
    }
  }

  const getApiError = (error) =>
    error.response?.data?.error || error.message || 'Unknown error'

  const handleBulkSync = async () => {
    if (!selectedRows.length) return

    const confirmed = window.confirm(
      `Sync or repair ${selectedRows.length} selected registration(s)? Missing LMS links will be created.`
    )
    if (!confirmed) return

    setBulkProcessing(true)
    const failures = []
    const emailWarnings = []

    for (const row of selectedRows) {
      try {
        const response = await sync_lms_student({ RegID: row.RegID })
        if (response.data?.enrollment_email_sent === false) {
          emailWarnings.push(`#${row.RegID}: enrollment created/synced, but email delivery failed`)
        }
      } catch (error) {
        failures.push(`#${row.RegID}: ${getApiError(error)}`)
      }
    }

    try {
      await fetchCourseRegistrations()
    } catch (error) {
      failures.push(`Table refresh: ${getApiError(error)}`)
    }
    setSelectedRows([])
    setBulkProcessing(false)

    const successCount = selectedRows.length - failures.length
    window.alert(
      failures.length
        ? `${successCount} registration(s) synced. ${failures.length} failed:\n${failures.join('\n')}${emailWarnings.length ? `\nEmail warnings:\n${emailWarnings.join('\n')}` : ''}`
        : `${successCount} registration(s) synced successfully.${emailWarnings.length ? `\n${emailWarnings.join('\n')}` : ''}`
    )
  }

  const handleBulkDelete = async () => {
    if (!selectedRows.length) return

    const confirmed = window.confirm(
      `Permanently delete ${selectedRows.length} selected registration(s)? This cannot be undone.`
    )
    if (!confirmed) return

    setBulkProcessing(true)
    const deletedIds = []
    const failures = []

    for (const row of selectedRows) {
      try {
        await deleteRegistration({ RegID: row.RegID })
        deletedIds.push(row.RegID)
      } catch (error) {
        failures.push(`#${row.RegID}: ${getApiError(error)}`)
      }
    }

    setData((current) => current.filter((row) => !deletedIds.includes(row.RegID)))
    setSelectedRows([])
    setBulkProcessing(false)

    window.alert(
      failures.length
        ? `${deletedIds.length} registration(s) deleted. ${failures.length} failed:\n${failures.join('\n')}`
        : `${deletedIds.length} registration(s) deleted successfully.`
    )
  }

  const columns = [
    {
      key: 'RegID',
      label: 'Registration ID',
      clickable: true,
      onClick: (row) => navigate(`/dashboard/courses/${CourseID}/registrations/${row.RegID}`),
    },
    {
      key: 'StudentGenerated',
      label: 'LMS Sync Status',
      filterType: 'select',
      options: [{ label: 'Fully synced', value: 'FULLY_SYNCED' }, { label: 'Partially synced', value: 'PARTIALLY_SYNCED' }, { label: 'Not synced', value: 'NOT_SYNCED' }],
      render: (_value, row) => {
        const missingItems = Array.isArray(row.MissingSyncItems)
          ? row.MissingSyncItems.join(', ')
          : ''

        if (row.SyncStatus === 'FULLY_SYNCED') {
          return (
            <span className="badge text-bg-success">
              Fully synced{row.StudentID ? ` (#${row.StudentID})` : ''}
            </span>
          )
        }

        if (row.SyncStatus === 'PARTIALLY_SYNCED') {
          return (
            <span className="badge text-bg-warning" title={`Missing: ${missingItems}`}>
              Partially synced{missingItems ? `: ${missingItems}` : ''}
            </span>
          )
        }

        return <span className="badge text-bg-secondary">Not synced</span>
      },
    },
     { key: 'CourceID', label: 'Course ID' },
    { key: 'Fname', label: 'First Name' },
    { key: 'Lname', label: 'Last Name' },
    { key: 'ContactNo', label: 'Contact Number' },
    { key: 'TransactionID', label: 'Transaction ID' },
    { key: 'OrderID', label: 'Order ID' },
    { key: 'EmailID', label: 'Email ID' },
    { key: 'State', label: 'State' },
    { key: 'City', label: 'City' },
    { key: 'Pincode', label: 'Pincode' },
    { key: 'Address', label: 'Address' },
    { key: 'PaymentMode', label: 'Payment Mode' },
    { key: 'PaymentStatus', label: 'Payment Status', filterType: 'select', options: [{ label: 'Paid', value: 'Paid' }, { label: 'Partially Paid', value: 'Partially Paid' }, { label: 'Pending', value: 'Pending' }] },
    { key: 'Fees', label: 'Fees' },
    { key: 'RegisteredOn', label: 'Registered On' },
   
  ]

  useEffect(() => {
    if (CourseID) {
      fetchCourseRegistrations()
    }
  }, [CourseID])

  const [showImport, setShowImport] =
    useState(false)

    const [showSettings, setShowSettings] =
  useState(false)

const [filters, setFilters] =
  useState({})

const [searchTerm, setSearchTerm] =
  useState('')

const [sortConfig, setSortConfig] =
  useState([])

  const processedData = processTableData(data.map((row) => ({ ...row, StudentGenerated: row.SyncStatus })), columns, { search: searchTerm, filters, sortConfig })
  return (
    <>
     <TableToolbar
        title="Registrations"
        count={data.length}
        selectedCount={selectedRows.length} // 🔥 NEW
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search registrations..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
          {
            label: bulkProcessing ? 'Processing...' : 'Sync selected',
            className: 'btn btn-success btn-sm',
            disabled: selectedRows.length === 0 || bulkProcessing,
            tooltip: 'Sync or repair selected LMS students',
            onClick: handleBulkSync,
          },
          {
            label: 'Delete selected',
            className: 'btn btn-danger btn-sm',
            disabled: selectedRows.length === 0 || bulkProcessing,
            tooltip: 'Delete selected registrations',
            onClick: handleBulkDelete,
          },
          {
            label: '',
            icon: '➕',
            className: '',
            onClick: () => navigate(`/dashboard/courses/${CourseID}/registrations/new`),
          },
          {
                      label: 'Import',
                      icon: '⬆️',
                      className: '',
                      onClick: () =>
                        setShowImport(true),
                    },
                    // 🔥 BULK ACTION
                    {
                      label: 'Export',
                      icon: '⬇️',
                      className: '',
                      onClick: () =>
                        exportToCsv(
                          processedData,
                          columns,
                          'Registrations'
                        ),
                    },
        ]}
      />
    <DataTable 
      columns={columns} 
      data={processedData}
      selectedRows={selectedRows}
        setSelectedRows={setSelectedRows}
        selectable={true} // 🔥 ENABLE
      loading={loading} />

      <ImportCsvModal
        show={showImport}
        onClose={() =>
          setShowImport(false)
        }
        uploadApi={(file) =>
          importCsv(
            'Registrations',
            'RegID',
            file,
      
          )
        }
       
      />

      <TableSettingsModal
  show={showSettings}
  onClose={() =>
    setShowSettings(false)
  }
  columns={columns}
  filters={filters}
  setFilters={setFilters}
  sortConfig={sortConfig}
  setSortConfig={setSortConfig}
/>

    </>
  )
}

export default CourseRegistrationsTab
