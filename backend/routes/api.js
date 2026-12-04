const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { requireFields } = require('../middleware/validate');

const authCtrl = require('../controllers/authController');
const profileCtrl = require('../controllers/profileController');
const dynastyCtrl = require('../controllers/dynastyController');
const learningCtrl = require('../controllers/learningController');
const assessCtrl = require('../controllers/assessmentController');
const featuresCtrl = require('../controllers/featuresController');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ ok: true, service: 'LEARNOVA API', timestamp: new Date().toISOString() });
});

// Auth routes
router.post('/auth/register', authLimiter, requireFields(['email', 'password']), authCtrl.register);
router.post('/auth/login', authLimiter, requireFields(['email', 'password']), authCtrl.login);
router.post('/auth/demo-login', authLimiter, authCtrl.demoLogin);
router.post('/auth/recover', authLimiter, requireFields(['email']), authCtrl.recoverPassword);
router.get('/auth/me', requireAuth, authCtrl.me);

// Profile, Avatar, Companion & Preferences
router.put('/profile/character', requireAuth, profileCtrl.updateCharacter);
router.put('/profile/preferences', requireAuth, profileCtrl.updatePreferences);
router.get('/profile/shop', requireAuth, profileCtrl.getShopCatalog);
router.post('/profile/shop/equip', requireAuth, requireFields(['itemId']), profileCtrl.equipOrUnlockItem);

// Dynasties, Topics & Resources
router.get('/dynasties', requireAuth, dynastyCtrl.listDynasties);
router.get('/dynasties/:id', requireAuth, dynastyCtrl.getDynastyDetail);
router.get('/topics/:id', requireAuth, dynastyCtrl.getTopicDetail);
router.post('/resources/:resourceId/toggle-save', requireAuth, dynastyCtrl.toggleSaveResource);

// Learning Activities & Adaptive Submissions
router.get('/activities/:topicId', requireAuth, learningCtrl.getActivitySession);
router.post('/activities/submit', requireAuth, requireFields(['questionId', 'answer']), learningCtrl.submitActivityAnswer);
router.post('/topics/:topicId/skip', requireAuth, learningCtrl.skipTopic);

// Assessment Centre
router.get('/assessments/start', requireAuth, assessCtrl.startAssessment);
router.post('/assessments/submit', requireAuth, assessCtrl.submitAssessment);
router.get('/assessments/attempts', requireAuth, assessCtrl.getAttempts);

// Signature Features: AI Knowledge Detective, Parallel Universe, Knowledge DNA, Future Self, Ask LEARNOVA, My Journey
router.get('/detective/cases', requireAuth, featuresCtrl.listDetectiveCases);
router.post('/detective/cases/:caseId/resolve', requireAuth, requireFields(['answer']), featuresCtrl.resolveDetectiveCase);

router.get('/parallel-universe/presets', requireAuth, featuresCtrl.getParallelPresets);
router.post('/parallel-universe/run', requireAuth, featuresCtrl.executeParallelUniverse);

router.get('/knowledge-dna', requireAuth, featuresCtrl.getKnowledgeDna);

router.get('/future-self', requireAuth, featuresCtrl.listFutureSelf);
router.post('/future-self/:scheduleId/submit', requireAuth, requireFields(['questionId', 'answer']), featuresCtrl.submitFutureSelf);
router.post('/future-self/:scheduleId/postpone', requireAuth, featuresCtrl.postponeFutureSelf);

router.get('/ask-learnova/history', requireAuth, featuresCtrl.getDoubtHistory);
router.post('/ask-learnova', requireAuth, requireFields(['question']), featuresCtrl.askDoubt);

router.get('/journey', requireAuth, featuresCtrl.getJourneySummary);

module.exports = router;
