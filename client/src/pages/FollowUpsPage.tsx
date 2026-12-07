import { useEffect, useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useEmails } from '../app/App'
import { PageHeader } from '../components/PageHeader'
import { productivityService, type SavedFollowUp } from '../services/productivityService'

const dateLabel = (value: string | null) => value
  ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' })
  : 'Not scheduled'

export function FollowUpsPage() {
  const { emails } = useEmails()
  const navigate = useNavigate()
  const [followUps, setFollowUps] = useState<SavedFollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingId, setPendingId] = useState<number | string>('')

  const loadFollowUps = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await productivityService.listFollowUps()
      setFollowUps(result.followUps)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load follow-ups')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadFollowUps() }, [])

  const addFollowUp = async (emailId: string) => {
    const email = emails.find((item) => item.id === emailId)
    if (!email) return
    setPendingId(emailId)
    setError('')
    try {
      await productivityService.createFollowUp({
        emailId: email.id,
        recipientName: email.sender,
        subject: email.subject,
      })
      await loadFollowUps()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save follow-up')
    } finally {
      setPendingId('')
    }
  }

  const generateDraft = async (item: SavedFollowUp) => {
    const email = emails.find((candidate) => candidate.id === item.email_id)
    if (!email) {
      setError('The source email is not currently available. Refresh your inbox and try again.')
      return
    }
    setPendingId(item.id)
    setError('')
    try {
      const preferences = await productivityService.getSettings()
      const result = await productivityService.generateFollowUp({
        sender: email.sender,
        subject: email.subject,
        body: email.body.join('\n\n'),
        tone: preferences.settings.default_reply_tone,
      })
      await productivityService.updateFollowUp(item.id, Boolean(item.completed), result.draft)
      setFollowUps((current) => current.map((followUp) => followUp.id === item.id ? { ...followUp, draft: result.draft } : followUp))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to generate follow-up')
    } finally {
      setPendingId('')
    }
  }

  const markComplete = async (item: SavedFollowUp) => {
    setPendingId(item.id)
    setError('')
    try {
      await productivityService.updateFollowUp(item.id, !Boolean(item.completed))
      setFollowUps((current) => current.map((followUp) => followUp.id === item.id ? { ...followUp, completed: !Boolean(item.completed) } : followUp))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update follow-up')
    } finally {
      setPendingId('')
    }
  }

  const removeFollowUp = async (item: SavedFollowUp) => {
    if (!window.confirm(`Remove follow-up for ${item.recipient_name}?`)) return
    try {
      await productivityService.deleteFollowUp(item.id)
      setFollowUps((current) => current.filter((followUp) => followUp.id !== item.id))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to remove follow-up')
    }
  }

  const savedEmailIds = new Set(followUps.map((item) => item.email_id))
  const candidates = emails.filter((email) => !savedEmailIds.has(email.id))

  return (
    <section className="page-section">
      <PageHeader title="Follow-ups" description="Saved conversations and reminders from your inbox" />
      {error && <div className="page-error" role="alert">{error}<button onClick={() => void loadFollowUps()}>Retry</button></div>}
      <div className="follow-list">
        {loading && <p className="list-status">Loading follow-ups...</p>}
        {!loading && followUps.map((item) => (
          <article className={`follow-row ${item.completed ? 'completed' : ''}`} key={item.id}>
            <span className="contact-avatar">{item.recipient_name.split(' ').map((word) => word[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div className="follow-main">
              <div className="follow-meta"><strong>{item.recipient_name}</strong><time>{item.completed ? 'Completed' : `Follow up: ${dateLabel(item.follow_up_date)}`}</time></div>
              <h2>{item.subject}</h2>
              <button className="text-button follow-source" onClick={() => navigate(`/mail/${item.email_id}`)}>Open source email</button>
              {item.draft && <div className="follow-draft"><strong>AI follow-up draft</strong><p>{item.draft}</p></div>}
            </div>
            <div className="follow-actions">
              <button className="secondary-button" onClick={() => void generateDraft(item)} disabled={pendingId === item.id}>{pendingId === item.id ? 'Working...' : 'Generate follow-up'}</button>
              <button className={item.completed ? 'complete-button done' : 'complete-button'} onClick={() => void markComplete(item)} disabled={pendingId === item.id}>
                {item.completed && <Check size={16} />}{item.completed ? 'Completed' : 'Mark complete'}
              </button>
              <button className="icon-button" aria-label="Delete follow-up" onClick={() => void removeFollowUp(item)}><Trash2 size={16} /></button>
            </div>
          </article>
        ))}
        {!loading && candidates.map((email) => (
          <article className="follow-row" key={`candidate-${email.id}`}>
            <span className="contact-avatar">{email.avatar}</span>
            <div className="follow-main">
              <div className="follow-meta"><strong>{email.sender}</strong><time>{email.date}</time></div>
              <h2>{email.subject}</h2>
              <p>{email.preview}</p>
            </div>
            <div className="follow-actions">
              <button className="secondary-button" onClick={() => void addFollowUp(email.id)} disabled={pendingId === email.id}>{pendingId === email.id ? 'Saving...' : 'Track follow-up'}</button>
            </div>
          </article>
        ))}
        {!loading && !followUps.length && !candidates.length && <p className="list-status">No conversations available to track.</p>}
      </div>
    </section>
  )
}
