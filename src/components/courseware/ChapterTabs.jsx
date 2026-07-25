import React from 'react'

const ChapterTabs = ({ chapters, selectedChapter, onSelect }) => (
  <aside className="lms-curriculum-panel">
    <div className="lms-panel-heading">
      <span className="lms-eyebrow">Course curriculum</span>
      <strong>{chapters.length} chapter{chapters.length === 1 ? '' : 's'}</strong>
    </div>

    <div className="lms-chapter-list">
      {chapters.map((chapter, index) => (
        <button
          type="button"
          key={chapter.id}
          onClick={() => onSelect(chapter)}
          className={`lms-chapter-item ${selectedChapter?.id === chapter.id ? 'is-active' : ''}`}
        >
          <span className="lms-chapter-number">{String(index + 1).padStart(2, '0')}</span>
          <span>
            <strong>{chapter.title}</strong>
            <small>{chapter.subTitle || `Chapter ${index + 1}`}</small>
          </span>
          <span className="lms-chapter-arrow" aria-hidden="true">›</span>
        </button>
      ))}
    </div>
  </aside>
)

export default ChapterTabs
