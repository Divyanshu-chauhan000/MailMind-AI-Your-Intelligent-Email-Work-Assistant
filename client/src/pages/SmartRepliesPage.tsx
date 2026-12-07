import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useEmails } from '../app/App'
import { PageHeader } from '../components/PageHeader'
import { productivityService } from '../services/productivityService'

export function SmartRepliesPage() {
  const { emails, emailsLoading, emailError } = useEmails()
  const navigate = useNavigate()
  const [suggestions, setSuggestions] = useState<Record<string, string>>({})
  const [pendingId, setPendingId] = useState('')
  const [error, setError] = useState('')

  const generateReply = async (emailId: string) => {
    const email = emails.find((item) => item.id === emailId)
    if (!email) return
    setPendingId(emailId)
    setError('')
    try {
      const preferences = await productivityService.getSettings()
      const token = localStorage.getItem('mailmind_token')
      if (!token) throw new Error('Please sign in again.')
      const response = await fetch('http://localhost:5000/api/ai/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          sender: email.sender,
          subject: email.subject,
          body: email.body.join('\n\n'),
          tone: preferences.settings.default_reply_tone,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || 'Unable to generate a reply')
      setSuggestions((current) => ({ ...current, [emailId]: result.reply }))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to generate a reply')
    } finally {
      setPendingId('')
    }
  }

  const useReply = (emailId: string) => {
    const email = emails.find((item) => item.id === emailId)
    const reply = suggestions[emailId]
    if (!email || !reply) return
    navigate('/compose', {
      state: {
        mode: 'reply',
        to: email.email,
        subject: email.subject.toLowerCase().startsWith('re:') ? email.subject : `Re: ${email.subject}`,
        body: reply,
        threadId: email.threadId,
        inReplyTo: email.rfcMessageId,
        references: [email.references, email.rfcMessageId].filter(Boolean).join(' '),
      },
    })
  }

  return (
    <section className="page-section">
      <PageHeader title="Smart Replies" description="Generate suggested responses for messages in your inbox" />
      {error && <div className="page-error" role="alert">{error}</div>}
      {emailError && <div className="page-error" role="alert">{emailError}</div>}
      <div className="reply-list">
        {emailsLoading && <p className="list-status">Loading inbox messages...</p>}
        {!emailsLoading && emails.map((email) => (
          <article className="reply-row" key={email.id}>
            <span className="contact-avatar" style={{ background: email.avatarColor }}>{email.avatar}</span>
            <div className="reply-main">
              <div className="reply-meta"><strong>{email.sender}</strong><time>{email.date} · {email.time}</time></div>
              <h2>{email.subject}</h2>
              <p className="reply-preview">{email.preview}</p>
              {suggestions[email.id] && <div className="suggested-reply"><span>Suggested reply</span><p>{suggestions[email.id]}</p></div>}
              <div className="reply-actions">
                {suggestions[email.id] ? (
                  <button className="primary-pill" onClick={() => useReply(email.id)}><Check size={16} /> Use reply</button>
                ) : (
                  <button className="primary-pill" onClick={() => void generateReply(email.id)} disabled={Boolean(pendingId)}>
                    {pendingId === email.id ? 'Generating...' : 'Generate reply'}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
        {!emailsLoading && !emails.length && <p className="list-status">Connect Gmail and load messages to generate smart replies.</p>}
      </div>
    </section>
  )
}
