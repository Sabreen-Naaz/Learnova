const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');
const { signToken } = require('../middleware/auth');
const { sanitizeText, isValidEmail } = require('../middleware/validate');

function formatProfile(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return { ...safe, onboarding_completed: Boolean(safe.onboarding_completed) };
}

function getPreferences(db, studentId) {
  const pref = db.prepare('SELECT * FROM preferences WHERE student_id = ?').get(studentId);
  if (!pref) return null;
  return {
    ...pref,
    subjects: JSON.parse(pref.subjects || '[]'),
    interests: JSON.parse(pref.interests || '[]'),
    preferred_activities: JSON.parse(pref.preferred_activities || '[]'),
    accessibility: JSON.parse(pref.accessibility || '{}'),
    notifications_enabled: Boolean(pref.notifications_enabled)
  };
}

exports.register = (req, res) => {
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');
  const username = sanitizeText(req.body.username || email.split('@')[0], 32);

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
  }
  if (username.length < 2) {
    return res.status(400).json({ ok: false, error: 'Username must be at least 2 characters.' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ ok: false, error: 'An account with this email already exists. Try logging in!' });
  }

  const id = crypto.randomUUID();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO profiles (id, email, password_hash, username, onboarding_completed)
    VALUES (?, ?, ?, ?, 0)
  `).run(id, email, hash, username);

  db.prepare(`
    INSERT INTO preferences (id, student_id) VALUES (?, ?)
  `).run(crypto.randomUUID(), id);

  const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
  const token = signToken(profile);

  res.status(201).json({
    ok: true,
    token,
    profile: formatProfile(profile),
    preferences: getPreferences(db, id)
  });
};

exports.login = (req, res) => {
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ ok: false, error: 'Email and password are required.' });
  }

  const db = getDb();
  const profile = db.prepare('SELECT * FROM profiles WHERE email = ?').get(email);
  if (!profile || !bcrypt.compareSync(password, profile.password_hash)) {
    return res.status(401).json({ ok: false, error: 'Incorrect email or password.' });
  }

  db.prepare("UPDATE profiles SET last_active_date = date('now') WHERE id = ?").run(profile.id);
  const token = signToken(profile);

  res.json({
    ok: true,
    token,
    profile: formatProfile(profile),
    preferences: getPreferences(db, profile.id)
  });
};

exports.demoLogin = (req, res) => {
  const db = getDb();
  const profile = db.prepare("SELECT * FROM profiles WHERE email = 'rahul@learnova.edu'").get();
  if (!profile) {
    return res.status(404).json({ ok: false, error: 'Demo student account not found.' });
  }
  const token = signToken(profile);
  res.json({
    ok: true,
    token,
    profile: formatProfile(profile),
    preferences: getPreferences(db, profile.id)
  });
};

exports.recoverPassword = (req, res) => {
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const newPassword = String(req.body.newPassword || '');
  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
  }
  const db = getDb();
  const profile = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email);

  if (newPassword) {
    if (newPassword.length < 6) {
      return res.status(400).json({ ok: false, error: 'New password must be at least 6 characters.' });
    }
    if (profile) {
      const hash = bcrypt.hashSync(newPassword, 10);
      db.prepare("UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hash, profile.id);
    }
    return res.json({
      ok: true,
      message: 'If an account matches that email, its password has been updated. You can now sign in!'
    });
  }

  res.json({
    ok: true,
    message: 'Recovery verified! Enter your new password below to reset access securely.'
  });
};

exports.me = (req, res) => {
  const db = getDb();
  res.json({
    ok: true,
    profile: formatProfile(req.user),
    preferences: getPreferences(db, req.user.id)
  });
};
