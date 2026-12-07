import { useEffect, useState, type FormEvent } from 'react'
import { Menu, Search, HelpCircle, Settings, Bell, ChevronDown } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth, useEmails } from '../app/App'

interface TopbarProps {
  onMenu: () => void
}

export function Topbar({ onMenu }: TopbarProps) {
  const [profileOpen, setProfileOpen] = useState(false)
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { fetchEmails, searchQuery, setSearchQuery } = useEmails()
  const [query, setQuery] = useState(searchQuery)
  const initials = user?.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AJ'

  useEffect(() => setQuery(searchQuery), [searchQuery])

  const searchMail = (event: FormEvent) => {
    event.preventDefault()
    setSearchQuery(query.trim())
    void fetchEmails({ query: query.trim() })
    navigate('/')
  }

  return (
    <header className="topbar">
      <button className="icon-button hamburger" onClick={onMenu} aria-label="Open menu">
        <Menu size={21} />
      </button>
      <form className="search-box" onSubmit={searchMail}>
        <Search size={20} />
        <input aria-label="Search mail" placeholder="Search mail" value={query} onChange={(event) => setQuery(event.target.value)} />
        <kbd>/</kbd>
      </form>
      <div className="topbar-actions">
        <button className="icon-button" aria-label="Notifications"><Bell size={19} /></button>
        <button className="icon-button hide-tablet" aria-label="Help"><HelpCircle size={19} /></button>
        <button className="icon-button hide-tablet" aria-label="Settings" onClick={() => navigate('/settings')}><Settings size={19} /></button>
        <button className="top-profile" onClick={() => setProfileOpen((value) => !value)} aria-expanded={profileOpen}>
          <span className="top-avatar">{initials}</span>
          <ChevronDown size={15} />
        </button>
        {profileOpen && (
          <div className="profile-dropdown">
            <strong>{user?.name || 'Alex Johnson'}</strong>
            <span>{user?.email || 'alex@northstar.co'}</span>
            <button onClick={() => navigate('/settings')}>Manage account</button>
            <button onClick={() => { logout(); setProfileOpen(false); navigate('/login', { replace: true }) }}>Sign out</button>
          </div>
        )}
      </div>
    </header>
  )
}
