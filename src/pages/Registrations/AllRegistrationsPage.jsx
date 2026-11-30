import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import { getCourseTypes } from '../../api/dropdown.api'
import Breadcrumbs from '../../components/Breadcrumbs'
import DataTable from '../../components/DataTable'
import TableToolbar from '../../components/TableToolbar'
import { exportToCsv } from '../../utils/exportToCsv'
import { useHideFees } from '../../utils/feeVisibility'
import '../assignments/assignments-dashboard.css'

const displayFields = [
  ['CourseTitle', 'Course'], ['CourseType', 'Course type'], ['Fname', 'First name'],
  ['Lname', 'Last name'], ['EmailID', 'Email'], ['ContactNo', 'Phone'],
  ['PaymentStatus', 'Payment status'], ['Fees', 'Fees'], ['RegisteredOn', 'Registered on'],
]
const exportFields = [
  'RegID', 'CourceID', 'CourseTitle', 'CourseType', 'Fname', 'Mname', 'Lname', 'EmailID',
  'ContactNo', 'AlternateNo', 'State', 'City', 'Pincode', 'Address', 'PaymentMode',
  'PaymentStatus', 'Fees', 'TransactionID', 'OrderID', 'RegisteredOn',
]

export default function AllRegistrationsPage() {
  const navigate = useNavigate()
  const hideFees = useHideFees()
  const [rows, setRows] = useState([])
  const [types, setTypes] = useState([])
  const [type, setType] = useState('')
  const [courseId, setCourseId] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getCourseTypes().then(items => {
      if (!controller.signal.aborted) setTypes(items.map(item => item.CourseType))
    })
    api.get('/data/get_all_registrations', { signal: controller.signal, timeout: 30000 })
      .then(({ data }) => {
        if (!Array.isArray(data?.data)) throw new Error('Invalid registrations response')
        if (!controller.signal.aborted) setRows(data.data)
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.response?.data?.error || 'Unable to load registrations.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  const courses = useMemo(() => Array.from(new Map(rows.filter(row => row.CourceID && (!type || row.CourseType === type))
    .map(row => [String(row.CourceID), row.CourseTitle || `Course #${row.CourceID}`])))
    .sort((a, b) => a[1].localeCompare(b[1])), [rows, type])
  const query = search.trim().toLowerCase()
  const filtered = useMemo(() => rows.filter(row =>
    (!type || row.CourseType === type) &&
    (!courseId || String(row.CourceID) === courseId) &&
    (!query || [row.RegID, row.CourseTitle, row.CourseType, `${row.Fname || ''} ${row.Lname || ''}`,
      row.EmailID, row.ContactNo, row.PaymentStatus].some(value => String(value ?? '').toLowerCase().includes(query)))
  ), [rows, type, courseId, query])
  const visible = key => !hideFees || key !== 'Fees'
  const columns = [
    { key: 'RegID', label: 'Registration ID', onClick: row => {
      if (row.CourceID) navigate(`/dashboard/courses/${row.CourceID}/registrations/${row.RegID}`)
    } },
    ...displayFields.filter(([key]) => visible(key)).map(([key, label]) => ({ key, label })),
  ]

  return <section className="assignments-dashboard-page">
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'All Registrations', active: true }]} />
    <header className="assignment-workspace-hero">
      <h1>All Registrations</h1>
      <p>View registrations across courses and export the records you need.</p>
    </header>
    <div className="assignment-course-selector">
      <label>Course type
        <select value={type} onChange={event => { setType(event.target.value); setCourseId('') }}>
          <option value="">All course types</option>
          {types.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label>Course
        <select value={courseId} onChange={event => setCourseId(event.target.value)}>
          <option value="">All courses</option>
          {courses.map(([id, title]) => <option key={id} value={id}>{title} (#{id})</option>)}
        </select>
      </label>
    </div>
    {error ? <div className="alert alert-warning" role="alert">{error}</div> : <>
      <TableToolbar title="Registrations" count={filtered.length} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder="Search name, email, phone or course"
        actions={[{ label: 'Export CSV', disabled: loading || !filtered.length,
          onClick: () => exportToCsv(filtered, exportFields.filter(visible).map(key => ({ key })), 'Registrations') }]} />
      <DataTable columns={columns} data={filtered} loading={loading} />
    </>}
  </section>
}
