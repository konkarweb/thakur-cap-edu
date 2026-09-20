import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactQuill from 'react-quill'
import { reviewAssignmentSubmission } from '../../api/students.api'

const ReviewComposer = ({ submissionId, onSuccess, replyTo, onCancelReply }) => {
  const [status, setStatus] = useState('APPROVED')
  const [comment, setComment] = useState('')
  const [images, setImages] = useState([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const inputRef = useRef(null)
  const previews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images])
  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews])
  const addImages = (files) => setImages((current) => [...current, ...files.filter((file) => file.type.startsWith('image/'))].slice(0,5))
  const handlePaste = (event) => { const pasted = [...(event.clipboardData?.items || [])].filter((item) => item.kind === 'file' && item.type.startsWith('image/')).map((item) => item.getAsFile()).filter(Boolean); if (pasted.length) { event.preventDefault(); addImages(pasted); setMessage(`${pasted.length} pasted image${pasted.length > 1 ? 's' : ''} attached.`) } }
  const plainText = comment.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim()
  const submit = async () => {
    if (!plainText && !images.length) return
    const formData = new FormData(); formData.append('submission_id',submissionId); formData.append('status',status); formData.append('comment',comment); if(replyTo?.item_id)formData.append('reply_to_item_id',replyTo.item_id); images.forEach((file,index)=>formData.append(`image${index+1}`,file))
    setSaving(true); setMessage('')
    try { await reviewAssignmentSubmission(formData); setComment(''); setImages([]); onCancelReply?.(); setMessage('Review, status and attachments saved successfully.'); await onSuccess() }
    catch (requestError) { setMessage(requestError.response?.data?.error || 'Unable to save review.') }
    finally { setSaving(false) }
  }
  return <section className="unified-review-composer reviewer-composer" onPaste={handlePaste}><header><div><span className="dashboard-kicker">Reviewer decision</span><h3>Review student submission</h3><p>Write feedback, choose the outcome, and attach supporting screenshots in one place.</p></div><label><span>Decision</span><select value={status} onChange={(event)=>setStatus(event.target.value)}><option value="APPROVED">Approved</option><option value="INCORRECT_ANSWER">Incorrect answer</option><option value="NEEDS_CHANGES">Needs changes</option></select></label></header>{replyTo&&<div className="composer-reply-banner"><div><span>Replying to {replyTo.user_full_name}</span><strong>{String(replyTo.descr||'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim()||'Image attachment'}</strong></div><button type="button" onClick={onCancelReply} aria-label="Cancel reply">×</button></div>}<div className="unified-review-editor"><ReactQuill value={comment} onChange={setComment} placeholder="Explain what was done well and what the student should improve... Paste an image here with Ctrl+V." /></div><div className="review-attachment-zone" onClick={()=>inputRef.current?.click()}><input ref={inputRef} type="file" multiple accept="image/*" onChange={(event)=>addImages([...event.target.files])} /><div><strong>Attach or paste images</strong><span>Click to browse, paste with Ctrl+V, up to 5 images.</span></div><button type="button">Choose images</button></div>{previews.length>0&&<div className="review-image-previews">{previews.map((preview,index)=><figure key={preview.url}><img src={preview.url} alt={`Review attachment ${index+1}`} /><button type="button" onClick={()=>setImages((current)=>current.filter((_,itemIndex)=>itemIndex!==index))} aria-label="Remove image">×</button><figcaption>{preview.file.name}</figcaption></figure>)}</div>}<footer><span>{images.length}/5 images attached</span><button type="button" className="btn btn-primary" disabled={saving||(!plainText&&!images.length)} onClick={submit}>{saving?'Saving review...':'Send review & update status'}</button></footer>{message&&<div className="review-composer-message">{message}</div>}</section>
}
export default ReviewComposer
