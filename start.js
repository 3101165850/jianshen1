/**
 * start.js — 一键启动脚本
 * 运行方式：node start.js
 * 效果：自动启动后端 + 建立公网隧道 + 更新 config.js 中的后端地址
 */
require('dotenv').config();
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, 'client/js/config.js');

function writeConfig(url) {
  fs.writeFileSync(CONFIG_PATH, "window.API_BASE = '" + url + "';\n");
  console.log('\n✅ config.js 已自动更新为：' + url);
  console.log('\n📋 接下来只需做一件事：');
  console.log('   把 client 文件夹重新上传到 Cloudflare Pages');
  console.log('   上传后 jianshen1.pages.dev 即可完全正常使用\n');
  console.log('⚠️  保持本窗口开着，关闭后公网地址失效\n');
}

// 1. 启动后端
console.log('🚀 正在启动后端服务...');
const server = spawn(process.execPath, ['server/index.js'], {
  cwd: __dirname,
  stdio: 'inherit',
  env: process.env,
});
server.on('error', err => console.error('后端启动失败:', err.message));

// 2. 等后端就绪后启动隧道
setTimeout(() => {
  console.log('🌐 正在建立公网隧道...');

  // 优先尝试 cloudflared（免密码，体验最好）
  const cf = spawn('npx', ['--yes', 'cloudflared', 'tunnel', '--url', 'http://localhost:3000'], {
    cwd: __dirname,
    stdio: 'pipe',
    shell: true,
  });

  let gotUrl = false;

  function tryParseUrl(text) {
    if (gotUrl) return;
    // cloudflared 输出的 URL 格式
    const m = text.match(/https:\/\/[a-z0-9\-]+\.trycloudflare\.com/);
    if (m) { gotUrl = true; writeConfig(m[0]); }
  }

  cf.stdout.on('data', d => { process.stdout.write(d); tryParseUrl(d.toString()); });
  cf.stderr.on('data', d => { process.stderr.write(d); tryParseUrl(d.toString()); });

  cf.on('error', () => {
    // cloudflared 不可用时，回退到 localtunnel
    console.log('cloudflared 不可用，改用 localtunnel...');
    const lt = spawn('npx', ['--yes', 'localtunnel', '--port', '3000'], {
      cwd: __dirname,
      stdio: 'pipe',
      shell: true,
    });
    lt.stdout.on('data', d => {
      process.stdout.write(d);
      const m = d.toString().match(/https?:\/\/[^\s]+\.loca\.lt/);
      if (m && !gotUrl) { gotUrl = true; writeConfig(m[0]); }
    });
    lt.stderr.on('data', d => process.stderr.write(d));
    process.on('SIGINT', () => { lt.kill(); server.kill(); process.exit(); });
  });

  process.on('SIGINT', () => { cf.kill(); server.kill(); process.exit(); });
}, 2000);
