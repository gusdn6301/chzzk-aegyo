// 자동 업데이트
// - node updater.js : GitHub에 새 버전이 있으면 내려받아 바꿔 끼움 (시작.bat이 서버 켜기 전에 실행)
// - 서버는 checkLatest()로 새 버전이 있는지만 확인함
// data 폴더(각자의 설정·대사)는 절대 건드리지 않음
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const VERSION_FILE = path.join(ROOT, 'version.json');
const TMP_DIR = path.join(ROOT, '.update-tmp');

function readLocal() {
  return JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
}

function isConfigured(v) {
  return v && typeof v.repo === 'string' && /^[\w.-]+\/[\w.-]+$/.test(v.repo);
}

function rawUrl(v, file) {
  const encoded = file.split('/').map(encodeURIComponent).join('/');
  // AEGYO_UPDATE_BASE: 테스트용으로 다른 주소에서 받기
  const base = process.env.AEGYO_UPDATE_BASE || `https://raw.githubusercontent.com/${v.repo}/${v.branch || 'main'}`;
  return `${base}/${encoded}?t=${Date.now()}`;
}

// "1.2.10" > "1.2.9" 비교
function newer(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}

// 내려받아도 되는 파일인지 (폴더 밖, data 폴더, 시작.bat은 안 됨)
function safeFile(file) {
  if (typeof file !== 'string' || !file || file.includes('\\')) return false;
  const norm = path.posix.normalize(file);
  if (norm !== file || norm.startsWith('..') || path.posix.isAbsolute(norm)) return false;
  if (norm.startsWith('data/') || norm.startsWith('.') || norm.endsWith('.bat')) return false;
  return true;
}

async function fetchWithTimeout(url, ms = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  } finally {
    clearTimeout(t);
  }
}

// 새 버전 정보 확인. { current, latest, available, notes }
async function checkLatest() {
  const local = readLocal();
  if (!isConfigured(local)) return { current: local.version, latest: null, available: false };
  const remote = await (await fetchWithTimeout(rawUrl(local, 'version.json'))).json();
  return {
    current: local.version,
    latest: remote.version,
    available: newer(remote.version, local.version),
    notes: remote.notes || '',
    remote,
  };
}

async function update() {
  let local;
  try { local = readLocal(); } catch { console.log('[업데이트] version.json을 읽지 못해서 건너뛰어요.'); return; }
  if (!isConfigured(local)) return; // 배포 저장소를 아직 안 정함

  console.log(`[업데이트] 현재 버전 ${local.version}, 새 버전 확인 중…`);
  let info;
  try {
    info = await checkLatest();
  } catch (e) {
    console.log(`[업데이트] 새 버전을 확인하지 못했어요(${e.message}). 지금 버전으로 켤게요.`);
    return;
  }
  if (!info.available) { console.log('[업데이트] 최신 버전이에요.'); return; }

  const remote = info.remote;
  const files = Array.isArray(remote.files) ? remote.files : [];
  const bad = files.filter((f) => !safeFile(f));
  if (bad.length || !files.length) {
    console.log('[업데이트] 새 버전의 파일 목록이 올바르지 않아서 건너뛰어요.');
    return;
  }

  console.log(`[업데이트] 새 버전 ${remote.version}을 내려받는 중… (파일 ${files.length}개)`);
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  try {
    // 1) 전부 임시 폴더에 받기
    for (const f of files) {
      const buf = Buffer.from(await (await fetchWithTimeout(rawUrl(remote, f), 30000)).arrayBuffer());
      const dest = path.join(TMP_DIR, f);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
    }
    // 2) 다 받았을 때만 바꿔 끼우기
    for (const f of files) {
      const dest = path.join(ROOT, f);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(TMP_DIR, f), dest);
    }
    // 3) 버전 파일은 맨 마지막에
    fs.writeFileSync(VERSION_FILE, JSON.stringify(remote, null, 2) + '\n', 'utf8');
    console.log(`[업데이트] ${remote.version} 버전으로 업데이트했어요!${remote.notes ? ' - ' + remote.notes : ''}`);
  } catch (e) {
    console.log(`[업데이트] 내려받다가 실패했어요(${e.message}). 지금 버전으로 켤게요.`);
  } finally {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

module.exports = { checkLatest, newer, safeFile };

if (require.main === module) update();
