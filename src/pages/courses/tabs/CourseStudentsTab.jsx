import React, { useEffect, useState } from 'react'
import { getCoursesWithNoOfRegistration, sync_lms_student } from '../../../api/students.api'
import { useNavigate } from 'react-router-dom'
import TableToolbar from '../../../components/TableToolbar'
import { assignStudentMonitor, emailCourseProgress, getMonitorAssignmentOptions, getMonitors, getStudentsByCourse, updateEnrollmentStatus, updateStudentStatus } from '../../../api/students.api'
import DataTable from '../../../components/DataTable'
import ImportCsvModal  from '../../../components/ImportCsvModal'
import { exportToCsv } from '../../../utils/exportToCsv'
import { importCsv } from '../../../api/students.api'
import TableSettingsModal from '../../../components/TableSettingsModal'
import { processTableData } from '../../../utils/tableProcessing'

const CourseStudentsTab = ({ CourseID }) => {
  const navigate = useNavigate()
  const isAdmin = JSON.parse(localStorage.getItem('auth') || '{}')?.role === 'ADMIN'
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [sharing, setSharing] = useState(false)
  const [shareResult, setShareResult] = useState(null)
  const [assignmentOptions, setAssignmentOptions] = useState([])
  const [monitors, setMonitors] = useState([])
  const [showMonitorAssignment, setShowMonitorAssignment] = useState(false)
  const [monitorQuery, setMonitorQuery] = useState('')
  const [assigningMonitor, setAssigningMonitor] = useState(false)
  const [updatingEnrollment, setUpdatingEnrollment] = useState(false)
  
  const actions = [
     
    ]

  const columns = [
     {key: 'student_id',
     label: 'Student ID',
     clickable: true,
     onClick: (row) => navigate(`/dashboard/students/${row.student_id}/enrollment/${row.enrollment_id}`),
     },
  { key: 'student_name', label: 'Name' },
  { key: 'student_email', label: 'Email' },
  { key: 'Courses', label: 'Course Enrolled' },
  { key: 'enrollment_active', label: 'Enrollment Status', filterType: 'select', options: [{ label: 'Active', value: '1' }, { label: 'Inactive', value: '0' }], render: (value) => Number(value) === 1 ? 'Active' : 'Inactive' }
  ]

  const changeSelectedEnrollmentStatus = async (isActive) => {
    if (!selectedRows.length || updatingEnrollment) return
    const action = isActive ? 'activate' : 'deactivate'
    if (!window.confirm(`${action[0].toUpperCase() + action.slice(1)} ${selectedRows.length} selected course enrollment(s)?`)) return
    setUpdatingEnrollment(true); setShareResult(null)
    try {
      await updateEnrollmentStatus(selectedRows.map((row) => row.enrollment_id), isActive ? 1 : 0)
      setData((current) => current.map((row) => selectedRows.some((selected) => Number(selected.enrollment_id) === Number(row.enrollment_id)) ? { ...row, enrollment_active: isActive ? 1 : 0 } : row))
      setSelectedRows([])
      setShareResult({ type: 'success', message: `Selected enrollments ${isActive ? 'activated' : 'deactivated'} successfully.` })
    } catch (requestError) { setShareResult({ type: 'danger', message: requestError.response?.data?.error || 'Unable to update enrollment status.' }) }
    finally { setUpdatingEnrollment(false) }
  }
  const changeSelectedPortalAccess = async (isActive) => {
    if (!selectedRows.length || updatingEnrollment) return
    if (!window.confirm(isActive ? `Restore portal login for ${selectedRows.length} selected student(s)?` : `Block ${selectedRows.length} selected student(s) from the entire portal? Course progress will be retained.`)) return
    setUpdatingEnrollment(true); setShareResult(null)
    try { await updateStudentStatus(selectedRows.map((row) => row.student_id), isActive ? 1 : 0); setSelectedRows([]); setShareResult({ type: 'success', message: isActive ? 'Portal access restored.' : 'Selected students are now blocked from the portal.' }) }
    catch (error) { setShareResult({ type: 'danger', message: error.response?.data?.error || 'Unable to update portal access.' }) }
    finally { setUpdatingEnrollment(false) }
  }

  useEffect(() => {
    const fetchCourseStudents = async () => {
      setLoading(true)
      try {
        const [res, optionsResponse, monitorsResponse] = await Promise.all([
          getStudentsByCourse(CourseID),
          isAdmin ? getMonitorAssignmentOptions() : Promise.resolve({ data: { data: [] } }),
          isAdmin ? getMonitors() : Promise.resolve({ data: { data: [] } }),
        ])
        const rows = res.data?.data
          ? Array.isArray(res.data.data)
            ? res.data.data
            : [res.data.data]
          : []

        setData(rows)
        setAssignmentOptions(optionsResponse.data?.data || [])
        setMonitors(monitorsResponse.data?.data || [])
      } finally {
        setLoading(false)
      }
    }

    if (CourseID) {
      fetchCourseStudents()
    }
  }, [CourseID])

  const [showImport, setShowImport] =
    useState(false)

    const [showSettings, setShowSettings] =
  useState(false)

const [filters, setFilters] =
  useState({})

const [sortConfig, setSortConfig] =
  useState([])

const [searchTerm, setSearchTerm] = useState('')

  const processedData = processTableData(data, columns, { search: searchTerm, filters, sortConfig })
  /*

  .filter(row => {

    return Object.entries(filters)
      .every(([key, value]) => {

        if (!value) return true

        return String(
          row[key] ?? ''
        )
          .toLowerCase()
          .includes(
            value.toLowerCase()
          )
      })
  })

  .sort((a, b) => {

    if (!sortConfig.key)
      return 0

    const valA =
      a[sortConfig.key]

    const valB =
      b[sortConfig.key]

    if (valA < valB)
      return sortConfig.direction === 'asc'
        ? -1
        : 1

    if (valA > valB)
      return sortConfig.direction === 'asc'
        ? 1
        : -1

    return 0
  }) */

  const shareSelectedProgress = async () => {
    if (!selectedRows.length) return
    const recipients = selectedRows.map((row) => row.student_email).filter(Boolean)
    if (!window.confirm(`Send an individual progress report to ${recipients.length} selected student${recipients.length === 1 ? '' : 's'}?`)) return

    try {
      setSharing(true)
      setShareResult(null)
      const response = await emailCourseProgress(CourseID, selectedRows.map((row) => row.student_id))
      setShareResult({ type: response.data?.failed ? 'warning' : 'success', message: `${response.data?.sent || 0} report${response.data?.sent === 1 ? '' : 's'} sent${response.data?.failed ? `; ${response.data.failed} failed` : ' successfully'}.` })
    } catch (requestError) {
      const response = requestError.response?.data
      setShareResult({ type: 'danger', message: response?.error || `Unable to send progress reports${response?.failed ? ` (${response.failed} failed)` : ''}.` })
    } finally {
      setSharing(false)
    }
  }

  const monitorLabel = (monitor) => `${monitor.monitor_name || monitor.full_name} (${monitor.email})`
  const selectedMonitor = monitors.find((monitor) => monitorLabel(monitor) === monitorQuery)

  const assignSelectedMonitor = async () => {
    if (!selectedRows.length || !selectedMonitor) return

    const selectedStudentIds = new Set(selectedRows.map((row) => Number(row.student_id)))
    const enrollments = assignmentOptions.filter((option) =>
      Number(option.CourseID) === Number(CourseID) && selectedStudentIds.has(Number(option.student_id)))

    if (!enrollments.length) {
      setShareResult({ type: 'danger', message: 'No matching course enrollments were found for the selected students.' })
      return
    }

    const conflicts = enrollments.filter((option) => option.monitor_id && Number(option.monitor_id) !== Number(selectedMonitor.monitor_id))
    if (conflicts.length && !window.confirm(`${conflicts.length} selected student${conflicts.length === 1 ? ' is' : 's are'} already assigned to another monitor for this course. Reassign to ${selectedMonitor.monitor_name}?`)) return

    setAssigningMonitor(true)
    setShareResult(null)
    const failures = []
    for (const enrollment of enrollments) {
      try {
        await assignStudentMonitor(enrollment.enrollment_id, selectedMonitor.monitor_id, conflicts.length > 0)
      } catch (requestError) {
        failures.push(requestError.response?.data?.error || enrollment.student_name)
      }
    }

    const assigned = enrollments.length - failures.length
    setShareResult({
      type: failures.length ? 'warning' : 'success',
      message: `${assigned} student${assigned === 1 ? '' : 's'} assigned to ${selectedMonitor.monitor_name}${failures.length ? `; ${failures.length} failed` : ' successfully'}.`,
    })
    setAssignmentOptions((current) => current.map((option) => selectedStudentIds.has(Number(option.student_id)) && Number(option.CourseID) === Number(CourseID)
      ? { ...option, monitor_id: selectedMonitor.monitor_id, monitor_name: selectedMonitor.monitor_name }
      : option))
    setSelectedRows([])
    setMonitorQuery('')
    setShowMonitorAssignment(false)
    setAssigningMonitor(false)
  }

  return (
    <>
     <TableToolbar
        title="Students"
        count={data.length}
        selectedCount={selectedRows.length} // 🔥 NEW
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search students..."
        filterCount={Object.values(filters).filter(Boolean).length}
        onFilterClick={() => setShowSettings(true)}
        actions={[
                    ...(isAdmin ? [{
                      label: assigningMonitor ? 'Assigning...' : 'Assign monitor',
                      icon: '+',
                      className: 'btn btn-primary btn-sm',
                      disabled: !selectedRows.length || assigningMonitor,
                      tooltip: selectedRows.length ? 'Assign selected students to a monitor' : 'Select one or more students first',
                      onClick: () => setShowMonitorAssignment((value) => !value),
                    }, {
                      label: sharing ? 'Sending...' : 'Email progress',
                      icon: '✉',
                      className: 'btn btn-primary btn-sm',
                      disabled: !selectedRows.length || sharing,
                      tooltip: selectedRows.length ? 'Email progress reports to selected students' : 'Select one or more students first',
                      onClick: shareSelectedProgress,
                    }, {
                      label: 'Activate enrollment',
                      className: 'btn btn-success btn-sm',
                      disabled: !selectedRows.length || updatingEnrollment,
                      onClick: () => changeSelectedEnrollmentStatus(true),
                    }, {
                      label: 'Deactivate enrollment',
                      className: 'btn btn-warning btn-sm',
                      disabled: !selectedRows.length || updatingEnrollment,
                      onClick: () => changeSelectedEnrollmentStatus(false),
                    }, {
                      label: 'Block portal access',
                      className: 'btn btn-danger btn-sm',
                      disabled: !selectedRows.length || updatingEnrollment,
                      onClick: () => changeSelectedPortalAccess(false),
                    }, {
                      label: 'Restore portal access',
                      className: 'btn btn-success btn-sm',
                      disabled: !selectedRows.length || updatingEnrollment,
                      onClick: () => changeSelectedPortalAccess(true),
                    }] : []),
         
         
                    // 🔥 BULK ACTION
                    {
                      label: 'Export',
                      icon: '⬇️',
                      className: '',
                      onClick: () =>
                        exportToCsv(
                          processedData,
                          columns,
                          'Students'
                        ),
                    },
                    {
  label: '',
  icon: '⚙️',
  className: '',
  onClick: () =>
    setShowSettings(true),
}
        ]}
      />
    {showMonitorAssignment && <div className="monitor-assignment-panel course-monitor-assignment-panel">
      <div><span className="dashboard-kicker">Bulk monitor assignment</span><h3>Assign {selectedRows.length} selected student{selectedRows.length === 1 ? '' : 's'}</h3><p>Type a monitor name or email. Existing assignments require confirmation before they are changed.</p></div>
      <label className="monitor-assignment-field"><span>Monitor</span><input className="form-control" list="course-monitor-options" value={monitorQuery} onChange={(event) => setMonitorQuery(event.target.value)} placeholder="Type to search monitors..." /><datalist id="course-monitor-options">{monitors.map((monitor) => <option key={monitor.monitor_id} value={monitorLabel(monitor)} />)}</datalist></label>
      <div><button type="button" className="btn btn-light btn-sm" onClick={() => setShowMonitorAssignment(false)}>Cancel</button><button type="button" className="btn btn-primary btn-sm" disabled={!selectedMonitor || assigningMonitor} onClick={assignSelectedMonitor}>{assigningMonitor ? 'Assigning...' : 'Assign monitor'}</button></div>
    </div>}
    {shareResult && <div className={`alert alert-${shareResult.type} course-progress-share-alert`}><span>{shareResult.message}</span><button type="button" className="btn-close" aria-label="Close" onClick={() => setShareResult(null)} /></div>}
    <DataTable 
      columns={columns} 
      data={processedData}
      actions={actions}
      selectedRows={selectedRows}
        setSelectedRows={setSelectedRows}
        selectable={isAdmin}
      loading={loading} />

      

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

export default CourseStudentsTab
