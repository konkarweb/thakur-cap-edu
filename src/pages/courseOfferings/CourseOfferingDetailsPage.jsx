import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../../components/Breadcrumbs'
import EntityDetailsForm from '../../components/EntityDetailsForm'
import CourseSectionsEditor from '../../components/CourseSectionsEditor'
import { LMS_ALL, hasLmsFeature, lmsFeatures } from '../../utils/lmsFeatures'
import { getCourseOffering, updateCourseOffering, uploadCourseOfferingImage } from '../../api/students.api'

const fields = [
  { key: 'lms_features', label: 'LMS features', col: 'col-md-12', render: (value, onChange, mode) => (
    <fieldset disabled={mode !== 'edit'} className="d-flex gap-3 flex-wrap">
      {lmsFeatures.map(({ bit, label }) => <label key={bit} className="d-flex align-items-center gap-2">
        <input type="checkbox" checked={hasLmsFeature(value, bit)}
          onChange={event => onChange(event.target.checked ? Number(value) | bit : Number(value) & ~bit)} />
        {label}
      </label>)}
    </fieldset>
  ) },
  { key: 'course_type', label: 'Course Type', col: 'col-md-6' },
  { key: 'type_description', label: 'Course Type Description', col: 'col-md-6' },
  { key: 'title', label: 'Public Course Title', col: 'col-md-6' },
  { key: 'subtitle', label: 'Public Subtitle', col: 'col-md-6', type: 'textarea', rows: 3 },
  { key: 'menu_subtitle', label: 'Header Menu Subtitle', col: 'col-md-6', help: 'Short text shown below the program name in the website header.' },
  { key: 'overview', label: 'Program Overview', col: 'col-md-12', type: 'textarea', rows: 5 },
  { key: 'highlights_text', label: 'Highlights (one per line)', col: 'col-md-12', type: 'textarea', rows: 7 },
  { key: 'sections', label: 'Offering Sections', col: 'col-md-12', render: (value, onChange, mode) => <CourseSectionsEditor value={value} onChange={onChange} mode={mode} /> },
  { key: 'image_url', label: 'Course Offering Image', col: 'col-md-12', type: 'image' },
  { key: 'is_active', label: 'Visible on Registration Website', col: 'col-md-6', type: 'select', options: [{ label: 'Yes', value: 1 }, { label: 'No', value: 0 }] },
  { key: 'show_on_home', label: 'Show on Registration Home Page', col: 'col-md-6', type: 'select', options: [{ label: 'Yes', value: 1 }, { label: 'No', value: 0 }] },
]

const normalize = (data = {}, fallbackType = '') => ({
  course_type: data.course_type || fallbackType,
  type_description: data.type_description || data.subtitle || '',
  title: data.title || '', subtitle: data.subtitle || '', menu_subtitle: data.menu_subtitle || '', overview: data.overview || '',
  highlights_text: (data.highlights || []).join('\n'),
  sections: data.sections || [],
  lms_features: Number(data.lms_features ?? LMS_ALL),
  image_url: data.image_url || '', is_active: Number(data.is_active ?? 1), show_on_home: Number(data.show_on_home ?? 1),
})

const CourseOfferingDetailsPage = () => {
  const { courseType } = useParams()
  const navigate = useNavigate()
  const isNew = courseType === 'new'
  const [offering, setOffering] = useState(isNew ? normalize() : null)
  const stableFields = useMemo(() => fields, [])

  useEffect(() => {
    if (isNew) return
    getCourseOffering(courseType).then((response) => setOffering(normalize(response.data?.data, courseType)))
  }, [courseType, isNew])

  if (!offering) return <div className="dashboard-loading"><span className="spinner-border spinner-border-sm" /> Loading offering…</div>

  const save = async (data) => {
    const sections = (data.sections || []).map((section) => ({
      title: String(section.title || '').trim(),
      items: (section.items || []).map((item) => String(item).trim()).filter(Boolean),
    })).filter((section) => section.title || section.items.length)
    const type = String(data.course_type || '').trim()
    if (!type || !String(data.title || '').trim()) { window.alert('Course Type and Public Course Title are required.'); return false }
    let imageUrl = data.image_url
    if (data.image_url instanceof File) {
      const upload = await uploadCourseOfferingImage(data.image_url)
      imageUrl = upload.data?.url
    }
    await updateCourseOffering({
      course_type: type, type_description: data.type_description, title: data.title,
      subtitle: data.subtitle, menu_subtitle: data.menu_subtitle, overview: data.overview,
      highlights: String(data.highlights_text || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean),
      sections, image_url: imageUrl, is_active: Number(data.is_active), show_on_home: Number(data.show_on_home),
      lms_features: data.lms_features,
    })
    setOffering(normalize({ ...data, sections, image_url: imageUrl, highlights: String(data.highlights_text || '').split(/\r?\n/).filter(Boolean) }))
    navigate(`/dashboard/course-offerings/${encodeURIComponent(type)}`, { replace: true })
    return true
  }

  return <div>
    <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Course Offerings', to: '/dashboard/course-offerings' }, { label: isNew ? 'New Offering' : offering.title, active: true }]} />
    <div className="dashboard-section-heading"><div><span className="dashboard-kicker">Registration website</span><h3>{isNew ? 'Create Course Offering' : offering.title}</h3></div></div>
    <EntityDetailsForm data={offering} fields={stableFields} onSave={save} mode={isNew ? 'edit' : 'view'} />
  </div>
}

export default CourseOfferingDetailsPage
