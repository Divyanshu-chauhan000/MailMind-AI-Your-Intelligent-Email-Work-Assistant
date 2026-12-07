const test = require("node:test");
const assert = require("node:assert/strict");
const { buildRawMessage, isMessageValidationError } = require("../utils/gmailMessage");

const decodeMessage = (raw) => Buffer.from(raw, "base64url").toString("utf8");

test("builds a plain-text Gmail message with encoded headers and body", () => {
  const message = decodeMessage(buildRawMessage({
    to: "person@example.com",
    subject: "Hello",
    body: "Hi there",
  }));
  const [headers, encodedBody] = message.split("\r\n\r\n");

  assert.match(headers, /To: person@example\.com/);
  assert.match(headers, /Content-Type: text\/plain; charset="UTF-8"/);
  assert.equal(Buffer.from(encodedBody.trim(), "base64").toString("utf8"), "Hi there");
});

test("builds multipart messages and encodes attachment filenames", () => {
  const message = decodeMessage(buildRawMessage({
    to: "person@example.com",
    subject: "Report",
    body: "See attached",
    attachments: [{
      filename: "report final.txt",
      mimeType: "text/plain",
      dataBase64: Buffer.from("file contents").toString("base64"),
    }],
  }));

  assert.match(message, /Content-Type: multipart\/mixed;/);
  assert.match(message, /filename\*=UTF-8''report%20final\.txt/);
  assert.ok(message.includes(Buffer.from("file contents").toString("base64")));
});

test("allows recipient-free drafts but rejects invalid send inputs", () => {
  assert.doesNotThrow(() => buildRawMessage({ subject: "", body: "" }, true));
  assert.throws(
    () => buildRawMessage({ to: "not-an-email", subject: "", body: "" }),
    (error) => isMessageValidationError(error),
  );
  assert.throws(
    () => buildRawMessage({ to: "person@example.com\r\nBcc: other@example.com", subject: "", body: "" }),
    (error) => isMessageValidationError(error),
  );
});
