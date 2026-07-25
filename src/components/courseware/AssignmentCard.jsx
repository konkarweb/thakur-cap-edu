import React from 'react'
import { useNavigate } from 'react-router-dom'

const statusClass = (status) => {
  const normalized = String(status || '').toUpperCase()
  if (normalized === 'SUBMITTED') return 'is-submitted'
  if (normalized === 'EVALUATED') return 'is-evaluated'
  return 'is-pending'
}

const AssignmentCard = ({ assignment }) => {
  const navigate = useNavigate()
  const status = assignment.status || 'Pending'

  return (
    <article className="lms-assignment-card">
      <div className="lms-assignment-icon" aria-hidden="true">A</div>
      <div className="lms-assignment-copy">
        <div className="d-flex align-items-center gap-2 mb-1">
          <span className={`lms-status-pill ${statusClass(status)}`}>{status}</span>
          <span className="lms-assignment-label">Assignment</span>
        </div>
        <h4>{assignment.title}</h4>
        <p>{assignment.dueDate ? `Due ${assignment.dueDate}` : 'Complete this assignment as part of the chapter.'}</p>
      </div>
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        disabled={!assignment.submission_id}
        onClick={() => navigate(`/dashboard/assignment-submissions/${assignment.submission_id}`)}
      >
        View assignment
      </button>
    </article>
  )
}

export default AssignmentCard
