const router = require('express').Router();
const { v4: uuid } = require('uuid');
const auth = require('../middleware/auth');
const db = require('../db/db');
const TYPE = 'reading';

router.use(auth);

router.get('/', async (req, res) => {
  try {
    let records = await db.getRecords(req.user.id, TYPE);
    const { status, year } = req.query;
    if (status) records = records.filter(r => r.status === status);
    if (year) records = records.filter(r => r.date && r.date.startsWith(year));
    res.json(records.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const item = { id: uuid(), ...req.body, createdAt: new Date().toISOString() };
    delete item._id;
    await db.insertRecord(req.user.id, TYPE, item);
    res.json(item);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const patch = { ...req.body }; delete patch._id; delete patch.id; delete patch.userId;
    const updated = await db.updateRecord(req.user.id, TYPE, req.params.id, patch);
    if (!updated) return res.status(404).json({ error: '记录不存在' });
    res.json(updated);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await db.deleteRecord(req.user.id, TYPE, req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
