import { useState } from 'react'
import { ArrowUp, Sparkles } from 'lucide-react'
import { useEmails } from '../app/App'

export function AssistantPage() {
  const { emails } = useEmails()
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const prompts = ['Summarize my inbox', 'What needs a reply?', 'Show pending follow-ups', 'Extract my tasks']

  const send = async (text = message) => {
    if (!text.trim()) return
    setError('')
    setMessages((current) => [...current, { role: 'user', text }])
    setMessage('')
    setLoading(true)
    try {
      const token = localStorage.getItem('mailmind_token')
      const response = await fetch('http://localhost:5000/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          question: text,
          emails: emails.slice(0, 30).map((email) => ({
            sender: email.sender,
            subject: email.subject,
            preview: email.preview,
            unread: email.unread,
            body: email.body.join('\n').slice(0, 1000),
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Unable to get an answer')
      setMessages((current) => [...current, { role: 'assistant', text: data.answer }])
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to reach MailMind AI')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="assistant-page">
      {messages.length === 0 ? (
        <div className="assistant-empty">
          <div className="assistant-mark"><Sparkles size={22} /></div>
          <h1>Good morning, Alex</h1>
          <p>What would you like to know about your email?</p>
          <div className="prompt-list">
            {prompts.map((prompt) => (
              <button key={prompt} onClick={() => void send(prompt)} disabled={loading}><Sparkles size={16} /><span>{prompt}</span></button>
            ))}
          </div>
        </div>
      ) : (
        <div className="chat-list">
          {messages.map((item, index) => (
            <div key={index} className={`chat-message ${item.role}`}>{item.text}</div>
          ))}
          {loading && <div className="chat-message assistant">MailMind is thinking...</div>}
        </div>
      )}
      {error && <p className="ai-error assistant-error" role="alert">{error}</p>}
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send() }}>
        <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask MailMind anything..." disabled={loading} />
        <button type="submit" aria-label="Send message" disabled={loading}><ArrowUp size={19} /></button>
      </form>
    </section>
  )
}
