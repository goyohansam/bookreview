// 함께 보는 화면: 우리 반 책장, 친구 추천 책, 함께 읽는 감상문(칭찬 스티커와 댓글)
import { S, VIEWS, MODALS, ACT, IN, CH, esc, nl2br, icon, stars, fmtDay, render, renderModal, openModal, closeModal, go, toast } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, cover, stand } from './books.js';
import { STICKERS } from './seed.js';
import { topbar, credit, recLabel } from './student.js';

// ───────── 우리 반 책장 ─────────

function classBooks() {
  const map = new Map();
  Q.doneRecs().forEach(({ no, rec }) => {
    const e = map.get(rec.bookId) || { id: rec.bookId, readers: [], sum: 0, last: 0 };
    e.readers.push(no); e.sum += rec.rating || 0; e.last = Math.max(e.last, rec.doneAt || rec.updatedAt || 0);
    map.set(rec.bookId, e);
  });
  Q.books().filter(b => b.lib && !map.has(b.id)).forEach(b => map.set(b.id, { id: b.id, readers: [], sum: 0, last: 0 }));
  return [...map.values()].filter(e => Q.book(e.id)).map(e => ({ ...e, avg: e.readers.length ? e.sum / e.readers.length : 0 }));
}

VIEWS.classShelf = () => {
  let list = classBooks();
  const month = L.todayKey().slice(0, 7), cnt = {};
  Q.doneRecs().forEach(({ rec }) => { if ((rec.finishedOn || '').startsWith(month)) cnt[rec.bookId] = (cnt[rec.bookId] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  if (S.classGenre) list = list.filter(e => Q.genreOf(e.id) === S.classGenre);
  const sorts = { recent: (a, b) => b.last - a.last, many: (a, b) => b.readers.length - a.readers.length || b.last - a.last, rating: (a, b) => b.avg - a.avg || b.readers.length - a.readers.length };
  list.sort(sorts[S.classSort] || sorts.recent);
  const opt = (v, name, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(name)}</option>`;
  return `<main class="page">
    ${topbar('우리 반 책장', `<span class="pill blue">모두 <b>${list.length}권</b></span>`)}
    ${top && Q.book(top[0]) ? `<button class="card month-top" data-act="bookView" data-id="${top[0]}">${cover(Q.book(top[0]), 'sm')}
      <span class="grow"><span class="muted">이달에 우리 반이 가장 많이 읽은 책</span><b>${esc(meta(Q.book(top[0])).title)}</b></span><span class="pill green"><b>${top[1]}명</b>이 읽음</span></button>` : ''}
    <div class="filters">
      <label>정렬 <select class="field sel" data-ch="classSort">${opt('recent', '최근 순', S.classSort)}${opt('many', '많이 읽은 순', S.classSort)}${opt('rating', '별점 높은 순', S.classSort)}</select></label>
      <label>분야 <select class="field sel" data-ch="classGenre">${opt('', '모든 분야', S.classGenre)}${Q.cfg().genres.map(g => opt(g, g, S.classGenre)).join('')}</select></label>
    </div>
    <section class="card">${list.length ? `<div class="stands">${list.map(e => stand(Q.book(e.id), {
      act: 'bookView', data: `data-id="${e.id}"`,
      sub: e.readers.length ? `${stars(e.avg)}<span class="pill">${e.readers.length}명</span>` : '<span class="pill blue">학급 문고</span>'
    })).join('')}</div>` : '<p class="muted pad">아직 우리 반이 읽은 책이 없어요. 첫 책의 주인공이 되어 볼까요?</p>'}</section>
    ${credit()}
  </main>`;
};
CH.classSort = el => { S.classSort = el.value; render(true); };
CH.classGenre = el => { S.classGenre = el.value; render(true); };

ACT.bookView = el => openModal({ type: 'book', id: el.dataset.id });
MODALS.book = m => {
  const b = Q.book(m.id), mt = meta(b), me = S.me;
  const readers = Q.doneRecs().filter(x => x.rec.bookId === m.id);
  const avg = readers.length ? readers.reduce((s, x) => s + (x.rec.rating || 0), 0) / readers.length : 0;
  const pub = readers.filter(x => Q.isPublic(x.rec));
  const mine = me ? Q.rec(me, m.id) : null;
  return `<div class="sheet" role="dialog" aria-label="책 정보">
    <header class="sheet-head"><h2>${esc(mt.title)}</h2><button class="btn white sm" data-act="closeModal">닫기</button></header>
    <div class="rec-top">${stand(b, { big: true })}
      <div class="grow">
        <p class="muted">${esc([mt.author, mt.publisher].filter(Boolean).join(' · '))}</p>
        <p>${b.genre ? `<span class="pill blue">${esc(b.genre)}</span>` : ''} ${b.lib ? '<span class="pill lime">학급 문고</span>' : ''}</p>
        ${readers.length ? `<p>${stars(avg, 'lg')} <span class="muted">${readers.length}명이 읽음</span></p>
          <p class="chips">${readers.map(x => `<span class="pill white">${esc(Q.label(x.no))}</span>`).join('')}</p>` : '<p class="muted">아직 읽은 친구가 없어요.</p>'}
        ${mt.link ? `<p><a href="${esc(mt.link)}" target="_blank" rel="noopener">예스24에서 책 정보 보기</a></p>` : ''}
      </div>
    </div>
    ${pub.length ? `<h3>친구들의 감상문</h3>${pub.map(x => `<button class="news-row" data-act="feedOf" data-id="${m.id}" data-no="${x.no}">
      <b>${esc(Q.shortName(x.no))}</b><span class="ell">${x.rec.spoiler && x.no !== me ? '결말이 들어 있는 글이에요' : esc(x.rec.review.slice(0, 60))}</span></button>`).join('')}` : ''}
    ${me ? `<div class="row8 end">
      ${!mine ? `<button class="btn white" data-act="wantBook" data-id="${m.id}">${icon('heart')} 읽고 싶어요</button>` : ''}
      <button class="btn primary" data-act="recBook" data-id="${m.id}">${icon('pencil')} ${mine ? '내 기록 고치기' : '이 책 기록하기'}</button></div>` : ''}
  </div>`;
};
ACT.feedOf = el => { S.feed = { book: el.dataset.id, who: el.dataset.no, tpl: '' }; go('feed'); };
ACT.wantBook = async el => {
  const b = Q.book(el.dataset.id);
  if (!b || Q.rec(S.me, b.id)) return;
  const patch = { status: 'want' };
  if (el.dataset.via) patch.viaRec = Number(el.dataset.via);
  await D.saveRecord(S.me, b, patch);
  toast('읽고 싶은 책에 담았어요');
  renderModal(true); render(true);
};

// ───────── 친구 추천 책 ─────────

VIEWS.recs = () => {
  const me = S.me;
  const list = Q.doneRecs().filter(x => x.rec.recLevel === 'must' && x.rec.recText && Q.book(x.rec.bookId))
    .sort((a, b) => (b.rec.doneAt || 0) - (a.rec.doneAt || 0));
  return `<main class="page">
    ${topbar('친구 추천 책', `<span class="pill yellow">꼭 읽어 봐 <b>${list.length}권</b></span>`)}
    ${list.length ? `<div class="rec-cards">${list.map(({ no, rec: r }) => {
      const b = Q.book(r.bookId), mine = Q.rec(me, b.id), own = no === me;
      return `<article class="card rec-card">
        <button class="plain" data-act="bookView" data-id="${b.id}" aria-label="책 정보 보기">${stand(b)}</button>
        <div class="grow col">
          <h2>${esc(meta(b).title)}</h2>
          <p><b>${esc(Q.label(no))}</b>의 추천 ${stars(r.rating)}</p>
          ${r.recFor ? `<p class="for">이런 친구에게: <b>${esc(r.recFor)}</b></p>` : ''}
          <p class="say">${esc(r.recText)}</p>
          <span class="grow"></span>
          ${own ? '<span class="pill white">내가 추천한 책</span>'
            : mine ? `<span class="pill green">${mine.status === 'done' ? '이미 읽었어요' : '내 책장에 있어요'}</span>`
            : `<button class="btn yellow" data-act="wantBook" data-id="${b.id}" data-via="${no}">${icon('heart')} 읽고 싶어요</button>`}
        </div></article>`;
    }).join('')}</div>` : `<section class="card"><p class="muted pad">아직 추천된 책이 없어요. 책을 기록할 때 '꼭 읽어 봐'를 고르고 추천 한마디를 쓰면 여기에 나와요.</p></section>`}
    ${credit()}
  </main>`;
};

// ───────── 함께 읽는 감상문 ─────────

const fkey = (no, id) => `${no}/${id}`;
const reacted = (no, id) => Q.cheersOf(no, id).length + Q.commentsOf(no, id).length;

export function reviewCard(no, r, viewer) {
  const b = Q.book(r.bookId), mt = meta(b), key = fkey(no, r.bookId), own = no === viewer;
  const t = L.tplOf(Q.cfg(), r.tpl), cheers = Q.cheersOf(no, r.bookId), comments = Q.commentsOf(no, r.bookId);
  const my = cheers.find(c => c.from === viewer);
  const hidden = r.spoiler && !own && viewer !== 'T' && !S.open[key];
  return `<article class="card fd">
    <header class="fd-head"><button class="plain" data-act="bookView" data-id="${r.bookId}" aria-label="책 정보 보기">${cover(b, 'sm')}</button>
      <div class="grow"><h2>${esc(mt.title)}</h2>
        <p class="muted"><b>${esc(Q.label(no))}</b> · ${esc(t ? t.name : '감상문')} · ${fmtDay(r.finishedOn)} ${stars(r.rating)}</p></div>
      ${r.spoiler ? '<span class="pill warn">결말 포함</span>' : ''}${r.vis === 'teacher' ? '<span class="pill">선생님만 보기</span>' : ''}</header>
    ${hidden ? `<button class="reveal" data-act="reveal" data-key="${key}">결말이 들어 있는 글이에요. 눌러서 펼치기</button>`
      : `<div class="review-text">${nl2br(r.review)}</div>${r.quote ? `<blockquote class="quote-in">${nl2br(r.quote)}</blockquote>` : ''}`}
    <div class="stickers" role="group" aria-label="칭찬 스티커">${STICKERS.map((name, i) => {
      const n = cheers.filter(c => c.s === i).length, on = my && my.s === i;
      return `<button class="stk s${i} ${on ? 'on' : ''}" data-act="cheer" data-no="${no}" data-id="${r.bookId}" data-s="${i}" aria-pressed="${!!on}" ${own || viewer === 'T' ? 'disabled' : ''}>${esc(name)}${n ? ` <b>${n}</b>` : ''}</button>`;
    }).join('')}</div>
    <div class="cms">${comments.map(c => `<p class="cm"><b>${esc(Q.shortName(c.from))}</b><span class="grow">${esc(c.text)}</span>
      ${viewer === 'T' ? '' : c.from === viewer ? `<button class="linklike sm" data-act="cmDelete" data-no="${no}" data-cid="${c.id}">지우기</button>`
        : `<button class="linklike sm" data-act="cmReport" data-no="${no}" data-cid="${c.id}">선생님께 알리기</button>`}</p>`).join('')}
      ${viewer === 'T' ? '' : `<button class="btn white sm" data-act="cmOpen" data-no="${no}" data-id="${r.bookId}">${icon('bubble', 20)} 댓글 쓰기</button>`}</div>
  </article>`;
}

VIEWS.feed = () => {
  const me = S.me, f = S.feed;
  const all = Q.doneRecs().filter(x => Q.isPublic(x.rec) && Q.book(x.rec.bookId));
  let list = all;
  if (f.book) list = list.filter(x => x.rec.bookId === f.book);
  if (f.who) list = list.filter(x => String(x.no) === String(f.who));
  if (f.tpl) list = list.filter(x => x.rec.tpl === f.tpl);
  // 아직 칭찬이나 댓글이 없는 글을 먼저, 그다음 최근 순
  list = list.slice().sort((a, b) => (reacted(a.no, a.rec.bookId) ? 1 : 0) - (reacted(b.no, b.rec.bookId) ? 1 : 0) || (b.rec.doneAt || 0) - (a.rec.doneAt || 0));
  const opt = (v, name, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(name)}</option>`;
  const bookIds = [...new Set(all.map(x => x.rec.bookId))], whos = [...new Set(all.map(x => x.no))].sort((a, b) => a - b);
  return `<main class="page narrow-page">
    ${topbar('함께 읽는 감상문', `<span class="pill purple">감상문 <b>${all.length}편</b></span>`)}
    <div class="filters">
      <label>책 <select class="field sel" data-ch="feedF" data-k="book">${opt('', '모든 책', f.book)}${bookIds.map(id => opt(id, meta(Q.book(id)).title, f.book)).join('')}</select></label>
      <label>친구 <select class="field sel" data-ch="feedF" data-k="who">${opt('', '모든 친구', f.who)}${whos.map(n => opt(n, Q.label(n), f.who)).join('')}</select></label>
      <label>양식 <select class="field sel" data-ch="feedF" data-k="tpl">${opt('', '모든 양식', f.tpl)}${Q.cfg().templates.map(t => opt(t.id, t.name, f.tpl)).join('')}</select></label>
    </div>
    ${list.length ? list.map(x => reviewCard(x.no, x.rec, me)).join('')
      : `<section class="card"><p class="muted pad">${all.length ? '고른 조건에 맞는 감상문이 없어요.' : '아직 함께 보는 감상문이 없어요. 첫 감상문을 써 볼까요?'}</p></section>`}
    ${credit()}
  </main>`;
};
CH.feedF = el => { S.feed[el.dataset.k] = el.value; render(true); };
ACT.reveal = el => { S.open[el.dataset.key] = true; render(true); };

ACT.cheer = async el => {
  const owner = Number(el.dataset.no), id = el.dataset.id, s = Number(el.dataset.s);
  if (owner === S.me) return;
  const my = Q.cheersOf(owner, id).find(c => c.from === S.me);
  await D.setCheer(owner, id, S.me, my && my.s === s ? null : s);
};

// ───────── 댓글 ─────────

const etqKey = () => `forest_etq_${S.me}`;
const etqDone = () => localStorage.getItem(etqKey()) === L.todayKey();

ACT.cmOpen = el => openModal({ type: 'comment', owner: Number(el.dataset.no), id: el.dataset.id, text: '', warn: '' });
ACT.etqAgree = () => { localStorage.setItem(etqKey(), L.todayKey()); renderModal(true); };
IN.cm = el => { if (S.modal) S.modal.text = el.value; };
ACT.cmStarter = el => {
  const m = S.modal; m.text = (m.text ? m.text + ' ' : '') + el.dataset.t; m.keep = true;
  renderModal(true);
  const ta = document.querySelector('#cm-in');
  if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
};

MODALS.comment = m => {
  const cfg = Q.cfg(), r = Q.rec(m.owner, m.id);
  if (!etqDone()) return `<div class="sheet narrow" role="dialog" aria-label="댓글 예절 약속">
    <h2>댓글을 쓰기 전에</h2>
    <p class="muted">오늘의 첫 댓글이에요. 세 가지 약속을 읽어 볼까요?</p>
    <ol class="etq">${cfg.etiquette.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    <div class="row8"><button class="btn white" data-act="closeModal">다음에 쓸게요</button><button class="btn primary" data-act="etqAgree">지킬게요</button></div>
  </div>`;
  return `<div class="sheet" role="dialog" aria-label="댓글 쓰기">
    <header class="sheet-head"><h2>${esc(Q.shortName(m.owner))}에게 댓글 쓰기</h2><button class="btn white sm" data-act="closeModal">닫기</button></header>
    <p class="muted">「${esc(meta(Q.book(m.id)).title)}」${r ? '' : ' (지워진 글)'}</p>
    <p class="etq-line">${icon('check', 18)} ${cfg.etiquette.map(esc).join(' · ')}</p>
    <div class="chips">${cfg.starters.map(t => `<button class="chip-btn sm" data-act="cmStarter" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <textarea id="cm-in" class="field" rows="3" maxlength="150" data-in="cm" placeholder="친구의 글에서 좋았던 점을 말해 줘요">${esc(m.text)}</textarea>
    ${m.warn ? `<p class="note warn">${esc(m.warn)}</p>` : ''}
    <div class="row8 end"><button class="btn primary" data-act="cmSend">올리기</button></div>
  </div>`;
};

ACT.cmSend = async () => {
  const m = S.modal, text = (m.text || '').trim();
  if (L.cc(text) < 2) return toast('조금 더 써 볼까요?');
  if (m.busy) return;
  if (L.findBanned(text, Q.cfg().banned)) {
    // 올리지 않고 멈춘다. 선생님 화면에는 표시된다.
    if (m.blockedText !== text) { m.blockedText = text; D.addComment(m.owner, m.id, S.me, text, true).catch(() => {}); }
    m.warn = '다시 한번 읽어 볼까요? 친구가 속상할 수 있는 말이 들어 있어요.';
    return renderModal(true);
  }
  m.busy = true;
  await D.addComment(m.owner, m.id, S.me, text);
  closeModal(); toast('댓글을 올렸어요');
};
ACT.cmDelete = async el => {
  await D.patchComment(Number(el.dataset.no), el.dataset.cid, c => { if (c.from === S.me) c.deleted = true; });
  toast('댓글을 지웠어요');
};
ACT.cmReport = async el => {
  const key = 'forest_reported', id = el.dataset.cid;
  let done = [];
  try { done = JSON.parse(localStorage.getItem(key)) || []; } catch { done = []; }
  if (!done.includes(id)) {
    await D.patchComment(Number(el.dataset.no), id, c => { c.reports = (c.reports || 0) + 1; });
    localStorage.setItem(key, JSON.stringify([...done, id].slice(-200)));
  }
  toast('선생님께 알렸어요. 누가 알렸는지는 보이지 않아요');
};
