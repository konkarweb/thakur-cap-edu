import React, { useEffect, useState } from 'react'
import { getStudents, updateStudentStatus } from '../../api/students.api'
import Breadcrumbs from '../../components/Breadcrumbs'
import DynamicFilter from '../../components/filters/DynamicFilter'
import FilterCollapse from '../../components/FilterCollapse'
import TableToolbar from '../../components/TableToolbar'
import { useNavigate } from 'react-router-dom'
import DataTable from '../../components/DataTable'
import { useAuth } from '../../auth/AuthContext'
import { studentToolOptions } from '../../utils/studentToolAccess'
import { getCourseTypes,
   getCoursesByType,
  getIsActiveOptions } from '../../api/dropdown.api'

const StudentsPage = () => {
  const { user } = useAuth()
   const navigate = useNavigate()

  const [filters, setFilters] = useState({})
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedRows, setSelectedRows] = useState([])
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const studentFilters = [
  
    {
      name: "CourseType",
      label: "Course Type",
      type: "select",
      api: getCourseTypes,
      labelKey: "CourseType",
      valueKey: "CourseType",
      col: "col-md-3",
    },
  
    {
      name: "CourseTitle",
      label: "Course Title",
      type: "select",
      api: getCoursesByType,
      dependsOn: "CourseType",
      labelKey: "CourseTitle",
      valueKey: "CourseTitle",
      col: "col-md-3",
    },
  
     {
      name: "student_name",
      label: "Student Name",
      type: "text",
      placeholder: "Search by name",
      col: "col-md-3",
    },
    {
      name: "is_active",
      label: "Active",
      type: "select",
      api: getIsActiveOptions,
      labelKey: "label",
      valueKey: "value",
      col: "col-md-3",
    }
  ]

  const columns = [
    {key: 'student_id',
     label: 'Student ID',
     clickable: true,
     onClick: (row) => navigate(`/dashboard/students/${row.student_id}`),
     },
  { key: 'student_name', label: 'Name' },
  { key: 'student_email', label: 'Email' },
  { key: 'Courses', label: 'Course Enrolled' },
  ...(user?.role === 'ADMIN' ? [{ key: 'student_tool_access', label: 'Tool access',
    render: value => studentToolOptions.find(option => option.value === Number(value ?? 3))?.label || 'None' }] : []),
  { key: 'student_active', label: 'Portal Access', render: (value) => Number(value) === 1 ? 'Allowed' : 'Blocked' }
]

  const changePortalAccess = async (isActive) => {
    if (!selectedRows.length || updatingStatus) return
    const message = isActive
      ? `Restore portal access for ${selectedRows.length} selected student(s)?`
      : `Block ${selectedRows.length} selected student(s) from logging in to the entire portal? Their data and progress will be retained.`
    if (!window.confirm(message)) return
    setUpdatingStatus(true)
    try {
      await updateStudentStatus(selectedRows.map((row) => row.student_id), isActive ? 1 : 0)
      const ids = new Set(selectedRows.map((row) => Number(row.student_id)))
      setStudents((rows) => rows.map((row) => ids.has(Number(row.student_id)) ? { ...row, student_active: isActive ? 1 : 0 } : row))
      setSelectedRows([])
    } catch (error) { window.alert(error.response?.data?.error || 'Unable to update portal access.') }
    finally { setUpdatingStatus(false) }
  }

  const fetchStudents = async (appliedFilters = {}) => {
  setLoading(true)
  try {
    const res = await getStudents(appliedFilters)
    setStudents(res.data.data || [])
  } catch (err) {
    console.error('Failed to fetch students', err)
  } finally {
    setLoading(false)
  }
}


  return (
    <div className="">
      <Breadcrumbs
items={[
{ label: 'Home', to: '/dashboard' },
{ label: 'Students', active: true },
]}
/>
      
<FilterCollapse>
<DynamicFilter
config={studentFilters}
onApply={setFilters}
onSearch={fetchStudents}
/>
</FilterCollapse>

    <TableToolbar
  title="Students"
  count={students.length}
  selectedCount={selectedRows.length}
  actions={[
    ...(user?.role === 'ADMIN' ? [{
      label: 'Add Student',
      icon: '➕',
      className: 'btn btn-primary btn-sm',
      onClick: () => navigate('/dashboard/students/add'),
    }] : []),
    { label: 'Block portal access', className: 'btn btn-danger btn-sm', disabled: !selectedRows.length || updatingStatus, onClick: () => changePortalAccess(false) },
    { label: 'Restore portal access', className: 'btn btn-success btn-sm', disabled: !selectedRows.length || updatingStatus, onClick: () => changePortalAccess(true) },
    {
      label: 'Export',
      icon: '⬇️',
      className: 'btn btn-outline-success btn-sm',
      onClick: () => navigate('/students/add'),
    },
  ]}
/>
    
  { loading && <div>Loading students...</div>}
 

      <DataTable
      columns={columns}
      data={students}
      loading={loading}
      selectable={true}
      selectedRows={selectedRows}
      setSelectedRows={setSelectedRows}
    />

     
    </div>
  )
}

export default StudentsPage
