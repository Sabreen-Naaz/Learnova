function sanitizeText(value, maxLen = 1000) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function requireFields(fields) {
  return (req, res, next) => {
    for (const field of fields) {
      const val = req.body?.[field];
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        return res.status(400).json({ ok: false, error: `Missing required field: ${field}` });
      }
    }
    next();
  };
}

module.exports = { sanitizeText, isValidEmail, requireFields };
