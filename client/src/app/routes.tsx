import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { InboxPage } from '../pages/InboxPage'
import { EmailPage } from '../pages/EmailPage'
import { ComposePage } from '../pages/ComposePage'
import { AssistantPage } from '../pages/AssistantPage'
import { SmartRepliesPage } from '../pages/SmartRepliesPage'
import { TasksPage } from '../pages/TasksPage'
import { FollowUpsPage } from '../pages/FollowUpsPage'
import { SettingsPage } from '../pages/SettingsPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ProtectedRoute } from '../components/ProtectedRoute'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <InboxPage /> },
          { path: '/mail/:id', element: <EmailPage /> },
          { path: '/compose', element: <ComposePage /> },
          { path: '/assistant', element: <AssistantPage /> },
          { path: '/smart-replies', element: <SmartRepliesPage /> },
          { path: '/tasks', element: <TasksPage /> },
          { path: '/follow-ups', element: <FollowUpsPage /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
