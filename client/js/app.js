// Auth guard
if (!localStorage.getItem('token')) location.href = 'index.html';
const user = JSON.parse(localStorage.getItem('user') || '{}');
document.getElementById('nav-user').textContent = user.username || '';

// Dark mode
const isDark = () => document.documentElement.classList.contains('dark');
if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');
function toggleDark() {
  document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', isDark() ? 'dark' : 'light');
}

// Toast
function toast(msg, ok = true) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-full text-sm shadow-lg z-50 transition-all ${ok ? 'bg-green-600 text-white' : 'bg-red-500 text-white'}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 2500);
}

function logout() { localStorage.clear(); location.href = 'index.html'; }

// Section navigation
const sections = ['dashboard', 'fitness', 'diet', 'reading', 'diary', 'settings'];
function showSection(name) {
  sections.forEach(s => {
    document.getElementById(`sec-${s}`).classList.toggle('hidden', s !== name);
    const btn = document.getElementById(`tab-${s}`);
    if (btn) btn.className = `tab-btn flex-1 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${s === name ? 'bg-white dark:bg-gray-700 shadow text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400'}`;
  });
  if (name === 'dashboard') loadDashboard();
  if (name === 'fitness') loadFitness();
  if (name === 'diet') { document.getElementById('diet-date').value = today(); loadDiet(); }
  if (name === 'reading') loadReading();
  if (name === 'diary') loadDiary();
}

const today = () => new Date().toISOString().slice(0, 10);
const thisMonth = () => new Date().toISOString().slice(0, 7);

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
let charts = {};
async function loadDashboard() {
  const ov = await API.get('/api/stats/overview');
  document.getElementById('ov-fitness').textContent = ov.fitness.count;
  document.getElementById('ov-diet').textContent = ov.diet.totalCalories;
  document.getElementById('ov-reading').textContent = ov.reading.totalBooks;
  document.getElementById('ov-diary').textContent = ov.diary.count;

  const [fd, dd, rd] = await Promise.all([
    API.get('/api/stats/fitness'),
    API.get('/api/stats/diet'),
    API.get('/api/stats/reading'),
  ]);

  const labels30 = fd.map(d => d.date.slice(5));
  const labelMonths = rd.map(d => d.month.slice(5) + '月');
  const chartDefaults = { tension: 0.4, fill: true };

  ['chart-fitness','chart-diet','chart-reading'].forEach(id => { if (charts[id]) charts[id].destroy(); });

  charts['chart-fitness'] = new Chart(document.getElementById('chart-fitness'), {
    type: 'line',
    data: { labels: labels30, datasets: [{ ...chartDefaults, label:'分钟', data: fd.map(d=>d.duration), borderColor:'#6366f1', backgroundColor:'rgba(99,102,241,0.1)' }] },
    options: { plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}} }
  });
  charts['chart-diet'] = new Chart(document.getElementById('chart-diet'), {
    type: 'line',
    data: { labels: labels30, datasets: [{ ...chartDefaults, label:'kcal', data: dd.map(d=>d.calories), borderColor:'#22c55e', backgroundColor:'rgba(34,197,94,0.1)' }] },
    options: { plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}} }
  });
  charts['chart-reading'] = new Chart(document.getElementById('chart-reading'), {
    type: 'bar',
    data: { labels: labelMonths, datasets: [{ label:'页数', data: rd.map(d=>d.pages), backgroundColor:'rgba(245,158,11,0.6)', borderRadius:6 }] },
    options: { plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}} }
  });
}

// ─── DRAWER ───────────────────────────────────────────────────────────────────
let drawerType = null, editingId = null;
function openDrawer(type, item = null) {
  drawerType = type; editingId = item?.id || null;
  document.getElementById('drawer-overlay').classList.remove('hidden');
  const drawer = document.getElementById('drawer');
  drawer.style.transform = 'translateX(0)';
  const titles = { fitness:'健身记录', diet:'饮食记录', reading:'阅读记录', diary:'成功日记' };
  document.getElementById('drawer-title').textContent = (item ? '编辑' : '新增') + titles[type];
  document.getElementById('drawer-content').innerHTML = getForm(type, item);
}
function closeDrawer() {
  document.getElementById('drawer-overlay').classList.add('hidden');
  document.getElementById('drawer').style.transform = 'translateX(100%)';
}

function inp(cls='') { return `w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent text-sm ${cls}`; }
function sel(cls='') { return `w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-700 text-sm ${cls}`; }
function ta(cls='') { return `w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent text-sm resize-none ${cls}`; }
const lbl = (t) => `<label class="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">${t}</label>`;

function getForm(type, d={}) {
  const v = (k,def='') => d?.[k] ?? def;
  const btn = `<button type="submit" class="w-full py-3 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-medium mt-2">保存</button>`;
  if (type === 'fitness') return `<form onsubmit="saveRecord(event)" class="space-y-3">
    ${lbl('日期')}<input name="date" type="date" value="${v('date',today())}" required class="${inp()}">
    ${lbl('运动类型')}<select name="type" class="${sel()}"><option ${v('type')==='跑步'?'selected':''}>跑步</option><option ${v('type')==='力量训练'?'selected':''}>力量训练</option><option ${v('type')==='瑜伽'?'selected':''}>瑜伽</option><option ${v('type')==='游泳'?'selected':''}>游泳</option><option ${v('type')==='骑行'?'selected':''}>骑行</option><option ${v('type')==='其他'?'selected':''}>其他</option></select>
    ${lbl('训练部位')}<input name="bodyPart" placeholder="如：胸背、腿部" value="${v('bodyPart')}" class="${inp()}">
    ${lbl('时长（分钟）')}<input name="duration" type="number" min="1" value="${v('duration')}" class="${inp()}">
    ${lbl('消耗热量(kcal)')}<input name="calories" type="number" min="0" value="${v('calories')}" class="${inp()}">
    ${lbl('重量/组数')}<input name="sets" placeholder="如：60kg×3组×10次" value="${v('sets')}" class="${inp()}">
    ${lbl('备注')}<textarea name="note" rows="2" class="${ta()}">${v('note')}</textarea>
    ${btn}</form>`;

  if (type === 'diet') return `<form onsubmit="saveRecord(event)" class="space-y-3">
    ${lbl('日期')}<input name="date" type="date" value="${v('date',today())}" required class="${inp()}">
    ${lbl('餐次')}<select name="meal" class="${sel()}"><option ${v('meal')==='早餐'?'selected':''}>早餐</option><option ${v('meal')==='午餐'?'selected':''}>午餐</option><option ${v('meal')==='晚餐'?'selected':''}>晚餐</option><option ${v('meal')==='加餐'?'selected':''}>加餐</option></select>
    ${lbl('食物内容')}<textarea name="items" rows="2" class="${ta()}" required>${v('items')}</textarea>
    ${lbl('热量(kcal)')}<input name="calories" type="number" min="0" value="${v('calories')}" class="${inp()}">
    ${lbl('蛋白质(g)')}<input name="protein" type="number" min="0" value="${v('protein')}" class="${inp()}">
    ${lbl('喝水(ml)')}<input name="water" type="number" min="0" value="${v('water')}" class="${inp()}">
    ${lbl('备注')}<textarea name="note" rows="2" class="${ta()}">${v('note')}</textarea>
    ${btn}</form>`;

  if (type === 'reading') return `<form onsubmit="saveRecord(event)" class="space-y-3">
    ${lbl('日期')}<input name="date" type="date" value="${v('date',today())}" required class="${inp()}">
    ${lbl('书名/文章')}<input name="title" required value="${v('title')}" class="${inp()}">
    ${lbl('状态')}<select name="status" class="${sel()}"><option ${v('status')==='在读'?'selected':''}>在读</option><option ${v('status','已读')==='已读'?'selected':''}>已读</option><option ${v('status')==='想读'?'selected':''}>想读</option></select>
    ${lbl('阅读页数')}<input name="pages" type="number" min="0" value="${v('pages')}" class="${inp()}">
    ${lbl('阅读时长（分钟）')}<input name="duration" type="number" min="0" value="${v('duration')}" class="${inp()}">
    ${lbl('评分 1-5')}<input name="rating" type="number" min="1" max="5" value="${v('rating')}" class="${inp()}">
    ${lbl('摘抄/笔记')}<textarea name="summary" rows="3" class="${ta()}">${v('summary')}</textarea>
    ${btn}</form>`;

  if (type === 'diary') return `<form onsubmit="saveRecord(event)" class="space-y-3">
    ${lbl('日期')}<input name="date" type="date" value="${v('date',today())}" required class="${inp()}">
    ${lbl('标题')}<input name="title" required value="${v('title')}" class="${inp()}">
    ${lbl('心情')}<div class="flex gap-2">${['😊 开心','🔥 亢奋','😌 平静','😤 坚毅','😔 低落'].map(m=>
      `<button type="button" onclick="this.parentNode.querySelectorAll('button').forEach(b=>b.classList.remove('ring-2','ring-pink-400'));this.classList.add('ring-2','ring-pink-400');this.form.mood.value='${m}'" class="text-xl p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 ${v('mood')===m?'ring-2 ring-pink-400':''}">${m.split(' ')[0]}</button>`).join('')}
    </div><input name="mood" type="hidden" value="${v('mood')}">
    ${lbl('内容')}<textarea name="content" rows="6" required class="${ta()}">${v('content')}</textarea>
    ${lbl('标签（逗号分隔）')}<input name="tags" value="${Array.isArray(v('tags',[]))?v('tags',[]).join(','):v('tags')}" class="${inp()}">
    ${btn}</form>`;
}

async function saveRecord(e) {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  if (data.tags) data.tags = data.tags.split(',').map(t => t.trim()).filter(Boolean);
  ['duration','calories','protein','water','pages','rating'].forEach(k => { if (data[k]) data[k] = Number(data[k]); });
  const url = `/api/${drawerType}${editingId ? '/' + editingId : ''}`;
  const method = editingId ? 'put' : 'post';
  const res = await API[method](url, data);
  if (res?.error) return toast(res.error, false);
  toast('保存成功 ✓');
  closeDrawer();
  if (drawerType === 'fitness') loadFitness();
  if (drawerType === 'diet') loadDiet();
  if (drawerType === 'reading') loadReading();
  if (drawerType === 'diary') loadDiary();
}

// ─── FITNESS ────────────────────────────────────────────────────────────────
async function loadFitness() {
  const month = document.getElementById('fitness-month').value || thisMonth();
  document.getElementById('fitness-month').value = month;
  const data = await API.get(`/api/fitness?month=${month}`);
  const groups = {};
  data.forEach(r => { if (!groups[r.date]) groups[r.date] = []; groups[r.date].push(r); });
  document.getElementById('fitness-list').innerHTML = Object.entries(groups).sort((a,b)=>b[0].localeCompare(a[0])).map(([date, items]) =>
    `<div class="slide-in"><div class="text-xs text-gray-400 mb-2">${date}</div>${items.map(r=>
      `<div class="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm flex items-start justify-between mb-2">
        <div><span class="font-semibold">${r.type}</span>${r.bodyPart?` · <span class="text-xs text-gray-400">${r.bodyPart}</span>`:''}<div class="text-sm text-gray-500 mt-1">${r.duration?`⏱ ${r.duration}分钟`:''} ${r.calories?`🔥 ${r.calories}kcal`:''} ${r.sets?`💪 ${r.sets}`:''}</div>${r.note?`<div class="text-xs text-gray-400 mt-1">${r.note}</div>`:''}</div>
        <div class="flex gap-2 ml-4 shrink-0"><button onclick="openDrawer('fitness',${JSON.stringify(r).replace(/"/g,'&quot;')})" class="text-xs text-indigo-400 hover:text-indigo-600">编辑</button><button onclick="deleteRecord('fitness','${r.id}')" class="text-xs text-red-400 hover:text-red-600">删除</button></div>
      </div>`).join('')}</div>`
  ).join('') || '<div class="text-center text-gray-400 py-12">本月还没有健身记录，快去打卡吧 💪</div>';
}

// ─── DIET ────────────────────────────────────────────────────────────────────
async function loadDiet() {
  const date = document.getElementById('diet-date').value || today();
  document.getElementById('diet-date').value = date;
  const data = await API.get(`/api/diet?date=${date}`);
  const totalCal = data.reduce((s,r) => s + (r.calories||0), 0);
  const totalWater = data.reduce((s,r) => s + (r.water||0), 0);
  const mealColors = { '早餐':'amber', '午餐':'green', '晚餐':'blue', '加餐':'pink' };
  document.getElementById('diet-list').innerHTML = (data.length ?
    `<div class="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm mb-3 flex gap-6 text-center">
      <div><div class="text-xl font-bold text-orange-500">${totalCal}</div><div class="text-xs text-gray-400">总热量kcal</div></div>
      <div><div class="text-xl font-bold text-blue-400">${totalWater}</div><div class="text-xs text-gray-400">喝水ml</div></div>
      <div><div class="text-xl font-bold text-gray-600 dark:text-gray-300">${data.length}</div><div class="text-xs text-gray-400">餐次</div></div>
    </div>` : '') +
    (data.map(r => `<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm flex justify-between items-start">
      <div><span class="text-xs font-medium bg-${mealColors[r.meal]||'gray'}-100 dark:bg-${mealColors[r.meal]||'gray'}-900 text-${mealColors[r.meal]||'gray'}-600 dark:text-${mealColors[r.meal]||'gray'}-400 px-2 py-0.5 rounded-full">${r.meal}</span>
      <div class="font-medium mt-1">${r.items}</div>
      <div class="text-sm text-gray-400">${r.calories?`🔥 ${r.calories}kcal`:''} ${r.protein?`💪 蛋白质${r.protein}g`:''} ${r.water?`💧 ${r.water}ml`:''}</div>
      ${r.note?`<div class="text-xs text-gray-400 mt-1">${r.note}</div>`:''}</div>
      <div class="flex gap-2 ml-4 shrink-0"><button onclick="openDrawer('diet',${JSON.stringify(r).replace(/"/g,'&quot;')})" class="text-xs text-indigo-400">编辑</button><button onclick="deleteRecord('diet','${r.id}')" class="text-xs text-red-400">删除</button></div>
    </div>`).join('') || '<div class="text-center text-gray-400 py-12">今天还没有饮食记录 🥗</div>');
}

// ─── READING ─────────────────────────────────────────────────────────────────
async function loadReading() {
  const status = document.getElementById('reading-status').value;
  const year = document.getElementById('reading-year').value;
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (year) params.set('year', year);
  const data = await API.get(`/api/reading?${params}`);
  const statusColor = { '在读':'indigo', '已读':'green', '想读':'amber' };
  const stars = n => '⭐'.repeat(Math.min(n||0,5));
  document.getElementById('reading-list').innerHTML = data.map(r =>
    `<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm">
      <div class="flex justify-between items-start mb-2">
        <span class="font-semibold text-base">${r.title}</span>
        <span class="text-xs bg-${statusColor[r.status]||'gray'}-100 dark:bg-${statusColor[r.status]||'gray'}-900 text-${statusColor[r.status]||'gray'}-600 px-2 py-0.5 rounded-full ml-2 shrink-0">${r.status||''}</span>
      </div>
      <div class="text-xs text-gray-400 mb-1">${r.date} ${r.pages?`· ${r.pages}页`:''} ${r.duration?`· ${r.duration}分钟`:''} ${r.rating?stars(r.rating):''}</div>
      ${r.summary?`<div class="text-sm text-gray-500 bg-gray-50 dark:bg-gray-700 rounded-xl p-3 mt-2 text-xs leading-relaxed">${r.summary}</div>`:''}
      <div class="flex gap-2 mt-3 justify-end"><button onclick="openDrawer('reading',${JSON.stringify(r).replace(/"/g,'&quot;')})" class="text-xs text-indigo-400">编辑</button><button onclick="deleteRecord('reading','${r.id}')" class="text-xs text-red-400">删除</button></div>
    </div>`
  ).join('') || '<div class="text-center text-gray-400 py-12">暂无阅读记录 📚</div>';
}

// ─── DIARY ───────────────────────────────────────────────────────────────────
async function loadDiary() {
  const date = document.getElementById('diary-date').value;
  const keyword = document.getElementById('diary-keyword').value;
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (keyword) params.set('keyword', keyword);
  renderDiaryList(await API.get(`/api/diary?${params}`));
}

async function randomDiary() {
  const item = await API.get('/api/diary/random');
  if (!item) return toast('还没有日记哦', false);
  renderDiaryList([item]);
  toast('🎲 随机回顾一篇');
}

const moodMap = { '😊 开心':'😊', '🔥 亢奋':'🔥', '😌 平静':'😌', '😤 坚毅':'😤', '😔 低落':'😔' };
function renderDiaryList(data) {
  document.getElementById('diary-list').innerHTML = data.map(r =>
    `<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm">
      <div class="flex justify-between items-start mb-3">
        <div><div class="font-semibold text-base">${r.title}</div><div class="text-xs text-gray-400 mt-0.5">${r.date} ${r.mood?moodMap[r.mood]||r.mood:''}</div></div>
        <div class="flex gap-2"><button onclick="openDrawer('diary',${JSON.stringify(r).replace(/"/g,'&quot;')})" class="text-xs text-indigo-400">编辑</button><button onclick="deleteRecord('diary','${r.id}')" class="text-xs text-red-400">删除</button></div>
      </div>
      <div class="text-sm text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">${r.content}</div>
      ${r.tags?.length?`<div class="flex gap-1 mt-3 flex-wrap">${r.tags.map(t=>`<span class="text-xs bg-pink-50 dark:bg-pink-900 text-pink-500 px-2 py-0.5 rounded-full">#${t}</span>`).join('')}</div>`:''}</div>`
  ).join('') || '<div class="text-center text-gray-400 py-12">暂无日记记录 📝</div>';
}

// ─── DELETE ──────────────────────────────────────────────────────────────────
async function deleteRecord(type, id) {
  if (!confirm('确认删除这条记录？')) return;
  await API.delete(`/api/${type}/${id}`);
  toast('已删除');
  if (type === 'fitness') loadFitness();
  if (type === 'diet') loadDiet();
  if (type === 'reading') loadReading();
  if (type === 'diary') loadDiary();
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────
async function exportData() {
  const res = await fetch((window.API_BASE || '') + '/api/export', { mode: 'cors', headers: { Authorization: `Bearer ${API.token()}` } });
  const blob = await res.blob();
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `backup-${today()}.json`; a.click();
  toast('数据已导出 📥');
}

async function importData(e) {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const res = await API.post('/api/import', data);
    if (res?.ok) toast('数据导入成功 📤');
    else toast('导入失败', false);
  } catch { toast('文件格式错误', false); }
  e.target.value = '';
}

async function changePwd() {
  const oldPassword = document.getElementById('old-pwd').value;
  const newPassword = document.getElementById('new-pwd').value;
  if (!oldPassword || !newPassword) return toast('请填写密码', false);
  const res = await API.put('/api/auth/password', { oldPassword, newPassword });
  const msg = document.getElementById('pwd-msg');
  msg.classList.remove('hidden');
  if (res?.ok) { msg.textContent = '密码修改成功'; msg.className = 'text-sm text-center text-green-500'; }
  else { msg.textContent = res?.error || '修改失败'; msg.className = 'text-sm text-center text-red-500'; }
}

// Init
showSection('dashboard');
