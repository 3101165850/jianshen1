const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const db = require('../db/db');

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: '请填写完整信息' });
  const users = db.getUsers();
  if (users.find(u => u.email === email)) return res.status(400).json({ error: '邮箱已注册' });
  const user = { id: uuid(), username, email, passwordHash: await bcrypt.hash(password, 10), createdAt: new Date().toISOString() };
  users.push(user);
  db.saveUsers(users);
  const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = db.getUsers().find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(400).json({ error: '邮箱或密码错误' });
  const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
});

router.put('/password', require('../middleware/auth'), async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const users = db.getUsers();
  const idx = users.findIndex(u => u.id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: '用户不存在' });
  if (!(await bcrypt.compare(oldPassword, users[idx].passwordHash))) return res.status(400).json({ error: '原密码错误' });
  users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
  db.saveUsers(users);
  res.json({ ok: true });
});

// 忘记密码 —— 生成6位验证码（30分钟有效）
router.post('/forgot-password', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: '请输入邮箱' });
  const users = db.getUsers();
  const idx = users.findIndex(u => u.email === email);
  if (idx === -1) return res.status(400).json({ error: '该邮箱未注册' });
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  users[idx].resetCode = code;
  users[idx].resetExpiry = Date.now() + 30 * 60 * 1000;
  db.saveUsers(users);
  // 返回验证码（无邮件服务时直接展示给用户）
  res.json({ ok: true, code });
});

// 重置密码 —— 验证码 + 新密码
router.post('/reset-password', async (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) return res.status(400).json({ error: '信息不完整' });
  const users = db.getUsers();
  const idx = users.findIndex(u => u.email === email);
  if (idx === -1 || users[idx].resetCode !== code || Date.now() > users[idx].resetExpiry)
    return res.status(400).json({ error: '验证码无效或已过期' });
  users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
  delete users[idx].resetCode;
  delete users[idx].resetExpiry;
  db.saveUsers(users);
  res.json({ ok: true });
});

module.exports = router;
