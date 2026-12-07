const requests = new Map();
const windowMs = 60 * 1000;
const limit = 20;

const aiRateLimit = (req, res, next) => {
  const now = Date.now();
  const key = String(req.user?.id || req.ip);
  const entry = requests.get(key);
  const current = !entry || now - entry.startedAt >= windowMs
    ? { startedAt: now, count: 0 }
    : entry;

  current.count += 1;
  requests.set(key, current);

  if (current.count > limit) {
    return res.status(429).json({
      success: false,
      message: 'AI request limit reached. Try again in a minute.',
    });
  }

  return next();
};

module.exports = aiRateLimit;
