import { useEffect, useState } from 'react'
import { Filter, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { productivityService, type SavedTask } from '../services/productivityService'
import type { TaskItem } from '../types'

const formatDate = (date: string | null | undefined) => {
  if (!date) return 'No due date'
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`)
  return parsed.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

const toTask = (task: SavedTask): TaskItem => ({
  id: task.id,
  title: task.title,
  source: task.email_id || 'Manually added',
  due: formatDate(task.due_date),
  priority: task.priority,
  completed: Boolean(task.completed),
  emailId: task.email_id || undefined,
})

export function TasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCompleted, setShowCompleted] = useState(false)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<TaskItem['priority']>('Medium')
  const [saving, setSaving] = useState(false)

  const loadTasks = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await productivityService.listTasks()
      setTasks(result.tasks.map(toTask))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load tasks')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadTasks() }, [])

  const toggle = async (task: TaskItem) => {
    setError('')
    try {
      await productivityService.updateTask(task.id, !task.completed)
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed: !item.completed } : item))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update task')
    }
  }

  const addTask = async () => {
    if (!title.trim()) {
      setError('Enter a task title first.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await productivityService.createTask({ title: title.trim(), dueDate: dueDate || undefined, priority })
      setTasks((current) => [toTask(result.task), ...current])
      setTitle('')
      setDueDate('')
      setPriority('Medium')
      setAdding(false)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add task')
    } finally {
      setSaving(false)
    }
  }

  const deleteTask = async (task: TaskItem) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return
    try {
      await productivityService.deleteTask(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete task')
    }
  }

  const openCount = tasks.filter((task) => !task.completed).length
  const visibleTasks = showCompleted ? tasks : tasks.filter((task) => !task.completed)

  return (
    <section className="page-section">
      <PageHeader
        title="Tasks"
        description={`${openCount} open tasks extracted from your email`}
        action={<div className="task-actions"><button onClick={() => setShowCompleted((value) => !value)}><Filter size={16} /> {showCompleted ? 'Open only' : 'All tasks'}</button><button className="primary-pill" onClick={() => setAdding((value) => !value)}><Plus size={16} /> Add task</button></div>}
      />
      {error && <div className="page-error" role="alert">{error}<button onClick={() => void loadTasks()}>Retry</button></div>}
      {adding && (
        <div className="add-task-form">
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Task title" aria-label="Task title" />
          <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} aria-label="Due date" />
          <select value={priority} onChange={(event) => setPriority(event.target.value as TaskItem['priority'])} aria-label="Priority">
            <option>High</option><option>Medium</option><option>Low</option>
          </select>
          <button className="primary-pill" onClick={() => void addTask()} disabled={saving}>{saving ? 'Saving...' : 'Save task'}</button>
        </div>
      )}
      <div className="task-summary">
        <div><strong>{openCount}</strong><span>Open</span></div>
        <div><strong>{tasks.filter((task) => task.due === 'Today').length}</strong><span>Due today</span></div>
        <div><strong>{tasks.filter((task) => task.completed).length}</strong><span>Completed</span></div>
      </div>
      <div className="task-list">
        {loading ? <p className="list-status">Loading tasks...</p> : visibleTasks.map((task) => (
          <div className={`task-row ${task.completed ? 'completed' : ''}`} key={task.id}>
            <input type="checkbox" checked={task.completed} onChange={() => void toggle(task)} aria-label={`Complete ${task.title}`} />
            <div className="task-copy"><strong>{task.title}</strong><span>{task.source}</span></div>
            <time>{task.due}</time>
            <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
            <button className="icon-button task-delete" aria-label={`Delete ${task.title}`} onClick={() => void deleteTask(task)}><Trash2 size={16} /></button>
          </div>
        ))}
        {!loading && !visibleTasks.length && <p className="list-status">No tasks to show.</p>}
      </div>
    </section>
  )
}
