// 배포 준비: 버전을 올리고 업데이트할 파일 목록을 다시 만듦
// 사용법:
//   node release.js                      → 1.0.0 → 1.0.1
//   node release.js minor "새 기능 설명"  → 1.0.1 → 1.1.0
//   node release.js --repo 아이디/저장소   → 배포 저장소 정하기 (처음 한 번)
// 그 다음 git commit, git push 하면 다른 스트리머들이 다음에 켤 때 업데이트돼요.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const VERSION_FILE = path.join(ROOT, 'version.json');
const v = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
const args = process.argv.slice(2);

const repoIdx = args.indexOf('--repo');
if (repoIdx >= 0) {
  const repo = args[repoIdx + 1];
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) { console.log('형식: node release.js --repo 아이디/저장소이름'); process.exit(1); }
  v.repo = repo;
  fs.writeFileSync(VERSION_FILE, JSON.stringify(v, null, 2) + '\n', 'utf8');
  console.log(`배포 저장소를 ${repo}(으)로 정했어요.`);
  process.exit(0);
}

const kind = ['major', 'minor', 'patch'].includes(args[0]) ? args.shift() : 'patch';
const notes = args.join(' ');

const [ma, mi, pa] = v.version.split('.').map(Number);
v.version = kind === 'major' ? `${ma + 1}.0.0` : kind === 'minor' ? `${ma}.${mi + 1}.0` : `${ma}.${mi}.${pa + 1}`;
v.notes = notes;

// 업데이트로 내려보낼 파일 (data 폴더, 시작.bat, 배포 도구는 제외)
const files = ['server.js', 'updater.js', 'default-lines.txt', 'default-miss-lines.txt', '사용법.md'];
for (const f of fs.readdirSync(path.join(ROOT, 'public'))) files.push(`public/${f}`);
v.files = files.filter((f) => fs.existsSync(path.join(ROOT, f)));

fs.writeFileSync(VERSION_FILE, JSON.stringify(v, null, 2) + '\n', 'utf8');
console.log(`버전 ${v.version} 준비 완료 (파일 ${v.files.length}개). 이제 commit하고 push하세요.`);
