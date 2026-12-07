const encodeHeader = (value) => `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;

const validationMessages = [
  "Invalid recipient address",
  "Enter valid email addresses separated by commas",
  "Message body is required and must be under 500,000 characters",
  "Invalid subject",
  "Invalid reply headers",
  "At least one recipient is required",
  "A maximum of 10 attachments is allowed",
  "Total attachment size must be under 8 MB",
  "Invalid attachment",
];

const isMessageValidationError = (error) => validationMessages.includes(error.message);

const normalizeRecipients = (value) => {
  if (!value) return [];
  if (typeof value !== "string" || /[\r\n]/.test(value)) throw new Error("Invalid recipient address");
  const recipients = value.split(",").map((address) => address.trim()).filter(Boolean);
  if (recipients.some((address) => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(address))) {
    throw new Error("Enter valid email addresses separated by commas");
  }
  return recipients;
};

const encodeFilename = (filename) => encodeURIComponent(filename)
  .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);

const buildRawMessage = ({ to, cc, bcc, subject, body, attachments = [], inReplyTo, references }, allowEmptyRecipients = false) => {
  if (typeof body !== "string" || body.length > 500000) throw new Error("Message body is required and must be under 500,000 characters");
  if (typeof subject !== "string" || /[\r\n]/.test(subject) || subject.length > 998) throw new Error("Invalid subject");
  if ((inReplyTo && /[\r\n]/.test(inReplyTo)) || (references && /[\r\n]/.test(references))) {
    throw new Error("Invalid reply headers");
  }

  const toList = normalizeRecipients(to);
  if (!toList.length && !allowEmptyRecipients) throw new Error("At least one recipient is required");
  const ccList = normalizeRecipients(cc);
  const bccList = normalizeRecipients(bcc);
  if (!Array.isArray(attachments) || attachments.length > 10) throw new Error("A maximum of 10 attachments is allowed");

  const headers = [
    ...(toList.length ? [`To: ${toList.join(", ")}`] : []),
    ...(ccList.length ? [`Cc: ${ccList.join(", ")}`] : []),
    ...(bccList.length ? [`Bcc: ${bccList.join(", ")}`] : []),
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`] : []),
    ...(references ? [`References: ${references}`] : []),
  ];

  const encodedBody = Buffer.from(body, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n");
  const textPart = `Content-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${encodedBody}`;
  let content = encodedBody;

  if (attachments.length) {
    let totalBytes = 0;
    const boundary = `mailmind_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    headers[headers.indexOf("MIME-Version: 1.0") + 1] = `Content-Type: multipart/mixed; boundary="${boundary}"`;
    content = [
      `--${boundary}`,
      textPart,
      ...attachments.flatMap((file) => {
        if (!file || typeof file.filename !== "string" || /[\r\n\0]/.test(file.filename) ||
            typeof file.dataBase64 !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.dataBase64) ||
            typeof file.mimeType !== "string" || !/^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/.test(file.mimeType)) {
          throw new Error("Invalid attachment");
        }
        const attachmentBytes = Buffer.from(file.dataBase64, "base64");
        if (attachmentBytes.toString("base64") !== file.dataBase64) throw new Error("Invalid attachment");
        totalBytes += attachmentBytes.length;
        if (totalBytes > 8 * 1024 * 1024) throw new Error("Total attachment size must be under 8 MB");
        const safeFilename = encodeFilename(file.filename);
        return [
          `--${boundary}`,
          `Content-Type: ${file.mimeType}; name*=UTF-8''${safeFilename}`,
          "Content-Transfer-Encoding: base64",
          `Content-Disposition: attachment; filename*=UTF-8''${safeFilename}`,
          "",
          file.dataBase64.match(/.{1,76}/g)?.join("\r\n") || "",
        ];
      }),
      `--${boundary}--`,
    ].join("\r\n");
  } else {
    headers.splice(
      headers.indexOf("MIME-Version: 1.0") + 1,
      0,
      "Content-Type: text/plain; charset=\"UTF-8\"",
      "Content-Transfer-Encoding: base64",
    );
  }

  return Buffer.from(`${headers.join("\r\n")}\r\n\r\n${content}`, "utf8").toString("base64url");
};

module.exports = { buildRawMessage, isMessageValidationError };
