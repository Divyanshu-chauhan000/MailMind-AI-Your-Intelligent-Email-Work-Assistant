import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Archive, ChevronLeft, ChevronRight, Inbox, Mail, MailOpen, Megaphone, RefreshCw, Star, Trash2, Users, Newspaper } from 'lucide-react'
import { useEmails } from '../app/App'
import type { EmailCategory } from '../types'
import { performBulkMessageAction, performMessageAction, type GmailMessageAction } from '../services/gmailService'

export function InboxPage() {
  const { emails, setEmails, updateEmail, fetchEmails, emailsLoading, emailError, nextPageToken, searchQuery } = useEmails()
  const [category, setCategory] = useState<EmailCategory | 'All'>('Primary')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [actionError, setActionError] = useState('')
  const [pendingEmailId, setPendingEmailId] = useState('')
  const [bulkPending, setBulkPending] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (searchQuery) setCategory('All')
  }, [searchQuery])

  const visible = useMemo(() => emails.filter((email) =>
    (category === 'All' || email.category === category) && (!unreadOnly || email.unread)
  ), [emails, category, unreadOnly])

  const selected = visible.filter((email) => email.selected)
  const allSelected = visible.length > 0 && selected.length === visible.length
  const unreadCount = emails.filter((email) => email.unread).length

  const toggleSelected = (id: string) => updateEmail(id, { selected: !emails.find((email) => email.id === id)?.selected })
  const toggleAll = () => setEmails((current) => current.map((email) =>
    visible.some((item) => item.id === email.id) ? { ...email, selected: !allSelected } : email
  ))

  const runBulkAction = async (action: GmailMessageAction) => {
    const ids = selected.map((email) => email.id)
    if (!ids.length) return
    if (action === 'delete' && !window.confirm(`Move ${ids.length} selected message${ids.length === 1 ? '' : 's'} to Trash?`)) return

    setActionError('')
    setBulkPending(true)
    try {
      const result = await performBulkMessageAction(ids, action)
      const succeededIds = new Set(result.succeededIds)
      setEmails((current) => action === 'archive' || action === 'delete'
        ? current.filter((email) => !succeededIds.has(email.id))
        : current.map((email) => {
          if (!succeededIds.has(email.id)) return email
          if (action === 'read') return { ...email, unread: false, selected: false }
          if (action === 'unread') return { ...email, unread: true, selected: false }
          if (action === 'star') return { ...email, starred: true, selected: false }
          if (action === 'unstar') return { ...email, starred: false, selected: false }
          return email
        }))

      if (result.failedIds.length) {
        setActionError(`${result.failedIds.length} message(s) could not be updated. ${result.message}`)
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update Gmail messages.')
    } finally {
      setBulkPending(false)
    }
  }

  const markReadOrUnread = () => {
    const action = selected.every((email) => !email.unread) ? 'unread' : 'read'
    void runBulkAction(action)
  }

  const toggleStar = async (event: MouseEvent, emailId: string, starred: boolean) => {
    event.stopPropagation()
    setActionError('')
    setPendingEmailId(emailId)
    try {
      await performMessageAction(emailId, starred ? 'unstar' : 'star')
      updateEmail(emailId, { starred: !starred })
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update star.')
    } finally {
      setPendingEmailId('')
    }
  }

  const openEmail = async (email: (typeof emails)[number]) => {
    setActionError('')
    if (email.unread) {
      try {
        await performMessageAction(email.id, 'read')
        updateEmail(email.id, { unread: false })
      } catch (error) {
        setActionError(error instanceof Error ? error.message : 'Unable to mark this message as read.')
        return
      }
    }
    navigate(`/mail/${email.id}`)
  }

  const tabs = [
    { name: 'Primary', icon: Inbox, status: 'Focused' },
    { name: 'Promotions', icon: Megaphone, status: '2 new' },
    { name: 'Social', icon: Users, status: '1 new' },
    { name: 'Updates', icon: Newspaper, status: 'Important' },
  ] as const

  return (
    <section className="inbox-page">
      <div className="inbox-heading">
        <div>
          <h1>Inbox</h1>
          <p>{unreadCount} unread messages</p>
        </div>
        <div className="filter-pill">
          <button className={!unreadOnly ? 'active' : ''} onClick={() => setUnreadOnly(false)}>All mail</button>
          <button className={unreadOnly ? 'active' : ''} onClick={() => setUnreadOnly(true)}>Unread only</button>
        </div>
      </div>

      <div className="category-tabs">
        {tabs.map(({ name, icon: Icon, status }) => (
          <button key={name} className={category === name ? 'active' : ''} onClick={() => setCategory(name)}>
            <Icon size={18} />
            <span><strong>{name}</strong><small>{status}</small></span>
          </button>
        ))}
      </div>

      <div className="mail-toolbar">
        <div className="toolbar-left">
          <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
          {selected.length > 0 ? (
            <>
              <span className="selected-count">{selected.length} selected</span>
              <button className="icon-button" onClick={markReadOrUnread} title={selected.every((email) => !email.unread) ? 'Mark unread' : 'Mark read'} disabled={bulkPending}>
                {selected.every((email) => !email.unread) ? <Mail size={18} /> : <MailOpen size={18} />}
              </button>
              <button className="icon-button" onClick={() => void runBulkAction('archive')} title="Archive" disabled={bulkPending}><Archive size={18} /></button>
              <button className="icon-button" onClick={() => void runBulkAction('delete')} title="Delete" disabled={bulkPending}><Trash2 size={18} /></button>
            </>
          ) : (
            <>
              <button className="icon-button" title="Refresh" onClick={() => void fetchEmails({ query: searchQuery })} disabled={emailsLoading}><RefreshCw size={18} /></button>
              <button className="icon-button" title="More actions">•••</button>
            </>
          )}
        </div>
        <div className="toolbar-right">
          <span>{emails.length} loaded</span>
          <button className="icon-button" aria-label="Previous" disabled><ChevronLeft size={18} /></button>
          <button
            className="icon-button"
            aria-label="Load more messages"
            title="Load more messages"
            disabled={!nextPageToken || emailsLoading}
            onClick={() => void fetchEmails({ query: searchQuery, pageToken: nextPageToken || undefined, append: true })}
          ><ChevronRight size={18} /></button>
        </div>
      </div>

      {actionError && <div className="inbox-action-error" role="alert">{actionError}</div>}
      <div className="email-list">
        {visible.map((email) => (
          <div
            key={email.id}
            className={`email-row ${email.unread ? 'unread' : 'read'} ${email.selected ? 'selected-row' : ''}`}
            onClick={() => void openEmail(email)}
          >
            <input
              type="checkbox"
              checked={email.selected}
              onClick={(event) => event.stopPropagation()}
              onChange={() => toggleSelected(email.id)}
              aria-label={`Select email from ${email.sender}`}
            />
            <button
              className={`star-button ${email.starred ? 'starred' : ''}`}
              onClick={(event) => void toggleStar(event, email.id, email.starred)}
              aria-label="Star email"
              disabled={pendingEmailId === email.id}
            >
              <Star size={17} fill={email.starred ? '#FBBC04' : 'none'} />
            </button>
            <span className="email-sender">{email.sender}</span>
            {email.priority && <span className="important-label">Important</span>}
            <span className="email-message"><strong>{email.subject}</strong><span> — {email.preview}</span></span>
            {email.attachment && <span className="attachment-indicator" title={email.attachment}>▱</span>}
            <time>{email.time}</time>
          </div>
        ))}
        {visible.length === 0 && (
          <div className="empty-state">
            <Inbox size={32} />
            <h2>{emailsLoading ? 'Loading messages...' : emailError ? 'Unable to load inbox' : 'No messages here'}</h2>
            <p>{emailError || 'Try another category or filter.'}</p>
            {emailError && <button className="secondary-button" onClick={() => void fetchEmails({ query: searchQuery })}>Try again</button>}
          </div>
        )}
      </div>
    </section>
  )
}
