import React, { useEffect, useState } from 'react'
import { getStudents } from '../../api/students.api'

const StudentPicker = ({ value, onChange, allowAll = false }) => {
  const [students, setStudents] = useState([])
  useEffect(() => { getStudents().then((response) => setStudents(response.data?.data || [])).catch(() => setStudents([])) }, [])
  return (
    <label className="tracker-filter-field"><span>Student</span><select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{allowAll ? 'All students' : 'Select a student'}</option>
      {students.map((student) => <option key={student.student_id} value={student.student_id}>{student.student_name} · {student.student_email}</option>)}
    </select></label>
  )
}

export default StudentPicker
