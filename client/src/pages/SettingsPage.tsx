import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../app/App'
import { connectGmail } from '../services/gmailService'

const API_URL = 'http://localhost:5000/api'
const tones = ['Professional', 'Friendly', 'Formal', 'Concise', 'Polite']

interface Preferences {
  automatic_summaries: boolean
  automatic_task_extraction: boolean
  daily_digest: boolean
  important_email_alerts: boolean
  default_reply_tone: string
}

export function SettingsPage() {
  const { user, token, updateProfile } = useAuth()
  const [section, setSection] = useState('Profile')
  const [name, setName] = useState(user?.name || '')
  const [preferences, setPreferences] = useState<Preferences>({
    automatic_summaries: true,
    automatic_task_extraction: true,
    daily_digest: false,
    important_email_alerts: true,
    default_reply_tone: 'Professional',
  })
  const [gmailAccount, setGmailAccount] = useState<{ email: string; scope: string } | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const initials = user?.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AJ'

  const apiRequest = async (path: string, method = 'GET', body?: object) => {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Request failed')
    return data
  }

  const loadSettings = async () => {
    try {
      const [settingsResponse, gmailResponse] = await Promise.all([
        apiRequest('/productivity/settings'),
        apiRequest('/gmail/status'),
      ])
      setPreferences(settingsResponse.settings)
      setGmailAccount(gmailResponse.account)
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load settings')
    }
  }

  useEffect(() => { void loadSettings() }, [])

  const saveProfile = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    const message = await updateProfile(name)
    if (message) setError(message)
    else setNotice('Profile saved')
    setSaving(false)
  }

  const savePreferences = async (changes: Partial<Preferences>) => {
    const next = { ...preferences, ...changes }
    setPreferences(next)
    setError('')
    try {
      await apiRequest('/productivity/settings', 'PUT', {
        automaticSummaries: next.automatic_summaries,
        automaticTaskExtraction: next.automatic_task_extraction,
        dailyDigest: next.daily_digest,
        importantEmailAlerts: next.important_email_alerts,
        defaultReplyTone: next.default_reply_tone,
      })
      setNotice('Preferences saved')
    } catch (requestError) {
      setPreferences(preferences)
      setError(requestError instanceof Error ? requestError.message : 'Unable to save preferences')
    }
  }

  const changePassword = async () => {
    setSaving(true)
    setError('')
    try {
      await apiRequest('/auth/password', 'PATCH', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setNotice('Password changed')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to change password')
    } finally {
      setSaving(false)
    }
  }

  const handleGmailConnect = async () => {
    setError('')
    try {
      await connectGmail()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to connect Gmail')
    }
  }

  const disconnectGmail = async () => {
    if (!window.confirm('Disconnect the connected Gmail account?')) return
    try {
      await apiRequest('/gmail/connection', 'DELETE')
      setGmailAccount(null)
      setNotice('Gmail disconnected')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to disconnect Gmail')
    }
  }

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) => (
    <label className="toggle-row">
      <span>{label}</span>
      <button type="button" className={`toggle ${checked ? 'on' : ''}`} onClick={onChange} aria-label={label} aria-pressed={checked}><span /></button>
    </label>
  )

  return (
    <section className="settings-page">
      <PageHeader title="Settings" />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings">
          {['Profile', 'Account & security', 'AI preferences', 'Notifications', 'Connections'].map((item) => (
            <button key={item} className={section === item ? 'active' : ''} onClick={() => setSection(item)}>{item}</button>
          ))}
        </nav>
        <div className="settings-content">
          {error && <div className="page-error" role="alert">{error}</div>}
          {notice && <p className="settings-notice" role="status">{notice}</p>}
          {section === 'Profile' && (
            <>
              <h2>Profile</h2>
              <div className="profile-settings"><span className="settings-avatar">{initials}</span></div>
              <label className="settings-field"><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label className="settings-field"><span>Email address</span><input value={user?.email || ''} readOnly /></label>
              <button className="primary-pill" onClick={() => void saveProfile()} disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button>
            </>
          )}
          {section === 'Account & security' && (
            <>
              <h2>Change password</h2>
              <label className="settings-field"><span>Current password</span><input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
              <label className="settings-field"><span>New password</span><input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
              <button className="primary-pill" onClick={() => void changePassword()} disabled={saving}>{saving ? 'Saving...' : 'Update password'}</button>
            </>
          )}
          {section === 'AI preferences' && (
            <>
              <h2>AI preferences</h2>
              <Toggle checked={preferences.automatic_summaries} onChange={() => void savePreferences({ automatic_summaries: !preferences.automatic_summaries })} label="Automatic email summaries" />
              <Toggle checked={preferences.automatic_task_extraction} onChange={() => void savePreferences({ automatic_task_extraction: !preferences.automatic_task_extraction })} label="Extract tasks automatically" />
              <label className="settings-field tone-field"><span>Default reply tone</span><select value={preferences.default_reply_tone} onChange={(event) => void savePreferences({ default_reply_tone: event.target.value })}>{tones.map((tone) => <option key={tone}>{tone}</option>)}</select></label>
            </>
          )}
          {section === 'Notifications' && (
            <>
              <h2>Notifications</h2>
              <Toggle checked={preferences.daily_digest} onChange={() => void savePreferences({ daily_digest: !preferences.daily_digest })} label="Daily digest notifications" />
              <Toggle checked={preferences.important_email_alerts} onChange={() => void savePreferences({ important_email_alerts: !preferences.important_email_alerts })} label="Important email alerts" />
              <p className="settings-help">These preferences are saved. Push or email notifications are not scheduled yet.</p>
            </>
          )}
          {section === 'Connections' && (
            <>
              <h2>Connections</h2>
              <div className="connection-row">
                <span className="gmail-mark">M</span>
                <div><strong>Gmail</strong><span>{gmailAccount?.email || 'Not connected'}</span></div>
                {gmailAccount
                  ? <button className="secondary-button" onClick={() => void disconnectGmail()}>Disconnect</button>
                  : <button className="secondary-button" onClick={() => void handleGmailConnect()}>Connect Gmail</button>}
              </div>
              {gmailAccount && <p className="settings-help">Connected account is ready to sync mail. Gmail inbox actions require the approved gmail.modify permission.</p>}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
