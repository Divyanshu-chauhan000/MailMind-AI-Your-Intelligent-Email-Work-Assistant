import { useNavigate } from 'react-router-dom'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="empty-state not-found">
      <h1>404</h1>
      <h2>Page not found</h2>
      <p>This page doesn’t exist in MailMind.</p>
      <button className="primary-pill" onClick={() => navigate('/')}>Return to Inbox</button>
    </div>
  )
}
