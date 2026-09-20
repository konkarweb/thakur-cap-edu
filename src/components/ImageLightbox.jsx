import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './image-lightbox.css'

const clamp = (value) => Math.min(4, Math.max(.5, value))

const ImageLightbox = ({ images = [], initialIndex = 0, onClose }) => {
  const [index, setIndex] = useState(initialIndex)
  const [zoom, setZoom] = useState(1)
  const hasMany = images.length > 1
  const changeImage = (direction) => { setIndex((current) => (current + direction + images.length) % images.length); setZoom(1) }

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const keydown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && hasMany) changeImage(-1)
      if (event.key === 'ArrowRight' && hasMany) changeImage(1)
      if (event.key === '+' || event.key === '=') setZoom((value) => clamp(value + .25))
      if (event.key === '-') setZoom((value) => clamp(value - .25))
      if (event.key === '0') setZoom(1)
    }
    window.addEventListener('keydown', keydown)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', keydown) }
  }, [hasMany, images.length, onClose])

  if (!images.length) return null
  return createPortal(<div className="image-lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <header><div><strong>Image {index + 1} of {images.length}</strong><span>{Math.round(zoom * 100)}%</span></div><div className="image-lightbox-tools"><button type="button" onClick={() => setZoom((value) => clamp(value - .25))} disabled={zoom <= .5} aria-label="Zoom out">−</button><button type="button" onClick={() => setZoom(1)}>Reset</button><button type="button" onClick={() => setZoom((value) => clamp(value + .25))} disabled={zoom >= 4} aria-label="Zoom in">+</button><button type="button" className="is-close" onClick={onClose} aria-label="Close image viewer">×</button></div></header>
    <div className="image-lightbox-stage" onWheel={(event) => { event.preventDefault(); setZoom((value) => clamp(value + (event.deltaY < 0 ? .15 : -.15))) }}>
      {hasMany && <button type="button" className="image-lightbox-nav is-prev" onClick={() => changeImage(-1)} aria-label="Previous image">‹</button>}
      <div className="image-lightbox-scroll"><img src={images[index]} alt={`Attachment ${index + 1}`} style={{ width: `${zoom * 100}%` }} /></div>
      {hasMany && <button type="button" className="image-lightbox-nav is-next" onClick={() => changeImage(1)} aria-label="Next image">›</button>}
    </div>
    <footer><span>Mouse wheel or +/− to zoom · Scroll to inspect enlarged images · Esc to close</span></footer>
  </div>, document.body)
}

export default ImageLightbox
