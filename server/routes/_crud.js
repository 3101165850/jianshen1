// 通用 CRUD 路由工厂 —— fitness / diet / reading / diary 共用
const { v4: uuid } = require('uuid');
const auth = require('../middleware/auth');
const db = require('../db/db');

function makeRouter(type) {
  const router = require('express').Router();
  router.use(auth);

  router.get('/', (req, res) => {
    let rows = db.getRecords(req.user.id, type);
    const { date, month, year, status, keyword, mood } = req.query;
    if (date)    rows = rows.filter(r => r.date === date);
    if (month)   rows = rows.filter(r => r.date && r.date.startsWith(month));
    if (year)    rows = rows.filter(r => r.date && r.date.startsWith(year));
    if (status)  rows = rows.filter(r => r.status === status);
    if (mood)    rows = rows.filter(r => r.mood === mood);
    if (keyword) rows = rows.filter(r => (r.title || '').includes(keyword) || (r.content || '').includes(keyword));
    res.json(rows.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
  });

  // diary 随机回顾
  router.get('/random', (req, res) => {
    const rows = db.getRecords(req.user.id, type);
    res.json(rows.length ? rows[Math.floor(Math.random() * rows.length)] : null);
  });

  router.post('/', (req, res) => {
    const rows = db.getRecords(req.user.id, type);
    const item = { id: uuid(), ...req.body, createdAt: new Date().toISOString() };
    rows.push(item);
    db.saveRecords(req.user.id, type, rows);
    res.json(item);
  });

  router.put('/:id', (req, res) => {
    const rows = db.getRecords(req.user.id, type);
    const idx = rows.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: '记录不存在' });
    rows[idx] = { ...rows[idx], ...req.body };
    db.saveRecords(req.user.id, type, rows);
    res.json(rows[idx]);
  });

  router.delete('/:id', (req, res) => {
    const rows = db.getRecords(req.user.id, type).filter(r => r.id !== req.params.id);
    db.saveRecords(req.user.id, type, rows);
    res.json({ ok: true });
  });

  return router;
}

module.exports = makeRouter;
