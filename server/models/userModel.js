const {pool} = require('../config/db');

const createUser = async (name , email , passwordHash) =>{
  const [result ] = await pool.execute(
    `INSERT INTO users (name , email , password_hash)
    VALUES (? , ? , ?)
    `,
    [name , email , passwordHash]
  );

  return result.insertId;
};

const findUserByEmail = async (email) => {
  const [rows] = await pool.execute(
    "SELECT * FROM users WHERE email = ?",
    [email]
  );

  return rows[0];
};


const findUserById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT id, name, email, created_at
     FROM users WHERE id = ?`,
    [id]
  );

  return rows[0];
};

const updateUserName = async (id, name) => {
  const [result] = await pool.execute(
    `UPDATE users SET name = ? WHERE id = ?`,
    [name, id]
  );
  return result.affectedRows > 0;
};

const findUserPasswordById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT id, password_hash FROM users WHERE id = ?`,
    [id]
  );
  return rows[0];
};

const updateUserPassword = async (id, passwordHash) => {
  const [result] = await pool.execute(
    `UPDATE users SET password_hash = ? WHERE id = ?`,
    [passwordHash, id]
  );
  return result.affectedRows > 0;
};

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserName,
  findUserPasswordById,
  updateUserPassword,
};