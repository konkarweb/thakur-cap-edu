import React, { useState } from 'react'
import { formatToIST } from '../../utils/Intl.DateTimeFormat'
import './submission-chat.css'
import { SITE_URL } from '../../config/urls'
import ImageLightbox from '../../components/ImageLightbox'

const SubmissionItemCard = ({ item, currentUserId, onReply }) => {
  const baseUrl = SITE_URL
  const isMine = Number(item.user_id) === Number(currentUserId)
  const images = [item.image1, item.image2, item.image3, item.image4, item.image5].filter(Boolean).map((img) => /^https?:\/\//i.test(img) ? img : baseUrl + img)
  const [imageIndex, setImageIndex] = useState(null)
  const scrollToOriginal = () => { const element = document.getElementById(`submission-item-${item.reply_to_item_id}`); if (!element) return; element.scrollIntoView({ behavior: 'smooth', block: 'center' }); element.classList.add('is-reply-highlight'); window.setTimeout(() => element.classList.remove('is-reply-highlight'), 1800) }
  const replyExcerpt = String(item.reply_descr || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()
  

  return (
    <div id={`submission-item-${item.item_id}`} className={`submission-chat-row ${isMine ? 'is-mine' : 'is-other'}`}>
      <div
        className={`submission-chat-bubble ${isMine ? 'is-mine' : 'is-other'}`}
      >
        <div className="submission-chat-body">
          {item.reply_to_item_id && <button type="button" className="submission-reply-reference" onClick={scrollToOriginal}><span>Reply to {item.reply_user_name || 'message'}</span><strong>{replyExcerpt || (item.reply_image ? 'Image attachment' : 'Original message')}</strong></button>}

          {/* User Name */}
          
            <div
              className="mb-1"
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#0d6efd', // bootstrap primary
              }}
            >
              {item.user_full_name}
            </div>
          

          {/* Message */}
          <div
            className="submission-content"
            style={{ fontSize: '0.95rem' }}
            dangerouslySetInnerHTML={{ __html: item.descr }}
          />

          {/* Images */}
          <div className="mt-2 d-flex gap-2 flex-wrap">
            {images.map((imageUrl, idx) => {
                return <button type="button" className="submission-image-button" key={idx} onClick={() => setImageIndex(idx)} title="Open image viewer">
                  <img
                    src={imageUrl}
                    alt={`Discussion attachment ${idx + 1}`}
                    className="rounded border img-fluid"
                    style={{ maxWidth: '160px', cursor: 'zoom-in' }}
                  />
                </button>
              })}
          </div>

          {/* Footer: Timestamp */}
          <div className="d-flex justify-content-end mt-1">
            <small className="text-muted" style={{ fontSize: '0.7rem' }}>
              {formatToIST(item.uploaded_on)}
            </small>
          </div>
          <button type="button" className="submission-reply-action" onClick={() => onReply?.(item)}>↩ Reply</button>

        </div>
      </div>
      {imageIndex !== null && <ImageLightbox images={images} initialIndex={imageIndex} onClose={() => setImageIndex(null)} />}
    </div>
  )
}

export default SubmissionItemCard
