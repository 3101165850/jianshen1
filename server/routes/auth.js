const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const db = require('../db/db');

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: '请填写完整信息' });
    if (await db.getUserByEmail(email)) return res.status(400).json({ error: '邮箱已注册' });
    const user = { id: uuid(), username, email, passwordHash: await bcrypt.hash(password, 10), createdAt: new Date().toISOString() };
    await db.createUser(user);
    const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
  } catch (e) { res.status(500).json({ error: '服务器错误：' + e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await db.getUserByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(400).json({ error: '邮箱或密码错误' });
    const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
  } catch (e) { res.status(500).json({ error: '服务器错误：' + e.message }); }
});

router.put('/password', require('../middleware/auth'), async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await db.getUserById(req.user.id);
    if (!user) return res.status(404).json({ error: '用户不存在' });
    if (!(await bcrypt.compare(oldPassword, user.passwordHash))) return res.status(400).json({ error: '原密码错误' });
    await db.updateUserPassword(user.id, await bcrypt.hash(newPassword, 10));
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: '服务器错误：' + e.message }); }
});

module.exports = router;
