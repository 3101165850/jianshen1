// Cloudflare Pages Functions —— 处理所有 /api/* 请求
// 数据存 Cloudflare KV（绑定名 DB），零第三方依赖，纯 Web Crypto
const enc = new TextEncoder();

// ── 密码哈希（PBKDF2，Web Crypto 原生）──────────────────
async function hashPwd(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  const hash = new Uint8Array(bits);
  return btoa(String.fromCharCode(...salt)) + ':' + btoa(String.fromCharCode(...hash));
}
async function verifyPwd(password, stored) {
  try {
    const [saltB64, hashB64] = stored.split(':');
    const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits))) === hashB64;
  } catch { return false; }
}

// ── JWT（Web Crypto，无需第三方库）──────────────────────
const b64url = s => btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
const deB64 = s => atob(s.replace(/-/g,'+').replace(/_/g,'/'));
async function hkey(secret) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}
async function signJWT(payload, secret) {
  const h = b64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
  const now = Math.floor(Date.now()/1000);
  const b = b64url(JSON.stringify({...payload, iat:now, exp:now+30*24*3600}));
  const sig = await crypto.subtle.sign('HMAC', await hkey(secret), new TextEncoder().encode(h+'.'+b));
  return h+'.'+b+'.'+b64url(String.fromCharCode(...new Uint8Array(sig)));
}
async function verifyJWT(token, secret) {
  try {
    const [h,b,s] = token.split('.');
    const ok = await crypto.subtle.verify('HMAC', await hkey(secret),
      Uint8Array.from(deB64(s), c=>c.charCodeAt(0)), new TextEncoder().encode(h+'.'+b));
    if (!ok) return null;
    const p = JSON.parse(deB64(b));
    if (p.exp < Date.now()/1000) return null;
    return p;
  } catch { return null; }
}

// ── KV 存储 ────────────────────────────────────────────
const getUsers   = kv => kv.get('users').then(v => JSON.parse(v||'[]'));
const saveUsers  = (kv,d) => kv.put('users', JSON.stringify(d));
const getRecords = (kv,uid,t) => kv.get('r:'+uid+':'+t).then(v => JSON.parse(v||'[]'));
const saveRecords= (kv,uid,t,d) => kv.put('r:'+uid+':'+t, JSON.stringify(d));

const CORS = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'Content-Type,Authorization',
  'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS',
};
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json', ...CORS}});

async function authUser(request, secret) {
  const a = request.headers.get('Authorization') || '';
  return a.startsWith('Bearer ') ? verifyJWT(a.slice(7), secret) : null;
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = env.DB;
  const secret = env.JWT_SECRET || 'change-this-secret';
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;

  if (method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (!kv) return json({ error: '未绑定 KV 数据库（DB）' }, 500);

  let body = {};
  if (method === 'POST' || method === 'PUT') { try { body = await request.json(); } catch {} }

  // PLACEHOLDER_AUTH
  if (path === '/auth/register' && method === 'POST') {
    const { username, email, password } = body;
    if (!username || !email || !password) return json({ error: '请填写完整信息' }, 400);
    const users = await getUsers(kv);
    if (users.find(u => u.email === email)) return json({ error: '邮箱已注册' }, 400);
    const id = crypto.randomUUID();
    const user = { id, username, email, passwordHash: await hashPwd(password), createdAt: new Date().toISOString() };
    users.push(user); await saveUsers(kv, users);
    return json({ token: await signJWT({ id, username }, secret), user: { id, username, email } });
  }
  if (path === '/auth/login' && method === 'POST') {
    const { email, password } = body;
    const user = (await getUsers(kv)).find(u => u.email === email);
    if (!user || !(await verifyPwd(password, user.passwordHash))) return json({ error: '邮箱或密码错误' }, 400);
    return json({ token: await signJWT({ id: user.id, username: user.username }, secret), user: { id: user.id, username: user.username, email: user.email } });
  }
  if (path === '/auth/password' && method === 'PUT') {
    const u = await authUser(request, secret); if (!u) return json({ error: '未登录' }, 401);
    const users = await getUsers(kv); const i = users.findIndex(x => x.id === u.id);
    if (i === -1) return json({ error: '用户不存在' }, 404);
    if (!(await verifyPwd(body.oldPassword, users[i].passwordHash))) return json({ error: '原密码错误' }, 400);
    users[i].passwordHash = await hashPwd(body.newPassword); await saveUsers(kv, users);
    return json({ ok: true });
  }
  if (path === '/auth/forgot-password' && method === 'POST') {
    const users = await getUsers(kv); const i = users.findIndex(u => u.email === body.email);
    if (i === -1) return json({ error: '该邮箱未注册' }, 400);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    users[i].resetCode = code; users[i].resetExpiry = Date.now() + 30 * 60 * 1000; await saveUsers(kv, users);
    return json({ ok: true, code });
  }
  if (path === '/auth/reset-password' && method === 'POST') {
    const users = await getUsers(kv); const i = users.findIndex(u => u.email === body.email);
    if (i === -1 || users[i].resetCode !== body.code || Date.now() > users[i].resetExpiry) return json({ error: '验证码无效或已过期' }, 400);
    users[i].passwordHash = await hashPwd(body.newPassword);
    delete users[i].resetCode; delete users[i].resetExpiry; await saveUsers(kv, users);
    return json({ ok: true });
  }

  // PLACEHOLDER_RECORDS
  const rm = path.match(/^\/(fitness|diet|reading|diary)(\/([^/]+))?$/);
  if (rm) {
    const u = await authUser(request, secret); if (!u) return json({ error: '未登录' }, 401);
    const type = rm[1], id = rm[3];
    if (method === 'GET') {
      let rows = await getRecords(kv, u.id, type);
      const q = Object.fromEntries(url.searchParams);
      if (id === 'random') return json(rows.length ? rows[Math.floor(Math.random() * rows.length)] : null);
      if (q.date)    rows = rows.filter(r => r.date === q.date);
      if (q.month)   rows = rows.filter(r => r.date && r.date.startsWith(q.month));
      if (q.year)    rows = rows.filter(r => r.date && r.date.startsWith(q.year));
      if (q.status)  rows = rows.filter(r => r.status === q.status);
      if (q.mood)    rows = rows.filter(r => r.mood === q.mood);
      if (q.keyword) rows = rows.filter(r => (r.title || '').includes(q.keyword) || (r.content || '').includes(q.keyword));
      return json(rows.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    }
    if (method === 'POST') {
      const rows = await getRecords(kv, u.id, type);
      const item = { id: crypto.randomUUID(), ...body, createdAt: new Date().toISOString() };
      rows.push(item); await saveRecords(kv, u.id, type, rows);
      return json(item);
    }
    if (method === 'PUT' && id) {
      const rows = await getRecords(kv, u.id, type); const i = rows.findIndex(r => r.id === id);
      if (i === -1) return json({ error: '记录不存在' }, 404);
      rows[i] = { ...rows[i], ...body }; await saveRecords(kv, u.id, type, rows);
      return json(rows[i]);
    }
    if (method === 'DELETE' && id) {
      await saveRecords(kv, u.id, type, (await getRecords(kv, u.id, type)).filter(r => r.id !== id));
      return json({ ok: true });
    }
  }

  // PLACEHOLDER_STATS
  if (path.startsWith('/stats')) {
    const u = await authUser(request, secret); if (!u) return json({ error: '未登录' }, 401);
    const m = new Date().toISOString().slice(0, 7);
    const year = new Date().getFullYear().toString();
    const last30 = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (29 - i)); return d.toISOString().slice(0, 10); });

    if (path === '/stats/overview') {
      const [fit, diet, reading, diary] = await Promise.all(['fitness','diet','reading','diary'].map(t => getRecords(kv, u.id, t)));
      const f = fit.filter(r => r.date && r.date.startsWith(m));
      const d = diet.filter(r => r.date && r.date.startsWith(m));
      const di = diary.filter(r => r.date && r.date.startsWith(m));
      return json({
        fitness: { count: f.length, totalMinutes: f.reduce((s, r) => s + (r.duration || 0), 0) },
        diet: { totalCalories: d.reduce((s, r) => s + (r.calories || 0), 0) },
        reading: { totalBooks: reading.filter(r => r.status === '已读').length, totalPages: reading.reduce((s, r) => s + (r.pages || 0), 0) },
        diary: { count: di.length },
      });
    }
    if (path === '/stats/fitness') {
      const rows = await getRecords(kv, u.id, 'fitness');
      return json(last30.map(date => ({ date,
        duration: rows.filter(r => r.date === date).reduce((s, r) => s + (r.duration || 0), 0),
        calories: rows.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0) })));
    }
    if (path === '/stats/diet') {
      const rows = await getRecords(kv, u.id, 'diet');
      return json(last30.map(date => ({ date,
        calories: rows.filter(r => r.date === date).reduce((s, r) => s + (r.calories || 0), 0),
        water: rows.filter(r => r.date === date).reduce((s, r) => s + (r.water || 0), 0) })));
    }
    if (path === '/stats/reading') {
      const rows = (await getRecords(kv, u.id, 'reading')).filter(r => r.date && r.date.startsWith(year));
      const by = {};
      for (let i = 1; i <= 12; i++) by[year + '-' + String(i).padStart(2, '0')] = 0;
      rows.forEach(r => { const k = r.date.slice(0, 7); if (k in by) by[k] += (r.pages || 0); });
      return json(Object.entries(by).map(([month, pages]) => ({ month, pages })));
    }
  }

  // PLACEHOLDER_BACKUP
  if (path === '/export' && method === 'GET') {
    const u = await authUser(request, secret); if (!u) return json({ error: '未登录' }, 401);
    const [fitness, diet, reading, diary] = await Promise.all(['fitness','diet','reading','diary'].map(t => getRecords(kv, u.id, t)));
    return new Response(JSON.stringify({ fitness, diet, reading, diary, exportedAt: new Date().toISOString() }),
      { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="backup.json"', ...CORS } });
  }
  if (path === '/import' && method === 'POST') {
    const u = await authUser(request, secret); if (!u) return json({ error: '未登录' }, 401);
    for (const t of ['fitness','diet','reading','diary']) if (body[t]) await saveRecords(kv, u.id, t, body[t]);
    return json({ ok: true });
  }


  return json({ error: 'Not found' }, 404);
}
