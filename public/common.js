// 조작 화면과 OBS 화면이 같이 쓰는 코드

// 마지막 글자에 받침이 있는지 (한글이 아니면 받침 없음으로 봄)
function hasBatchim(word) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return false;
  return (ch - 0xac00) % 28 !== 0;
}

// 이름 뒤에 붙는 말을 받침에 맞게 고침
const JOSA = {
  '가': ['이가', '가'], '이가': ['이가', '가'],
  '는': ['은', '는'], '은': ['은', '는'],
  '를': ['을', '를'], '을': ['을', '를'],
  '와': ['과', '와'], '과': ['과', '와'],
  '랑': ['이랑', '랑'], '이랑': ['이랑', '랑'],
  '야': ['아', '야'], '아': ['아', '야'],
  '예요': ['이에요', '예요'], '이에요': ['이에요', '예요'],
};

// 대사 속 {내이름} {팬이름} {닉네임}을 실제 이름으로 바꿈
function fillLine(line, { myName, fanName, nickname }) {
  const names = {
    '내이름': (myName || '').trim() || '스트리머',
    '팬이름': (fanName || '').trim() || '여러분',
    '닉네임': (nickname || '').trim() || '후원자',
  };
  return String(line).replace(/\{(내이름|팬이름|닉네임)\}(이에요|예요|이가|이랑|가|는|은|를|을|와|과|랑|야|아)?/g, (_, key, josa) => {
    const name = names[key];
    if (!josa) return name;
    const pair = JOSA[josa];
    return name + (hasBatchim(name) ? pair[0] : pair[1]);
  });
}

// "[제목] 대사" → { title, body }. 제목이 없으면 title은 ''
function splitTitle(line) {
  const m = String(line).match(/^\s*\[([^\]]{1,40})\]\s*(.*)$/);
  return m ? { title: m[1].trim(), body: m[2] } : { title: '', body: String(line) };
}

// 화면에 보여 줄 HTML: 이름 바꾸고, ' / '는 줄바꿈으로
function lineHtml(line, names) {
  return esc(fillLine(splitTitle(line).body, names)).replace(/\s\/\s/g, '<br>');
}

// 서버 상태 실시간 받기
function subscribe(onState) {
  let es;
  function open() {
    es = new EventSource('/events');
    es.onmessage = (e) => onState(JSON.parse(e.data));
    es.onerror = () => { es.close(); onState(null); setTimeout(open, 2000); };
  }
  open();
}

function post(url, body) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    .then((r) => r.json().catch(() => ({})));
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
