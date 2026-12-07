const express = require('express');
const router = express.Router();

const {
  connectGmail,
  gmailCallback,
  getGmailMessages,
  performGmailMessageAction,
  performBulkGmailMessageAction,
  getGmailStatus,
  disconnectGmail,
  getGmailAttachment,
  sendGmailMessage,
  saveGmailDraft,
  deleteGmailDraft,
} = require("../controllers/gmailController");

const { protect } = require("../middleware/authMiddleware");

router.get("/connect" ,protect, connectGmail);
router.get("/callback" , gmailCallback);
router.get("/messages" , protect , getGmailMessages);
router.get("/status", protect, getGmailStatus);
router.delete("/connection", protect, disconnectGmail);
router.get("/messages/:id/attachments/:attachmentId", protect, getGmailAttachment);
router.post("/messages/actions", protect, performBulkGmailMessageAction);
router.post("/messages/:id/actions", protect, performGmailMessageAction);
router.post("/send", protect, sendGmailMessage);
router.post("/drafts", protect, saveGmailDraft);
router.delete("/drafts/:id", protect, deleteGmailDraft);

module.exports = router;