const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  listTasks, createTask, updateTask, deleteTask,
  listFollowUps, createFollowUp, updateFollowUp, deleteFollowUp,
  getSettings, updateSettings,
} = require('../controllers/productivityController');

const router = express.Router();
router.use(protect);

router.get('/tasks', listTasks);
router.post('/tasks', createTask);
router.patch('/tasks/:id', updateTask);
router.delete('/tasks/:id', deleteTask);

router.get('/follow-ups', listFollowUps);
router.post('/follow-ups', createFollowUp);
router.patch('/follow-ups/:id', updateFollowUp);
router.delete('/follow-ups/:id', deleteFollowUp);

router.get('/settings', getSettings);
router.put('/settings', updateSettings);

module.exports = router;
