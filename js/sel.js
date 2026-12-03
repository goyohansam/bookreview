// 현재 데이터에서 자주 쓰는 값 꺼내기
import { state } from './data.js';
import * as L from './logic.js';

export const cfg = () => state.cfg;
export const students = () => state.students.list;
export const activeStudents = () => students().filter(s => !s.excluded);
export const active = () => activeStudents().map(s => s.no);
export const student = no => students().find(s => s.no === no);
export const label = no => { const s = student(no); return s && s.name ? `${no}번 ${s.name}` : `${no}번`; };
export const shortName = no => { const s = student(no); return s && s.name ? s.name : `${no}번`; };

export const books = () => state.books.list;
export const book = id => books().find(b => b.id === id) || null;
export const genreOf = id => { const b = book(id); return b ? b.genre || '' : ''; };

export const shelf = no => state.shelves[no] || { no, recs: {}, seenAt: 0, bingo: {} };
export const recs = no => L.recsOf(shelf(no));
export const rec = (no, bookId) => shelf(no).recs[bookId] || null;
export const social = no => state.social[no] || { no, cheers: {}, comments: [] };

// 반 전체 기록: [{ no, rec }]
export const allRecs = () => active().flatMap(no => recs(no).map(rec => ({ no, rec })));
export const doneRecs = () => allRecs().filter(x => x.rec.status === 'done');
export const classCount = () => active().reduce((s, no) => s + recs(no).filter(L.recognized).length, 0);
export const stats = (no, period) => L.statsOf(shelf(no), genreOf, period);

export const cheersOf = (owner, bookId) => Object.entries(social(owner).cheers[bookId] || {}).map(([from, v]) => ({ from: Number(from), ...v }));
export const commentsOf = (owner, bookId) => social(owner).comments.filter(c => c.bookId === bookId && !c.blocked && !c.deleted && !c.hidden);
// 함께 보는 감상문인지: 다 읽었고, 글이 있고, 친구들과 함께 보기
export const isPublic = r => r.status === 'done' && !!(r.review && r.review.trim()) && r.vis !== 'teacher';

// 내 추천으로 다 읽은 친구 수(추천의 달인, 추천왕)
export const viaCount = no => doneRecs().filter(x => x.no !== no && x.rec.viaRec === no).length;
// 내가 칭찬이나 댓글을 남긴 감상문 수(칭찬 나눔이, 칭찬왕)
export function givenCount(no) {
  const set = new Set();
  for (const owner of active()) {
    if (owner === no) continue;
    const so = social(owner);
    Object.entries(so.cheers).forEach(([bookId, m]) => { if (m[no]) set.add(owner + '/' + bookId); });
    so.comments.forEach(c => { if (c.from === no && !c.blocked && !c.deleted && !c.hidden) set.add(owner + '/' + c.bookId); });
  }
  return set.size;
}
export const quotesOf = no => recs(no).filter(r => r.quote && r.quote.trim());

// 온책읽기
export const onbooks = () => state.onbooks.list.filter(o => o.year === state.cfg.year);
export const activeOnbook = () => onbooks().find(o => o.status === 'active') || null;
export const entries = id => (state.entries[id] && state.entries[id].e) || {};
export const myEntry = (id, no) => entries(id)[no] || { predict: '', s: {} };
export const onbookDone = (o, no) => { const e = myEntry(o.id, no); return o.sessions.length > 0 && o.sessions.every((_, i) => e.s && e.s[i]); };

// 이달의 도전
export const bingoMonth = () => cfg().bingo && cfg().bingo.month ? cfg().bingo.month : '';
export const myBingo = no => (shelf(no).bingo || {})[bingoMonth()] || {};

// 받은 배지
export function badges(no) {
  const st = stats(no), list = recs(no), done = list.filter(r => r.status === 'done');
  const weeks = done.map(r => L.weekKey(L.dayKey(r.doneAt || r.createdAt)));
  const anyBingo = Object.values(shelf(no).bingo || {}).some(m => L.bingoLines(m) > 0);
  const defs = [
    ['first', '첫 책', '첫 기록 완료', done.length >= 1],
    ['steady', '꾸준한 독서가', '4주 연속 매주 1회 이상 기록', L.longestWeekRun(weeks) >= 4],
    ['explorer', '분야 탐험가', '서로 다른 분야 5가지 읽기', st.genres >= 5],
    ['thick', '두꺼운 책 도전', '200쪽 넘는 책 완독', list.some(r => L.recognized(r) && Number(r.pages) >= 200)],
    ['recommender', '추천의 달인', '내 추천으로 친구 3명이 그 책을 읽음', viaCount(no) >= 3],
    ['cheerer', '칭찬 나눔이', '친구 감상문 10편에 칭찬이나 댓글 남기기', givenCount(no) >= 10],
    ['collector', '문장 수집가', '책 속 한 문장 10개 모으기', quotesOf(no).length >= 10],
    ['onbook', '온책 완주', '온책읽기 한 권의 모든 회차 제출', onbooks().some(o => onbookDone(o, no))],
    ['bingo', '도전 한 줄', '이달의 도전에서 한 줄 완성', anyBingo]
  ];
  return defs.map(([id, name, desc, got]) => ({ id, name, desc, got }));
}

// 새 소식: 받은 칭찬·댓글, 내 추천으로 읽은 친구, 선생님 한마디·도장
export function news(no) {
  const since = shelf(no).seenAt || 0, out = [], so = social(no);
  Object.entries(so.cheers).forEach(([bookId, m]) => Object.entries(m).forEach(([from, v]) => {
    if (v.at > since) out.push({ type: 'cheer', from: Number(from), bookId, s: v.s, at: v.at });
  }));
  so.comments.forEach(c => {
    if (c.at > since && c.from !== no && !c.blocked && !c.deleted && !c.hidden) out.push({ type: 'comment', from: c.from, bookId: c.bookId, text: c.text, at: c.at });
  });
  doneRecs().forEach(({ no: other, rec: r }) => {
    if (other !== no && r.viaRec === no && (r.doneAt || 0) > since) out.push({ type: 'via', from: other, bookId: r.bookId, at: r.doneAt });
  });
  recs(no).forEach(r => { if (r.tAt > since) out.push({ type: r.tKind || 'note', bookId: r.bookId, text: r.tKind === 'revoke' ? r.revokeReason : r.tNote, at: r.tAt }); });
  return out.sort((a, b) => b.at - a.at);
}
