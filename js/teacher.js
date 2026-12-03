// 교사 화면: 들어가기, 기록 확인, 학급 현황, 댓글 관리, 다독상 집계
import { S, VIEWS, MODALS, ACT, IN, CH, esc, nl2br, icon, stars, fmtDay, fmtNum, render, renderModal, openModal, closeModal, go, toast, downloadCsv } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, cover } from './books.js';
import { logo, demoBar, recBody } from './student.js';

export const TABS = {}; // 탭 이름 → HTML 문자열 함수 (teacher2.js가 더 넣는다)
const TAB_NAMES = [['check', '기록 확인'], ['class', '학급 현황'], ['onbook', '온책읽기'], ['comments', '댓글'], ['award', '다독상'], ['settings', '설정']];

// ───────── 들어가기 ─────────

ACT.teacherGate = () => {
  if (sessionStorage.getItem('forest_teacher') === '1') return ACT.enterTeacher();
  openModal({ type: 'gate', code: '', msg: '' });
};
IN.gate = el => { if (S.modal) S.modal.code = el.value; };
MODALS.gate = m => `<div class="sheet narrow" role="dialog" aria-label="선생님 인증">
  <h2>선생님 화면</h2><p class="muted">${esc(m.msg || '인증번호를 입력해요')}</p>
  <input class="field center" type="password" inputmode="numeric" autocomplete="off" maxlength="12" data-in="gate" data-enter="gateOk" aria-label="인증번호" value="${esc(m.code)}">
  <div class="row8"><button class="btn white" data-act="closeModal">취소</button><button class="btn primary" data-act="gateOk">들어가기</button></div></div>`;
ACT.gateOk = () => {
  const m = S.modal;
  if (m.code && m.code === D.teacherCode()) { sessionStorage.setItem('forest_teacher', '1'); return ACT.enterTeacher(); }
  m.code = ''; m.msg = '인증번호가 맞지 않아요'; renderModal(true);
};
ACT.enterTeacher = () => { if (location.hash !== '#teacher') history.replaceState(null, '', '#teacher'); go('teacher'); };
ACT.leaveTeacher = () => { history.replaceState(null, '', location.pathname + location.search); go(S.me ? 'home' : 'login'); };
ACT.tTab = el => { S.t.tab = el.dataset.t; S.t.obView = null; render(true); window.scrollTo(0, 0); };

VIEWS.teacher = () => `<main class="page teacher">
  ${demoBar()}
  <header class="top"><div class="brand">${logo(42)}<h1>${esc(Q.cfg().appName)} · 선생님 화면</h1></div><span class="grow"></span>
    <span class="pill blue">${Q.cfg().year}학년도</span><button class="btn white sm" data-act="leaveTeacher">학생 화면으로</button></header>
  <div class="tabs">${TAB_NAMES.map(([id, name]) => `<button class="tab ${S.t.tab === id ? 'on' : ''}" data-act="tTab" data-t="${id}" aria-pressed="${S.t.tab === id}">${name}${id === 'check' ? badgeN(todo().length) : id === 'comments' ? badgeN(flagged().length) : ''}</button>`).join('')}</div>
  ${(TABS[S.t.tab] || (() => ''))()}
</main>`;
const badgeN = n => n ? ` <span class="count">${n}</span>` : '';

// ───────── 기록 확인 ─────────

const doneAll = () => Q.doneRecs().filter(x => Q.book(x.rec.bookId)).sort((a, b) => (b.rec.doneAt || 0) - (a.rec.doneAt || 0));
const todo = () => doneAll().filter(x => (x.rec.stamp === 'revoked' && x.rec.resubmitted) || (x.rec.stamp !== 'revoked' && !x.rec.tSeen));
// 하루에 완독 기록을 3권 넘게 올린 날
function busyDays() {
  const cnt = {};
  doneAll().forEach(x => { const k = `${x.no}/${L.dayKey(x.rec.doneAt || x.rec.createdAt)}`; cnt[k] = (cnt[k] || 0) + 1; });
  return new Set(Object.keys(cnt).filter(k => cnt[k] > 3));
}
const stampPill = r => r.stamp === 'revoked' ? (r.resubmitted ? '<span class="pill warn">다시 봐 주세요</span>' : '<span class="pill">도장 회수함</span>')
  : L.recognized(r) ? '<span class="pill green">인정</span>' : '<span class="pill">조건 부족</span>';

function checkRow({ no, rec: r }, busy) {
  const b = Q.book(r.bookId), mt = meta(b), id = `data-no="${no}" data-id="${r.bookId}"`;
  const flag = busy.has(`${no}/${L.dayKey(r.doneAt || r.createdAt)}`);
  return `<article class="card trow">
    <header class="fd-head">${cover(b, 'sm')}
      <div class="grow"><h2>${esc(mt.title)}</h2><p class="muted"><b>${esc(Q.label(no))}</b> · ${fmtDay(r.finishedOn)}에 다 읽음 ${stars(r.rating)}${r.pages ? ` · ${r.pages}쪽` : ''}${Q.genreOf(r.bookId) ? ` · ${esc(Q.genreOf(r.bookId))}` : ''}</p></div>
      ${stampPill(r)}${flag ? '<span class="pill warn">하루 3권 넘음</span>' : ''}${r.vis === 'teacher' ? '<span class="pill">선생님만 보기</span>' : ''}${r.onbookId ? '<span class="pill lime">온책</span>' : ''}</header>
    ${recBody(r, Q.cfg()) || '<p class="muted">추천 한마디와 감상문이 없어요.</p>'}
    ${r.stamp === 'revoked' ? `<p class="note warn"><b>회수한 까닭:</b> ${esc(r.revokeReason || '')}</p>` : ''}
    ${r.tNote ? `<p class="note"><b>남긴 한마디:</b> ${esc(r.tNote)}</p>` : ''}
    <div class="row8 end">
      <button class="btn white sm" data-act="tAsk" data-kind="note" ${id}>한마디 남기기</button>
      ${L.recognized(r) ? `<button class="btn white sm" data-act="tAsk" data-kind="revoke" ${id}>도장 회수</button>` : `<button class="btn green sm" data-act="tStamp" ${id}>도장 찍기</button>`}
      ${!r.tSeen && r.stamp !== 'revoked' ? `<button class="btn primary sm" data-act="tSeen" ${id}>${icon('check', 20)} 확인함</button>` : ''}
    </div></article>`;
}

TABS.check = () => {
  const all = doneAll(), list = todo(), busy = busyDays();
  const resub = list.filter(x => x.rec.stamp === 'revoked'), fresh = list.filter(x => x.rec.stamp !== 'revoked');
  const seen = all.filter(x => !list.includes(x));
  return `<p class="lead">기록은 조건을 채우면 자동으로 인정돼요. 읽어 보고 부족한 기록만 도장을 회수하면 됩니다.</p>
    ${resub.length ? `<h2 class="sec">다시 봐 주세요 <span class="count">${resub.length}</span></h2>${resub.map(x => checkRow(x, busy)).join('')}` : ''}
    <div class="row between"><h2 class="sec">새 기록 <span class="count">${fresh.length}</span></h2>
      ${fresh.length ? `<button class="btn white sm" data-act="tSeenAll">${icon('check', 20)} 모두 확인함</button>` : ''}</div>
    ${fresh.length ? fresh.map(x => checkRow(x, busy)).join('') : '<section class="card"><p class="muted pad">새 기록을 모두 확인했어요.</p></section>'}
    <div class="row between"><h2 class="sec">확인한 기록 ${seen.length}</h2>
      ${seen.length ? `<button class="btn white sm" data-act="tShowAll">${S.t.showAll ? '접기' : '펼치기'}</button>` : ''}</div>
    ${S.t.showAll ? seen.slice(0, 60).map(x => checkRow(x, busy)).join('') : ''}`;
};
ACT.tShowAll = () => { S.t.showAll = !S.t.showAll; render(true); };
ACT.tSeen = el => D.tSeen(Number(el.dataset.no), el.dataset.id);
ACT.tSeenAll = async () => { await D.tSeenMany(todo().filter(x => x.rec.stamp !== 'revoked').map(x => [x.no, x.rec.bookId])); toast('모두 확인했어요'); };
ACT.tStamp = async el => { await D.tStamp(Number(el.dataset.no), el.dataset.id); toast('도장을 찍었어요'); renderModal(true); };
ACT.tAsk = el => openModal({ type: 'tAsk', kind: el.dataset.kind, no: Number(el.dataset.no), id: el.dataset.id, text: el.dataset.kind === 'note' ? (Q.rec(Number(el.dataset.no), el.dataset.id) || {}).tNote || '' : '', back: S.modal && S.modal.type === 'tStudent' ? S.modal : null });
IN.tAsk = el => { if (S.modal) S.modal.text = el.value; };
MODALS.tAsk = m => {
  const rv = m.kind === 'revoke';
  return `<div class="sheet narrow" role="dialog" aria-label="${rv ? '도장 회수' : '한마디 남기기'}">
    <h2>${rv ? '도장 회수' : '한마디 남기기'}</h2>
    <p class="muted">${esc(Q.label(m.no))} · 「${esc(meta(Q.book(m.id)).title)}」</p>
    <label class="lab">${rv ? '학생에게 보여 줄 까닭' : '학생에게 보여 줄 한마디'}
      <textarea class="field" rows="3" maxlength="200" data-in="tAsk" placeholder="${rv ? '예: 책의 어떤 점이 좋았는지 한 가지만 더 써 볼까요?' : '예: 인물의 마음을 잘 살펴 썼구나!'}">${esc(m.text)}</textarea></label>
    ${rv ? '<p class="muted">회수하면 이 기록은 개인 권수와 학급 권수에서 빠져요. 학생이 고쳐 쓰면 \'다시 봐 주세요\'에 올라옵니다.</p>' : ''}
    <div class="row8"><button class="btn white" data-act="tAskCancel">취소</button><button class="btn primary" data-act="tAskOk">${rv ? '회수하기' : '남기기'}</button></div></div>`;
};
ACT.tAskCancel = () => { const m = S.modal; if (m.back) openModal(m.back); else closeModal(); };
ACT.tAskOk = async () => {
  const m = S.modal, text = (m.text || '').trim();
  if (m.kind === 'revoke') { await D.tRevoke(m.no, m.id, text || '조금 더 써 볼까요?'); toast('도장을 회수했어요'); }
  else { await D.tNote(m.no, m.id, text); toast('한마디를 남겼어요'); }
  if (m.back) openModal(m.back); else closeModal();
};

// ───────── 학급 현황 ─────────

function classRows() {
  const month = L.todayKey().slice(0, 7), today = L.todayKey(), slow = Number(Q.cfg().slowDays) || 21;
  return Q.activeStudents().map(s => {
    const st = Q.stats(s.no), list = Q.recs(s.no);
    const lastTs = list.reduce((m, r) => Math.max(m, r.updatedAt || 0), 0);
    const lastDay = lastTs ? L.dayKey(lastTs) : '';
    return {
      no: s.no, ...st, month: list.filter(r => L.recognized(r) && (r.finishedOn || '').startsWith(month)).length,
      lastDay, gap: lastDay ? L.daysBetween(lastDay, today) : null, slow: !lastDay || L.daysBetween(lastDay, today) > slow,
      reading: list.filter(r => r.status === 'reading').length
    };
  });
}

TABS.class = () => {
  const rows = classRows(), slow = rows.filter(r => r.slow), total = Q.classCount();
  return `<div class="stat-row"><div class="stat green"><b>${total}권</b><span>학급 인정 권수</span></div>
    <div class="stat blue"><b>${rows.filter(r => r.month > 0).length}명</b><span>이번 달에 기록한 학생</span></div>
    <div class="stat yellow"><b>${slow.length}명</b><span>기록이 뜸한 친구(${Number(Q.cfg().slowDays) || 21}일 넘음)</span></div></div>
    ${slow.length ? `<p class="chips">${slow.map(r => `<button class="chip-btn sm" data-act="tStudent" data-no="${r.no}">${esc(Q.label(r.no))}${r.gap != null ? ` · ${r.gap}일 전` : ' · 기록 없음'}</button>`).join('')}</p>` : ''}
    <section class="card scroll-x"><table class="tbl"><thead><tr><th>학생</th><th>인정 권수</th><th>이번 달</th><th>쪽수</th><th>분야</th><th>읽는 중</th><th>마지막 기록</th><th></th></tr></thead>
    <tbody>${rows.map(r => `<tr class="${r.slow ? 'slow' : ''}"><td><b>${esc(Q.label(r.no))}</b></td><td>${r.count}</td><td>${r.month}</td><td>${fmtNum(r.pages)}</td><td>${r.genres}</td><td>${r.reading}</td>
      <td>${r.lastDay ? fmtDay(r.lastDay) : '-'}</td><td><button class="btn xs" data-act="tStudent" data-no="${r.no}">책장 보기</button></td></tr>`).join('')}</tbody></table></section>`;
};

ACT.tStudent = el => openModal({ type: 'tStudent', no: Number(el.dataset.no) });
export function yearSummary(no) {
  const st = Q.stats(no), list = Q.recs(no).filter(L.recognized).sort((a, b) => (a.finishedOn || '').localeCompare(b.finishedOn || ''));
  const best = list.filter(r => r.rating === Math.max(0, ...list.map(x => x.rating || 0))).slice(0, 3);
  const bd = Q.badges(no).filter(b => b.got);
  return `<section class="ysum"><h2>${esc(Q.label(no))} · ${Q.cfg().year}학년도 나의 독서 한 해</h2>
    <div class="stat-row"><div class="stat green"><b>${st.count}권</b><span>읽은 책</span></div><div class="stat blue"><b>${fmtNum(st.pages)}쪽</b><span>읽은 쪽수</span></div>
      <div class="stat purple"><b>${st.genres}가지</b><span>분야</span></div><div class="stat yellow"><b>${st.weeks}주</b><span>기록한 주</span></div></div>
    ${best.length ? `<p><b>별점이 가장 높은 책:</b> ${best.map(r => `「${esc(meta(Q.book(r.bookId)).title)}」`).join(', ')}</p>` : ''}
    ${bd.length ? `<p><b>받은 배지:</b> ${bd.map(b => esc(b.name)).join(', ')}</p>` : ''}
    <table class="tbl"><thead><tr><th>다 읽은 날</th><th>책</th><th>분야</th><th>별점</th><th>쪽수</th></tr></thead><tbody>
    ${list.map(r => `<tr><td>${fmtDay(r.finishedOn)}</td><td>${esc(meta(Q.book(r.bookId)).title)}</td><td>${esc(Q.genreOf(r.bookId))}</td><td>${stars(r.rating)}</td><td>${r.pages || ''}</td></tr>`).join('') || '<tr><td colspan="5">인정된 기록이 없어요.</td></tr>'}</tbody></table></section>`;
}
MODALS.tStudent = m => {
  const list = Q.recs(m.no).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const name = { want: '읽고 싶은 책', reading: '읽는 중', paused: '잠시 덮어둠', done: '다 읽음' };
  return `<div class="sheet wide printable" role="dialog" aria-label="학생 책장">
    <header class="sheet-head no-print"><h2>${esc(Q.label(m.no))}의 책장</h2>
      <button class="btn white sm" data-act="print">${icon('print', 20)} 인쇄</button><button class="btn white sm" data-act="closeModal">닫기</button></header>
    ${yearSummary(m.no)}
    <h3>모든 기록 ${list.length}개</h3>
    ${list.map(r => { const id = `data-no="${m.no}" data-id="${r.bookId}"`; return `<article class="trow-in"><p><b>「${esc(meta(Q.book(r.bookId)).title)}」</b> <span class="pill">${name[r.status]}</span> ${r.status === 'done' ? `${stampPill(r)} ${fmtDay(r.finishedOn)} ${stars(r.rating)}` : ''}</p>
      ${recBody(r, Q.cfg())}
      ${r.status === 'done' ? `<div class="row8 end no-print"><button class="btn xs" data-act="tAsk" data-kind="note" ${id}>한마디</button>
        ${L.recognized(r) ? `<button class="btn xs" data-act="tAsk" data-kind="revoke" ${id}>도장 회수</button>` : `<button class="btn xs" data-act="tStamp" ${id}>도장 찍기</button>`}</div>` : ''}</article>`; }).join('') || '<p class="muted">아직 기록이 없어요.</p>'}
  </div>`;
};
ACT.print = () => { document.body.classList.add('printing'); setTimeout(() => { try { window.print(); } finally { document.body.classList.remove('printing'); } }, 50); };

// ───────── 댓글 관리 ─────────

const allComments = () => Q.active().flatMap(owner => Q.social(owner).comments.map(c => ({ owner, c }))).sort((a, b) => b.c.at - a.c.at);
const flagged = () => allComments().filter(({ c }) => !c.tSeen && !c.hidden && !c.deleted && (c.blocked || c.reports > 0));

function cmRow({ owner, c }) {
  const id = `data-no="${owner}" data-cid="${c.id}"`;
  return `<article class="card trow"><p><b>${esc(Q.label(c.from))}</b> → ${esc(Q.label(owner))} 「${esc(meta(Q.book(c.bookId)).title)}」 <span class="muted">${fmtDay(L.dayKey(c.at))}</span>
      ${c.blocked ? '<span class="pill warn">금칙어로 멈춤(올라가지 않음)</span>' : ''}${c.reports ? `<span class="pill warn">알림 ${c.reports}번</span>` : ''}${c.hidden ? '<span class="pill">숨김</span>' : ''}${c.deleted ? '<span class="pill">학생이 지움</span>' : ''}</p>
    <p class="cm-text">${esc(c.text)}</p>
    <div class="row8 end">${c.blocked ? '' : c.hidden ? `<button class="btn white sm" data-act="cmHide" data-on="0" ${id}>되살리기</button>` : `<button class="btn white sm" data-act="cmHide" data-on="1" ${id}>숨기기</button>`}
      ${!c.tSeen && (c.blocked || c.reports > 0) ? `<button class="btn primary sm" data-act="cmSeen" ${id}>${icon('check', 20)} 확인함</button>` : ''}</div></article>`;
}
TABS.comments = () => {
  const all = allComments(), fl = flagged(), rest = all.filter(x => !fl.includes(x));
  return `<h2 class="sec">살펴볼 댓글 <span class="count">${fl.length}</span></h2>
    ${fl.length ? fl.map(cmRow).join('') : '<section class="card"><p class="muted pad">알림을 받았거나 금칙어에 걸린 댓글이 없어요.</p></section>'}
    <h2 class="sec">모든 댓글 ${rest.length}</h2>${rest.slice(0, 80).map(cmRow).join('') || '<section class="card"><p class="muted pad">아직 댓글이 없어요.</p></section>'}`;
};
ACT.cmHide = el => D.patchComment(Number(el.dataset.no), el.dataset.cid, c => { c.hidden = el.dataset.on === '1'; c.tSeen = true; });
ACT.cmSeen = el => D.patchComment(Number(el.dataset.no), el.dataset.cid, c => { c.tSeen = true; });

// ───────── 다독상 집계 ─────────

const period = () => { const a = Q.cfg().award || {}; return a.from || a.to ? a : null; };
export const rankRows = () => L.rankSort(Q.activeStudents().map(s => ({ no: s.no, ...Q.stats(s.no, period()) })));

function sideAwards() {
  const nos = Q.active(), top = (name, crit, fn, unit) => {
    const vals = nos.map(no => [no, fn(no)]), max = Math.max(0, ...vals.map(v => v[1]));
    return `<tr><td><b>${name}</b></td><td>${crit}</td><td>${max > 0 ? vals.filter(v => v[1] === max).map(v => esc(Q.label(v[0]))).join(', ') + ` (${max}${unit})` : '-'}</td></tr>`;
  };
  const half = (no, sem) => Q.recs(no).filter(r => L.recognized(r) && L.semesterOf(r.finishedOn) === sem).length;
  return `<table class="tbl"><thead><tr><th>상</th><th>기준</th><th>후보</th></tr></thead><tbody>
    ${top('꾸준상', '기록한 주의 수가 가장 많음', no => Q.stats(no).weeks, '주')}
    ${top('분야 탐험상', '가장 다양한 분야를 읽음', no => Q.stats(no).genres, '가지')}
    ${top('추천왕', '내 추천으로 읽은 친구가 가장 많음', Q.viaCount, '명')}
    ${top('칭찬왕', '칭찬과 댓글을 남긴 감상문이 가장 많음', Q.givenCount, '편')}
    ${top('성장상', '1학기보다 2학기 권수가 가장 많이 늘어남', no => half(no, 2) - half(no, 1), '권')}
  </tbody></table>`;
}

TABS.award = () => {
  const rows = rankRows(), a = Q.cfg().award || {};
  const same = (a, b) => a.count === b.count && a.pages === b.pages && a.weeks === b.weeks;
  const tie = r => r.count > 0 && rows.some(o => o !== r && same(o, r));
  return `<p class="lead">인정 권수 → 쪽수 합 → 기록한 주의 수 순서로 줄을 세워요. 이 순위는 선생님 화면에서만 보여요.</p>
    <div class="filters">
      <label>집계 시작일 <input type="date" class="field date" value="${esc(a.from || '')}" data-ch="cfg" data-p="award.from"></label>
      <label>집계 마감일 <input type="date" class="field date" value="${esc(a.to || '')}" data-ch="cfg" data-p="award.to"></label>
      <span class="grow"></span><button class="btn white sm" data-act="awardCsv">명단 내려받기(CSV)</button></div>
    <section class="card scroll-x"><table class="tbl"><thead><tr><th>순위</th><th>학생</th><th>인정 권수</th><th>쪽수 합</th><th>기록한 주</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${i < 10 && r.count > 0 ? 'top10' : ''}"><td>${i + 1}${tie(r) ? ' <span class="pill warn">동점</span>' : ''}</td><td><b>${esc(Q.label(r.no))}</b></td><td>${r.count}</td><td>${fmtNum(r.pages)}</td><td>${r.weeks}</td></tr>`).join('')}</tbody></table></section>
    <h2 class="sec">함께 주는 상</h2><section class="card scroll-x">${sideAwards()}</section>`;
};
ACT.awardCsv = () => downloadCsv(`책숲_다독상_${L.todayKey()}.csv`,
  [['순위', '번호', '이름', '인정 권수', '쪽수 합', '기록한 주'], ...rankRows().map((r, i) => [i + 1, r.no, (Q.student(r.no) || {}).name || '', r.count, r.pages, r.weeks])]);
