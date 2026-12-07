const Productivity = require('../models/productivityModel');

const validId = (id) => /^\d+$/.test(String(id)) && Number(id) > 0;
const validDate = (date) => date == null || /^\d{4}-\d{2}-\d{2}$/.test(date);
const priorities = ['High', 'Medium', 'Low'];
const tones = ['Professional', 'Friendly', 'Formal', 'Concise', 'Polite'];

const listTasks = async (req, res) => {
  try {
    const tasks = await Productivity.listTasks(req.user.id);
    return res.json({ success: true, tasks });
  } catch (error) {
    console.error('List tasks failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load tasks' });
  }
};

const createTask = async (req, res) => {
  const { title, description, dueDate, priority, emailId } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.length > 500 ||
      (description != null && typeof description !== 'string') ||
      !validDate(dueDate) || (priority != null && !priorities.includes(priority)) ||
      (emailId != null && (typeof emailId !== 'string' || emailId.length > 255))) {
    return res.status(400).json({ success: false, message: 'Invalid task details' });
  }
  try {
    const id = await Productivity.createTask(req.user.id, { title: title.trim(), description, dueDate, priority, emailId });
    return res.status(201).json({
      success: true,
      task: { id, title: title.trim(), description, due_date: dueDate || null, priority: priority || 'Medium', completed: false, email_id: emailId || null },
    });
  } catch (error) {
    console.error('Create task failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to save task' });
  }
};

const updateTask = async (req, res) => {
  const id = req.params.id;
  const { completed } = req.body;
  if (!validId(id) || typeof completed !== 'boolean') {
    return res.status(400).json({ success: false, message: 'A valid task ID and completed value are required' });
  }
  try {
    const updated = await Productivity.updateTask(req.user.id, id, { completed });
    if (!updated) return res.status(404).json({ success: false, message: 'Task not found' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Update task failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to update task' });
  }
};

const deleteTask = async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid task ID' });
  try {
    const deleted = await Productivity.deleteTask(req.user.id, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Task not found' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Delete task failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to delete task' });
  }
};

const listFollowUps = async (req, res) => {
  try {
    const followUps = await Productivity.listFollowUps(req.user.id);
    return res.json({ success: true, followUps });
  } catch (error) {
    console.error('List follow-ups failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load follow-ups' });
  }
};

const createFollowUp = async (req, res) => {
  const { emailId, recipientName, subject, followUpDate, draft } = req.body;
  if (typeof emailId !== 'string' || !emailId.trim() || emailId.length > 255 ||
      typeof recipientName !== 'string' || !recipientName.trim() || recipientName.length > 255 ||
      typeof subject !== 'string' || !subject.trim() || subject.length > 500 ||
      !validDate(followUpDate) || (draft != null && typeof draft !== 'string')) {
    return res.status(400).json({ success: false, message: 'Invalid follow-up details' });
  }
  try {
    const id = await Productivity.createFollowUp(req.user.id, {
      emailId, recipientName: recipientName.trim(), subject: subject.trim(), followUpDate, draft,
    });
    return res.status(201).json({ success: true, id });
  } catch (error) {
    console.error('Create follow-up failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to save follow-up' });
  }
};

const updateFollowUp = async (req, res) => {
  const id = req.params.id;
  const { completed, draft } = req.body;
  if (!validId(id) || typeof completed !== 'boolean' || (draft != null && typeof draft !== 'string')) {
    return res.status(400).json({ success: false, message: 'Invalid follow-up update' });
  }
  try {
    const updated = await Productivity.updateFollowUp(req.user.id, id, { completed, draft });
    if (!updated) return res.status(404).json({ success: false, message: 'Follow-up not found' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Update follow-up failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to update follow-up' });
  }
};

const deleteFollowUp = async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid follow-up ID' });
  try {
    const deleted = await Productivity.deleteFollowUp(req.user.id, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Follow-up not found' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Delete follow-up failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to delete follow-up' });
  }
};

const getSettings = async (req, res) => {
  try {
    const settings = await Productivity.getSettings(req.user.id);
    return res.json({ success: true, settings });
  } catch (error) {
    console.error('Get settings failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load settings' });
  }
};

const updateSettings = async (req, res) => {
  const { automaticSummaries, automaticTaskExtraction, dailyDigest, importantEmailAlerts, defaultReplyTone } = req.body;
  const booleans = [automaticSummaries, automaticTaskExtraction, dailyDigest, importantEmailAlerts];
  if (booleans.some((value) => typeof value !== 'boolean') || !tones.includes(defaultReplyTone)) {
    return res.status(400).json({ success: false, message: 'Invalid settings values' });
  }
  try {
    await Productivity.updateSettings(req.user.id, {
      automaticSummaries, automaticTaskExtraction, dailyDigest, importantEmailAlerts, defaultReplyTone,
    });
    return res.json({ success: true });
  } catch (error) {
    console.error('Update settings failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to save settings' });
  }
};

module.exports = {
  listTasks, createTask, updateTask, deleteTask,
  listFollowUps, createFollowUp, updateFollowUp, deleteFollowUp,
  getSettings, updateSettings,
};
