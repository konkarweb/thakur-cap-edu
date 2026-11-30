import { useHideFees } from '../../../utils/feeVisibility'
import React, { useEffect, useState } from 'react'
import { deleteRegistration, deleteStudentsPermanently, resetRegistrationPasswords, sync_lms_student } from '../../../api/students.api'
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
  const hideFees = useHideFees()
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
        if (
          response.data?.enrollment_created === true &&
          response.data?.enrollment_email_sent === false
        ) {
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
      `Delete ${selectedRows.length} selected registration record(s) only? Linked LMS users, enrollments and progress will be preserved.`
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

  const handlePasswordReset = async () => {
    if (!selectedRows.length) return
    const confirmed = window.confirm(
      `Reset the LMS password to Welcome@123 for users linked to ${selectedRows.length} selected registration(s) and send them an email?`
    )
    if (!confirmed) return

    setBulkProcessing(true)
    try {
      const response = await resetRegistrationPasswords(selectedRows.map((row) => row.RegID))
      const result = response.data || {}
      const skipped = result.skipped || []
      const emailFailures = result.email_failures || []
      const details = [
        `${result.unique_users_reset || 0} LMS user password(s) reset.`,
        `${result.emails_sent || 0} email(s) sent.`,
      ]
      if (skipped.length) details.push(`${skipped.length} registration(s) skipped:\n${skipped.map((item) => `#${item.registration_id}: ${item.reason}`).join('\n')}`)
      if (emailFailures.length) details.push(`${emailFailures.length} password(s) reset but email delivery failed:\n${emailFailures.map((item) => `${item.email}: ${item.reason}`).join('\n')}`)
      window.alert(details.join('\n\n'))
      setSelectedRows([])
    } catch (error) {
      window.alert(`Password reset failed: ${getApiError(error)}`)
    } finally {
      setBulkProcessing(false)
    }
  }

  const handlePermanentDelete = async () => {
    if (!selectedRows.length) return
    const confirmation = window.prompt(
      `This permanently deletes the linked LMS user, every enrollment, attendance and recording progress, assignment submission, ebook progress, task, trade and registration.\n\nType DELETE PERMANENTLY to delete users linked to ${selectedRows.length} selected registration(s).`
    )
    if (confirmation !== 'DELETE PERMANENTLY') {
      if (confirmation !== null) window.alert('Permanent deletion cancelled because the confirmation text did not match.')
      return
    }
    setBulkProcessing(true)
    try {
      const response = await deleteStudentsPermanently(selectedRows.map((row) => row.RegID), confirmation)
      const deleted = response.data?.deleted_users || []
      const skipped = response.data?.skipped || []
      await fetchCourseRegistrations()
      setSelectedRows([])
      const details = [`${deleted.length} LMS user(s) permanently deleted.`]
      if (skipped.length) details.push(`${skipped.length} skipped:\n${skipped.map((item) => `#${item.registration_id}: ${item.reason}`).join('\n')}`)
      window.alert(details.join('\n\n'))
    } catch (error) {
      window.alert(`Permanent deletion failed: ${getApiError(error)}`)
    } finally {
      setBulkProcessing(false)
    }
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
    { key: 'PaymentStatus', label: 'Payment Status', filterType: 'select', options: [{ label: 'Not paid', value: 'Not paid' }, { label: 'Partially Paid', value: 'Partially Paid' }, { label: 'Paid', value: 'Paid' }] },
    ...(!hideFees ? [{ key: 'Fees', label: 'Fees' }] : []),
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
            tooltip: 'Delete registration records only; preserve LMS users',
            onClick: handleBulkDelete,
          },
          {
            label: 'Reset password & email',
            icon: '🔑',
            className: '',
            disabled: selectedRows.length === 0 || bulkProcessing,
            tooltip: 'Reset selected LMS users to Welcome@123 and email them',
            onClick: handlePasswordReset,
          },
          {
            label: 'Delete user permanently',
            icon: '⚠',
            className: 'text-danger',
            disabled: selectedRows.length === 0 || bulkProcessing,
            tooltip: 'Permanently delete linked LMS users and all their data',
            onClick: handlePermanentDelete,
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
