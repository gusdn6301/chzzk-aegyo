// 치지직 후원 애교 대사 서버
// 실행: node server.js  (Node.js 22 이상, 추가 설치 없음)
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 7777;
const DATA_DIR = path.join(__dirname, 'data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const updater = require('./updater');
const RESTART_CODE = 42; // 시작.bat이 이 코드를 보면 업데이트 후 다시 켬

function localVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'version.json'), 'utf8')).version; } catch { return '?'; }
}
const VERSION = localVersion();
let updateInfo = { current: VERSION, latest: null, available: false, notes: '' };

async function checkUpdate() {
  try {
    const info = await updater.checkLatest();
    updateInfo = { current: VERSION, latest: info.latest, available: info.available, notes: info.notes || '' };
    if (info.available) console.log(`[업데이트] 새 버전 ${info.latest}이 있어요. 조작 화면에서 업데이트할 수 있어요.`);
    broadcast();
  } catch { /* 인터넷이 안 되면 다음에 다시 */ }
}

const FALLBACK_LINES = [
  '{닉네임}님, 오늘도 와 줘서 고마워요~ {내이름}가 진짜진짜 좋아해요!',
  '후원 받았으니까… 특별히 {닉네임}님한테 하트 백 개 보내 줄게요! 💕',
  '헤헤, {닉네임}님 이러면 {내이름} 너무 설레잖아요~',
  '우리 {팬이름} 최고! 세상에서 제일 최고!',
  '{내이름} 지금 기분 좋아서 꼬리 흔들고 있는 중이에요~',
  '{닉네임}님 고마워서 볼 빵빵해졌어요! 뿌우~',
  '{닉네임}님, 앞으로도 계속 {내이름} 옆에 있어 줄 거죠? 약속!',
  '오늘 방송 힘 하나도 안 들어요. 다 우리 {팬이름} 덕분이에요~',
  '{닉네임}님, 쓰담쓰담 해 주세요… {내이름} 잘했다고 칭찬해 주세요~',
  '아잉~ {닉네임}님 이런 거 주면 부끄럽단 말이에요!',
  '{내이름} 마음 속 일등석은 이미 {닉네임}님 자리예요!',
  '후원 고마워요! 보답으로 윙크 한 번… 찡긋!',
  '{닉네임}님, 오늘 밤 꿈에 나와 줄 거죠? 기다릴게요~',
  '너무 고마워서 {닉네임}님 꼭 안아 주고 싶어요! 꼬옥~',
  '이 은혜는 {내이름}가 애교로 갚을게요. 냥냥!',
  '심장이 콩닥콩닥… {닉네임}님 이거 책임져야 해요!',
  '고마워요! 오늘의 행운은 전부 {닉네임}님 거예요~',
  '방금 {내이름} 기분이 하늘까지 올라갔어요! 슈웅~',
  '헤헤, {닉네임}님 저 지금 엄청 웃고 있는 거 보여요?',
  '사랑하는 {팬이름}한테… 손가락 하트 발사! 뿅!',
  '{팬이름}가 이렇게 챙겨 주면 {내이름} 진짜 버릇 나빠져요~',
  '맛있는 거 사 먹을게요! {닉네임}님이랑 같이 먹는 기분으로!',
  '{닉네임}님 고마워요오~ 말끝이 자꾸 늘어나요오~',
  '오늘 제일 멋진 사람 상, {닉네임}님께 지금 수여합니다!',
  '두 손 모아 감사 인사! {닉네임}님 꾸벅~',
  '{내이름} 지금 너무 행복해서 빙글빙글 돌고 있어요~',
  '이 마음 그대로 노래로 불러 주고 싶어요~ {팬이름} 사랑해 라라라!',
  '역시 {닉네임}님 믿고 있었다구요! 헤헤~',
  '고마운 마음 꾹꾹 눌러 담아서… 냠! {닉네임}님 받아 주세요!',
  '{닉네임}님, 다음에도 또 와야 해요? 안 오면 {내이름} 삐질 거예요!',
];

const FALLBACK_MISS_LINES = [
  '{내이름} 간식비 냠냠~ 고마워!',
  '{닉네임}님 고마워요~ 이번엔 꽝이에요!',
];

// 기본 대사 파일이 있으면 그걸 씀 ('#'으로 시작하는 줄은 설명)
function loadLinesFile(name, fallback) {
  try {
    const lines = fs.readFileSync(path.join(__dirname, name), 'utf8')
      .split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    if (lines.length) return lines;
  } catch {}
  return fallback;
}
const DEFAULT_LINES = loadLinesFile('default-lines.txt', FALLBACK_LINES);
const DEFAULT_MISS_LINES = loadLinesFile('default-miss-lines.txt', FALLBACK_MISS_LINES);

const DEFAULT_SETTINGS = {
  channelUrl: '',
  amount: 1000,   // 꽝 있는 룰렛 가격 (0이면 안 씀). 배수로 후원하면 그만큼 연차
  surePrice: 0,   // 확정 룰렛(애교만) 가격 (0이면 안 씀)
  myName: '',
  fanName: '',
  lines: DEFAULT_LINES,
  missLines: DEFAULT_MISS_LINES,
  aegyoSlots: 3, // 룰렛의 애교 칸 개수
  missSlots: 1,  // 룰렛의 꽝 칸 개수
};

// ---------- 설정 저장 ----------
function loadSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    return { ...DEFAULT_SETTINGS, ...raw };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
function saveSettings() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
}

let settings = loadSettings();

// ---------- 상태 ----------
let queue = [];          // 처리할 후원 목록. queue[0]이 지금 화면에 보이는 것.
let nextId = 1;
let recentLines = [];    // 같은 대사가 연달아 나오지 않게
let recentMiss = [];
let conn = { status: 'idle', message: '채널 링크를 입력하고 연결을 누르세요.', channelName: '' };
let rerollTick = 0;      // 리롤 애니메이션 신호

function pickFrom(list, recent, exclude) {
  const lines = list.filter((l) => l.trim());
  if (lines.length === 0) return '(목록이 비어 있어요)';
  let pool = lines.filter((l) => l !== exclude && !recent.includes(l));
  if (pool.length === 0) pool = lines.filter((l) => l !== exclude);
  if (pool.length === 0) pool = lines;
  const line = pool[Math.floor(Math.random() * pool.length)];
  recent.push(line);
  const keep = Math.min(10, Math.floor(lines.length / 2));
  while (recent.length > keep) recent.shift();
  return line;
}

// 룰렛 돌리기: 확정 룰렛은 항상 애교, 꽝 있는 룰렛은 칸 개수 비율대로 애교 또는 꽝
function spin(exclude, mode) {
  if (mode === 'sure') return { kind: 'aegyo', line: pickFrom(settings.lines, recentLines, exclude) };
  const a = Math.max(0, Number(settings.aegyoSlots) || 0);
  const m = settings.missLines.length ? Math.max(0, Number(settings.missSlots) || 0) : 0;
  const isMiss = a + m > 0 && Math.random() * (a + m) >= a;
  return isMiss
    ? { kind: 'miss', line: pickFrom(settings.missLines, recentMiss, exclude) }
    : { kind: 'aegyo', line: pickFrom(settings.lines, recentLines, exclude) };
}

const MAX_SPINS = 50; // 한 번 후원으로 도는 연차 최대 횟수

// 후원 금액이 어느 룰렛의 몇 연차인지. 확정 룰렛 가격의 배수면 확정 룰렛이 먼저.
function matchRoulette(amount) {
  const sure = Number(settings.surePrice) || 0;
  const miss = Number(settings.amount) || 0;
  if (!(amount > 0)) return null;
  if (sure > 0 && amount % sure === 0) return { mode: 'sure', count: amount / sure };
  if (miss > 0 && amount % miss === 0) return { mode: 'miss', count: amount / miss };
  return null;
}

function pricesText() {
  const parts = [];
  if (settings.surePrice > 0) parts.push(`확정 룰렛 ${Number(settings.surePrice).toLocaleString()}원`);
  if (settings.amount > 0) parts.push(`꽝 있는 룰렛 ${Number(settings.amount).toLocaleString()}원`);
  return parts.length ? parts.join(', ') : '룰렛 가격 없음';
}
function waitingMessage() {
  return `${conn.channelName || '채널'} 후원을 기다리는 중이에요. (${pricesText()}, 배수면 연차)`;
}

function addDonation({ nickname, amount, message, test, mode, count }) {
  const total = Math.min(MAX_SPINS, Math.max(1, Math.floor(count) || 1));
  for (let i = 1; i <= total; i++) {
    queue.push({
      id: nextId++,
      nickname: nickname || '익명의 후원자',
      amount,
      message: i === 1 ? (message || '') : '',
      mode,             // 'sure' 확정 룰렛, 'miss' 꽝 있는 룰렛
      spinNo: i,        // 몇 번째 연차인지
      spinTotal: total, // 모두 몇 연차인지
      ...spin(null, mode),
      rerollLeft: 1,
      test: !!test,
      time: Date.now(),
    });
  }
  broadcast();
}

function publicState() {
  return {
    settings: { channelUrl: settings.channelUrl, amount: settings.amount, surePrice: settings.surePrice, myName: settings.myName, fanName: settings.fanName, lines: settings.lines,
      missLines: settings.missLines, aegyoSlots: settings.aegyoSlots, missSlots: settings.missSlots },
    conn,
    current: queue[0] || null,
    waiting: queue.slice(1),
    rerollTick,
    version: VERSION,
    update: updateInfo,
  };
}

// ---------- 화면에 실시간 전달 (SSE) ----------
const clients = new Set();
function broadcast() {
  const data = `data: ${JSON.stringify(publicState())}\n\n`;
  for (const res of clients) res.write(data);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);

function setConn(status, message, extra = {}) {
  conn = { ...conn, status, message, ...extra };
  console.log(`[연결] ${status} - ${message}`);
  broadcast();
}

// ---------- 치지직 연결 ----------
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function parseChannelId(input) {
  const m = String(input || '').match(/[0-9a-f]{32}/i);
  return m ? m[0].toLowerCase() : null;
}

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

let ws = null;
let pingTimer = null;
let retryTimer = null;
let session = 0; // 연결을 새로 할 때마다 증가 → 예전 연결의 이벤트 무시

function disconnect(msg) {
  session++;
  clearInterval(pingTimer);
  clearTimeout(retryTimer);
  if (ws) { try { ws.close(); } catch {} ws = null; }
  if (msg) setConn('idle', msg);
}

function scheduleRetry(mySession, sec, msg) {
  if (mySession !== session) return;
  setConn('waiting', `${msg} ${sec}초 뒤 다시 시도해요.`);
  retryTimer = setTimeout(() => connect(mySession), sec * 1000);
}

async function connect(mySession) {
  if (mySession !== session) return;
  const channelId = parseChannelId(settings.channelUrl);
  if (!channelId) {
    setConn('error', '채널 링크에서 채널 ID를 찾지 못했어요. 치지직 채널 주소를 그대로 붙여 넣어 주세요.');
    return;
  }
  setConn('connecting', '치지직에 연결하는 중…');

  let chatChannelId, channelName = '';
  try {
    try {
      const info = await getJson(`https://api.chzzk.naver.com/service/v1/channels/${channelId}`);
      channelName = info?.content?.channelName || '';
    } catch {}
    const live = await getJson(`https://api.chzzk.naver.com/polling/v2/channels/${channelId}/live-status`);
    chatChannelId = live?.content?.chatChannelId;
  } catch (e) {
    return scheduleRetry(mySession, 15, `채널 정보를 불러오지 못했어요(${e.message}).`);
  }
  if (mySession !== session) return;
  if (!chatChannelId) {
    return scheduleRetry(mySession, 30, `${channelName || '채널'}이(가) 아직 방송 중이 아니에요. 방송을 켜면 자동으로 연결돼요.`);
  }

  let accessToken;
  try {
    const t = await getJson(`https://comm-api.game.naver.com/nng_main/v1/chats/access-token?channelId=${chatChannelId}&chatType=STREAMING`);
    accessToken = t?.content?.accessToken;
    if (!accessToken) throw new Error('토큰 없음');
  } catch (e) {
    return scheduleRetry(mySession, 15, `채팅 연결 정보를 받지 못했어요(${e.message}).`);
  }
  if (mySession !== session) return;

  const serverNo = ([...chatChannelId].reduce((s, c) => s + c.charCodeAt(0), 0) % 9) + 1;
  const sock = new WebSocket(`wss://kr-ss${serverNo}.chat.naver.com/chat`);
  ws = sock;

  sock.addEventListener('open', () => {
    if (mySession !== session) return sock.close();
    sock.send(JSON.stringify({
      ver: '2', cmd: 100, svcid: 'game', cid: chatChannelId, tid: 1,
      bdy: { uid: null, devType: 2001, accTkn: accessToken, auth: 'READ' },
    }));
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify({ ver: '2', cmd: 0 }));
    }, 20000);
  });

  sock.addEventListener('message', (ev) => {
    if (mySession !== session) return;
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    switch (msg.cmd) {
      case 0: // 서버 ping
        sock.send(JSON.stringify({ ver: '2', cmd: 10000 }));
        break;
      case 10100: // 연결 완료
        conn.channelName = channelName;
        setConn('connected', waitingMessage(), { channelName });
        break;
      case 93102: // 후원
        handleDonations(msg.bdy);
        break;
    }
  });

  sock.addEventListener('close', () => {
    if (mySession !== session) return;
    clearInterval(pingTimer);
    scheduleRetry(mySession, 5, '치지직 연결이 끊겼어요.');
  });
  sock.addEventListener('error', () => { /* close에서 다시 연결 */ });
}

function handleDonations(bdy) {
  const items = Array.isArray(bdy) ? bdy : [bdy];
  for (const item of items) {
    if (!item) continue;
    let extras = {};
    let profile = {};
    try { extras = typeof item.extras === 'string' ? JSON.parse(item.extras) : (item.extras || {}); } catch {}
    try { profile = typeof item.profile === 'string' ? JSON.parse(item.profile) : (item.profile || {}); } catch {}
    const amount = Number(extras.payAmount);
    const nickname = extras.isAnonymous ? '익명의 후원자' : (profile?.nickname || extras.nickname || '익명의 후원자');
    console.log(`[후원] ${nickname} ${amount}원 ${extras.donationType || ''} "${item.msg || ''}"`);
    const r = matchRoulette(amount);
    if (r) addDonation({ nickname, amount, message: item.msg, ...r });
  }
}

function startConnection() {
  disconnect();
  connect(session);
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

function readBody(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}

function sendJson(res, obj, code = 200) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  if (p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(publicState())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.method === 'POST' && p.startsWith('/api/')) {
    const body = await readBody(req);
    switch (p) {
      case '/api/connect': {
        if (typeof body.channelUrl === 'string') settings.channelUrl = body.channelUrl.trim();
        saveSettings();
        startConnection();
        return sendJson(res, { ok: true });
      }
      case '/api/prices': {
        const miss = Math.floor(Number(body.missPrice));
        const sure = Math.floor(Number(body.surePrice));
        if (!(miss >= 0 && sure >= 0 && miss + sure > 0)) return sendJson(res, { ok: false, error: '가격을 확인해 주세요. 둘 중 하나는 0보다 커야 해요.' }, 400);
        settings.amount = miss;
        settings.surePrice = sure;
        saveSettings();
        if (conn.status === 'connected') conn.message = waitingMessage();
        broadcast();
        return sendJson(res, { ok: true });
      }
      case '/api/disconnect':
        disconnect('연결을 끊었어요.');
        return sendJson(res, { ok: true });
      case '/api/names': {
        settings.myName = String(body.myName || '').trim().slice(0, 30);
        settings.fanName = String(body.fanName || '').trim().slice(0, 30);
        saveSettings();
        broadcast();
        return sendJson(res, { ok: true });
      }
      case '/api/slots': {
        const a = Math.floor(Number(body.aegyoSlots));
        const m = Math.floor(Number(body.missSlots));
        if (!(a >= 0 && m >= 0 && a + m > 0 && a <= 100 && m <= 100)) return sendJson(res, { ok: false }, 400);
        settings.aegyoSlots = a;
        settings.missSlots = m;
        saveSettings();
        broadcast();
        return sendJson(res, { ok: true });
      }
      case '/api/lines': {
        const clean = (arr) => arr.map((l) => String(l).trim()).filter(Boolean);
        if (Array.isArray(body.missLines)) { settings.missLines = clean(body.missLines); recentMiss = []; }
        if (Array.isArray(body.lines)) { settings.lines = clean(body.lines); recentLines = []; }
        saveSettings();
        broadcast();
        return sendJson(res, { ok: true });
      }
      case '/api/done':
        if (queue.length && (!body.id || queue[0].id === body.id)) queue.shift();
        broadcast();
        return sendJson(res, { ok: true });
      case '/api/reroll': {
        const cur = queue[0];
        if (cur && cur.rerollLeft > 0 && (!body.id || cur.id === body.id)) {
          Object.assign(cur, spin(cur.line, cur.mode));
          cur.rerollLeft -= 1;
          rerollTick++;
        }
        broadcast();
        return sendJson(res, { ok: true });
      }
      case '/api/lines/reset':
        if (body.kind === 'miss') { settings.missLines = [...DEFAULT_MISS_LINES]; recentMiss = []; }
        else { settings.lines = [...DEFAULT_LINES]; recentLines = []; }
        saveSettings();
        broadcast();
        return sendJson(res, { ok: true, lines: body.kind === 'miss' ? settings.missLines : settings.lines });
      case '/api/update':
        sendJson(res, { ok: true });
        console.log('[업데이트] 업데이트하고 다시 켤게요…');
        disconnect();
        setTimeout(() => process.exit(RESTART_CODE), 300);
        return;
      case '/api/test': {
        const mode = body.mode === 'sure' ? 'sure' : 'miss';
        const price = Number(mode === 'sure' ? settings.surePrice : settings.amount) || 0;
        if (!(price > 0)) return sendJson(res, { ok: false, error: '이 룰렛은 가격이 0이라 꺼져 있어요.' }, 400);
        const count = Math.min(MAX_SPINS, Math.max(1, Math.floor(Number(body.count)) || 1));
        addDonation({ nickname: '테스트 후원자', amount: price * count, message: '테스트 후원이에요', test: true, mode, count });
        return sendJson(res, { ok: true });
      }
      case '/api/clear':
        queue = [];
        broadcast();
        return sendJson(res, { ok: true });
    }
    return sendJson(res, { ok: false }, 404);
  }

  // 정적 파일
  let file = p === '/' ? '/control.html' : p === '/overlay' ? '/overlay.html' : p;
  const full = path.normalize(path.join(PUBLIC_DIR, file));
  if (!full.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  치지직 후원 애교 대사 프로그램이 켜졌어요!');
  console.log(`  조작 화면:  http://localhost:${PORT}/`);
  console.log(`  OBS 화면:   http://localhost:${PORT}/overlay`);
  console.log('  이 창을 닫으면 프로그램이 꺼져요.');
  console.log('');
  console.log(`  버전 ${VERSION}`);
  if (settings.channelUrl) startConnection();
  checkUpdate();
  setInterval(checkUpdate, 30 * 60 * 1000); // 30분마다 새 버전 확인
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.log(`포트 ${PORT}을(를) 이미 쓰고 있어요. 프로그램이 이미 켜져 있는지 확인해 주세요.`);
  else console.error(e);
  process.exit(1);
});
