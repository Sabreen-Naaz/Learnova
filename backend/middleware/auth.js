const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { getDb } = require('../../database/sqlite-db');

function signToken(student) {
  return jwt.sign(
    { sub: student.id, email: student.email, username: student.username },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ ok: false, error: 'Authentication required. Please log in.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = db.prepare('SELECT id, email, username, avatar_id, avatar_outfit, avatar_accessory, companion_type, companion_name, xp, crystals, level, streak_days, onboarding_completed, privacy_mode FROM profiles WHERE id = ?').get(payload.sub);
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Account not found. Please log in again.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ ok: false, error: 'Session expired or invalid. Please log in again.' });
  }
}

module.exports = { signToken, requireAuth };
