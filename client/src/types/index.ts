export type EmailCategory = 'Primary' | 'Promotions' | 'Social' | 'Updates'

export interface EmailAttachment {
  id: string
  filename: string
  mimeType: string
  size: number
}

export interface Email {
  id: string
  sender: string
  email: string
  avatar: string
  avatarColor: string
  subject: string
  preview: string
  time: string
  date: string
  unread: boolean
  starred: boolean
  selected: boolean
  attachment?: string
  attachments?: EmailAttachment[]
  to?: string
  cc?: string
  bcc?: string
  threadId?: string
  rfcMessageId?: string
  references?: string
  priority?: 'Important'
  category: EmailCategory
  body: string[]
}

export type TaskPriority = 'High' | 'Medium' | 'Low'

export interface TaskItem {
  id: number
  title: string
  source: string
  due: string
  priority: TaskPriority
  completed: boolean
  emailId?: string
}
