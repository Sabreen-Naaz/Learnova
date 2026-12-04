const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const { getDb } = require('../database/sqlite-db');
const { apiLimiter } = require('./middleware/rateLimiter');
const apiRoutes = require('./routes/api');

const app = express();

// Initialize DB & seed data on startup
getDb();

app.use(helmet({
  contentSecurityPolicy: false // Allows Google Fonts & clean modular ES modules locally
}));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Rate-limit API endpoints
app.use('/api', apiLimiter, apiRoutes);

// Serve static frontend files
const frontendDir = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendDir));

// API 404 fallback
app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// SPA fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`\n✨ LEARNOVA Full-Stack Platform running at http://localhost:${config.port}`);
    console.log(`   Demo student login: rahul@learnova.edu / Learnova123!`);
    console.log(`   AI Mode: ${config.openAiApiKey ? 'OpenAI Connected' : 'Built-in Curriculum AI Engine (offline-ready)'}\n`);
  });
}

module.exports = app;
