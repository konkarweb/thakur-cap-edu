import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const EbookSection = ({ ebooks = [], loading = false }) => {
  const navigate = useNavigate()
  const [language, setLanguage] = useState(() => localStorage.getItem('ebook_language_preference') || 'hi')
  const changeLanguage = (value) => { setLanguage(value); localStorage.setItem('ebook_language_preference', value) }

  if (loading) return <div className="lms-empty-state"><span className="spinner-border" />Loading ebook library...</div>
  if (!ebooks.length) return <div className="lms-empty-state"><strong>No ebooks available yet</strong><span>New course resources will appear here.</span></div>

  return (
    <><div className="ebook-language-toolbar"><div><span className="lms-eyebrow">Learning language</span><strong>Choose your preferred ebook language</strong></div><div className="lms-segmented-control"><button type="button" className={language === 'hi' ? 'is-active' : ''} onClick={() => changeLanguage('hi')}>Hindi</button><button type="button" className={language === 'en' ? 'is-active' : ''} onClick={() => changeLanguage('en')}>English</button></div></div><div className="lms-library-grid">
      {ebooks.map((book, index) => {
        const progress = Math.min(100, Math.max(0, Number(book.progress) || 0))
        const useEnglish = language === 'en' && book.englishVideoId
        const selectedLanguage = useEnglish ? 'English' : 'Hindi'
        const selectedVideoId = useEnglish ? book.englishVideoId : book.hindiVideoId
        return (
          <article key={book.id} className="lms-ebook-card">
            <div className="lms-ebook-body">
              <div className="lms-ebook-heading">
                <div className="lms-ebook-icon" aria-hidden="true">{index + 1}</div>
                <div>
                  <span className="lms-eyebrow">Course ebook</span>
                  <h3>{book.title}</h3>
                  <small className="ebook-language-availability">{selectedLanguage}{language === 'en' && !book.englishVideoId ? ' · English unavailable, using Hindi' : ''}</small>
                </div>
                {book.completed && <span className="lms-status-pill is-submitted">Completed</span>}
              </div>
              <div className="ebook-variant-picker"><span>Watch in</span><div><button type="button" className={!useEnglish ? 'is-active' : ''} onClick={() => changeLanguage('hi')}>Hindi</button><button type="button" className={useEnglish ? 'is-active' : ''} disabled={!book.englishVideoId} onClick={() => changeLanguage('en')}>English{!book.englishVideoId ? ' unavailable' : ''}</button></div></div>
              <div className="lms-progress-label"><span>Your progress</span><strong>{Math.round(progress)}%</strong></div>
              <div className="lms-progress-track"><span style={{ width: `${progress}%` }} /></div>
              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => navigate(`/dashboard/ebook-player/${book.progress_id}`, { state: { book: { ...book, selectedLanguage, selectedVideoId } } })}
                disabled={!selectedVideoId}
              >
                {progress > 0 ? 'Continue learning' : 'Start ebook'}
              </button>
            </div>
          </article>
        )
      })}
    </div></>
  )
}

export default EbookSection
