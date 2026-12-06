// 앱의 데이터 동작. 저장소 어댑터(Firestore 또는 연습 모드) 위에서 같은 규칙으로 돈다.
//
// 문서 구성 (보드게임 탐험대와 같은 Firebase 프로젝트)
//   app/students               { list: 학생 배열 }  ← 보드게임 탐험대와 함께 쓴다
//   app/config                 보드게임 탐험대 설정. 읽기만 한다(선생님 인증번호).
//   forest/config              책숲 설정(양식, 학급 목표, 예절 약속, 금칙어 …)
//   forest/books               { list: 학급 책장의 책 배열 }  책 식별값과 직접 입력한 책 정보
//   forest/onbooks             { list: 온책읽기 배열 }
//   forest_shelf/{학년도}_{번호}   한 학생의 책장: { recs: { 책id: 기록 }, seenAt, bingo }
//   forest_social/{학년도}_{번호}  그 학생의 감상문이 받은 칭찬과 댓글
//   forest_onbook/{온책id}        온책읽기 회차 기록: { e: { 번호: { predict, s: { 회차: 기록 } } } }
//
// 학생 한 명의 기록을 문서 하나에 모아 두어, 기기마다 읽는 문서 수가 학생 수 정도로 적다.
import * as L from './logic.js';
import { seedConfig, seedBooks, seedOnbooks, seedStudents } from './seed.js';

const P = { students: 'app/students', bg: 'app/config', cfg: 'forest/config', books: 'forest/books', onbooks: 'forest/onbooks' };
let A = null;

export const state = { students: null, bg: {}, cfg: null, books: null, onbooks: null, shelves: {}, social: {}, entries: {} };
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); };

const withDefaults = v => ({ ...seedConfig(), ...v });
const byNo = map => Object.fromEntries(Object.values(map).map(d => [d.no, d]));

let unsubs = [], watchedYear = null, loaded = {};
function watchYear(year, check, reject) {
  unsubs.forEach(u => u && u());
  watchedYear = year; loaded = {};
  state.shelves = {}; state.social = {}; state.entries = {};
  const on = (key, conv) => map => { state[key] = conv(map); loaded[key] = true; check(key); };
  unsubs = [
    A.watchCol('forest_shelf', 'year', year, on('shelves', byNo), reject),
    A.watchCol('forest_social', 'year', year, on('social', byNo), reject),
    A.watchCol('forest_onbook', 'year', year, on('entries', m => m), reject)
  ];
}

export async function init(adapter) {
  A = adapter;
  // 처음 실행이면 초기 데이터를 넣는다. 보드게임 탐험대의 app/config는 만들지 않는다.
  await A.runTx(async t => {
    const c = await t.get(P.cfg), b = await t.get(P.books), o = await t.get(P.onbooks), s = await t.get(P.students);
    if (!c) t.set(P.cfg, seedConfig());
    if (!b) t.set(P.books, seedBooks());
    if (!o) t.set(P.onbooks, seedOnbooks());
    if (!s) t.set(P.students, seedStudents());
  });
  await new Promise((resolve, reject) => {
    let ready = false;
    const check = key => {
      const ok = state.cfg && state.books && state.onbooks && state.students && loaded.shelves && loaded.social && loaded.entries;
      if (!ok) return;
      if (!ready) { ready = true; resolve(); } else listeners.forEach(fn => fn(key));
    };
    A.watchDoc(P.cfg, v => {
      if (v == null) return;
      state.cfg = withDefaults(v);
      if (state.cfg.year !== watchedYear) watchYear(state.cfg.year, check, reject);
      check('cfg');
    }, reject);
    A.watchDoc(P.books, v => { if (v) { state.books = v; check('books'); } }, reject);
    A.watchDoc(P.onbooks, v => { if (v) { state.onbooks = v; check('onbooks'); } }, reject);
    A.watchDoc(P.students, v => { if (v) { state.students = v; check('students'); } }, reject);
    A.watchDoc(P.bg, v => { state.bg = v || {}; check('bg'); }, () => { state.bg = {}; });
  });
}

export const teacherCode = () => String((state.bg && state.bg.teacherCode) || state.cfg.teacherCode || '');

const shelfPath = no => `forest_shelf/${state.cfg.year}_${no}`;
const socialPath = no => `forest_social/${state.cfg.year}_${no}`;
const newShelf = no => ({ year: state.cfg.year, no, recs: {}, seenAt: 0, bingo: {} });
const newSocial = no => ({ year: state.cfg.year, no, cheers: {}, comments: [] });

const upd = (path, make, fn) => A.runTx(async t => {
  const d = (await t.get(path)) || make();
  const r = fn(d);
  t.set(path, d);
  return r;
});
export const updShelf = (no, fn) => upd(shelfPath(no), () => newShelf(no), fn);
export const updSocial = (no, fn) => upd(socialPath(no), () => newSocial(no), fn);
export const updateCfg = fn => upd(P.cfg, seedConfig, d => { Object.assign(d, withDefaults(d)); return fn(d); });
export const updateBooks = fn => upd(P.books, seedBooks, d => fn(d.list, d));
export const updateOnbooks = fn => upd(P.onbooks, seedOnbooks, d => fn(d.list, d));
export const updateStudents = fn => upd(P.students, seedStudents, d => fn(d.list));
export const updEntry = (id, fn) => upd(`forest_onbook/${id}`, () => ({ year: state.cfg.year, id, e: {} }), d => { d.e = d.e || {}; return fn(d.e, d); });

let seq = 0;
export const newId = prefix => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

// 책 목록에서 같은 책을 찾는다: id → 예스24 상품번호 → (직접 입력) 제목과 지은이
const findBook = (list, b) =>
  list.find(x => x.id === b.id) ||
  (b.itemId ? list.find(x => x.itemId && String(x.itemId) === String(b.itemId)) : null) ||
  (b.manual ? list.find(x => x.manual && L.norm(x.title) === L.norm(b.title) && L.norm(x.author) === L.norm(b.author)) : null);

// 책을 학급 책장에 올린다(이미 있으면 그 책을 돌려준다).
export const addBook = (book, by) => updateBooks(list => {
  let b = findBook(list, book);
  if (!b) { b = { ...book, addedBy: by, addedAt: Date.now() }; list.push(b); }
  else if (book.lib) b.lib = true;
  return b;
});

// ───────── 학생 ─────────

/**
 * 독서 기록을 저장한다. 책이 학급 책장에 없으면 함께 올리고, 도장 상태를 다시 정한다.
 * @returns { rec, prev, book, before, after }  before/after = 저장 전후의 학급 인정 권수 변화용
 */
export function saveRecord(no, book, patch) {
  return A.runTx(async t => {
    const books = (await t.get(P.books)) || seedBooks();
    const shelf = (await t.get(shelfPath(no))) || newShelf(no);
    const now = Date.now();
    let b = findBook(books.list, book), booksChanged = false;
    if (!b) { b = { ...book, addedBy: no, addedAt: now }; books.list.push(b); booksChanged = true; }
    if (patch.genre && b.genre !== patch.genre && (!b.genre || b.addedBy === no)) { b.genre = patch.genre; booksChanged = true; }
    const prev = shelf.recs[b.id] || null;
    const rec = { ...(prev || { createdAt: now }), ...patch, bookId: b.id, updatedAt: now };
    delete rec.genre;
    if (rec.status === 'done' && !(prev && prev.status === 'done')) rec.doneAt = now;
    L.restamp(prev, rec, state.cfg, now);
    shelf.recs[b.id] = rec;
    if (booksChanged) t.set(P.books, books);
    t.set(shelfPath(no), shelf);
    return { rec, prev, book: b };
  });
}

export const removeRecord = (no, bookId) => updShelf(no, d => { delete d.recs[bookId]; });
export const markSeen = no => updShelf(no, d => { d.seenAt = Date.now(); });
export const setBingo = (no, month, idx, bookId) => updShelf(no, d => {
  d.bingo = d.bingo || {};
  const m = d.bingo[month] = d.bingo[month] || {};
  if (bookId) m[idx] = bookId; else delete m[idx];
});

// 칭찬 스티커: 감상문 하나에 한 사람이 하나. s가 null이면 뗀다.
export const setCheer = (owner, bookId, from, s) => updSocial(owner, d => {
  const m = d.cheers[bookId] = d.cheers[bookId] || {};
  if (s == null) delete m[from]; else m[from] = { s, at: Date.now() };
});

export const addComment = (owner, bookId, from, text, blocked = false) => updSocial(owner, d => {
  d.comments.push({ id: newId('c'), bookId, from, text, at: Date.now(), hidden: false, reports: 0, blocked, deleted: false });
});
export const patchComment = (owner, id, fn) => updSocial(owner, d => {
  const c = d.comments.find(x => x.id === id);
  if (c) fn(c);
});

// ───────── 교사 ─────────

const tRec = (no, bookId, fn) => updShelf(no, d => { const r = d.recs[bookId]; if (r) fn(r, Date.now()); });
export const tSeen = (no, bookId) => tRec(no, bookId, r => { r.tSeen = true; });
export const tSeenMany = pairs => Promise.all(Object.entries(pairs.reduce((m, [no, id]) => { (m[no] = m[no] || []).push(id); return m; }, {}))
  .map(([no, ids]) => updShelf(Number(no), d => ids.forEach(id => { if (d.recs[id]) d.recs[id].tSeen = true; }))));
export const tRevoke = (no, bookId, reason) => tRec(no, bookId, (r, now) => {
  r.stamp = 'revoked'; r.revokeReason = reason; r.resubmitted = false; r.tSeen = true; r.tAt = now; r.tKind = 'revoke';
});
export const tStamp = (no, bookId) => tRec(no, bookId, (r, now) => {
  r.stamp = 'teacher'; r.stampAt = now; r.resubmitted = false; r.tSeen = true; r.tAt = now; r.tKind = 'stamp';
});
export const tNote = (no, bookId, text) => tRec(no, bookId, (r, now) => { r.tNote = text; r.tSeen = true; r.tAt = now; r.tKind = 'note'; });

/**
 * 이번 학년도의 기록을 모두 지운다(되돌릴 수 없다).
 * 지우는 것: 모든 학생의 책장(독서 기록·감상문·이달의 도전), 칭찬과 댓글, 온책읽기와 그 회차 기록.
 * 남기는 것: 학생 명단과 핀번호, 설정(양식·학급 목표·댓글 약속 등), 학급 문고와 책 목록, 지난 학년도 기록.
 */
export async function resetYear() {
  const year = state.cfg.year;
  await Promise.all([
    ...Object.keys(state.shelves).map(no => A.setDoc(shelfPath(no), newShelf(Number(no)))),
    ...Object.keys(state.social).map(no => A.setDoc(socialPath(no), newSocial(Number(no)))),
    ...Object.keys(state.entries).map(id => A.setDoc(`forest_onbook/${id}`, { year, id, e: {} }))
  ]);
  await updateOnbooks((list, d) => { d.list = list.filter(o => o.year !== year); });
}

// 새 학년도를 시작한다. 지난 기록은 지우지 않고 그 학년도 이름으로 남는다.
export const startYear = year => updateCfg(c => { c.year = Number(year); c.award = { from: '', to: '' }; });
