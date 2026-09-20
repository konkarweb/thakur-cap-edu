import React, { useState } from 'react'
import ImageLightbox from '../../components/ImageLightbox'
import { SITE_URL } from '../../config/urls'

const AssignmentTaskCard = ({ assignment }) => {
  const [imageIndex, setImageIndex] = useState(null)
  if (!assignment) return null

  const images = [assignment.image1, assignment.image2, assignment.image3, assignment.image4, assignment.image5, assignment.image6, assignment.image7]
    .filter(Boolean)
    .map((img) => /^https?:\/\//i.test(img) ? img : SITE_URL + img)

  return <div className="card mb-4 shadow-sm border-0"><div className="card-body">
    <div className="d-flex justify-content-between align-items-start mb-2"><h5 className="fw-semibold mb-0">{assignment.title}</h5>{assignment.due_date && <span className="badge bg-warning-subtle text-dark">Due: {assignment.due_date}</span>}</div>
    <div className="mt-3" style={{ lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: assignment.description }} />
    {images.length > 0 && <><hr /><div className="row g-3">{images.map((img, idx) => <div className="col-md-3 col-sm-4 col-6" key={img}><button type="button" className="assignment-image-button" onClick={() => setImageIndex(idx)} title="Open image viewer"><img src={img} alt={`Assignment attachment ${idx + 1}`} className="img-fluid rounded border" /></button></div>)}</div></>}
    {imageIndex !== null && <ImageLightbox images={images} initialIndex={imageIndex} onClose={() => setImageIndex(null)} />}
  </div></div>
}

export default AssignmentTaskCard
