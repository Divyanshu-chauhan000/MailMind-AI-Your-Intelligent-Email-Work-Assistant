import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../app/App'

export function RegisterPage() {
  const { token, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (token) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!name.trim() || !email.trim() || !password) {
      setError('Name, email and password are required.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    const message = await register(name, email, password)
    setLoading(false)
    if (message) setError(message)
    else navigate('/', { replace: true })
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand"><img className="brand-mark-image" src="/mailmind-logo.png" alt="" /><strong>MailMind</strong></div>
        <h1>Create account</h1>
        <p>Set up your MailMind workspace</p>
        <label>Name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Johnson" /></label>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="alex@northstar.co" /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        {error && <div className="auth-error">{error}</div>}
        <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
        <span className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></span>
      </form>
    </main>
  )
}
