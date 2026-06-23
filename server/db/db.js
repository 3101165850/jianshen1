const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;
let db = null;

async function connect() {
  if (db) return db;
  if (!uri) throw new Error('缺少 MONGODB_URI 环境变量');
  const client = new MongoClient(uri);
  await client.connect();
  db = client.db('record-system');
  console.log('✅ 已连接 MongoDB');
  return db;
}

// 用户集合
async function getUserByEmail(email) {
  return (await connect()).collection('users').findOne({ email });
}
async function getUserById(id) {
  return (await connect()).collection('users').findOne({ id });
}
async function createUser(user) {
  await (await connect()).collection('users').insertOne(user);
  return user;
}
async function updateUserPassword(id, passwordHash) {
  await (await connect()).collection('users').updateOne({ id }, { $set: { passwordHash } });
}

// 记录集合：每个模块一个 collection，文档带 userId 字段做隔离
async function getRecords(userId, type) {
  return (await connect()).collection(type).find({ userId }).toArray();
}
async function insertRecord(userId, type, record) {
  await (await connect()).collection(type).insertOne({ ...record, userId });
  return record;
}
async function updateRecord(userId, type, id, patch) {
  const col = (await connect()).collection(type);
  await col.updateOne({ id, userId }, { $set: patch });
  return col.findOne({ id, userId });
}
async function deleteRecord(userId, type, id) {
  await (await connect()).collection(type).deleteOne({ id, userId });
}
async function replaceRecords(userId, type, records) {
  const col = (await connect()).collection(type);
  await col.deleteMany({ userId });
  if (records && records.length) {
    await col.insertMany(records.map(r => ({ ...r, userId })));
  }
}

module.exports = {
  connect,
  getUserByEmail,
  getUserById,
  createUser,
  updateUserPassword,
  getRecords,
  insertRecord,
  updateRecord,
  deleteRecord,
  replaceRecords,
};
