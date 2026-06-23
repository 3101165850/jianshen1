const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../db/db');

router.use(auth);

function getLast30Days() {
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

router.get('/overview', async (req, res) => {
  try {
    const uid = req.user.id;
    const now = new Date().toISOString().slice(0, 7); // YYYY-MM
    const [fAll, dAll, reading, diAll] = await Promise.all([
      db.getRecords(uid, 'fitness'),
      db.getRecords(uid, 'diet'),
      db.getRecords(uid, 'reading'),
      db.getRecords(uid, 'diary'),
    ]);
    const fitness = fAll.filter(r => r.date && r.date.startsWith(now));
    const diet = dAll.filter(r => r.date && r.date.startsWith(now));
    const diary = diAll.filter(r => r.date && r.date.startsWith(now));
    res.json({
      fitness: { count: fitness.length, totalMinutes: fitness.reduce((s, r) => s + (r.duration || 0), 0) },
      diet: { totalCalories: diet.reduce((s, r) => s + (r.calories || 0), 0) },
      reading: { totalBooks: reading.filter(r => r.status === '已读').length, totalPages: reading.reduce((s, r) => s + (r.pages || 0), 0) },
      diary: { count: diary.length },
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/fitness', async (req, res) => {
  try {
    const days = getLast30Days();
    const records = await db.getRecords(req.user.id, 'fitness');
    res.json(days.map(date => ({
      date,
      duration: records.filter(r => r.date === date).reduce((s, r) => s + (r.duration || 0), 0),
      calories: records.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0),
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/diet', async (req, res) => {
  try {
    const days = getLast30Days();
    const records = await db.getRecords(req.user.id, 'diet');
    res.json(days.map(date => ({
      date,
      calories: records.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0),
      water: records.filter(r => r.date === date).reduce((s, r) => s + (r.water || 0), 0),
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/reading', async (req, res) => {
  try {
    const year = new Date().getFullYear().toString();
    const records = (await db.getRecords(req.user.id, 'reading')).filter(r => r.date && r.date.startsWith(year));
    const byMonth = {};
    for (let m = 1; m <= 12; m++) byMonth[`${year}-${String(m).padStart(2,'0')}`] = 0;
    records.forEach(r => { const m = r.date.slice(0,7); if (byMonth[m] !== undefined) byMonth[m] += (r.pages || 0); });
    res.json(Object.entries(byMonth).map(([month, pages]) => ({ month, pages })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
