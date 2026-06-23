require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const auth = require('./middleware/auth');
const db = require('./db/db');

const app = express();

const allowList = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowList.length === 0) return cb(null, true);
    if (allowList.includes(origin)) return cb(null, true);
    try { if (/\.pages\.dev$/.test(new URL(origin).hostname)) return cb(null, true); } catch {}
    cb(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.options('*', cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api/auth',    require('./routes/auth'));
app.use('/api/fitness', require('./routes/fitness'));
app.use('/api/diet',    require('./routes/diet'));
app.use('/api/reading', require('./routes/reading'));
app.use('/api/diary',   require('./routes/diary'));
app.use('/api/stats',   require('./routes/stats'));

app.get('/api/export', auth, (req, res) => {
  const uid = req.user.id;
  res.setHeader('Content-Disposition', 'attachment; filename="backup.json"');
  res.json({
    fitness: db.getRecords(uid, 'fitness'), diet: db.getRecords(uid, 'diet'),
    reading: db.getRecords(uid, 'reading'), diary: db.getRecords(uid, 'diary'),
    exportedAt: new Date().toISOString(),
  });
});

app.post('/api/import', auth, (req, res) => {
  const uid = req.user.id;
  const { fitness, diet, reading, diary } = req.body;
  if (fitness) db.saveRecords(uid, 'fitness', fitness);
  if (diet)    db.saveRecords(uid, 'diet',    diet);
  if (reading) db.saveRecords(uid, 'reading', reading);
  if (diary)   db.saveRecords(uid, 'diary',   diary);
  res.json({ ok: true });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, '../client/index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log('✅ 已启动: http://localhost:' + PORT));
module.exports = app;
