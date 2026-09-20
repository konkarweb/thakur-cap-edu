import React from 'react'

const emptySection = () => ({ title: '', items: [] })

const CourseSectionsEditor = ({ value = [], onChange, mode = 'view' }) => {
  const sections = Array.isArray(value) ? value : []
  const updateSection = (index, patch) => onChange(sections.map((section, itemIndex) => itemIndex === index ? { ...section, ...patch } : section))
  const moveSection = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= sections.length) return
    const next = [...sections]; [next[index], next[target]] = [next[target], next[index]]; onChange(next)
  }
  const updateItem = (sectionIndex, itemIndex, text) => updateSection(sectionIndex, {
    items: (sections[sectionIndex].items || []).map((item, index) => index === itemIndex ? text : item),
  })

  if (mode === 'view') return <div className="d-grid gap-3">
    {sections.length ? sections.map((section, index) => <div className="border rounded p-3" key={`${section.title}-${index}`}>
      <strong>{section.title || `Section ${index + 1}`}</strong>
      {!!section.items?.length && <ul className="mb-0 mt-2">{section.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>}
    </div>) : <span className="text-muted">No offering sections added.</span>}
  </div>

  return <div className="d-grid gap-3">
    {sections.map((section, sectionIndex) => <div className="border rounded p-3 bg-light" key={sectionIndex}>
      <div className="d-flex gap-2 align-items-center mb-3">
        <input className="form-control fw-semibold" placeholder="Section heading, e.g. What You Will Learn" value={section.title || ''} onChange={(event) => updateSection(sectionIndex, { title: event.target.value })} />
        <button type="button" className="btn btn-outline-secondary btn-sm" disabled={sectionIndex === 0} onClick={() => moveSection(sectionIndex, -1)} aria-label="Move section up">↑</button>
        <button type="button" className="btn btn-outline-secondary btn-sm" disabled={sectionIndex === sections.length - 1} onClick={() => moveSection(sectionIndex, 1)} aria-label="Move section down">↓</button>
        <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => onChange(sections.filter((_, index) => index !== sectionIndex))}>Remove</button>
      </div>
      <div className="d-grid gap-2">
        {(section.items || []).map((item, itemIndex) => <div className="d-flex gap-2" key={itemIndex}>
          <input className="form-control" placeholder="Bullet item" value={item} onChange={(event) => updateItem(sectionIndex, itemIndex, event.target.value)} />
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => updateSection(sectionIndex, { items: section.items.filter((_, index) => index !== itemIndex) })} aria-label="Remove item">×</button>
        </div>)}
        <button type="button" className="btn btn-outline-primary btn-sm align-self-start" onClick={() => updateSection(sectionIndex, { items: [...(section.items || []), ''] })}>+ Add bullet item</button>
      </div>
    </div>)}
    <button type="button" className="btn btn-outline-primary" onClick={() => onChange([...sections, emptySection()])}>+ Add offering section</button>
  </div>
}

export default CourseSectionsEditor
