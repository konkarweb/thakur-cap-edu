import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Breadcrumbs from '../../components/Breadcrumbs'
import DataTable from '../../components/DataTable'
import TableToolbar from '../../components/TableToolbar'
import { deleteCourseOffering, getCourseOfferings } from '../../api/students.api'

const CourseOfferingsPage = () => {
  const navigate = useNavigate()
  const [offerings, setOfferings] = useState([])
  const [loading, setLoading] = useState(true)

  const loadOfferings = () => {
    setLoading(true)
    return getCourseOfferings()
      .then((response) => setOfferings(response.data?.data || []))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadOfferings()
  }, [])

  const columns = [
    { key: 'course_type', label: 'Course Type', onClick: (row) => navigate(`/dashboard/course-offerings/${encodeURIComponent(row.course_type)}`) },
    { key: 'title', label: 'Public Title' },
    { key: 'menu_subtitle', label: 'Menu Subtitle' },
    { key: 'subtitle', label: 'Subtitle' },
    { key: 'is_active', label: 'Visible' },
    { key: 'show_on_home', label: 'On Home Page' },
    { key: 'updated_at', label: 'Last Updated' },
  ]

  const actions = [{
    type: 'row',
    label: 'Delete',
    icon: '🗑',
    className: 'btn btn-sm btn-outline-danger',
    confirm: true,
    confirmMessage: (row) => `Delete the “${row.course_type}” offering and course type? This cannot be undone.`,
    api: (row) => deleteCourseOffering(row.course_type),
    onSuccess: () => loadOfferings(),
  }]

  return <div>
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Course Offerings', active: true }]} />
    <TableToolbar title="Course Offerings" count={offerings.length} actions={[{
      label: 'Create Course Offering', icon: '➕', className: 'btn btn-primary btn-sm',
      onClick: () => navigate('/dashboard/course-offerings/new'),
    }]} />
    <DataTable columns={columns} data={offerings} loading={loading} actions={actions} />
  </div>
}

export default CourseOfferingsPage
