import { useRef, useState, type ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bold, Italic, Underline, Link, List, Paperclip, Trash2, X } from 'lucide-react'
import { deleteGmailDraft, saveGmailDraft, sendGmailMessage, type GmailAttachmentUpload, type GmailMessageDraft } from '../services/gmailService'

interface ComposeContext {
  to?: string
  cc?: string
  bcc?: string
  subject?: string
  body?: string
  threadId?: string
  inReplyTo?: string
  references?: string
  draftId?: string
  mode?: 'reply' | 'forward' | 'new'
}

const fileToAttachment = (file: File): Promise<GmailAttachmentUpload> => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => {
    const result = reader.result
    if (typeof result !== 'string') {
      reject(new Error(`Unable to read ${file.name}`))
      return
    }
    resolve({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      dataBase64: result.split(',')[1] || '',
    })
  }
  reader.onerror = () => reject(new Error(`Unable to read ${file.name}`))
  reader.readAsDataURL(file)
})

export function ComposePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const context = (location.state as ComposeContext | null) || null
  const [to, setTo] = useState(context?.to || '')
  const [cc, setCc] = useState(context?.cc || '')
  const [bcc, setBcc] = useState(context?.bcc || '')
  const [subject, setSubject] = useState(context?.subject || '')
  const [body, setBody] = useState(context?.body || '')
  const [files, setFiles] = useState<File[]>([])
  const [draftId, setDraftId] = useState(context?.draftId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const writing = (tone: string) => {
    const texts: Record<string, string> = {
      Professional: 'Hi,\n\nI wanted to share a quick update on the current project and confirm our next steps.\n\nBest regards,',
      Friendly: 'Hi!\n\nJust checking in and sharing a quick update. Let me know if you have any questions.\n\nThanks,',
      'Fix Grammar': 'Thank you for sharing the latest update. I have reviewed the details and will provide my feedback by the agreed deadline.',
      Shorten: 'Thanks for the update. I’ll review this and follow up shortly.',
    }
    setBody(texts[tone])
  }

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || [])
    const combined = [...files, ...selected]
    if (combined.length > 10) {
      setError('You can attach up to 10 files.')
    } else if (combined.reduce((size, file) => size + file.size, 0) > 8 * 1024 * 1024) {
      setError('Total attachment size must be under 8 MB.')
    } else {
      setError('')
      setFiles(combined)
    }
    event.target.value = ''
  }

  const makePayload = async (): Promise<GmailMessageDraft> => ({
    to,
    cc,
    bcc,
    subject,
    body,
    threadId: context?.threadId,
    inReplyTo: context?.inReplyTo,
    references: context?.references,
    draftId,
    attachments: await Promise.all(files.map(fileToAttachment)),
  })

  const send = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await sendGmailMessage(await makePayload())
      setNotice('Message sent')
      setTimeout(() => navigate('/'), 700)
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Unable to send message')
    } finally {
      setBusy(false)
    }
  }

  const saveDraft = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await saveGmailDraft(await makePayload())
      setDraftId(result.draftId)
      setNotice('Draft saved')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save draft')
    } finally {
      setBusy(false)
    }
  }

  const discardDraft = async () => {
    if (!draftId) {
      navigate(-1)
      return
    }
    setBusy(true)
    setError('')
    try {
      await deleteGmailDraft(draftId)
      navigate(-1)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete draft')
      setBusy(false)
    }
  }

  const title = context?.mode === 'reply' ? 'Reply' : context?.mode === 'forward' ? 'Forward' : 'New Message'

  return (
    <div className="compose-page">
      <div className="compose-window">
        <header className="compose-header">
          <strong>{title}</strong>
          <span>{notice || (draftId ? 'Draft saved' : 'Draft')}</span>
          <button aria-label="Close" onClick={() => navigate(-1)} disabled={busy}><X size={18} /></button>
        </header>
        <div className="compose-field"><span>To</span><input aria-label="To" value={to} onChange={(event) => setTo(event.target.value)} placeholder="Email addresses separated by commas" /></div>
        <div className="compose-field"><span>Cc</span><input aria-label="Cc" value={cc} onChange={(event) => setCc(event.target.value)} /></div>
        <div className="compose-field"><span>Bcc</span><input aria-label="Bcc" value={bcc} onChange={(event) => setBcc(event.target.value)} /></div>
        <div className="compose-field subject"><input aria-label="Subject" placeholder="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} /></div>
        <textarea className="compose-editor" aria-label="Message" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write a message..." />
        {files.length > 0 && (
          <div className="compose-attachments">
            {files.map((file, index) => (
              <span key={`${file.name}-${index}`}>
                {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}>×</button>
              </span>
            ))}
          </div>
        )}
        {error && <p className="compose-error" role="alert">{error}</p>}
        <div className="ai-writing">
          <span>Help me write</span>
          {['Professional', 'Friendly', 'Fix Grammar', 'Shorten'].map((tone) => (
            <button type="button" key={tone} onClick={() => writing(tone)}>{tone}</button>
          ))}
        </div>
        <footer className="compose-footer">
          <button className="send-button" onClick={() => void send()} disabled={busy}>{busy ? 'Working...' : 'Send'}</button>
          <button className="format-button" aria-label="Bold" type="button"><Bold size={17} /></button>
          <button className="format-button" aria-label="Italic" type="button"><Italic size={17} /></button>
          <button className="format-button" aria-label="Underline" type="button"><Underline size={17} /></button>
          <button className="format-button" aria-label="Link" type="button"><Link size={17} /></button>
          <button className="format-button" aria-label="List" type="button"><List size={17} /></button>
          <input ref={fileInput} type="file" multiple hidden onChange={handleFiles} />
          <button className="format-button" aria-label="Attach files" type="button" onClick={() => fileInput.current?.click()}><Paperclip size={17} /></button>
          <button className="draft-button" onClick={() => void saveDraft()} disabled={busy}>Save draft</button>
          <button className="format-button delete-draft" onClick={() => void discardDraft()} aria-label="Delete draft" disabled={busy}><Trash2 size={17} /></button>
        </footer>
      </div>
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}
