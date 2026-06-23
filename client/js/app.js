// Auth guard
if (!localStorage.getItem('token')) { location.href = 'index.html'; }

const user = JSON.parse(localStorage.getItem('user') || '{}');
document.getElementById('nav-user').textContent = user.username || '';

// ── 深色模式 ──────────────────────────────────────────────
if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');
function toggleDark() {
  document.documentElement.classList.toggle('dark');
  localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
}
function logout() { localStorage.clear(); location.href = 'index.html'; }

// ── Toast ────────────────────────────────────────────────
function toast(msg, ok) {
  if (ok === undefined) ok = true;
  var el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-full text-sm shadow-lg z-50 transition-all ' + (ok ? 'bg-green-600 text-white' : 'bg-red-500 text-white');
  el.classList.remove('hidden');
  setTimeout(function() { el.classList.add('hidden'); }, 2500);
}

// ── 日期工具 ─────────────────────────────────────────────
function today() { return new Date().toISOString().slice(0, 10); }
function thisMonth() { return new Date().toISOString().slice(0, 7); }

// ── 页面切换 ─────────────────────────────────────────────
var sections = ['dashboard', 'fitness', 'diet', 'reading', 'diary', 'settings'];
function showSection(name) {
  sections.forEach(function(s) {
    document.getElementById('sec-' + s).classList.toggle('hidden', s !== name);
    var btn = document.getElementById('tab-' + s);
    if (btn) btn.className = 'tab-btn flex-1 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ' +
      (s === name ? 'bg-white dark:bg-gray-700 shadow text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400');
  });
  if (name === 'dashboard') loadDashboard();
  if (name === 'fitness')   { document.getElementById('fitness-month').value = thisMonth(); loadFitness(); }
  if (name === 'diet')      { document.getElementById('diet-date').value = today(); loadDiet(); }
  if (name === 'reading')   loadReading();
  if (name === 'diary')     loadDiary();
}

// ── Dashboard ────────────────────────────────────────────
var charts = {};
async function loadDashboard() {
  try {
    var ov = await API.get('/api/stats/overview');
    if (ov.error) return;
    document.getElementById('ov-fitness').textContent  = ov.fitness.count;
    document.getElementById('ov-diet').textContent     = ov.diet.totalCalories;
    document.getElementById('ov-reading').textContent  = ov.reading.totalBooks;
    document.getElementById('ov-diary').textContent    = ov.diary.count;

    var fd = await API.get('/api/stats/fitness');
    var dd = await API.get('/api/stats/diet');
    var rd = await API.get('/api/stats/reading');

    var l30 = fd.map(function(d) { return d.date.slice(5); });
    var lm  = rd.map(function(d) { return d.month.slice(5) + '月'; });

    ['chart-fitness','chart-diet','chart-reading'].forEach(function(id) { if (charts[id]) charts[id].destroy(); });

    charts['chart-fitness'] = new Chart(document.getElementById('chart-fitness'), {
      type: 'line',
      data: { labels: l30, datasets: [{ tension: 0.4, fill: true, label: '分钟', data: fd.map(function(d){return d.duration;}), borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.1)' }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
    charts['chart-diet'] = new Chart(document.getElementById('chart-diet'), {
      type: 'line',
      data: { labels: l30, datasets: [{ tension: 0.4, fill: true, label: 'kcal', data: dd.map(function(d){return d.calories;}), borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.1)' }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
    charts['chart-reading'] = new Chart(document.getElementById('chart-reading'), {
      type: 'bar',
      data: { labels: lm, datasets: [{ label: '页数', data: rd.map(function(d){return d.pages;}), backgroundColor: 'rgba(245,158,11,0.6)', borderRadius: 6 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  } catch(e) { console.error('dashboard error', e); }
}

// ── Drawer ────────────────────────────────────────────────
var drawerType = null, editingId = null;
function openDrawer(type, item) {
  drawerType = type; editingId = item ? item.id : null;
  document.getElementById('drawer-overlay').classList.remove('hidden');
  document.getElementById('drawer').style.transform = 'translateX(0)';
  var titles = { fitness: '健身记录', diet: '饮食记录', reading: '阅读记录', diary: '成功日记' };
  document.getElementById('drawer-title').textContent = (item ? '编辑' : '新增') + titles[type];
  document.getElementById('drawer-content').innerHTML = getForm(type, item || {});
}
function closeDrawer() {
  document.getElementById('drawer-overlay').classList.add('hidden');
  document.getElementById('drawer').style.transform = 'translateX(100%)';
}

// ── 表单生成（用变量拼接，不用嵌套模板字符串）───────────────
function ic() { return 'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent text-sm'; }
function sc() { return 'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-700 text-sm'; }
function tc() { return 'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent text-sm resize-none'; }
function lbl(t) { return '<label class="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">' + t + '</label>'; }
function val(obj, k, def) { var v = obj[k]; return v !== undefined && v !== null ? v : (def || ''); }

function getForm(type, d) {
  var btn = '<button type="submit" class="w-full py-3 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl font-medium mt-2">保存</button>';

  if (type === 'fitness') {
    return '<form onsubmit="saveRecord(event)" class="space-y-3">'
      + lbl('日期') + '<input name="date" type="date" value="' + val(d,'date',today()) + '" required class="' + ic() + '">'
      + lbl('运动类型') + '<select name="type" class="' + sc() + '"><option>跑步</option><option>力量训练</option><option>瑜伽</option><option>游泳</option><option>骑行</option><option>其他</option></select>'
      + lbl('训练部位') + '<input name="bodyPart" placeholder="如：胸背、腿部" value="' + val(d,'bodyPart') + '" class="' + ic() + '">'
      + lbl('时长（分钟）') + '<input name="duration" type="number" min="1" value="' + val(d,'duration') + '" class="' + ic() + '">'
      + lbl('消耗热量(kcal)') + '<input name="calories" type="number" min="0" value="' + val(d,'calories') + '" class="' + ic() + '">'
      + lbl('重量/组数') + '<input name="sets" placeholder="如：60kg×3组×10次" value="' + val(d,'sets') + '" class="' + ic() + '">'
      + lbl('备注') + '<textarea name="note" rows="2" class="' + tc() + '">' + val(d,'note') + '</textarea>'
      + btn + '</form>';
  }
  if (type === 'diet') {
    return '<form onsubmit="saveRecord(event)" class="space-y-3">'
      + lbl('日期') + '<input name="date" type="date" value="' + val(d,'date',today()) + '" required class="' + ic() + '">'
      + lbl('餐次') + '<select name="meal" class="' + sc() + '"><option>早餐</option><option>午餐</option><option>晚餐</option><option>加餐</option></select>'
      + lbl('食物内容') + '<textarea name="items" rows="2" class="' + tc() + '" required>' + val(d,'items') + '</textarea>'
      + lbl('热量(kcal)') + '<input name="calories" type="number" min="0" value="' + val(d,'calories') + '" class="' + ic() + '">'
      + lbl('蛋白质(g)') + '<input name="protein" type="number" min="0" value="' + val(d,'protein') + '" class="' + ic() + '">'
      + lbl('喝水(ml)') + '<input name="water" type="number" min="0" value="' + val(d,'water') + '" class="' + ic() + '">'
      + lbl('备注') + '<textarea name="note" rows="2" class="' + tc() + '">' + val(d,'note') + '</textarea>'
      + btn + '</form>';
  }
  if (type === 'reading') {
    return '<form onsubmit="saveRecord(event)" class="space-y-3">'
      + lbl('日期') + '<input name="date" type="date" value="' + val(d,'date',today()) + '" required class="' + ic() + '">'
      + lbl('书名/文章') + '<input name="title" required value="' + val(d,'title') + '" class="' + ic() + '">'
      + lbl('状态') + '<select name="status" class="' + sc() + '"><option>在读</option><option>已读</option><option>想读</option></select>'
      + lbl('阅读页数') + '<input name="pages" type="number" min="0" value="' + val(d,'pages') + '" class="' + ic() + '">'
      + lbl('阅读时长（分钟）') + '<input name="duration" type="number" min="0" value="' + val(d,'duration') + '" class="' + ic() + '">'
      + lbl('评分 1-5') + '<input name="rating" type="number" min="1" max="5" value="' + val(d,'rating') + '" class="' + ic() + '">'
      + lbl('摘抄/笔记') + '<textarea name="summary" rows="3" class="' + tc() + '">' + val(d,'summary') + '</textarea>'
      + btn + '</form>';
  }
  if (type === 'diary') {
    var moods = ['😊','🔥','😌','😤','😔'];
    var moodBtns = moods.map(function(m) {
      return '<button type="button" onclick="selectMood(this,\'' + m + '\')" data-mood="' + m + '" class="text-2xl p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700' + (val(d,'mood') === m ? ' ring-2 ring-pink-400' : '') + '">' + m + '</button>';
    }).join('');
    return '<form onsubmit="saveRecord(event)" class="space-y-3">'
      + lbl('日期') + '<input name="date" type="date" value="' + val(d,'date',today()) + '" required class="' + ic() + '">'
      + lbl('标题') + '<input name="title" required value="' + val(d,'title') + '" class="' + ic() + '">'
      + lbl('心情') + '<div class="flex gap-2">' + moodBtns + '</div>'
      + '<input name="mood" type="hidden" value="' + val(d,'mood') + '">'
      + lbl('内容') + '<textarea name="content" rows="6" required class="' + tc() + '">' + val(d,'content') + '</textarea>'
      + lbl('标签（逗号分隔）') + '<input name="tags" value="' + (Array.isArray(d.tags) ? d.tags.join(',') : val(d,'tags')) + '" class="' + ic() + '">'
      + btn + '</form>';
  }
  return '';
}

function selectMood(btn, mood) {
  btn.closest('form').querySelector('[name=mood]').value = mood;
  btn.parentNode.querySelectorAll('button').forEach(function(b) { b.classList.remove('ring-2','ring-pink-400'); });
  btn.classList.add('ring-2','ring-pink-400');
}

async function saveRecord(e) {
  e.preventDefault();
  var data = Object.fromEntries(new FormData(e.target));
  if (data.tags) data.tags = data.tags.split(',').map(function(t){return t.trim();}).filter(Boolean);
  ['duration','calories','protein','water','pages','rating'].forEach(function(k){ if (data[k]) data[k] = Number(data[k]); });
  var url = '/api/' + drawerType + (editingId ? '/' + editingId : '');
  var res = await API[editingId ? 'put' : 'post'](url, data);
  if (res && res.error) return toast(res.error, false);
  toast('保存成功 ✓');
  closeDrawer();
  if (drawerType === 'fitness') loadFitness();
  if (drawerType === 'diet')    loadDiet();
  if (drawerType === 'reading') loadReading();
  if (drawerType === 'diary')   loadDiary();
}

// ── 辅助：构建卡片HTML（避免嵌套模板字符串）──────────────────
function editBtn(type, r) {
  return '<button onclick=\'openDrawer("' + type + '",' + JSON.stringify(r).replace(/'/g, '&#39;') + ')\' class="text-xs text-indigo-400 hover:text-indigo-600">编辑</button>';
}
function delBtn(type, id) {
  return '<button onclick="deleteRecord(\'' + type + '\',\'' + id + '\')" class="text-xs text-red-400 hover:text-red-600">删除</button>';
}

// ── FITNESS ──────────────────────────────────────────────
async function loadFitness() {
  var month = document.getElementById('fitness-month').value || thisMonth();
  document.getElementById('fitness-month').value = month;
  var data = await API.get('/api/fitness?month=' + month);
  if (!Array.isArray(data)) return;
  var groups = {};
  data.forEach(function(r){ if (!groups[r.date]) groups[r.date] = []; groups[r.date].push(r); });
  var html = '';
  Object.keys(groups).sort(function(a,b){return b.localeCompare(a);}).forEach(function(date) {
    html += '<div class="slide-in mb-4"><div class="text-xs text-gray-400 mb-2">' + date + '</div>';
    groups[date].forEach(function(r) {
      var info = [r.duration ? r.duration + '分钟' : '', r.calories ? r.calories + 'kcal' : '', r.sets || ''].filter(Boolean).join(' · ');
      html += '<div class="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm flex justify-between items-start mb-2">'
            + '<div><span class="font-semibold">' + r.type + '</span>' + (r.bodyPart ? ' <span class="text-xs text-gray-400">· ' + r.bodyPart + '</span>' : '')
            + (info ? '<div class="text-sm text-gray-500 mt-1">⏱ ' + info + '</div>' : '')
            + (r.note ? '<div class="text-xs text-gray-400 mt-1">' + r.note + '</div>' : '') + '</div>'
            + '<div class="flex gap-2 ml-4">' + editBtn('fitness', r) + delBtn('fitness', r.id) + '</div></div>';
    });
    html += '</div>';
  });
  document.getElementById('fitness-list').innerHTML = html || '<div class="text-center text-gray-400 py-12">本月还没有健身记录，快去打卡吧 💪</div>';
}

// ── DIET ──────────────────────────────────────────────────
async function loadDiet() {
  var date = document.getElementById('diet-date').value || today();
  document.getElementById('diet-date').value = date;
  var data = await API.get('/api/diet?date=' + date);
  if (!Array.isArray(data)) return;
  var totalCal = data.reduce(function(s,r){return s+(r.calories||0);}, 0);
  var totalWater = data.reduce(function(s,r){return s+(r.water||0);}, 0);
  var html = '';
  if (data.length) {
    html += '<div class="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm mb-3 flex gap-6 text-center">'
          + '<div><div class="text-xl font-bold text-orange-500">' + totalCal + '</div><div class="text-xs text-gray-400">总热量kcal</div></div>'
          + '<div><div class="text-xl font-bold text-blue-400">' + totalWater + '</div><div class="text-xs text-gray-400">喝水ml</div></div>'
          + '</div>';
  }
  data.forEach(function(r) {
    var info = [r.calories ? r.calories + 'kcal' : '', r.protein ? '蛋白质' + r.protein + 'g' : '', r.water ? r.water + 'ml' : ''].filter(Boolean).join(' · ');
    html += '<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm flex justify-between items-start mb-3">'
          + '<div><span class="text-xs font-medium bg-green-100 dark:bg-green-900 text-green-600 px-2 py-0.5 rounded-full">' + (r.meal||'') + '</span>'
          + '<div class="font-medium mt-1">' + (r.items||'') + '</div>'
          + (info ? '<div class="text-sm text-gray-400 mt-0.5">' + info + '</div>' : '')
          + (r.note ? '<div class="text-xs text-gray-400 mt-1">' + r.note + '</div>' : '') + '</div>'
          + '<div class="flex gap-2 ml-4">' + editBtn('diet', r) + delBtn('diet', r.id) + '</div></div>';
  });
  document.getElementById('diet-list').innerHTML = html || '<div class="text-center text-gray-400 py-12">今天还没有饮食记录 🥗</div>';
}

// ── READING ───────────────────────────────────────────────
async function loadReading() {
  var status = document.getElementById('reading-status').value;
  var year = document.getElementById('reading-year').value;
  var q = [];
  if (status) q.push('status=' + encodeURIComponent(status));
  if (year)   q.push('year=' + year);
  var data = await API.get('/api/reading' + (q.length ? '?' + q.join('&') : ''));
  if (!Array.isArray(data)) return;
  var sColor = {'在读':'indigo','已读':'green','想读':'amber'};
  var html = data.map(function(r) {
    var c = sColor[r.status] || 'gray';
    var stars = r.rating ? '⭐'.repeat(Math.min(r.rating, 5)) : '';
    var meta = [r.date, r.pages ? r.pages + '页' : '', r.duration ? r.duration + '分钟' : '', stars].filter(Boolean).join(' · ');
    return '<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm mb-3">'
      + '<div class="flex justify-between items-start mb-1">'
      + '<span class="font-semibold">' + r.title + '</span>'
      + '<span class="text-xs bg-' + c + '-100 dark:bg-' + c + '-900 text-' + c + '-600 px-2 py-0.5 rounded-full ml-2 shrink-0">' + (r.status||'') + '</span></div>'
      + '<div class="text-xs text-gray-400 mb-1">' + meta + '</div>'
      + (r.summary ? '<div class="text-xs text-gray-500 bg-gray-50 dark:bg-gray-700 rounded-xl p-3 mt-1 leading-relaxed">' + r.summary + '</div>' : '')
      + '<div class="flex gap-2 mt-2 justify-end">' + editBtn('reading', r) + delBtn('reading', r.id) + '</div></div>';
  }).join('');
  document.getElementById('reading-list').innerHTML = html || '<div class="text-center text-gray-400 py-12">暂无阅读记录 📚</div>';
}

// ── DIARY ────────────────────────────────────────────────
async function loadDiary() {
  var date = document.getElementById('diary-date').value;
  var kw   = document.getElementById('diary-keyword').value;
  var q = [];
  if (date) q.push('date=' + date);
  if (kw)   q.push('keyword=' + encodeURIComponent(kw));
  var data = await API.get('/api/diary' + (q.length ? '?' + q.join('&') : ''));
  if (!Array.isArray(data)) return;
  renderDiaryList(data);
}

async function randomDiary() {
  var item = await API.get('/api/diary/random');
  if (!item || item.error) return toast('还没有日记哦', false);
  renderDiaryList([item]);
  toast('🎲 随机回顾一篇');
}

function renderDiaryList(data) {
  var html = data.map(function(r) {
    var tags = Array.isArray(r.tags) && r.tags.length
      ? '<div class="flex gap-1 mt-2 flex-wrap">' + r.tags.map(function(t){ return '<span class="text-xs bg-pink-50 dark:bg-pink-900 text-pink-500 px-2 py-0.5 rounded-full">#' + t + '</span>'; }).join('') + '</div>'
      : '';
    return '<div class="slide-in bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm mb-3">'
      + '<div class="flex justify-between items-start mb-3">'
      + '<div><div class="font-semibold">' + r.title + '</div><div class="text-xs text-gray-400 mt-0.5">' + r.date + ' ' + (r.mood||'') + '</div></div>'
      + '<div class="flex gap-2">' + editBtn('diary', r) + delBtn('diary', r.id) + '</div></div>'
      + '<div class="text-sm text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">' + (r.content||'') + '</div>'
      + tags + '</div>';
  }).join('');
  document.getElementById('diary-list').innerHTML = html || '<div class="text-center text-gray-400 py-12">暂无日记记录 📝</div>';
}

// ── DELETE ────────────────────────────────────────────────
async function deleteRecord(type, id) {
  if (!confirm('确认删除这条记录？')) return;
  await API.delete('/api/' + type + '/' + id);
  toast('已删除');
  if (type === 'fitness') loadFitness();
  if (type === 'diet')    loadDiet();
  if (type === 'reading') loadReading();
  if (type === 'diary')   loadDiary();
}

// ── SETTINGS ─────────────────────────────────────────────
async function exportData() {
  var res = await fetch((window.API_BASE || '') + '/api/export', { mode: 'cors', headers: { Authorization: 'Bearer ' + API.token() } });
  var blob = await res.blob();
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'backup-' + today() + '.json'; a.click();
  toast('数据已导出 📥');
}

async function importData(e) {
  var file = e.target.files[0]; if (!file) return;
  try {
    var data = JSON.parse(await file.text());
    var res = await API.post('/api/import', data);
    toast(res && res.ok ? '数据导入成功 📤' : '导入失败', !!(res && res.ok));
  } catch { toast('文件格式错误', false); }
  e.target.value = '';
}

async function changePwd() {
  var op = document.getElementById('old-pwd').value;
  var np = document.getElementById('new-pwd').value;
  if (!op || !np) return toast('请填写密码', false);
  var res = await API.put('/api/auth/password', { oldPassword: op, newPassword: np });
  var msg = document.getElementById('pwd-msg');
  msg.classList.remove('hidden');
  if (res && res.ok) { msg.textContent = '密码修改成功'; msg.className = 'text-sm text-center text-green-500'; }
  else { msg.textContent = (res && res.error) || '修改失败'; msg.className = 'text-sm text-center text-red-500'; }
}

// ── 初始化 ────────────────────────────────────────────────
showSection('dashboard');
