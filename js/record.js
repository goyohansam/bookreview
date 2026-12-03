// 책 기록하기: 책 고르기 → 읽기 기록(날짜·별점·추천) → 감상문
import { S, MODALS, ACT, IN, CH, esc, icon, fmtDay, renderModal, openModal, closeModal, toast, confetti, fail } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, cover, stand, search, toBook, proxyReady } from './books.js';
import { REC_LEVELS, COVER_COLORS, COVER_ICONS } from './seed.js';

const blank = () => ({
  status: 'done', startedOn: '', finishedOn: L.todayKey(), rating: 0, genre: '', pages: '',
  recLevel: '', recFor: '', recText: '', tpl: 'one', review: '', quote: '', spoiler: false, vis: 'class'
});
const draftKey = () => `forest_draft_${S.me}`;
const saveDraft = () => {
  const d = S.d;
  if (!d || !d.book || d.step === 'find') return;
  try { localStorage.setItem(draftKey(), JSON.stringify({ book: d.book, rec: d.rec, step: d.step, isEdit: d.isEdit })); } catch { /* 없어도 동작 */ }
};
const loadDraft = () => { try { return JSON.parse(localStorage.getItem(draftKey())); } catch { return null; } };
const clearDraft = () => localStorage.removeItem(draftKey());

function start(d) { S.d = d; openModal({ type: 'rec', sticky: true }); }
// 이미 책장에 있는 책이면 그 기록을 이어서, 아니면 새 기록으로 연다.
function openFor(book, patch = {}) {
  const r = Q.rec(S.me, book.id);
  const m = meta(book);
  start({ step: 'info', book, isEdit: !!r, rec: { ...blank(), pages: m.pages || '', ...(r || {}), genre: book.genre || '', ...patch } });
}

ACT.recNew = () => start({ step: 'find', q: '', results: null, book: null, rec: blank(), draft: loadDraft() });
ACT.recEdit = el => { const b = Q.book(el.dataset.id); if (b) openFor(b); };
ACT.recFinish = el => { const b = Q.book(el.dataset.id); if (b) openFor(b, { status: 'done', finishedOn: L.todayKey() }); };
ACT.recBook = el => { const b = Q.book(el.dataset.id); if (b) openFor(b, el.dataset.via ? { viaRec: Number(el.dataset.via) } : {}); };
ACT.recOnbook = el => {
  const o = Q.onbooks().find(x => x.id === el.dataset.id), b = o && Q.book(o.bookId);
  if (b) openFor(b, { status: 'done', onbookId: o.id });
};
ACT.recDraft = () => { const d = S.d.draft; start({ ...d, draft: null }); };
ACT.recClose = () => { saveDraft(); closeModal(); };

// ───────── 1. 책 고르기 ─────────

IN.dq = el => { S.d.q = el.value; };
ACT.recSearch = async () => {
  const d = S.d, q = (d.q || '').trim();
  if (q.length < 2) return toast('두 글자 이상 써 볼까요?');
  d.local = Q.books().filter(b => L.norm(meta(b).title + meta(b).author).includes(L.norm(q))).slice(0, 6);
  d.results = null; d.error = '';
  if (proxyReady()) {
    d.searching = true; renderModal(true);
    try { d.results = await search(q); } catch (e) { console.warn(e); d.error = '책 검색이 잠시 안 돼요. 직접 입력해 볼까요?'; }
    d.searching = false;
  } else d.results = [];
  if (S.d === d) renderModal(true);
};
ACT.recPickLocal = el => { const b = Q.book(el.dataset.id); if (b) openFor(b); };
ACT.recPick = el => {
  const it = S.d.results[Number(el.dataset.i)];
  const exist = Q.books().find(b => b.itemId && Number(b.itemId) === Number(it.itemId));
  openFor(exist || toBook(it));
};
ACT.recManual = () => {
  S.d.step = 'manual';
  S.d.book = { id: D.newId('m'), manual: true, title: (S.d.q || '').trim(), author: '', color: COVER_COLORS[0], icon: COVER_ICONS[0] };
  renderModal(true);
};
IN.dbook = el => { S.d.book[el.dataset.k] = el.value; const p = document.querySelector('#cv-preview .cv-t'); if (p && el.dataset.k === 'title') p.textContent = el.value; };
ACT.dbookSet = el => { S.d.book[el.dataset.k] = el.dataset.v; renderModal(true); };
ACT.recManualNext = () => {
  const b = S.d.book;
  b.title = (b.title || '').trim(); b.author = (b.author || '').trim();
  if (b.title.length < 1) return toast('책 제목을 써 주세요');
  const exist = Q.books().find(x => x.manual && L.norm(x.title) === L.norm(b.title) && L.norm(x.author) === L.norm(b.author));
  openFor(exist || b);
};

function findStep(d) {
  const row = (b, act, data) => `<button class="pick" data-act="${act}" ${data}>${cover(b, 'sm')}
    <span class="grow"><b>${esc(meta(b).title)}</b><span class="muted">${esc([meta(b).author, meta(b).publisher].filter(Boolean).join(' · '))}</span></span></button>`;
  const lib = Q.books().filter(b => b.lib).slice(0, 8);
  const res = d.results || [];
  return `
    ${d.draft && d.draft.book ? `<div class="notice">쓰던 기록이 있어요: <b>「${esc(meta(d.draft.book).title)}」</b>
      <button class="btn white sm" data-act="recDraft">이어서 쓰기</button></div>` : ''}
    <p class="lead">어떤 책을 읽었나요?</p>
    <div class="row8"><input class="field grow" placeholder="책 제목이나 지은이" value="${esc(d.q || '')}" data-in="dq" data-enter="recSearch" aria-label="책 제목이나 지은이">
      <button class="btn primary fit" data-act="recSearch">${icon('search')} 찾기</button></div>
    ${!proxyReady() ? `<p class="muted">책 검색은 선생님이 설정을 마치면 쓸 수 있어요. 지금은 우리 반 책장에서 고르거나 직접 입력해요.</p>` : ''}
    ${d.searching ? `<p class="muted">찾는 중이에요…</p>` : ''}
    ${d.error ? `<p class="note warn">${esc(d.error)}</p>` : ''}
    ${d.local && d.local.length ? `<h3>우리 반 책장에 있는 책</h3><div class="picks">${d.local.map(b => row(b, 'recPickLocal', `data-id="${b.id}"`)).join('')}</div>` : ''}
    ${d.results ? `<h3>찾은 책 ${res.length}권</h3>${res.length ? `<div class="picks">${res.map((it, i) => row({ id: 'y' + it.itemId, itemId: it.itemId, title: it.title, author: it.author, publisher: it.publisher, cover: it.cover }, 'recPick', `data-i="${i}"`)).join('')}</div>`
      : `<p class="muted">${d.local && d.local.length ? '' : '찾는 책이 없어요. '}아래에서 직접 입력할 수 있어요.</p>`}` : ''}
    ${!d.results && !d.local && lib.length ? `<h3>학급 문고</h3><div class="picks">${lib.map(b => row(b, 'recPickLocal', `data-id="${b.id}"`)).join('')}</div>` : ''}
    <div class="row8 end"><button class="btn white" data-act="recManual">찾는 책이 없어요 · 직접 입력</button></div>`;
}

function manualStep(d) {
  const b = d.book;
  return `<p class="lead">책 제목과 지은이를 쓰고, 표지를 꾸며요</p>
    <div class="manual">
      <div id="cv-preview">${stand(b, { big: true })}</div>
      <div class="grow col">
        <label class="lab">책 제목<input class="field" value="${esc(b.title)}" data-in="dbook" data-k="title" maxlength="60"></label>
        <label class="lab">지은이<input class="field" value="${esc(b.author)}" data-in="dbook" data-k="author" maxlength="40"></label>
        <div class="lab">표지 색<div class="swatches">${COVER_COLORS.map(c => `<button class="sw ${b.color === c ? 'on' : ''}" style="background:${c}" data-act="dbookSet" data-k="color" data-v="${c}" aria-label="표지 색" aria-pressed="${b.color === c}"></button>`).join('')}</div></div>
        <div class="lab">표지 그림<div class="swatches">${COVER_ICONS.map(i => `<button class="sw ic-sw ${b.icon === i ? 'on' : ''}" data-act="dbookSet" data-k="icon" data-v="${i}" aria-label="표지 그림" aria-pressed="${b.icon === i}">${icon(i, 28)}</button>`).join('')}</div></div>
      </div>
    </div>
    <div class="row8 end"><button class="btn white" data-act="recBack">앞으로</button><button class="btn primary" data-act="recManualNext">다음</button></div>`;
}

// ───────── 2. 읽기 기록 ─────────

IN.d = el => {
  S.d.rec[el.dataset.k] = el.value;
  updateCounts();
  clearTimeout(IN.d.timer); IN.d.timer = setTimeout(saveDraft, 600);
};
CH.d = el => { S.d.rec[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; saveDraft(); };
ACT.dSet = el => {
  const k = el.dataset.k, v = el.dataset.v;
  S.d.rec[k] = k === 'rating' ? Number(v) : v;
  if (k === 'status' && v === 'done' && !S.d.rec.finishedOn) S.d.rec.finishedOn = L.todayKey();
  if (k === 'status' && v === 'reading' && !S.d.rec.startedOn) S.d.rec.startedOn = L.todayKey();
  saveDraft(); renderModal(true);
};
ACT.recBack = () => {
  const d = S.d;
  if (d.step === 'review') d.step = 'info';
  else { d.step = 'find'; d.book = null; d.results = d.results || null; }
  renderModal(true);
};

function updateCounts() {
  const r = S.d.rec, cfg = Q.cfg();
  const a = document.querySelector('[data-count="recText"]');
  if (a) { const n = L.cc(r.recText), min = cfg.recMin; a.textContent = n >= min ? `${n}자` : `${n}자 · ${min - n}자 더 쓰면 도장을 받을 수 있어요`; a.classList.toggle('ok', n >= min); }
  const b = document.querySelector('[data-count="review"]');
  if (b) { const need = L.reviewNeed(r, cfg); b.textContent = `${L.cc(r.review)}자${need ? ' · ' + need : ' · 충분해요'}`; b.classList.toggle('ok', !need); }
}

function infoStep(d) {
  const r = d.rec, b = d.book, cfg = Q.cfg(), m = meta(b);
  const st = (v, name) => `<button class="chip-btn ${r.status === v ? 'on' : ''}" data-act="dSet" data-k="status" data-v="${v}" aria-pressed="${r.status === v}">${name}</button>`;
  const genreFixed = b.genre && b.addedBy != null && b.addedBy !== S.me;
  const done = r.status === 'done';
  return `<div class="rec-top">${stand(b)}<div class="grow"><h3 class="bk-title">${esc(m.title)}</h3>
      <p class="muted">${esc([m.author, m.publisher].filter(Boolean).join(' · '))}</p>
      ${r.onbookId ? '<span class="pill lime">온책읽기</span>' : ''}${r.viaRec ? `<span class="pill s0">${esc(Q.shortName(r.viaRec))} 추천</span>` : ''}</div></div>
    <div class="lab">읽기 상태<div class="chips">${st('done', '다 읽음')}${st('reading', '읽는 중')}${st('want', '읽고 싶은 책')}${d.isEdit ? st('paused', '잠시 덮어둠') : ''}</div></div>
    ${r.status === 'reading' ? `<label class="lab">읽기 시작한 날<input type="date" class="field date" value="${esc(r.startedOn || L.todayKey())}" max="${L.todayKey()}" data-ch="d" data-k="startedOn"></label>` : ''}
    ${done ? `<div class="two">
      <label class="lab">다 읽은 날<input type="date" class="field date" value="${esc(r.finishedOn)}" max="${L.todayKey()}" data-ch="d" data-k="finishedOn"></label>
      <div class="lab">별점<div class="rate" role="group" aria-label="별점">${[1, 2, 3, 4, 5].map(n => `<button class="star-btn ${r.rating >= n ? 'on' : ''}" data-act="dSet" data-k="rating" data-v="${n}" aria-label="별 ${n}개" aria-pressed="${r.rating === n}">★</button>`).join('')}</div></div>
    </div>` : ''}
    <div class="two">
      <div class="lab">분야${genreFixed ? `<div class="chips"><span class="pill blue">${esc(b.genre)}</span></div>`
        : `<div class="chips">${cfg.genres.map(g => `<button class="chip-btn sm ${r.genre === g ? 'on' : ''}" data-act="dSet" data-k="genre" data-v="${esc(g)}" aria-pressed="${r.genre === g}">${esc(g)}</button>`).join('')}</div>`}</div>
      <label class="lab">쪽수<input type="number" inputmode="numeric" min="1" max="2000" class="field num-in" value="${esc(r.pages || '')}" data-in="d" data-k="pages" placeholder="예: 180"></label>
    </div>
    ${done ? `<div class="lab">친구들에게 추천한다면?<div class="chips">${REC_LEVELS.map(([v, name]) => `<button class="chip-btn ${r.recLevel === v ? 'on' : ''}" data-act="dSet" data-k="recLevel" data-v="${v}" aria-pressed="${r.recLevel === v}">${name}</button>`).join('')}</div></div>
      <label class="lab">이런 친구에게 추천해요<input class="field" value="${esc(r.recFor)}" data-in="d" data-k="recFor" maxlength="30" placeholder="예: 모험 이야기를 좋아하는 친구"></label>
      <label class="lab">추천 한마디<textarea class="field" rows="2" maxlength="200" data-in="d" data-k="recText" placeholder="이 책의 좋은 점을 친구에게 말해 줘요">${esc(r.recText)}</textarea>
        <span class="count-line" data-count="recText"></span></label>` : ''}
    <div class="row8 end">
      ${d.isEdit ? '' : '<button class="btn white" data-act="recBack">책 다시 고르기</button>'}
      ${done ? `<button class="btn white" data-act="recSave">${r.review ? '이대로 저장' : '감상문 없이 저장'}</button><button class="btn primary" data-act="recToReview">감상문 쓰기</button>`
        : '<button class="btn primary" data-act="recSave">저장</button>'}
    </div>`;
}

const checkInfo = r => {
  if (r.status !== 'done') return '';
  if (!r.finishedOn) return '다 읽은 날을 골라 주세요';
  if (r.finishedOn > L.todayKey()) return '다 읽은 날은 오늘까지만 고를 수 있어요';
  if (!r.rating) return '별점을 눌러 주세요';
  return '';
};
ACT.recToReview = () => {
  const msg = checkInfo(S.d.rec);
  if (msg) return toast(msg);
  S.d.step = 'review'; saveDraft(); renderModal(true);
};

// ───────── 3. 감상문 ─────────

ACT.dTpl = el => { S.d.rec.tpl = el.dataset.v; saveDraft(); renderModal(true); };
ACT.dQuestion = el => {
  const r = S.d.rec, q = el.dataset.q;
  r.review = (r.review ? r.review.replace(/\s+$/, '') + '\n\n' : '') + `[${q}]\n`;
  renderModal(true);
  const ta = document.querySelector('textarea[data-k="review"]');
  if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
};

function reviewStep(d) {
  const r = d.rec, cfg = Q.cfg(), tpls = cfg.templates.filter(t => !t.hidden || t.id === r.tpl);
  const t = L.tplOf(cfg, r.tpl) || tpls[0];
  const o = r.onbookId ? Q.onbooks().find(x => x.id === r.onbookId) : null;
  const predict = o ? Q.myEntry(o.id, S.me).predict : '';
  return `<p class="lead">「${esc(meta(d.book).title)}」 감상문 · 양식을 골라요</p>
    <div class="chips">${tpls.map(x => `<button class="chip-btn sm ${r.tpl === x.id ? 'on' : ''}" data-act="dTpl" data-v="${x.id}" aria-pressed="${r.tpl === x.id}">${esc(x.name)}</button>`).join('')}</div>
    ${predict ? `<p class="note"><b>읽기 전 내 예상:</b> ${esc(predict)}</p>` : ''}
    ${t.questions.length ? `<div class="lab">생각을 돕는 질문 <span class="muted">(누르면 글에 들어가요)</span>
      <div class="qs">${t.questions.map(q => `<button class="q-btn" data-act="dQuestion" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>` : ''}
    <label class="lab">감상문<textarea class="field review-in" rows="7" maxlength="2000" data-in="d" data-k="review" placeholder="생각나는 대로 편하게 써요">${esc(r.review)}</textarea>
      <span class="count-line" data-count="review"></span></label>
    <label class="lab">책 속 한 문장 <span class="muted">(${t.id === 'sentence' ? '옮겨 적고 싶은 문장을 한두 문장만' : '쓰고 싶을 때만, 한두 문장만'})</span>
      <textarea class="field" rows="2" maxlength="150" data-in="d" data-k="quote">${esc(r.quote)}</textarea></label>
    <div class="two">
      <div class="lab">누가 볼 수 있나요?<div class="chips">
        <button class="chip-btn sm ${r.vis !== 'teacher' ? 'on' : ''}" data-act="dSet" data-k="vis" data-v="class" aria-pressed="${r.vis !== 'teacher'}">친구들과 함께 보기</button>
        <button class="chip-btn sm ${r.vis === 'teacher' ? 'on' : ''}" data-act="dSet" data-k="vis" data-v="teacher" aria-pressed="${r.vis === 'teacher'}">선생님만 보기</button></div></div>
      <label class="check"><input type="checkbox" ${r.spoiler ? 'checked' : ''} data-ch="d" data-k="spoiler"> 결말이 드러나는 글이에요</label>
    </div>
    <div class="row8 end"><button class="btn white" data-act="recBack">앞으로</button><button class="btn primary" data-act="recSave">저장</button></div>`;
}

// ───────── 저장 ─────────

ACT.recSave = async () => {
  const d = S.d, r = d.rec, me = S.me;
  const msg = checkInfo(r);
  if (msg) return toast(msg);
  if (d.saving) return;
  d.saving = true;
  const patch = {
    status: r.status, startedOn: r.startedOn || (r.status === 'reading' ? L.todayKey() : ''), finishedOn: r.status === 'done' ? r.finishedOn : '',
    rating: Number(r.rating) || 0, genre: r.genre || '', pages: Math.max(0, Math.min(5000, Number(r.pages) || 0)),
    recLevel: r.recLevel || '', recFor: (r.recFor || '').trim(), recText: (r.recText || '').trim(),
    tpl: r.tpl, review: (r.review || '').trim(), quote: (r.quote || '').trim(), spoiler: !!r.spoiler, vis: r.vis === 'teacher' ? 'teacher' : 'class'
  };
  if (r.viaRec) patch.viaRec = r.viaRec;
  if (r.onbookId) patch.onbookId = r.onbookId;
  const before = Q.classCount();
  try {
    const { rec, prev } = await D.saveRecord(me, d.book, patch);
    clearDraft(); S.d = null; closeModal();
    const was = L.recognized(prev), now = L.recognized(rec);
    if (!was && now) {
      confetti();
      const passed = L.goalsPassed(Q.cfg().goals, before, before + 1);
      if (passed.length) openModal({ type: 'celebrate', goal: passed[passed.length - 1], count: before + 1 });
      else toast('북스탠드에 올렸어요! 인정 도장을 받았어요');
    } else if (rec.stamp === 'revoked') toast('고쳐 썼어요. 선생님이 다시 볼 거예요');
    else if (rec.status === 'done' && !now) toast('저장했어요. 추천 한마디나 감상문을 채우면 도장을 받아요');
    else toast('저장했어요');
  } catch (e) { d.saving = false; fail(e); }
};

MODALS.celebrate = m => `<div class="sheet narrow center" role="dialog" aria-label="학급 목표 달성">
  <h2>우리 반 목표 달성!</h2>
  <p class="lead">함께 <b>${m.count}권</b>을 읽었어요</p>
  ${m.goal.reward ? `<p class="reward">${esc(m.goal.reward)}</p>` : ''}
  <button class="btn primary wide" data-act="closeModal">야호!</button></div>`;

MODALS.rec = () => {
  const d = S.d;
  if (!d) return '';
  const steps = [['find', '책 고르기'], ['info', '읽기 기록'], ['review', '감상문']];
  const cur = d.step === 'manual' ? 'find' : d.step;
  const body = d.step === 'find' ? findStep(d) : d.step === 'manual' ? manualStep(d) : d.step === 'info' ? infoStep(d) : reviewStep(d);
  setTimeout(updateCounts, 0);
  return `<div class="sheet wide" role="dialog" aria-label="책 기록하기">
    <header class="sheet-head"><h2>책 기록하기</h2>
      <ol class="steps">${steps.map(([id, name], i) => `<li class="${cur === id ? 'on' : ''}"><b>${i + 1}</b>${name}</li>`).join('')}</ol>
      <button class="btn white sm" data-act="recClose">닫기</button></header>
    ${body}
  </div>`;
};
