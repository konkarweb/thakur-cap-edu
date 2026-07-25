import React from 'react'
import { useNavigate } from 'react-router-dom'

const TopicCard = ({ topic, index = 0 }) => {
  const navigate = useNavigate()

  return (
    <article className="lms-resource-card">
      <div className="lms-resource-icon" aria-hidden="true">{String(index + 1).padStart(2, '0')}</div>
      <div className="lms-resource-copy">
        <span className="lms-resource-type">Study topic</span>
        <h4>{topic.title}</h4>
        <p>Open the lesson material and continue learning at your own pace.</p>
        <div className="lms-resource-meta">
          <span>Lesson</span>
          {topic.pdfUrl && <span>PDF resource included</span>}
        </div>
      </div>
      <div className="lms-resource-actions">
        {topic.pdfUrl && (
          <a href={topic.pdfUrl} target="_blank" rel="noreferrer" className="btn btn-light btn-sm">
            Open PDF
          </a>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/dashboard/topics/${topic.id}`)}>
          Start lesson
        </button>
      </div>
    </article>
  )
}

export default TopicCard
