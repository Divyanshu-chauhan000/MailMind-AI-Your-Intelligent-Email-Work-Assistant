
const { google } = require("googleapis");
const jwt = require("jsonwebtoken");

const createOAuthClient = require("../config/googleOAuth");
const GmailAccount = require("../models/gmailAccountModel");
const { encryptToken , decryptToken } = require("../utils/tokenEncryption");
const { buildRawMessage, isMessageValidationError } = require("../utils/gmailMessage");


// STEP 1: Connect Gmail
const connectGmail = (req, res) => {
  try {
    // Identify the logged-in MailMind user
    const state = jwt.sign(
      {
        userId: req.user.id,
        purpose: "gmail_oauth",
      },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    const oauth2Client = createOAuthClient();

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      state,
      scope: [
        "https://www.googleapis.com/auth/gmail.modify",
        "https://www.googleapis.com/auth/gmail.send",
        "https://www.googleapis.com/auth/userinfo.email",
      ],
    });

   return res.status(200).json({
  success: true,
  authUrl,
});

  } catch (error) {
    console.error("Gmail Connect Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to connect Gmail",
    });
  }
};

// STEP 2: Google OAuth Callback
const gmailCallback = async (req, res) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Google authorization was denied",
      });
    }

    if (!code || !state) {
      return res.status(400).json({
        success: false,
        message: "Authorization code or state missing",
      });
    }

    // Verify OAuth state and identify MailMind user
    const decoded = jwt.verify(
      state,
      process.env.JWT_SECRET
    );

    if (
      decoded.purpose !== "gmail_oauth" ||
      !decoded.userId
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid OAuth state",
      });
    }

    const userId = decoded.userId;

    const oauth2Client = createOAuthClient();

    // Exchange authorization code for tokens
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token) {
      throw new Error("Google access token not received");
    }

    oauth2Client.setCredentials(tokens);

    // Get connected Google account email
    const oauth2 = google.oauth2({
      auth: oauth2Client,
      version: "v2",
    });

    const { data } = await oauth2.userinfo.get();

    // Encrypt sensitive credentials
    const encryptedAccessToken = encryptToken(
      tokens.access_token
    );

    const encryptedRefreshToken = tokens.refresh_token
      ? encryptToken(tokens.refresh_token)
      : null;

    // Save account in MySQL
    await GmailAccount.saveGmailAccount({
      userId,
      googleEmail: data.email,
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      expiryDate: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      scope: tokens.scope || null,
      tokenType: tokens.token_type || null,
    });

    return res.status(200).json({
      success: true,
      message: "Gmail connected and saved successfully",
      email: data.email,
    });

  } catch (error) {
    console.error("Gmail OAuth Error:", error.message);

    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OAuth state",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Gmail connection or storage failed",
    });
  }
};



const decodeBase64Url = (value) => {
  const normalized = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  return Buffer.from(normalized, "base64").toString("utf8");
};

const getEmailBody = (payload) =>{
   let plainText = "";
  let htmlText = "";
    const extract = (part) => {
    if (!part) return;

    if (part.body?.data) {
      const decoded = decodeBase64Url(part.body.data);

      if (part.mimeType === "text/plain" && !plainText) {
        plainText = decoded;
      }

      if (part.mimeType === "text/html" && !htmlText) {
        htmlText = decoded;
      }
    }

    if (part.parts) {
      part.parts.forEach(extract);
    }
  };
    extract(payload);

     if (plainText.trim()) {
    return plainText;
  }
   if (htmlText.trim()) {
    return htmlText
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .trim();
  }
   if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

   
    return "";
};

//extracting the email header 

const getHeader = (headers , name) =>{
  return headers.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value || "";
};

// Determing the email category

const gmailCategory = (labels = []) =>{
  if (labels.includes("CATEGORY_PROMOTIONS")) return "Promotions";
  if(labels.includes("CATEGORY_SOCIAL")) return "Social";
  if (labels.includes("CATEGORY_UPDATES")) return "Updates";

  return "Primary";
}

const getEmailAttachments = (payload) => {
  const attachments = [];
  const visit = (part) => {
    if (part.filename && part.body?.attachmentId) {
      attachments.push({
        id: part.body.attachmentId,
        filename: part.filename,
        mimeType: part.mimeType || "application/octet-stream",
        size: part.body.size || 0,
      });
    }
    (part.parts || []).forEach(visit);
  };
  visit(payload);
  return attachments;
};

const getGmailClient = async (userId) => {
  const account = await GmailAccount.getGmailAccountByUserId(userId);

  if (!account) {
    const error = new Error("Gmail account is not connected");
    error.status = 400;
    throw error;
  }

  const accessToken = account.access_token_encrypted
    ? decryptToken(account.access_token_encrypted)
    : null;
  const refreshToken = account.refresh_token_encrypted
    ? decryptToken(account.refresh_token_encrypted)
    : null;

  if (!accessToken && !refreshToken) {
    const error = new Error("Gmail authorization is no longer available");
    error.status = 401;
    throw error;
  }

  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: account.token_expires_at
      ? new Date(account.token_expires_at).getTime()
      : undefined,
  });

  return google.gmail({ version: "v1", auth: oauth2Client });
};

const getGmailActionError = (error) => {
  if (error.status) return { status: error.status, message: error.message };

  const status = error.response?.status || error.code;
  if (Number(status) === 401) {
    return {
      status: 401,
      message: "Gmail authorization expired. Reconnect your Gmail account.",
    };
  }
  if (Number(status) === 403) {
    return {
      status: 403,
      message: "Gmail denied this action. Reconnect Gmail and approve the requested permissions.",
    };
  }

  return { status: 502, message: "Gmail could not complete this action." };
};

const messageActions = {
  star: { addLabelIds: ["STARRED"], removeLabelIds: [] },
  unstar: { addLabelIds: [], removeLabelIds: ["STARRED"] },
  read: { addLabelIds: [], removeLabelIds: ["UNREAD"] },
  unread: { addLabelIds: ["UNREAD"], removeLabelIds: [] },
  archive: { addLabelIds: [], removeLabelIds: ["INBOX"] },
};
const isMessageAction = (action) =>
  Object.prototype.hasOwnProperty.call(messageActions, action) || action === "delete";

const performMessageAction = async (gmail, id, action) => {
  if (action === "delete") {
    await gmail.users.messages.trash({ userId: "me", id });
    return;
  }

  await gmail.users.messages.modify({
    userId: "me",
    id,
    requestBody: messageActions[action],
  });
};

const performGmailMessageAction = async (req, res) => {
  const { id } = req.params;
  const { action } = req.body;

  if (!id || !isMessageAction(action)) {
    return res.status(400).json({
      success: false,
      message: "A valid message ID and action are required",
    });
  }

  try {
    const gmail = await getGmailClient(req.user.id);
    await performMessageAction(gmail, id, action);

    return res.status(200).json({
      success: true,
      message: "Gmail message updated",
      id,
      action,
    });
  } catch (error) {
    console.error("Gmail Message Action Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({
      success: false,
      message: response.message,
    });
  }
};

const performBulkGmailMessageAction = async (req, res) => {
  const { ids, action } = req.body;

  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > 100 ||
    ids.some((id) => typeof id !== "string" || !id.trim()) ||
    !isMessageAction(action)
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide 1 to 100 message IDs and a valid action",
    });
  }

  try {
    const gmail = await getGmailClient(req.user.id);
    const uniqueIds = [...new Set(ids)];
    const results = await Promise.allSettled(
      uniqueIds.map((id) => performMessageAction(gmail, id, action))
    );
    const succeededIds = [];
    const failedIds = [];

    results.forEach((result, index) => {
      if (result.status === "fulfilled") succeededIds.push(uniqueIds[index]);
      else failedIds.push(uniqueIds[index]);
    });

    return res.status(200).json({
      success: failedIds.length === 0,
      message: failedIds.length
        ? "Some Gmail messages could not be updated"
        : "Gmail messages updated",
      succeededIds,
      failedIds,
    });
  } catch (error) {
    console.error("Gmail Bulk Action Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({
      success: false,
      message: response.message,
    });
  }
};

const getGmailStatus = async (req, res) => {
  try {
    const account = await GmailAccount.getGmailAccountByUserId(req.user.id);
    return res.json({
      success: true,
      connected: Boolean(account),
      account: account ? { email: account.google_email, scope: account.scope } : null,
    });
  } catch (error) {
    console.error("Gmail Status Error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to check Gmail connection" });
  }
};

const disconnectGmail = async (req, res) => {
  try {
    await GmailAccount.deleteGmailAccountByUserId(req.user.id);
    return res.json({ success: true, message: "Gmail account disconnected" });
  } catch (error) {
    console.error("Gmail Disconnect Error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to disconnect Gmail" });
  }
};

const getGmailAttachment = async (req, res) => {
  const { id, attachmentId } = req.params;
  try {
    const gmail = await getGmailClient(req.user.id);
    const response = await gmail.users.messages.attachments.get({
      userId: "me",
      messageId: id,
      id: attachmentId,
    });
    const bytes = Buffer.from(response.data.data || "", "base64url");
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Length", bytes.length);
    return res.send(bytes);
  } catch (error) {
    console.error("Gmail Attachment Download Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({ success: false, message: response.message });
  }
};

const sendGmailMessage = async (req, res) => {
  const { draftId, threadId, ...message } = req.body;
  try {
    const raw = buildRawMessage(message);
    const gmail = await getGmailClient(req.user.id);
    const requestBody = { raw, ...(threadId ? { threadId } : {}) };
    let result;
    if (draftId) {
      await gmail.users.drafts.update({
        userId: "me",
        id: draftId,
        requestBody: { message: requestBody },
      });
      result = await gmail.users.drafts.send({ userId: "me", requestBody: { id: draftId } });
    } else {
      result = await gmail.users.messages.send({ userId: "me", requestBody });
    }
    return res.json({ success: true, message: "Email sent", id: result.data.id });
  } catch (error) {
    if (isMessageValidationError(error)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Gmail Send Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({ success: false, message: response.message });
  }
};

const saveGmailDraft = async (req, res) => {
  const { draftId, threadId, ...message } = req.body;
  try {
    const raw = buildRawMessage(message, true);
    const gmail = await getGmailClient(req.user.id);
    const requestBody = { message: { raw, ...(threadId ? { threadId } : {}) } };
    const result = draftId
      ? await gmail.users.drafts.update({ userId: "me", id: draftId, requestBody })
      : await gmail.users.drafts.create({ userId: "me", requestBody });
    return res.json({ success: true, draftId: result.data.id, message: "Draft saved" });
  } catch (error) {
    if (isMessageValidationError(error)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Gmail Draft Save Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({ success: false, message: response.message });
  }
};

const deleteGmailDraft = async (req, res) => {
  try {
    const gmail = await getGmailClient(req.user.id);
    await gmail.users.drafts.delete({ userId: "me", id: req.params.id });
    return res.json({ success: true, message: "Draft deleted" });
  } catch (error) {
    console.error("Gmail Draft Delete Error:", error.message);
    const response = getGmailActionError(error);
    return res.status(response.status).json({ success: false, message: response.message });
  }
};


// fetching the email messages 

const  getGmailMessages = async (req , res) =>{
  try{
   const query = req.query.q || "";
   const pageToken = req.query.pageToken || "";
   if (typeof query !== "string" || query.length > 250 ||
       typeof pageToken !== "string" || pageToken.length > 2048) {
     return res.status(400).json({ success: false, message: "Invalid Gmail search or page token" });
   }
   const gmail = await getGmailClient(req.user.id);

   const response = await gmail.users.messages.list({
    userId : "me",
    maxResults : 20,
    q : query.trim() || "in:inbox",
    ...(pageToken ? { pageToken } : {}),
   });


   const messages = response.data.messages || [];
  const emails = [];

for (const message of messages) {
  const result = await gmail.users.messages.get({
    userId: "me",
    id: message.id,
    format: "full",
  });

  const payload = result.data.payload;
  const headers = payload.headers || [];
  const labels = result.data.labelIds || [];

  const from = getHeader(headers, "From");

  const emailMatch = from.match(/<(.+?)>/);
  const senderEmail = emailMatch ? emailMatch[1] : from;

  const senderName = from
    .replace(/<.*?>/, "")
    .replace(/"/g, "")
    .trim() || senderEmail;

  const body = getEmailBody(payload);

  const findAttachment = (part) => {
    if (part.filename) return part.filename;

    for (const child of part.parts || []) {
      const found = findAttachment(child);
      if (found) return found;
    }

    return null;
  };

  const attachment = findAttachment(payload);

  const timestamp = Number(result.data.internalDate);
  const date = new Date(timestamp);

  const initials = senderName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  emails.push({
    id: result.data.id,
    sender: senderName,
    email: senderEmail,
    avatar: initials,
    avatarColor: "#DCEAFE",
    subject: getHeader(headers, "Subject") || "(No subject)",
    preview: result.data.snippet || "",
    time: date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    date: date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    unread: labels.includes("UNREAD"),
    starred: labels.includes("STARRED"),
    selected: false,
    attachment,
    attachments: getEmailAttachments(payload),
    to: getHeader(headers, "To"),
    cc: getHeader(headers, "Cc"),
    bcc: getHeader(headers, "Bcc"),
    threadId: result.data.threadId,
    rfcMessageId: getHeader(headers, "Message-ID"),
    references: getHeader(headers, "References"),
    priority: labels.includes("IMPORTANT")
      ? "Important"
      : undefined,
    category: gmailCategory(labels),
    body: body
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean),
  });
}

    return res.status(200).json({
      success: true,
      count: emails.length,
      emails,
      nextPageToken: response.data.nextPageToken || null,
    });

  } catch(error){
console.error("Get Gmail Messages Error:", error);

    const response = getGmailActionError(error);

    return res.status(response.status).json({
      success: false,
      message: response.message,
    });
  }

  }


module.exports = {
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
};
