// 온책읽기(학생)와 이달의 도전
import { S, VIEWS, MODALS, ACT, IN, esc, nl2br, icon, fmtDay, render, renderModal, openModal, closeModal, toast } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, stand } from './books.js';
import { topbar, credit } from './student.js';

// ───────── 온책읽기 ─────────

IN.ob = el => { S.ob.f = S.ob.f || {}; S.ob.f[el.dataset.k] = el.value; };
const val = k => (S.ob.f && S.ob.f[k]) || '';

export const sessionCount = (o, i) => Q.active().filter(no => { const e = Q.entries(o.id)[no]; return e && e.s && e.s[i]; }).length;

function sessionCard(o, i, me) {
  const s = o.sessions[i], e = Q.myEntry(o.id, me), mine = e.s && e.s[i];
  const head = `<div class="row between"><h2>${i + 1}회${s.range ? ` · ${esc(s.range)}` : ''}</h2>
    <span class="pill ${mine ? 'green' : ''}">${mine ? '냈어요' : s.open ? '쓸 차례' : '아직 열리지 않았어요'}</span></div>`;
  if (!s.open && !mine) return `<section class="card ob-s locked">${head}</section>`;
  if (!mine) {
    const q = (k, text) => text ? `<label class="lab">${esc(text)}<textarea class="field" rows="3" maxlength="500" data-in="ob" data-k="${i}_${k}">${esc(val(`${i}_${k}`))}</textarea></label>` : '';
    return `<section class="card ob-s">${head}
      ${q('a1', s.q1)}${q('a2', s.q2)}
      <label class="lab">마음에 남은 문장 <span class="muted">(쓰고 싶을 때만)</span><input class="field" maxlength="150" data-in="ob" data-k="${i}_sentence" value="${esc(val(`${i}_sentence`))}"></label>
      <label class="lab">내가 만든 질문 <span class="muted">(쓰고 싶을 때만)</span><input class="field" maxlength="100" data-in="ob" data-k="${i}_question" value="${esc(val(`${i}_question`))}"></label>
      <div class="row8 end"><button class="btn primary" data-act="obSubmit" data-i="${i}">내기</button></div></section>`;
  }
  const show = S.ob.sess === i;
  const others = Q.active().filter(no => no !== me).map(no => [no, (Q.entries(o.id)[no] || { s: {} }).s[i]]).filter(x => x[1]);
  const ans = (x, withQ) => `${s.q1 ? `<p>${withQ ? `<span class="muted">${esc(s.q1)}</span><br>` : ''}${nl2br(x.a1 || '')}</p>` : ''}
    ${s.q2 ? `<p>${withQ ? `<span class="muted">${esc(s.q2)}</span><br>` : ''}${nl2br(x.a2 || '')}</p>` : ''}
    ${x.sentence ? `<blockquote class="quote-in">${esc(x.sentence)}</blockquote>` : ''}${x.question ? `<p class="note">질문: ${esc(x.question)}</p>` : ''}`;
  return `<section class="card ob-s">${head}${ans(mine, true)}
    <button class="btn white sm" data-act="obPeek" data-i="${i}">${icon('eye', 20)} ${show ? '친구 생각 접기' : `친구 생각 보기 (${others.length}명)`}</button>
    ${show ? `<div class="ob-others">${others.length ? others.map(([no, x]) => `<div class="ob-o"><b>${esc(Q.label(no))}</b>${ans(x, false)}</div>`).join('') : '<p class="muted">아직 낸 친구가 없어요.</p>'}</div>` : ''}
  </section>`;
}

VIEWS.onbook = () => {
  const me = S.me, o = Q.activeOnbook();
  const past = Q.onbooks().filter(x => x.status !== 'active');
  if (!o) return `<main class="page narrow-page">${topbar('온책읽기')}
    <section class="card"><p class="muted pad">지금 함께 읽는 책이 없어요. 선생님이 책을 열면 여기에 나와요.</p></section>
    ${past.length ? `<h2 class="sec">지난 온책읽기</h2><section class="card"><div class="stands">${past.map(x => stand(Q.book(x.bookId), { act: 'bookView', data: `data-id="${x.bookId}"` })).join('')}</div></section>` : ''}
    ${credit()}</main>`;
  const b = Q.book(o.bookId), e = Q.myEntry(o.id, me), n = Q.active().length;
  const allMine = o.sessions.length > 0 && o.sessions.every((_, i) => e.s && e.s[i]);
  const finalRec = Q.rec(me, o.bookId), finalDone = finalRec && finalRec.status === 'done' && finalRec.review;
  return `<main class="page narrow-page">
    ${topbar('온책읽기')}
    <section class="card ob-head">${stand(b)}
      <div class="grow"><h2>${esc(meta(b).title)}</h2><p class="muted">${esc(meta(b).author)}${o.from ? ` · ${fmtDay(o.from)}${o.to ? '~' + fmtDay(o.to) : ''}` : ''}</p>
        <div class="ob-prog">${o.sessions.map((s, i) => { const c = sessionCount(o, i); return `<div class="ob-p ${s.open ? '' : 'off'}"><span>${i + 1}회</span>
          <div class="bar sm" role="img" aria-label="${i + 1}회 ${n}명 가운데 ${c}명 제출"><i style="width:${n ? Math.round(c / n * 100) : 0}%"></i></div><span>${c}/${n}</span></div>`; }).join('')}</div>
      </div></section>
    <section class="card ob-s"><div class="row between"><h2>읽기 전 · 어떤 이야기일까요?</h2><span class="pill ${e.predict ? 'green' : ''}">${e.predict ? '냈어요' : '쓸 차례'}</span></div>
      ${e.predict ? `<p>${nl2br(e.predict)}</p>` : `<label class="lab">표지와 제목만 보고 내용을 예상해 한두 문장으로 써요
        <textarea class="field" rows="2" maxlength="300" data-in="ob" data-k="predict">${esc(val('predict'))}</textarea></label>
        <div class="row8 end"><button class="btn primary" data-act="obPredict">내기</button></div>`}</section>
    ${o.sessions.map((_, i) => sessionCard(o, i, me)).join('')}
    <section class="card ob-s"><div class="row between"><h2>다 읽고 · 최종 감상문</h2><span class="pill ${finalDone ? 'green' : ''}">${finalDone ? '책장에 올렸어요' : allMine || o.finalOpen ? '쓸 차례' : '모든 회차를 내면 열려요'}</span></div>
      ${allMine || o.finalOpen || finalDone ? `<div class="row8 end"><button class="btn primary" data-act="recOnbook" data-id="${o.id}">${icon('pencil')} ${finalDone ? '감상문 고쳐 쓰기' : '최종 감상문 쓰기'}</button></div>` : ''}</section>
    ${past.length ? `<h2 class="sec">지난 온책읽기</h2><section class="card"><div class="stands">${past.map(x => stand(Q.book(x.bookId), { act: 'bookView', data: `data-id="${x.bookId}"` })).join('')}</div></section>` : ''}
    ${credit()}
  </main>`;
};

ACT.obPeek = el => { const i = Number(el.dataset.i); S.ob.sess = S.ob.sess === i ? null : i; render(true); };
ACT.obPredict = async () => {
  const o = Q.activeOnbook(), text = val('predict').trim();
  if (!o) return;
  if (L.cc(text) < 5) return toast('조금 더 써 볼까요?');
  await D.updEntry(o.id, e => { const m = e[S.me] = e[S.me] || { predict: '', s: {} }; m.predict = text; m.predictAt = Date.now(); });
  delete S.ob.f.predict; toast('예상을 냈어요'); render(true);
};
ACT.obSubmit = async el => {
  const o = Q.activeOnbook(), i = Number(el.dataset.i);
  if (!o || !o.sessions[i]) return;
  const s = o.sessions[i], g = k => val(`${i}_${k}`).trim();
  if ((s.q1 && L.cc(g('a1')) < 5) || (s.q2 && L.cc(g('a2')) < 5)) return toast('질문에 조금 더 자세히 답해 볼까요?');
  const entry = { a1: g('a1'), a2: g('a2'), sentence: g('sentence'), question: g('question'), at: Date.now() };
  await D.updEntry(o.id, e => { const m = e[S.me] = e[S.me] || { predict: '', s: {} }; m.s = m.s || {}; m.s[i] = entry; });
  ['a1', 'a2', 'sentence', 'question'].forEach(k => { delete S.ob.f[`${i}_${k}`]; });
  toast(`${i + 1}회 기록을 냈어요. 이제 친구 생각을 볼 수 있어요`); render(true);
};

// ───────── 이달의 도전 ─────────

VIEWS.bingo = () => {
  const me = S.me, bg = Q.cfg().bingo, month = Q.bingoMonth(), marks = Q.myBingo(me);
  if (!month) return `<main class="page narrow-page">${topbar('이달의 도전')}<section class="card"><p class="muted pad">선생님이 이달의 도전을 열면 여기에 나와요.</p></section></main>`;
  const lines = L.bingoLines(marks), [y, m] = month.split('-').map(Number);
  return `<main class="page narrow-page">
    ${topbar(`${m}월의 도전`, `<span class="pill ${lines ? 'green' : ''}">완성한 줄 <b>${lines}줄</b></span>`)}
    <p class="lead">칸에 맞는 책을 읽고, 칸을 눌러 그 책을 골라요. 가로·세로·대각선 한 줄을 완성하면 배지를 받아요.</p>
    <div class="bingo">${bg.cells.map((t, i) => {
      const b = marks[i] ? Q.book(marks[i]) : null;
      return `<button class="bg-cell ${b ? 'on' : ''}" data-act="bingoCell" data-i="${i}" aria-pressed="${!!b}">
        <span class="bg-t">${esc(t)}</span>${b ? `<span class="bg-b">${icon('check', 20)} ${esc(meta(b).title)}</span>` : ''}</button>`;
    }).join('')}</div>
    <p class="muted">${y}년 ${m}월에 다 읽은 책으로 채울 수 있어요.</p>
  </main>`;
};
ACT.bingoCell = el => {
  const i = Number(el.dataset.i);
  if (Q.myBingo(S.me)[i]) return D.setBingo(S.me, Q.bingoMonth(), i, null).then(() => toast('칸을 비웠어요'));
  openModal({ type: 'bingoPick', i });
};
MODALS.bingoPick = m => {
  const month = Q.bingoMonth(), used = Object.values(Q.myBingo(S.me));
  const list = Q.recs(S.me).filter(r => r.status === 'done' && (r.finishedOn || '').startsWith(month) && !used.includes(r.bookId));
  return `<div class="sheet" role="dialog" aria-label="책 고르기">
    <header class="sheet-head"><h2>${esc(Q.cfg().bingo.cells[m.i])}</h2><button class="btn white sm" data-act="closeModal">닫기</button></header>
    ${list.length ? `<p class="muted">이 칸에 맞는 책을 골라요</p><div class="stands">${list.map(r => stand(Q.book(r.bookId), { act: 'bingoPick', data: `data-id="${r.bookId}"` })).join('')}</div>`
      : '<p class="muted pad">이달에 다 읽은 책 가운데 고를 책이 없어요. 책을 읽고 기록한 뒤에 다시 와요.</p>'}
  </div>`;
};
ACT.bingoPick = async el => {
  const m = S.modal, before = L.bingoLines(Q.myBingo(S.me));
  await D.setBingo(S.me, Q.bingoMonth(), m.i, el.dataset.id);
  closeModal();
  toast(L.bingoLines({ ...Q.myBingo(S.me), [m.i]: el.dataset.id }) > before ? '한 줄 완성! 배지를 받았어요' : '칸을 채웠어요');
};
