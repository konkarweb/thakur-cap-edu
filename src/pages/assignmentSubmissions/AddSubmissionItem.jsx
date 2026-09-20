import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactQuill from 'react-quill'
import 'react-quill/dist/quill.snow.css'
import { createSubmissionItem } from '../../api/students.api'

const AddSubmissionItem = ({ submissionId, onSuccess, replyTo, onCancelReply }) => {
  const [content, setContent] = useState('')
  const [images, setImages] = useState([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const inputRef = useRef(null)
  const previews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images])
  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews])

  const addImages = (files) => setImages((current) => [...current, ...files.filter((file) => file?.type?.startsWith('image/'))].slice(0, 5))
  const handlePaste = (event) => {
    const pasted = [...(event.clipboardData?.items || [])].filter((item) => item.kind === 'file' && item.type.startsWith('image/')).map((item) => item.getAsFile()).filter(Boolean)
    if (!pasted.length) return
    event.preventDefault(); addImages(pasted); setMessage(`${pasted.length} pasted image${pasted.length > 1 ? 's' : ''} attached.`)
  }
  const plainContent = content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()
  const handleSubmit = async () => {
    if (!plainContent && !images.length) return
    setSaving(true); setMessage('')
    const formData = new FormData(); formData.append('submission_id', submissionId); formData.append('descr', content); if (replyTo?.item_id) formData.append('reply_to_item_id', replyTo.item_id)
    images.forEach((file, index) => formData.append(`image${index + 1}`, file))
    try { await createSubmissionItem(formData); setContent(''); setImages([]); setMessage('Your response was submitted successfully.'); await onSuccess() }
    catch (requestError) { setMessage(requestError.response?.data?.error || 'Unable to submit your response.') }
    finally { setSaving(false) }
  }

  return <section className="unified-review-composer student-submission-composer" onPaste={handlePaste}>
    <header><div><span className="dashboard-kicker">Your response</span><h3>Reply to this assignment</h3><p>Write your answer or question and attach supporting screenshots in one place.</p></div></header>
    {replyTo && <div className="composer-reply-banner"><div><span>Replying to {replyTo.user_full_name}</span><strong>{String(replyTo.descr || '').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim() || 'Image attachment'}</strong></div><button type="button" onClick={onCancelReply} aria-label="Cancel reply">×</button></div>}
    <div className="unified-review-editor"><ReactQuill value={content} onChange={setContent} placeholder="Write your assignment response or message... You can paste an image with Ctrl+V." /></div>
    <div className="review-attachment-zone" onClick={() => inputRef.current?.click()}><input ref={inputRef} type="file" multiple accept="image/*" onChange={(event) => addImages([...event.target.files])} /><div><strong>Attach or paste images</strong><span>Click to browse or paste screenshots with Ctrl+V, up to 5 images.</span></div><button type="button">Choose images</button></div>
    {previews.length > 0 && <div className="review-image-previews">{previews.map((preview, index) => <figure key={preview.url}><img src={preview.url} alt={`Attachment ${index + 1}`} /><button type="button" onClick={(event) => { event.stopPropagation(); setImages((current) => current.filter((_, itemIndex) => itemIndex !== index)) }} aria-label="Remove image">×</button><figcaption>{preview.file.name}</figcaption></figure>)}</div>}
    <footer><span>{images.length}/5 images attached</span><button type="button" className="btn btn-primary" disabled={saving || (!plainContent && !images.length)} onClick={handleSubmit}>{saving ? 'Submitting...' : 'Submit response'}</button></footer>
    {message && <div className="review-composer-message">{message}</div>}
  </section>
}

export default AddSubmissionItem
