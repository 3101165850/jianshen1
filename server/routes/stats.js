const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../db/db');

router.use(auth);

function last30Days() {
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

router.get('/overview', (req, res) => {
  const uid = req.user.id;
  const m = new Date().toISOString().slice(0, 7);
  const fitness  = db.getRecords(uid, 'fitness').filter(r => r.date && r.date.startsWith(m));
  const diet     = db.getRecords(uid, 'diet').filter(r => r.date && r.date.startsWith(m));
  const reading  = db.getRecords(uid, 'reading');
  const diary    = db.getRecords(uid, 'diary').filter(r => r.date && r.date.startsWith(m));
  res.json({
    fitness:  { count: fitness.length, totalMinutes: fitness.reduce((s, r) => s + (r.duration || 0), 0) },
    diet:     { totalCalories: diet.reduce((s, r) => s + (r.calories || 0), 0) },
    reading:  { totalBooks: reading.filter(r => r.status === '已读').length, totalPages: reading.reduce((s, r) => s + (r.pages || 0), 0) },
    diary:    { count: diary.length },
  });
});

router.get('/fitness', (req, res) => {
  const records = db.getRecords(req.user.id, 'fitness');
  res.json(last30Days().map(date => ({
    date,
    duration: records.filter(r => r.date === date).reduce((s, r) => s + (r.duration || 0), 0),
    calories: records.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0),
  })));
});

router.get('/diet', (req, res) => {
  const records = db.getRecords(req.user.id, 'diet');
  res.json(last30Days().map(date => ({
    date,
    calories: records.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0),
    water:    records.filter(r => r.date === date).reduce((s, r) => s + (r.water || 0), 0),
  })));
});

router.get('/reading', (req, res) => {
  const year = new Date().getFullYear().toString();
  const records = db.getRecords(req.user.id, 'reading').filter(r => r.date && r.date.startsWith(year));
  const byMonth = {};
  for (let m = 1; m <= 12; m++) byMonth[year + '-' + String(m).padStart(2, '0')] = 0;
  records.forEach(r => { const k = r.date.slice(0, 7); if (k in byMonth) byMonth[k] += (r.pages || 0); });
  res.json(Object.entries(byMonth).map(([month, pages]) => ({ month, pages })));
});

module.exports = router;
