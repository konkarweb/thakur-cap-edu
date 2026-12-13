import { useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { studentToolOptions } from '../../utils/studentToolAccess'
import React,  { useEffect, useState } from 'react'
import SnapHeader from '../../components/SnapHeader'
import EntityTabs from '../../components/EntityTabs'
import EntityDetailsForm from '../../components/EntityDetailsForm'
import Breadcrumbs from '../../components/Breadcrumbs'
import SnapHeaderCollapse from '../../components/SnapHeaderCollapse'
import StudentCoursesTab from '../../pages/students/tabs/StudentCoursesTab'
import StudentSummary from '../../pages/students/tabs/StudentSummary'
import { getStudentById, updateStudent, updateStudentStatus } from '../../api/students.api'
import { StudentLmsUsage } from '../../components/usage/LmsUsageReports'

const StudentDetailsPage = () => {
  const { user } = useAuth()
  const { id } = useParams()
  const [student, setStudent] = useState(null)

  useEffect(() => {
    getStudentById(id).then(res => setStudent(res.data.data))
  }, [id])

  if (!student) return null

  const saveStudent = async (formData) => {
    const response = await updateStudent(id, formData)
    setStudent(response.data.data)
    return response
  }

  const changePortalAccess = async () => {
    const nextStatus = Number(student.is_active) === 1 ? 0 : 1
    const action = nextStatus ? 'restore portal access for' : 'block portal access for'
    if (!window.confirm(`${action[0].toUpperCase() + action.slice(1)} ${student.full_name}?`)) return
    await updateStudentStatus([student.user_id], nextStatus)
    setStudent((current) => ({ ...current, is_active: nextStatus }))
  }

  return (
    <>
    <Breadcrumbs
  items={[
    { label: 'Home', to: '/dashboard' },
    { label: 'Students', to: '/dashboard/students' },
    { label: student.full_name, active: true },
  ]}
/>
      <SnapHeaderCollapse>
      <SnapHeader
        title="Student Summary"
        fields={[
          { label: 'Name', value: student.full_name },
          { label: 'Email', value: student.email },
          { label: 'Status', value: student.is_active ? 'Active' : 'Inactive' },
        ]}
      />
      </SnapHeaderCollapse>
      <div className="d-flex justify-content-end mb-3"><button type="button" className={`btn btn-sm ${Number(student.is_active) === 1 ? 'btn-danger' : 'btn-success'}`} onClick={changePortalAccess}>{Number(student.is_active) === 1 ? 'Block portal access' : 'Restore portal access'}</button></div>

      <EntityTabs
        tabs={[
          {
            key: 'details',
            label: 'Details',
            render: () => (
              <EntityDetailsForm
                data={student}
                fields={[
                  { key: 'full_name', label: 'Full Name' },
                  { key: 'email', label: 'Email', type: 'email' },
                  ...(user?.role === 'ADMIN' ? [{
                    key: 'student_tool_access', label: 'Tool access', type: 'select', col: 'col-md-6',
                    options: [{ label: 'Neither tool', value: 0 }, ...studentToolOptions],
                  }] : []),
                ]}
                onSave={saveStudent}
              />
            ),
          },
          {
            key: 'courses',
            label: 'Courses',
            render: () => <StudentCoursesTab studentId={student.user_id} />,
          },
          {
            key: 'summary',
            label: 'Summary',
            render: () => <StudentSummary studentId={id} />,
          },
          ...(user?.role === 'ADMIN' ? [{ key: 'usage', label: 'LMS Usage', render: () => <StudentLmsUsage key={id} studentId={id} /> }] : []),
        ]}
      />
    </>
  )
}

export default StudentDetailsPage
