import React, { useEffect, useState } from 'react'
import { getStudents } from '../../api/students.api'

const StudentPicker = ({ value, onChange, allowAll = false, fetchStudents = getStudents, refreshKey = 0, allLabel = 'All students' }) => {
  const [students, setStudents] = useState([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    fetchStudents().then(({ data }) => {
      if (!Array.isArray(data?.data)) throw new Error('Invalid student list')
      if (!cancelled) { setStudents(data.data); setFailed(false) }
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [fetchStudents, refreshKey])
  return (
    <label className="tracker-filter-field"><span>Student</span><select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{allowAll ? allLabel : 'Select a student'}</option>
      {students.map((student) => <option key={student.student_id} value={student.student_id}>{student.student_name} · {student.student_email}</option>)}
      {value && !students.some(student => String(student.student_id) === String(value)) && <option value={value} disabled>Selected student</option>}
    </select>{failed && <small role="status">Unable to load students.</small>}</label>
  )
}

export default StudentPicker
