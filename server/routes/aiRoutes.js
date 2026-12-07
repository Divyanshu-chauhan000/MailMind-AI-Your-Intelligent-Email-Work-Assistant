const express = require('express');
const router = express.Router();

const {
  summarizeEmailController,
  generateReplyController,
  analyzeEmailController,
  followUpController,
  assistantController,
} = require('../controllers/aiController');
const {protect} = require('../middleware/authMiddleware');
const aiRateLimit = require('../middleware/aiRateLimit');

router.post('/summarize' , protect, aiRateLimit, summarizeEmailController);
router.post('/reply', protect, aiRateLimit, generateReplyController);
router.post('/analyze', protect, aiRateLimit, analyzeEmailController);
router.post('/follow-up', protect, aiRateLimit, followUpController);
router.post('/assistant', protect, aiRateLimit, assistantController);

module.exports = router;
