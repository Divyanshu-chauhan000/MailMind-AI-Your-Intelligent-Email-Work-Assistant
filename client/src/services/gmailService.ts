const API_URL = "http://localhost:5000/api";

export type GmailMessageAction = 'star' | 'unstar' | 'read' | 'unread' | 'archive' | 'delete'

interface GmailActionResult {
  succeededIds: string[]
  failedIds: string[]
  message: string
}

export interface GmailAttachmentUpload {
  filename: string
  mimeType: string
  size: number
  dataBase64: string
}

export interface GmailMessageDraft {
  to: string
  cc?: string
  bcc?: string
  subject: string
  body: string
  attachments?: GmailAttachmentUpload[]
  threadId?: string
  inReplyTo?: string
  references?: string
  draftId?: string
}

const gmailJsonRequest = async (path: string, method: 'POST' | 'DELETE', body?: object) => {
  const token = localStorage.getItem('mailmind_token')
  if (!token) throw new Error('Please sign in again to manage Gmail messages.')

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Gmail request failed')
  return data
}

const gmailActionRequest = async (path: string, body: object) => {
  const token = localStorage.getItem("mailmind_token")
  if (!token) throw new Error("Please sign in again to manage Gmail messages.")

  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })

  const data = await response.json()
  if (!response.ok) throw new Error(data.message || "Gmail action failed")
  return data
}

export const sendGmailMessage = (message: GmailMessageDraft) =>
  gmailJsonRequest('/gmail/send', 'POST', message)

export const saveGmailDraft = (message: GmailMessageDraft) =>
  gmailJsonRequest('/gmail/drafts', 'POST', message)

export const deleteGmailDraft = (draftId: string) =>
  gmailJsonRequest(`/gmail/drafts/${encodeURIComponent(draftId)}`, 'DELETE')

export const downloadGmailAttachment = async (messageId: string, attachmentId: string) => {
  const token = localStorage.getItem('mailmind_token')
  if (!token) throw new Error('Please sign in again to download attachments.')

  const response = await fetch(
    `${API_URL}/gmail/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (!response.ok) {
    const data = await response.json()
    throw new Error(data.message || 'Unable to download attachment')
  }
  return response.blob()
}

export const performMessageAction = async (id: string, action: GmailMessageAction) => {
  return gmailActionRequest(`/gmail/messages/${encodeURIComponent(id)}/actions`, { action })
}

export const performBulkMessageAction = async (
  ids: string[],
  action: GmailMessageAction,
): Promise<GmailActionResult> => {
  return gmailActionRequest('/gmail/messages/actions', { ids, action })
}

export const connectGmail = async () =>{
  try{
    const token = localStorage.getItem("mailmind_token");
    if(!token){
      throw new Error("Please Login First");
    }

    const response = await fetch( `${API_URL}/gmail/connect`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if(!response.ok){
        throw new Error(data.message);
      }

      if(!data.authUrl){
        throw new Error("Google authorization URL not received");
      }

       window.location.href = data.authUrl;
  }
  catch(error){
      console.error("Gmail Connection Error:", error);
    throw error;
  }
}