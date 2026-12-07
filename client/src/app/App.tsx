
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'

import type { Email } from '../types'

const API_URL = 'http://localhost:5000/api'

interface EmailContextType {
  emails: Email[]
  setEmails: React.Dispatch<React.SetStateAction<Email[]>>
  updateEmail: (id: string, changes: Partial<Email>) => void
  fetchEmails: (options?: { query?: string; pageToken?: string; append?: boolean }) => Promise<void>
  emailsLoading: boolean
  emailError: string | null
  nextPageToken: string | null
  searchQuery: string
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>
}

const EmailContext = createContext<EmailContextType | null>(null)

export interface AuthUser {
  id: number
  name: string
  email: string
}

interface AuthContextType {
  user: AuthUser | null
  token: string | null
  login: (email: string, password: string) => Promise<string | null>
  register: (name: string, email: string, password: string) => Promise<string | null>
  updateProfile: (name: string) => Promise<string | null>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function App({ children }: { children: ReactNode }) {
  const [emails, setEmails] = useState<Email[]>([])
  const [emailsLoading, setEmailsLoading] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [nextPageToken, setNextPageToken] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('mailmind_user')
      return saved ? JSON.parse(saved) as AuthUser : null
    } catch {
      return null
    }
  })

  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('mailmind_token')
  )

  // Fetch actual Gmail messages
  const fetchEmails = useCallback(async (options: { query?: string; pageToken?: string; append?: boolean } = {}) => {
    if (!token) {
      setEmails([])
      setNextPageToken(null)
      return
    }

    try {
      setEmailsLoading(true)
      setEmailError(null)
      if (!options.append) setNextPageToken(null)
      const params = new URLSearchParams()
      if (options.query?.trim()) params.set('q', options.query.trim())
      if (options.pageToken) params.set('pageToken', options.pageToken)

      const response = await fetch(`${API_URL}/gmail/messages${params.size ? `?${params.toString()}` : ''}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to fetch emails')
      }

      const fetchedEmails = data.emails || []
      setEmails((current) => options.append
        ? [...current, ...fetchedEmails.filter((email: Email) => !current.some((item) => item.id === email.id))]
        : fetchedEmails)
      setNextPageToken(data.nextPageToken || null)

    } catch (error) {
      console.error('Fetch Emails Error:', error)

      setEmailError(
        error instanceof Error
          ? error.message
          : 'Something went wrong while fetching emails'
      )
    } finally {
      setEmailsLoading(false)
    }
  }, [token])

  // Automatically fetch emails when user logs in
  useEffect(() => {
    if (token) {
      fetchEmails()
    } else {
      setEmails([])
      setEmailError(null)
      setNextPageToken(null)
      setSearchQuery('')
    }
  }, [token, fetchEmails])

  // Update individual email
  const updateEmail = (id: string, changes: Partial<Email>) => {
    setEmails((current) =>
      current.map((email) =>
        email.id === id ? { ...email, ...changes } : email
      )
    )
  }

  // Save authentication session
  const saveSession = (nextToken: string, nextUser: AuthUser) => {
    localStorage.setItem('mailmind_token', nextToken)
    localStorage.setItem('mailmind_user', JSON.stringify(nextUser))

    setToken(nextToken)
    setUser(nextUser)
  }

  // Login
  const login = async (email: string, password: string) => {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        return data.message || 'Unable to log in'
      }

      saveSession(data.token, data.user)

      return null

    } catch {
      return 'Server unavailable. Please check that the backend is running.'
    }
  }

  // Register
  const register = async (
    name: string,
    email: string,
    password: string
  ) => {
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        return data.message || 'Unable to create account'
      }

      saveSession(data.token, data.user)

      return null

    } catch {
      return 'Server unavailable. Please check that the backend is running.'
    }
  }

  const updateProfile = async (name: string) => {
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name }),
      })
      const data = await response.json()
      if (!response.ok) return data.message || 'Unable to update profile'
      localStorage.setItem('mailmind_user', JSON.stringify(data.user))
      setUser(data.user)
      return null
    } catch {
      return 'Server unavailable. Please check that the backend is running.'
    }
  }

  // Logout
  const logout = () => {
    localStorage.removeItem('mailmind_token')
    localStorage.removeItem('mailmind_user')

    setToken(null)
    setUser(null)
    setEmails([])
    setEmailError(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, updateProfile, logout }}
    >
      <EmailContext.Provider
        value={{
          emails,
          setEmails,
          updateEmail,
          fetchEmails,
          emailsLoading,
          emailError,
          nextPageToken,
          searchQuery,
          setSearchQuery,
        }}
      >
        {children}
      </EmailContext.Provider>
    </AuthContext.Provider>
  )
}

export function useEmails() {
  const context = useContext(EmailContext)

  if (!context) {
    throw new Error('useEmails must be used inside App')
  }

  return context
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside App')
  }

  return context
}
