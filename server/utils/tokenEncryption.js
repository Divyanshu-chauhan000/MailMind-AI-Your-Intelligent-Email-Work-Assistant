const crypto = require('crypto');
const algorithm = "aes-256-gcm";

const getEncryptionKey = () =>{
  const key = process.env.TOKEN_ENCRYPTION_KEY;

  if(!key || !/^[0-9a-fA-F]{64}$/.test(key)){
    throw new Error("Invalid TOKEN_ENCRYPTION_KEY");
  }

  return Buffer.from(key , "hex");
};

const encryptToken = (token) =>{
  if(!token) return null;

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    algorithm,
    getEncryptionKey(),
    iv
  );

  let encrypted = cipher.update(token , "utf8" , "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag().toString("hex");

  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

const decryptToken = (encryptedToken) => {
  if (!encryptedToken) return null;

  const [ivHex, authTagHex, encrypted] =
    encryptedToken.split(":");

  const decipher = crypto.createDecipheriv(
    algorithm,
    getEncryptionKey(),
    Buffer.from(ivHex, "hex")
  );

  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
};

module.exports = {
  encryptToken,
  decryptToken,
};