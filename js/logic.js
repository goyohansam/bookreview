// 화면과 저장소에 의존하지 않는 순수 규칙 모음

export const todayKey = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);
export const dayKey = ts => todayKey(new Date(ts));
export const monthKey = ts => dayKey(ts).slice(0, 7);

// 그 날짜가 속한 주의 월요일 날짜('YYYY-MM-DD'). 주를 세는 열쇠로 쓴다.
export function weekKey(day) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
export const addDays = (day, n) => {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

// 학년도: 3월에 시작한다(1~2월은 앞 해의 학년도).
export const schoolYear = (d = new Date()) => {
  const [y, m] = todayKey(d).split('-').map(Number);
  return m >= 3 ? y : y - 1;
};

// 글자 수: 공백을 뺀다
export const cc = text => Array.from(String(text || '').replace(/\s/g, '')).length;
// 같은 글자를 5번 이상 이어 쓴 경우
export const hasRepeat = text => /(.)\1{4,}/u.test(String(text || '').replace(/\s/g, ''));
export const lineCount = text => String(text || '').split('\n').filter(l => cc(l) >= 2).length;

export const tplOf = (cfg, id) => (cfg.templates || []).find(t => t.id === id) || null;

// 감상문이 그 양식의 최소 분량을 넘는지
export function reviewOk(rec, cfg) {
  const t = tplOf(cfg, rec.tpl);
  if (!t || !rec.review || hasRepeat(rec.review)) return false;
  if (t.minLines) return lineCount(rec.review) >= t.minLines;
  return cc(rec.review) >= (t.min || 0);
}
// 감상문에 더 필요한 분량을 말로 알려 준다('' = 충분)
export function reviewNeed(rec, cfg) {
  const t = tplOf(cfg, rec.tpl);
  if (!t) return '';
  if (hasRepeat(rec.review)) return '같은 글자를 너무 많이 이어 썼어요';
  if (t.minLines) {
    const n = t.minLines - lineCount(rec.review);
    return n > 0 ? `${n}줄 더 써 볼까요?` : '';
  }
  const n = (t.min || 0) - cc(rec.review);
  return n > 0 ? `${n}자 더 써 볼까요?` : '';
}
export const recTextOk = (rec, cfg) => cc(rec.recText) >= (cfg.recMin || 20) && !hasRepeat(rec.recText);

// 한 권으로 인정하는 조건: 다 읽은 날 + 별점 + (추천 한마디 또는 감상문이 최소 분량 이상)
export const meetsAuto = (rec, cfg) =>
  rec.status === 'done' && !!rec.finishedOn && rec.rating >= 1 && (recTextOk(rec, cfg) || reviewOk(rec, cfg));

export const recognized = rec => !!rec && rec.status === 'done' && (rec.stamp === 'auto' || rec.stamp === 'teacher');

/**
 * 학생이 기록을 저장할 때 도장 상태를 다시 정한다. rec을 직접 고친다.
 * - 조건을 채우면 자동으로 도장('auto').
 * - 교사가 회수한 기록('revoked')은 고쳐 써도 자동으로 다시 찍히지 않고 '다시 봐 주세요'로 올라간다.
 * - 교사가 직접 다시 찍은 도장('teacher')은 그대로 둔다.
 */
export function restamp(prev, rec, cfg, now = Date.now()) {
  if (rec.status !== 'done') { rec.stamp = null; rec.resubmitted = false; return rec; }
  if (prev && prev.stamp === 'revoked') { rec.stamp = 'revoked'; rec.resubmitted = true; return rec; }
  if (prev && prev.stamp === 'teacher') { rec.stamp = 'teacher'; return rec; }
  if (meetsAuto(rec, cfg)) {
    const changed = !prev || prev.stamp !== 'auto' || prev.review !== rec.review || prev.recText !== rec.recText;
    rec.stamp = 'auto';
    rec.stampAt = (prev && prev.stamp === 'auto' && prev.stampAt) || now;
    if (changed) rec.tSeen = false;
  } else {
    rec.stamp = null;
  }
  return rec;
}

export const recsOf = shelf => Object.values((shelf && shelf.recs) || {});
const inPeriod = (rec, p) => !p || ((!p.from || rec.finishedOn >= p.from) && (!p.to || rec.finishedOn <= p.to));

// 한 학생의 집계: 인정 권수, 쪽수 합, 분야 수, 기록한 주의 수
export function statsOf(shelf, bookGenre, period) {
  const list = recsOf(shelf).filter(r => recognized(r) && inPeriod(r, period));
  const weeks = new Set(list.map(r => weekKey(dayKey(r.doneAt || r.createdAt || Date.now()))));
  const genres = new Set(list.map(r => bookGenre(r.bookId)).filter(Boolean));
  return {
    count: list.length,
    pages: list.reduce((s, r) => s + (Number(r.pages) || 0), 0),
    genres: genres.size,
    weeks: weeks.size,
    last: list.reduce((m, r) => (r.finishedOn > m ? r.finishedOn : m), '')
  };
}

// 다독상 순위: 인정 권수 → 쪽수 합 → 기록한 주의 수
export const rankSort = rows => rows.slice().sort((a, b) =>
  b.count - a.count || b.pages - a.pages || b.weeks - a.weeks || a.no - b.no);

export const classCount = shelves => Object.values(shelves || {}).reduce((s, sh) => s + recsOf(sh).filter(recognized).length, 0);

// 학급 공동 목표: 단계별 목표 권수는 누적 권수다.
export function goalState(goals, count) {
  const list = (goals || []).filter(g => Number(g.target) > 0);
  const idx = list.findIndex(g => count < Number(g.target));
  if (!list.length) return { none: true };
  if (idx < 0) return { allDone: true, total: list.length, count };
  const prev = idx > 0 ? Number(list[idx - 1].target) : 0;
  const target = Number(list[idx].target);
  return {
    idx, total: list.length, count, target, reward: list[idx].reward || '',
    remain: target - count, pct: Math.max(0, Math.min(100, Math.round((count - prev) / (target - prev) * 100)))
  };
}
// 권수가 before에서 after로 늘면서 넘은 단계들
export const goalsPassed = (goals, before, after) =>
  (goals || []).filter(g => Number(g.target) > 0 && before < Number(g.target) && after >= Number(g.target));

// 이어진 주의 최대 길이
export function longestWeekRun(weekKeys) {
  const ws = [...new Set(weekKeys)].sort();
  let best = 0, run = 0, prev = null;
  for (const w of ws) {
    run = prev && addDays(prev, 7) === w ? run + 1 : 1;
    if (run > best) best = run;
    prev = w;
  }
  return best;
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const bingoLines = marks => LINES.filter(l => l.every(i => marks && marks[i])).length;

// 금칙어: 띄어쓰기를 빼고 견준다
export function findBanned(text, words) {
  const t = String(text || '').replace(/\s/g, '').toLowerCase();
  return (words || []).map(w => String(w).trim().toLowerCase()).filter(Boolean).find(w => t.includes(w)) || '';
}

// 학기: 3~8월은 1학기, 9~2월은 2학기
export const semesterOf = day => { const m = Number(String(day).slice(5, 7)); return m >= 3 && m <= 8 ? 1 : 2; };

export const norm = s => String(s || '').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
