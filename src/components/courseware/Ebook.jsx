import React from 'react'
import { useNavigate } from 'react-router-dom'

const EbookSection = ({ ebooks = [], loading = false }) => {
  const navigate = useNavigate()

  if (loading) return <div className="lms-empty-state"><span className="spinner-border" />Loading ebook library...</div>
  if (!ebooks.length) return <div className="lms-empty-state"><strong>No ebooks available yet</strong><span>New course resources will appear here.</span></div>

  return (
    <div className="lms-library-grid">
      {ebooks.map((book, index) => {
        const progress = Math.min(100, Math.max(0, Number(book.progress) || 0))
        return (
          <article key={book.id} className="lms-ebook-card">
            <div className="lms-ebook-body">
              <div className="lms-ebook-heading">
                <div className="lms-ebook-icon" aria-hidden="true">{index + 1}</div>
                <div>
                  <span className="lms-eyebrow">Course ebook</span>
                  <h3>{book.title}</h3>
                </div>
                {book.completed && <span className="lms-status-pill is-submitted">Completed</span>}
              </div>
              <div className="lms-progress-label"><span>Your progress</span><strong>{Math.round(progress)}%</strong></div>
              <div className="lms-progress-track"><span style={{ width: `${progress}%` }} /></div>
              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => navigate(`/dashboard/ebook-player/${book.progress_id}`, { state: { book } })}
              >
                {progress > 0 ? 'Continue learning' : 'Start ebook'}
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export default EbookSection
