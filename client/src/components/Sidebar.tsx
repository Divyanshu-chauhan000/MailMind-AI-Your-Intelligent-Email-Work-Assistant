import { NavLink, useNavigate } from 'react-router-dom'
import {
  Inbox, Star, Clock3, Send, FileText, Tag, Mail, AlertOctagon,
  Trash2, Sparkles, Bot, MessageSquareReply, RotateCcw, CheckSquare,
  Settings, PenLine, ChevronDown, X,
} from 'lucide-react'
import { useAuth } from '../app/App'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

const mailItems = [
  { label: 'Inbox', icon: Inbox, to: '/', count: '5' },
  { label: 'Starred', icon: Star, to: '/starred' },
  { label: 'Snoozed', icon: Clock3, to: '/snoozed' },
  { label: 'Sent', icon: Send, to: '/sent' },
  { label: 'Drafts', icon: FileText, to: '/drafts', count: '2' },
  { label: 'Important', icon: Tag, to: '/important' },
  { label: 'All Mail', icon: Mail, to: '/all-mail' },
  { label: 'Spam', icon: AlertOctagon, to: '/spam' },
  { label: 'Trash', icon: Trash2, to: '/trash' },
]

const aiItems = [
  { label: 'MailMind AI', icon: Sparkles, to: '/assistant' },
  { label: 'AI Assistant', icon: Bot, to: '/assistant' },
  { label: 'Smart Replies', icon: MessageSquareReply, to: '/smart-replies', count: '4' },
  { label: 'Follow-ups', icon: RotateCcw, to: '/follow-ups', count: '3' },
  { label: 'Tasks', icon: CheckSquare, to: '/tasks', count: '3' },
]

export function Sidebar({ open, onClose }: SidebarProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const initials = user?.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AJ'

  const renderItems = (items: typeof mailItems) => items.map((item) => (
    <NavLink
      key={item.label}
      to={item.to}
      onClick={onClose}
      className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
    >
      <item.icon size={18} strokeWidth={1.8} />
      <span className="sidebar-label">{item.label}</span>
      {item.count && <span className="sidebar-count">{item.count}</span>}
    </NavLink>
  ))

  return (
    <>
      {open && <button className="sidebar-backdrop" aria-label="Close menu" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand-row">
          <img className="brand-logo" src="/mailmind-logo.png" alt="" />
          <span className="brand-name">MailMind</span>
          <button className="sidebar-close" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>

        <button className="compose-button" onClick={() => { navigate('/compose'); onClose() }}>
          <PenLine size={20} />
          <span>Compose</span>
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {renderItems(mailItems)}
          <div className="sidebar-divider" />
          {renderItems(aiItems)}
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/settings" onClick={onClose} className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Settings size={18} />
            <span className="sidebar-label">Settings</span>
          </NavLink>
          <button className="profile-row" onClick={() => navigate('/settings')}>
            <span className="profile-avatar">{initials}</span>
            <span className="profile-copy">
              <strong>{user?.name || 'Alex Johnson'}</strong>
              <small>{user?.email || 'alex@northstar.co'}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>
    </>
  )
}
