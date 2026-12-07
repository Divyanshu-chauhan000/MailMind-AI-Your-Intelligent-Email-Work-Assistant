import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Archive, ArrowLeft, ChevronDown, Download, Forward, MoreVertical, Printer, Reply, Sparkles, Star, Trash2, X, Paperclip } from 'lucide-react'
import { useEmails, useAuth } from '../app/App'
import { downloadGmailAttachment, performMessageAction } from '../services/gmailService'
import { productivityService } from '../services/productivityService'

interface EmailAnalysis {
  priority: 'Important' | 'Normal' | 'Low'
  category: string
  tasks: { title: string; responsiblePerson?: string | null; dueDate?: string | null }[]
  deadlines: { date?: string | null; text: string; explicit: boolean }[]
  followUpNeeded: boolean
  followUpReason?: string | null
}

export function EmailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { emails, setEmails, updateEmail } = useEmails()
  const { token } = useAuth()
  const email = emails.find((item) => item.id === id)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiResult, setAiResult] = useState('')
  const [aiResultType, setAiResultType] = useState<'summary' | 'reply' | ''>('')
  const [aiLoading, setAiLoading] = useState('')
  const [aiError, setAiError] = useState('')
  const [messageError, setMessageError] = useState('')
  const [messageBusy, setMessageBusy] = useState(false)
  const [downloadingId, setDownloadingId] = useState('')
  const [analysis, setAnalysis] = useState<EmailAnalysis | null>(null)
  const [savingTask, setSavingTask] = useState('')
  const [savedTaskTitles, setSavedTaskTitles] = useState<Set<string>>(new Set())

  if (!email) return <div className="empty-state"><h2>Message not found</h2><button className="text-button" onClick={() => navigate('/')}>Back to inbox</button></div>

  const runMessageAction = async (action: 'archive' | 'delete' | 'star' | 'unstar') => {
    if (action === 'delete' && !window.confirm('Move this message to Trash?')) return
    setMessageError('')
    setMessageBusy(true)
    try {
      await performMessageAction(email.id, action)
      if (action === 'archive' || action === 'delete') {
        setEmails((current) => current.filter((item) => item.id !== email.id))
        navigate('/')
      } else {
        updateEmail(email.id, { starred: action === 'star' })
      }
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to update this message.')
    } finally {
      setMessageBusy(false)
    }
  }

  const downloadAttachment = async (attachmentId: string, filename: string) => {
    setMessageError('')
    setDownloadingId(attachmentId)
    try {
      const file = await downloadGmailAttachment(email.id, attachmentId)
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to download attachment.')
    } finally {
      setDownloadingId('')
    }
  }

  const openCompose = (mode: 'reply' | 'forward') => {
    const replySubject = email.subject.toLowerCase().startsWith('re:') ? email.subject : `Re: ${email.subject}`
    navigate('/compose', {
      state: {
        mode,
        to: mode === 'reply' ? email.email : '',
        subject: mode === 'reply' ? replySubject : `Fwd: ${email.subject}`,
        body: mode === 'forward'
          ? `\n\n---------- Forwarded message ----------\nFrom: ${email.sender} <${email.email}>\nSubject: ${email.subject}\n\n${email.body.join('\n\n')}`
          : '',
        threadId: mode === 'reply' ? email.threadId : undefined,
        inReplyTo: mode === 'reply' ? email.rfcMessageId : undefined,
        references: mode === 'reply'
          ? [email.references, email.rfcMessageId].filter(Boolean).join(' ')
          : undefined,
      },
    })
  }

  const runAction = async (action: string) => {
    setAiError('')
    setAiResult('')
    setAnalysis(null)
    if (!['Generate Reply', 'Summarize', 'Analyze email'].includes(action)) {
      return
    }

    setAiLoading(action)
    try {
      const endpoint = action === 'Summarize' ? 'summarize' : action === 'Analyze email' ? 'analyze' : 'reply'
      const tone = action === 'Generate Reply' ? (await productivityService.getSettings()).settings.default_reply_tone : undefined
      const response = await fetch(`http://localhost:5000/api/ai/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sender: email.sender,
          subject: email.subject,
          body: email.body.join('\n\n'),
          tone,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'AI request failed')
      if (action === 'Analyze email') {
        setAnalysis(data.analysis)
        setAiResult('')
        return
      }
      setAnalysis(null)
      setAiResultType(action === 'Summarize' ? 'summary' : 'reply')
      setAiResult(action === 'Summarize' ? data.summary : data.reply)
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Unable to reach MailMind AI')
    } finally {
      setAiLoading('')
    }
  }

  const saveExtractedTask = async (task: EmailAnalysis['tasks'][number]) => {
    setSavingTask(task.title)
    setAiError('')
    try {
      const existing = (await productivityService.listTasks()).tasks.some(
        (saved) => saved.email_id === email.id && saved.title === task.title,
      )
      if (existing) {
        setSavedTaskTitles((current) => new Set(current).add(task.title))
        return
      }
      await productivityService.createTask({
        title: task.title,
        description: task.responsiblePerson ? `Responsible: ${task.responsiblePerson}` : undefined,
        dueDate: task.dueDate || undefined,
        priority: analysis?.priority === 'Important' ? 'High' : analysis?.priority === 'Low' ? 'Low' : 'Medium',
        emailId: email.id,
      })
      setSavedTaskTitles((current) => new Set(current).add(task.title))
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Unable to save task')
    } finally {
      setSavingTask('')
    }
  }

  return (
    <section className="email-page">
      <div className="email-reading-layout">
        <article className="email-reading">
          <div className="email-toolbar">
            <button className="icon-button" onClick={() => navigate('/')} aria-label="Back"><ArrowLeft size={20} /></button>
            <button className="icon-button" title="Archive" onClick={() => void runMessageAction('archive')} disabled={messageBusy}><Archive size={18} /></button>
            <button className="icon-button" title="Delete" onClick={() => void runMessageAction('delete')} disabled={messageBusy}><Trash2 size={18} /></button>
            <button className="icon-button" title="More"><MoreVertical size={18} /></button>
            <span className="toolbar-spacer" />
            <button className="icon-button" title="Print"><Printer size={18} /></button>
            <button className="icon-button star-button" onClick={() => void runMessageAction(email.starred ? 'unstar' : 'star')} disabled={messageBusy}>
              <Star size={18} fill={email.starred ? '#FBBC04' : 'none'} />
            </button>
            <button className="icon-button ai-mobile-button" onClick={() => setAiOpen(true)}><Sparkles size={18} /></button>
          </div>

          <div className="email-content">
            {messageError && <p className="email-action-error" role="alert">{messageError}</p>}
            <div className="email-subject-row">
              <h1>{email.subject}</h1>
              <span className="inbox-label">Inbox</span>
            </div>
            <header className="sender-header">
              <span className="sender-avatar" style={{ background: email.avatarColor }}>{email.avatar}</span>
              <div className="sender-details">
                <strong>{email.sender}</strong>
                <span>{email.email} <ChevronDown size={13} /></span>
                <small>to me</small>
              </div>
              <time>{email.date} · {email.time}</time>
            </header>
            <div className="email-body">
              {email.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
            {(email.attachments?.length || email.attachment) && (
              <div className="email-attachments">
                {(email.attachments || []).map((attachment) => (
                  <div className="attachment-row" key={attachment.id}>
                    <Paperclip size={20} />
                    <div><strong>{attachment.filename}</strong><span>{attachment.mimeType} · {Math.max(1, Math.round(attachment.size / 1024))} KB</span></div>
                    <button className="icon-button" aria-label={`Download ${attachment.filename}`} onClick={() => void downloadAttachment(attachment.id, attachment.filename)} disabled={downloadingId === attachment.id}>
                      {downloadingId === attachment.id ? '…' : <Download size={18} />}
                    </button>
                  </div>
                ))}
                {!email.attachments?.length && email.attachment && <div className="attachment-row"><Paperclip size={20} /><div><strong>{email.attachment}</strong><span>Attachment</span></div></div>}
              </div>
            )}
            <div className="email-actions">
              <button onClick={() => openCompose('reply')}><Reply size={17} /> Reply</button>
              <button onClick={() => openCompose('forward')}><Forward size={17} /> Forward</button>
            </div>
          </div>
        </article>

        {aiOpen && <button className="ai-backdrop" aria-label="Close assistant" onClick={() => setAiOpen(false)} />}
        <aside className={`ai-panel ${aiOpen ? 'open' : ''}`}>
          <div className="ai-panel-header">
            <span className="ai-icon"><Sparkles size={18} /></span>
            <div><strong>MailMind assistant</strong><small>Works with this message</small></div>
            <button className="icon-button ai-close" onClick={() => setAiOpen(false)} aria-label="Close assistant"><X size={18} /></button>
          </div>
          <div className="quick-actions">
            {['Summarize', 'Generate Reply', 'Analyze email'].map((action) => (
              <button key={action} onClick={() => runAction(action)} disabled={Boolean(aiLoading)}>{aiLoading === action ? 'Working...' : action}</button>
            ))}
          </div>
          {aiError && <p className="ai-error">{aiError}</p>}
          {analysis && (
            <div className="ai-result">
              <strong>Email analysis</strong>
              <p>Priority: {analysis.priority} · Category: {analysis.category}</p>
              {analysis.deadlines.map((deadline, index) => <p key={`${deadline.text}-${index}`}>{deadline.date || 'Date not specified'}: {deadline.text}</p>)}
              {analysis.followUpNeeded && <p>Follow-up suggested{analysis.followUpReason ? `: ${analysis.followUpReason}` : '.'}</p>}
              <strong>Action items</strong>
              {analysis.tasks.length ? analysis.tasks.map((task, index) => (
                <div className="ai-task" key={`${task.title}-${index}`}>
                  <p>{task.title}{task.dueDate ? ` · Due ${task.dueDate}` : ''}</p>
                  <button disabled={savedTaskTitles.has(task.title) || savingTask === task.title} onClick={() => void saveExtractedTask(task)}>
                    {savedTaskTitles.has(task.title) ? 'Added to tasks' : savingTask === task.title ? 'Saving...' : 'Add task'}
                  </button>
                </div>
              )) : <p>No clear action items found.</p>}
            </div>
          )}
          {aiResult && (
            <div className="ai-result">
              <strong>{aiResultType === 'summary' ? 'Summary' : 'Suggested reply'}</strong>
              <p>{aiResult}</p>
              {aiResultType === 'reply' && <button onClick={() => navigate('/compose', {
                state: {
                  mode: 'reply',
                  to: email.email,
                  subject: email.subject.toLowerCase().startsWith('re:') ? email.subject : `Re: ${email.subject}`,
                  body: aiResult,
                  threadId: email.threadId,
                  inReplyTo: email.rfcMessageId,
                  references: [email.references, email.rfcMessageId].filter(Boolean).join(' '),
                },
              })}>Use this reply</button>}
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
