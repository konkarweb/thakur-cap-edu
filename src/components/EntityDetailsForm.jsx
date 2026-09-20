import React, { useEffect, useState } from 'react'
import DatePicker from "react-datepicker"
import "react-datepicker/dist/react-datepicker.css"
import ImageUploadField from './ImageUploadField'

const parseDateOnly = (value) => {
  if (!value) return null
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const [, year, month, day] = match
  return new Date(Number(year), Number(month) - 1, Number(day))
}

const formatDateOnly = (date) => {
  if (!date) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const EntityDetailsForm = ({
  fields = [],
  data = {},
  onSave,
  loading = false,
  mode: initialMode = "view"
}) => {

  const [mode, setMode] = useState(initialMode)
  const [form, setForm] = useState({})
  const [original, setOriginal] = useState({})

  // Sync data → form
  useEffect(() => {

  const formData = { ...(data || {}) }

  fields.forEach(field => {

    if (
      (formData[field.key] === undefined ||
       formData[field.key] === null ||
       formData[field.key] === '') &&
      field.defaultValue !== undefined
    ) {
      formData[field.key] = field.defaultValue
    }

  })

  setForm(formData)
  setOriginal(formData)

}, [data, fields])

  // Sync mode
  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  const handleChange = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    try {
      // 🔥 Build FormData
      const formData = new FormData()

      Object.keys(form).forEach(key => {
        console.log(`Processing field ${key}:`, form[key])
        formData.append(key, form[key] ?? '')
      })

      console.log('Saving form data:', formData)
      const res = await onSave(form)

      if (res !== false) {
        setOriginal(form)
        setMode("view")
      }

    } catch (err) {
      console.error("Save failed", err)
      window.alert(err.response?.data?.error || err.message || 'Unable to save changes.')
    }
  }

  const handleCancel = () => {
    setForm(original)
    setMode("view")
  }

  // 🔥 FIXED dirty check
  const isDirty = Object.keys(form).some(
    key => JSON.stringify(form[key] ?? '') !== JSON.stringify(original[key] ?? '')
  )

  return (
    <>
      {/* Action buttons */}
      <div className="d-flex justify-content-end gap-2 mb-3">

        {mode === 'view' && (
          <button
            className="btn btn-sm btn-outline-primary"
            onClick={() => setMode('edit')}
          >
            ✏️ Edit
          </button>
        )}

        {mode === 'edit' && (
          <>
            <button
              className="btn btn-sm btn-success"
              onClick={handleSave}
              disabled={!isDirty || loading}
            >
              💾 Save
            </button>

            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={handleCancel}
              disabled={loading}
            >
              👁 Display
            </button>
          </>
        )}

      </div>

      {/* Fields */}
      <div className="row g-3">

        {fields.map(f => (
          <div className={f.col || "col-md-4"} key={f.key}>

            <label className="form-label">{f.label}</label>

            {mode === 'edit' ? (

              // 🔥 Custom render (like ReactQuill etc.)
              f.render ? (
                f.render(form[f.key], val => handleChange(f.key, val), mode)
              )

              // 🔥 SELECT FIX (convert to number if needed)
              : f.type === 'select' ? (
                <select
                  className="form-select"
                  value={form[f.key] ?? ''}
                  onChange={e =>
                    handleChange(
                      f.key,
                      isNaN(e.target.value)
                        ? e.target.value
                        : Number(e.target.value)
                    )
                  }
                >
                  <option value="">-- Select --</option>

                  {f.options?.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )

              // TEXTAREA
              : f.type === 'textarea' ? (
                <textarea
                  className="form-control"
                  rows={f.rows || 3}
                  value={form[f.key] ?? ''}
                  onChange={e => handleChange(f.key, e.target.value)}
                />
              )
              : f.type === 'image' ? (
                <ImageUploadField value={form[f.key]} onChange={value => handleChange(f.key, value)} />
              )
               // DATE
              : f.type === 'date' ? (
                <><br></br>
                <DatePicker
                  selected={parseDateOnly(form[f.key])}
                  onChange={date => handleChange(f.key, formatDateOnly(date))}
                  dateFormat="yyyy-MM-dd"
                   className="form-control"
                />
                </>
              )


              // INPUT
              : (
                <input
                  type={f.type || 'text'}
                  className="form-control"
                  value={form[f.key] ?? ''}
                  onChange={e => handleChange(f.key, e.target.value)}
                />
              )

            ) : (

              // VIEW MODE
              <div className="form-control-plaintext">
                {f.type === 'image' && form[f.key] ? (
                  <img src={form[f.key]} alt={f.label} style={{ width: 180, maxHeight: 120, objectFit: 'cover', borderRadius: 8 }} />
                ) : f.render
                  ? f.render(form[f.key], () => {}, mode)
                  : form[f.key] ?? '-'}
              </div>

            )}

          </div>
        ))}

      </div>
    </>
  )
}

export default EntityDetailsForm
