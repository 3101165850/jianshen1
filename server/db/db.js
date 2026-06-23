const fs = require('fs');
const path = require('path');
const DATA_DIR = path.join(__dirname, '../data');

const ensureDir = d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); };
const readJSON = f => { if (!fs.existsSync(f)) return []; try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return []; } };
const writeJSON = (f, d) => { ensureDir(path.dirname(f)); fs.writeFileSync(f, JSON.stringify(d, null, 2)); };

module.exports = {
  getUsers: () => readJSON(path.join(DATA_DIR, 'users.json')),
  saveUsers: d => writeJSON(path.join(DATA_DIR, 'users.json'), d),
  getRecords: (uid, type) => readJSON(path.join(DATA_DIR, 'records', uid, type + '.json')),
  saveRecords: (uid, type, d) => writeJSON(path.join(DATA_DIR, 'records', uid, type + '.json'), d),
};
