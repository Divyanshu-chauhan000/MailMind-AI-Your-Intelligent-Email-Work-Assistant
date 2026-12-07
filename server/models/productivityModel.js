const { pool } = require('../config/db');

const listTasks = async (userId) => {
  const [rows] = await pool.execute(
    `SELECT id, email_id, title, description, due_date, priority, completed, created_at
     FROM tasks WHERE user_id = ? ORDER BY completed, due_date IS NULL, due_date, created_at DESC`,
    [userId]
  );
  return rows;
};

const createTask = async (userId, task) => {
  const [result] = await pool.execute(
    `INSERT INTO tasks (user_id, email_id, title, description, due_date, priority)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, task.emailId || null, task.title, task.description || null, task.dueDate || null, task.priority || 'Medium']
  );
  return result.insertId;
};

const updateTask = async (userId, id, fields) => {
  const [result] = await pool.execute(
    `UPDATE tasks SET completed = ? WHERE id = ? AND user_id = ?`,
    [fields.completed, id, userId]
  );
  return result.affectedRows > 0;
};

const deleteTask = async (userId, id) => {
  const [result] = await pool.execute(
    `DELETE FROM tasks WHERE id = ? AND user_id = ?`,
    [id, userId]
  );
  return result.affectedRows > 0;
};

const listFollowUps = async (userId) => {
  const [rows] = await pool.execute(
    `SELECT id, email_id, recipient_name, subject, follow_up_date, draft, completed, created_at
     FROM follow_ups WHERE user_id = ? ORDER BY completed, follow_up_date, created_at DESC`,
    [userId]
  );
  return rows;
};

const createFollowUp = async (userId, followUp) => {
  const [result] = await pool.execute(
    `INSERT INTO follow_ups (user_id, email_id, recipient_name, subject, follow_up_date, draft)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, followUp.emailId, followUp.recipientName, followUp.subject, followUp.followUpDate || null, followUp.draft || null]
  );
  return result.insertId;
};

const updateFollowUp = async (userId, id, fields) => {
  const [result] = await pool.execute(
    `UPDATE follow_ups SET completed = ?, draft = COALESCE(?, draft)
     WHERE id = ? AND user_id = ?`,
    [fields.completed, fields.draft || null, id, userId]
  );
  return result.affectedRows > 0;
};

const deleteFollowUp = async (userId, id) => {
  const [result] = await pool.execute(
    `DELETE FROM follow_ups WHERE id = ? AND user_id = ?`,
    [id, userId]
  );
  return result.affectedRows > 0;
};

const getSettings = async (userId) => {
  await pool.execute(`INSERT IGNORE INTO user_settings (user_id) VALUES (?)`, [userId]);
  const [rows] = await pool.execute(
    `SELECT automatic_summaries, automatic_task_extraction, daily_digest,
      important_email_alerts, default_reply_tone
     FROM user_settings WHERE user_id = ?`,
    [userId]
  );
  return rows[0];
};

const updateSettings = async (userId, settings) => {
  await pool.execute(
    `INSERT INTO user_settings
      (user_id, automatic_summaries, automatic_task_extraction, daily_digest,
       important_email_alerts, default_reply_tone)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       automatic_summaries = VALUES(automatic_summaries),
       automatic_task_extraction = VALUES(automatic_task_extraction),
       daily_digest = VALUES(daily_digest),
       important_email_alerts = VALUES(important_email_alerts),
       default_reply_tone = VALUES(default_reply_tone)`,
    [userId, settings.automaticSummaries, settings.automaticTaskExtraction, settings.dailyDigest, settings.importantEmailAlerts, settings.defaultReplyTone]
  );
};

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  listFollowUps,
  createFollowUp,
  updateFollowUp,
  deleteFollowUp,
  getSettings,
  updateSettings,
};
