require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const auth = require('./middleware/auth');
const db = require('./db/db');

const app = express();

// ── CORS 配置：兼容 Cloudflare Pages 等静态站点跨域 ──
// ALLOWED_ORIGINS 环境变量可填逗号分隔的白名单域名；留空则放行全部来源
const allowList = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // 无 origin（同源请求、curl、APP）直接放行
    if (!origin) return cb(null, true);
    // 未配置白名单 → 全部放行；配置了 → 命中或 *.pages.dev 才放行
    if (allowList.length === 0) return cb(null, true);
    if (allowList.includes(origin)) return cb(null, true);
    if (/\.pages\.dev$/.test(new URL(origin).hostname)) return cb(null, true);
    return cb(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
}));
app.options('*', cors()); // 预检请求
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '../client')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/fitness', require('./routes/fitness'));
app.use('/api/diet', require('./routes/diet'));
app.use('/api/reading', require('./routes/reading'));
app.use('/api/diary', require('./routes/diary'));
app.use('/api/stats', require('./routes/stats'));

// 导出当前用户全部数据
app.get('/api/export', auth, async (req, res) => {
  try {
    const uid = req.user.id;
    const [fitness, diet, reading, diary] = await Promise.all([
      db.getRecords(uid, 'fitness'),
      db.getRecords(uid, 'diet'),
      db.getRecords(uid, 'reading'),
      db.getRecords(uid, 'diary'),
    ]);
    const clean = arr => arr.map(({ _id, userId, ...rest }) => rest);
    res.setHeader('Content-Disposition', `attachment; filename="backup-${uid.slice(0,8)}.json"`);
    res.json({ fitness: clean(fitness), diet: clean(diet), reading: clean(reading), diary: clean(diary), exportedAt: new Date().toISOString() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 导入数据（覆盖当前用户）
app.post('/api/import', auth, async (req, res) => {
  try {
    const uid = req.user.id;
    const { fitness, diet, reading, diary } = req.body;
    if (fitness) await db.replaceRecords(uid, 'fitness', fitness);
    if (diet) await db.replaceRecords(uid, 'diet', diet);
    if (reading) await db.replaceRecords(uid, 'reading', reading);
    if (diary) await db.replaceRecords(uid, 'diary', diary);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

const PORT = process.env.PORT || 3000;

// 本地/VPS 直接运行时启动服务器；Vercel serverless 直接导入 app
if (require.main === module) {
  db.connect()
    .then(() => app.listen(PORT, '0.0.0.0', () => console.log(`✅ 自律记录系统已启动: http://localhost:${PORT}`)))
    .catch(err => { console.error('❌ 数据库连接失败：', err.message); process.exit(1); });
}

module.exports = app;
