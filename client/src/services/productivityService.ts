const API_URL = 'http://localhost:5000/api/productivity'
const AI_URL = 'http://localhost:5000/api/ai'

const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const token = localStorage.getItem('mailmind_token')
  if (!token) throw new Error('Please sign in again.')

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Request failed')
  return data as T
}

export interface SavedTask {
  id: number
  email_id?: string | null
  title: string
  description?: string | null
  due_date?: string | null
  priority: 'High' | 'Medium' | 'Low'
  completed: boolean | number
}

export interface SavedFollowUp {
  id: number
  email_id: string
  recipient_name: string
  subject: string
  follow_up_date: string | null
  draft: string | null
  completed: boolean | number
}

export interface UserPreferences {
  automatic_summaries: boolean
  automatic_task_extraction: boolean
  daily_digest: boolean
  important_email_alerts: boolean
  default_reply_tone: string
}

export const productivityService = {
  getSettings: () => request<{ settings: UserPreferences }>('/settings'),
  listTasks: () => request<{ tasks: SavedTask[] }>('/tasks'),
  createTask: (task: { title: string; description?: string; dueDate?: string; priority: SavedTask['priority']; emailId?: string }) =>
    request<{ task: SavedTask }>('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (id: number, completed: boolean) =>
    request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
  deleteTask: (id: number) => request(`/tasks/${id}`, { method: 'DELETE' }),
  listFollowUps: () => request<{ followUps: SavedFollowUp[] }>('/follow-ups'),
  createFollowUp: (followUp: { emailId: string; recipientName: string; subject: string; followUpDate?: string; draft?: string }) =>
    request<{ id: number }>('/follow-ups', { method: 'POST', body: JSON.stringify(followUp) }),
  updateFollowUp: (id: number, completed: boolean, draft?: string) =>
    request(`/follow-ups/${id}`, { method: 'PATCH', body: JSON.stringify({ completed, draft }) }),
  deleteFollowUp: (id: number) => request(`/follow-ups/${id}`, { method: 'DELETE' }),
  generateFollowUp: async (message: { sender: string; subject: string; body: string; tone?: string }) => {
    const token = localStorage.getItem('mailmind_token')
    if (!token) throw new Error('Please sign in again.')
    const response = await fetch(`${AI_URL}/follow-up`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(message),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Unable to generate follow-up')
    return data as { draft: string }
  },
}
