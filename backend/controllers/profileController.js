const { getDb } = require('../../database/sqlite-db');
const { sanitizeText } = require('../middleware/validate');

const SHOP_ITEMS = [
  { id: 'astral-cloak', kind: 'outfit', name: 'Astral Scholar Cloak', cost: 0 },
  { id: 'emerald-tunic', kind: 'outfit', name: 'Emerald Ranger Tunic', cost: 30 },
  { id: 'royal-star-robe', kind: 'outfit', name: 'Royal Starlight Robe', cost: 60 },
  { id: 'detective-lens', kind: 'accessory', name: 'Arcane Magnifier', cost: 0 },
  { id: 'crystal-crown', kind: 'accessory', name: 'Crown of Clarity', cost: 45 },
  { id: 'phoenix-quill', kind: 'accessory', name: 'Phoenix Quill', cost: 35 }
];

exports.updateCharacter = (req, res) => {
  const db = getDb();
  const username = sanitizeText(req.body.username || req.user.username, 32);
  const avatarId = sanitizeText(req.body.avatar_id || req.user.avatar_id, 40);
  const outfit = sanitizeText(req.body.avatar_outfit || req.user.avatar_outfit, 40);
  const accessory = sanitizeText(req.body.avatar_accessory || req.user.avatar_accessory, 40);
  const companionType = ['owl', 'robot', 'dragon', 'fairy', 'fox'].includes(req.body.companion_type)
    ? req.body.companion_type
    : req.user.companion_type;
  const companionName = sanitizeText(req.body.companion_name || req.user.companion_name, 28) || 'Athena';

  if (username.length < 2) {
    return res.status(400).json({ ok: false, error: 'Username must be at least 2 characters.' });
  }

  db.prepare(`
    UPDATE profiles
    SET username = ?, avatar_id = ?, avatar_outfit = ?, avatar_accessory = ?, companion_type = ?, companion_name = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(username, avatarId, outfit, accessory, companionType, companionName, req.user.id);

  const updated = db.prepare('SELECT id, email, username, avatar_id, avatar_outfit, avatar_accessory, companion_type, companion_name, xp, crystals, level, streak_days, onboarding_completed, privacy_mode FROM profiles WHERE id = ?').get(req.user.id);
  res.json({ ok: true, profile: { ...updated, onboarding_completed: Boolean(updated.onboarding_completed) } });
};

exports.updatePreferences = (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM preferences WHERE student_id = ?').get(req.user.id);
  if (!existing) {
    return res.status(404).json({ ok: false, error: 'Preferences record not found.' });
  }

  const grade = sanitizeText(req.body.grade ?? existing.grade, 40);
  const country = sanitizeText(req.body.country ?? existing.country, 50);
  const curriculum = sanitizeText(req.body.curriculum ?? existing.curriculum, 50);
  const preferredLanguage = sanitizeText(req.body.preferred_language ?? existing.preferred_language, 30);
  const experienceLevel = ['beginner', 'intermediate', 'advanced'].includes(req.body.experience_level)
    ? req.body.experience_level
    : existing.experience_level;
  const learningGoals = sanitizeText(req.body.learning_goals ?? existing.learning_goals, 200);
  const explanationDepth = ['simple', 'step_by_step', 'detailed', 'example_based'].includes(req.body.explanation_depth)
    ? req.body.explanation_depth
    : existing.explanation_depth;

  const subjects = Array.isArray(req.body.subjects) ? JSON.stringify(req.body.subjects.slice(0, 12)) : existing.subjects;
  const interests = Array.isArray(req.body.interests) ? JSON.stringify(req.body.interests.slice(0, 12)) : existing.interests;
  const preferredActivities = Array.isArray(req.body.preferred_activities) ? JSON.stringify(req.body.preferred_activities.slice(0, 8)) : existing.preferred_activities;
  const accessibility = req.body.accessibility && typeof req.body.accessibility === 'object'
    ? JSON.stringify({
        reducedMotion: Boolean(req.body.accessibility.reducedMotion),
        highContrast: Boolean(req.body.accessibility.highContrast),
        largeText: Boolean(req.body.accessibility.largeText)
      })
    : existing.accessibility;
  const notificationsEnabled = req.body.notifications_enabled !== undefined
    ? (req.body.notifications_enabled ? 1 : 0)
    : existing.notifications_enabled;

  db.prepare(`
    UPDATE preferences
    SET grade = ?, country = ?, curriculum = ?, preferred_language = ?, subjects = ?, interests = ?,
        experience_level = ?, preferred_activities = ?, learning_goals = ?, explanation_depth = ?,
        accessibility = ?, notifications_enabled = ?, updated_at = datetime('now')
    WHERE student_id = ?
  `).run(
    grade, country, curriculum, preferredLanguage, subjects, interests,
    experienceLevel, preferredActivities, learningGoals, explanationDepth,
    accessibility, notificationsEnabled, req.user.id
  );

  if (req.body.complete_onboarding) {
    db.prepare("UPDATE profiles SET onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?").run(req.user.id);
  }
  if (req.body.privacy_mode && ['private', 'classroom'].includes(req.body.privacy_mode)) {
    db.prepare('UPDATE profiles SET privacy_mode = ? WHERE id = ?').run(req.body.privacy_mode, req.user.id);
  }

  const pref = db.prepare('SELECT * FROM preferences WHERE student_id = ?').get(req.user.id);
  const prof = db.prepare('SELECT id, email, username, avatar_id, avatar_outfit, avatar_accessory, companion_type, companion_name, xp, crystals, level, streak_days, onboarding_completed, privacy_mode FROM profiles WHERE id = ?').get(req.user.id);

  res.json({
    ok: true,
    profile: { ...prof, onboarding_completed: Boolean(prof.onboarding_completed) },
    preferences: {
      ...pref,
      subjects: JSON.parse(pref.subjects),
      interests: JSON.parse(pref.interests),
      preferred_activities: JSON.parse(pref.preferred_activities),
      accessibility: JSON.parse(pref.accessibility),
      notifications_enabled: Boolean(pref.notifications_enabled)
    }
  });
};

exports.getShopCatalog = (req, res) => {
  res.json({ ok: true, items: SHOP_ITEMS, crystals: req.user.crystals });
};

exports.equipOrUnlockItem = (req, res) => {
  const item = SHOP_ITEMS.find((i) => i.id === req.body.itemId);
  if (!item) {
    return res.status(404).json({ ok: false, error: 'Customization item not found.' });
  }
  const db = getDb();
  if (item.cost > 0 && req.user.crystals < item.cost) {
    return res.status(400).json({ ok: false, error: `You need ${item.cost} crystals for ${item.name} (you have ${req.user.crystals}).` });
  }

  const col = item.kind === 'outfit' ? 'avatar_outfit' : 'avatar_accessory';
  const newCrystals = req.user.crystals - item.cost;
  db.prepare(`UPDATE profiles SET ${col} = ?, crystals = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(item.id, newCrystals, req.user.id);

  const prof = db.prepare('SELECT id, email, username, avatar_id, avatar_outfit, avatar_accessory, companion_type, companion_name, xp, crystals, level, streak_days, onboarding_completed, privacy_mode FROM profiles WHERE id = ?').get(req.user.id);
  res.json({ ok: true, item, profile: { ...prof, onboarding_completed: Boolean(prof.onboarding_completed) } });
};
