const { getDb } = require('../../database/sqlite-db');

exports.listDynasties = (req, res) => {
  const db = getDb();
  const dynasties = db.prepare(`
    SELECT d.*, s.name AS subject_name, s.icon AS subject_icon
    FROM dynasties d
    JOIN subjects s ON s.id = d.subject_id
    ORDER BY d.sort_order
  `).all();

  const topics = db.prepare('SELECT id, dynasty_id, is_boss FROM topics').all();
  const progress = db.prepare('SELECT topic_id, status, mastery_score FROM concept_progress WHERE student_id = ?').all(req.user.id);

  const progressMap = new Map();
  for (const p of progress) {
    if (!progressMap.has(p.topic_id)) progressMap.set(p.topic_id, []);
    progressMap.get(p.topic_id).push(p);
  }

  const enriched = dynasties.map((d) => {
    const dTopics = topics.filter((t) => t.dynasty_id === d.id);
    const masteredCount = dTopics.filter((t) => {
      const rows = progressMap.get(t.id) || [];
      return rows.length > 0 && rows.every((r) => r.status === 'demonstrating');
    }).length;
    const exploredCount = dTopics.filter((t) => (progressMap.get(t.id) || []).length > 0).length;

    return {
      ...d,
      totalTopics: dTopics.length,
      masteredTopics: masteredCount,
      exploredTopics: exploredCount
    };
  });

  res.json({ ok: true, dynasties: enriched });
};

exports.getDynastyDetail = (req, res) => {
  const db = getDb();
  const slugOrId = req.params.id;
  const dynasty = db.prepare(`
    SELECT d.*, s.name AS subject_name
    FROM dynasties d
    JOIN subjects s ON s.id = d.subject_id
    WHERE d.id = ? OR d.slug = ?
  `).get(slugOrId, slugOrId);

  if (!dynasty) {
    return res.status(404).json({ ok: false, error: 'Dynasty not found.' });
  }

  const topics = db.prepare('SELECT * FROM topics WHERE dynasty_id = ? ORDER BY sort_order').all(dynasty.id);
  const prereqs = db.prepare('SELECT * FROM topic_prerequisites').all();
  const progress = db.prepare('SELECT * FROM concept_progress WHERE student_id = ?').all(req.user.id);

  const progByTopic = new Map();
  for (const p of progress) {
    if (!progByTopic.has(p.topic_id)) progByTopic.set(p.topic_id, []);
    progByTopic.get(p.topic_id).push(p);
  }

  const mappedTopics = topics.map((t) => {
    const pRows = progByTopic.get(t.id) || [];
    let status = 'available';
    let mastery = 0;
    if (pRows.length > 0) {
      mastery = Math.round(pRows.reduce((s, r) => s + r.mastery_score, 0) / pRows.length);
      if (pRows.every((r) => r.status === 'demonstrating')) status = 'mastered';
      else if (pRows.some((r) => r.status === 'needs_practice')) status = 'needs_practice';
      else if (pRows.every((r) => r.status === 'not_assessed')) status = 'not_assessed';
      else status = 'in_progress';
    }
    const topicPrereqs = prereqs
      .filter((pr) => pr.topic_id === t.id)
      .map((pr) => pr.prerequisite_topic_id);

    return {
      ...t,
      objectives: JSON.parse(t.objectives || '[]'),
      is_boss: Boolean(t.is_boss),
      status,
      masteryScore: mastery,
      prerequisites: topicPrereqs
    };
  });

  res.json({ ok: true, dynasty, topics: mappedTopics });
};

exports.getTopicDetail = (req, res) => {
  const db = getDb();
  const topic = db.prepare(`
    SELECT t.*, d.title AS dynasty_title, d.slug AS dynasty_slug, d.theme_color, s.name AS subject_name
    FROM topics t
    JOIN dynasties d ON d.id = t.dynasty_id
    JOIN subjects s ON s.id = d.subject_id
    WHERE t.id = ? OR t.slug = ?
  `).get(req.params.id, req.params.id);

  if (!topic) {
    return res.status(404).json({ ok: false, error: 'Topic not found.' });
  }

  const lessons = db.prepare('SELECT * FROM lessons WHERE topic_id = ?').all(topic.id);
  const activities = db.prepare('SELECT * FROM activities WHERE topic_id = ?').all(topic.id);
  const resources = db.prepare('SELECT * FROM learning_resources WHERE topic_id = ?').all(topic.id);
  const savedIds = db.prepare('SELECT resource_id FROM saved_resources WHERE student_id = ?').all(req.user.id).map((r) => r.resource_id);
  const progress = db.prepare('SELECT * FROM concept_progress WHERE student_id = ? AND topic_id = ?').all(req.user.id, topic.id);

  const prereqRows = db.prepare(`
    SELECT t.id, t.title, t.region_name
    FROM topic_prerequisites tp
    JOIN topics t ON t.id = tp.prerequisite_topic_id
    WHERE tp.topic_id = ?
  `).all(topic.id);

  const relatedRows = db.prepare(`
    SELECT id, title, region_name FROM topics WHERE dynasty_id = ? AND id != ? LIMIT 3
  `).all(topic.dynasty_id, topic.id);

  // Recommend mode gently without forcing
  let recommendedMode = progress.length === 0 ? 'learn_first' : 'challenge';
  if (progress.some((p) => p.status === 'needs_practice')) recommendedMode = 'detective';

  res.json({
    ok: true,
    topic: {
      ...topic,
      objectives: JSON.parse(topic.objectives || '[]'),
      is_boss: Boolean(topic.is_boss)
    },
    lessons,
    activities,
    resources: resources.map((r) => ({ ...r, saved: savedIds.includes(r.id) })),
    progress,
    prerequisites: prereqRows,
    relatedTopics: relatedRows,
    recommendedMode
  });
};

exports.toggleSaveResource = (req, res) => {
  const db = getDb();
  const resourceId = req.params.resourceId;
  const exists = db.prepare('SELECT 1 FROM learning_resources WHERE id = ?').get(resourceId);
  if (!exists) {
    return res.status(404).json({ ok: false, error: 'Resource not found.' });
  }
  const saved = db.prepare('SELECT 1 FROM saved_resources WHERE student_id = ? AND resource_id = ?').get(req.user.id, resourceId);
  if (saved) {
    db.prepare('DELETE FROM saved_resources WHERE student_id = ? AND resource_id = ?').run(req.user.id, resourceId);
    return res.json({ ok: true, saved: false });
  }
  db.prepare('INSERT INTO saved_resources (student_id, resource_id) VALUES (?, ?)').run(req.user.id, resourceId);
  res.json({ ok: true, saved: true });
};
