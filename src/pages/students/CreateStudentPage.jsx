import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import Breadcrumbs from '../../components/Breadcrumbs'
import { studentToolOptions } from '../../utils/studentToolAccess'

export default function CreateStudentPage() {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/admin/create_student', {
        full_name: form.get('full_name'),
        email: form.get('email'),
        password: form.get('password'),
        student_tool_access: Number(form.get('student_tool_access')),
      })
      navigate(`/dashboard/students/${data.user_id}`, { replace: true })
    } catch (error) {
      setError(error.response?.data?.error || 'Unable to create the student account.')
    } finally {
      setSaving(false)
    }
  }

  return <>
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' },
      { label: 'Students', to: '/dashboard/students' }, { label: 'Add Student', active: true }]} />
    <section className="card p-3 p-md-4">
      <h2 className="h4">Create student account</h2>
      <p>The student can sign in and use the selected tools without course enrollment.</p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="row g-3">
          <label className="col-md-6">Full name
            <input className="form-control" name="full_name" maxLength={100} required autoComplete="name" />
          </label>
          <label className="col-md-6">Email
            <input className="form-control" name="email" type="email" maxLength={150} required autoComplete="off" />
          </label>
          <label className="col-md-6">Initial password
            <input className="form-control" name="password" type="password" minLength={12} maxLength={72}
              required autoComplete="new-password" />
          </label>
          <label className="col-md-6">Tool access
            <select className="form-select" name="student_tool_access" defaultValue="" required>
              <option value="" disabled>Select access</option>
              {studentToolOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="col-12 d-flex gap-2">
            <button type="submit" className="btn btn-primary">{saving ? 'Creating…' : 'Create student'}</button>
            <Link to="/dashboard/students" className="btn btn-outline-secondary">Cancel</Link>
          </div>
        </fieldset>
      </form>
    </section>
  </>
}
