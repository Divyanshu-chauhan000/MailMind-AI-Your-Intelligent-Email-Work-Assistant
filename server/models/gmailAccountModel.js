
const { pool } = require("../config/db");

const saveGmailAccount = async ({
  userId,
  googleEmail,
  accessToken,
  refreshToken,
  expiryDate,
  scope,
  tokenType,
}) => {
  const [result] = await pool.execute(
    `INSERT INTO gmail_accounts (
      user_id,
      google_email,
      access_token_encrypted,
      refresh_token_encrypted,
      token_expires_at,
      scope,
      token_type
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      access_token_encrypted = VALUES(access_token_encrypted),
      refresh_token_encrypted = COALESCE(
        VALUES(refresh_token_encrypted),
        refresh_token_encrypted
      ),
      token_expires_at = VALUES(token_expires_at),
      scope = VALUES(scope),
      token_type = VALUES(token_type)`,
    [
      userId,
      googleEmail,
      accessToken,
      refreshToken,
      expiryDate,
      scope,
      tokenType,
    ]
  );

  return result;
};

const getGmailAccountByUserId = async (userId) => {
  const [rows] = await pool.execute(
    `SELECT
      id,
      user_id,
      google_email,
      access_token_encrypted,
      refresh_token_encrypted,
      token_expires_at,
      scope,
      token_type
    FROM gmail_accounts
    WHERE user_id = ?
    LIMIT 1`,
    [userId]
  );

  return rows[0];
};

const deleteGmailAccountByUserId = async (userId) => {
  const [result] = await pool.execute(
    `DELETE FROM gmail_accounts WHERE user_id = ?`,
    [userId]
  );
  return result.affectedRows;
};

module.exports = {
  saveGmailAccount,
  getGmailAccountByUserId,
  deleteGmailAccountByUserId,
};
