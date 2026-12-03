// 학생 화면: 로그인, 홈, 내 책장, 내 기록 보기
import { S, VIEWS, MODALS, ACT, esc, nl2br, icon, stars, fmtDay, fmtNum, render, renderModal, openModal, closeModal, go, toast } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, cover, stand } from './books.js';
import { STICKERS, REC_LEVELS } from './seed.js';

export const logo = (size = 52) =>
  `<span class="logo" style="width:${size}px;height:${size}px">${icon('tree', Math.round(size * 0.7))}</span>`;
const teacherLink = () => `<a href="#teacher" data-act="teacherGate">선생님 화면</a>`;
export const demoBar = () => S.demo
  ? `<div class="demo-bar">연습 모드예요. 여기서 한 것은 이 기기에만 남고 실제 기록에는 들어가지 않아요.</div>` : '';
export const credit = (extra = '') => `<footer class="foot"><span>도서 정보 제공: 예스24</span>${extra}</footer>`;
export const topbar = (title, right = '') => `<header class="top">
  <button class="btn white sm" data-act="nav" data-v="home">${icon('back', 20)} 홈으로</button>
  <h1>${esc(title)}</h1><span class="grow"></span>${right}</header>`;
export const recLabel = lv => (REC_LEVELS.find(x => x[0] === lv) || [, ''])[1];

// ───────── 로그인 ─────────

export function loadSession() {
  const n = Number(localStorage.getItem('forest_me'));
  const s = Q.student(n);
  S.me = s && !s.excluded ? n : null;
}

VIEWS.login = () => {
  const list = Q.activeStudents();
  const group = arr => arr.length ? `<div class="num-grid">${arr.map(s =>
    `<button class="num" data-act="pickNo" data-no="${s.no}"><b>${s.no}</b>${s.name ? `<span>${esc(s.name)}</span>` : ''}</button>`
  ).join('')}</div>` : '';
  return `<main class="login">
    ${demoBar()}
    <div class="brand big">${logo(72)}<h1>${esc(Q.cfg().appName)}</h1></div>
    <p class="lead">내 번호를 눌러요</p>
    ${group(list.filter(s => s.no < 30))}
    ${group(list.filter(s => s.no >= 30))}
    <footer class="foot center">${teacherLink()}</footer>
  </main>`;
};

ACT.pickNo = el => { S.pin = ''; openModal({ type: 'pin', no: Number(el.dataset.no), sticky: true }); };

MODALS.pin = m => {
  const wait = Math.ceil((S.pinLockUntil - Date.now()) / 1000);
  const key = k => `<button class="key" data-act="pinKey" data-k="${k}">${k}</button>`;
  return `<div class="sheet narrow" role="dialog" aria-label="핀번호 입력">
    <h2>${esc(Q.label(m.no))}</h2>
    <p class="muted">${wait > 0 ? `${wait}초 뒤에 다시 눌러 볼까요?` : esc(m.msg || '핀번호 4자리를 눌러요')}</p>
    <div class="pin-dots" aria-label="입력한 자리 수 ${S.pin.length}">${[0, 1, 2, 3].map(i => `<i class="${i < S.pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="keypad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
      <button class="key ghost" data-act="closeModal">취소</button>
      ${key(0)}
      <button class="key ghost" data-act="pinDel" aria-label="한 글자 지우기">${icon('back')}</button>
    </div>
  </div>`;
};

ACT.pinDel = () => { S.pin = S.pin.slice(0, -1); renderModal(); };
ACT.pinKey = el => {
  const m = S.modal;
  if (!m || m.type !== 'pin' || Date.now() < S.pinLockUntil) return;
  S.pin += el.dataset.k;
  if (S.pin.length < 4) return renderModal();
  const s = Q.student(m.no);
  if (s && String(s.pin) === S.pin) {
    S.pin = ''; S.pinFails = 0; S.me = m.no;
    localStorage.setItem('forest_me', String(m.no));
    return go('home');
  }
  S.pin = ''; S.pinFails++; m.msg = '다시 눌러 볼까요?';
  if (S.pinFails >= 5) {
    S.pinFails = 0; S.pinLockUntil = Date.now() + 30000;
    const iv = setInterval(() => {
      if (!S.modal || S.modal.type !== 'pin') return clearInterval(iv);
      if (Date.now() >= S.pinLockUntil) { clearInterval(iv); S.modal.msg = ''; }
      renderModal();
    }, 1000);
  }
  renderModal();
};

ACT.logout = () => {
  localStorage.removeItem('forest_me');
  S.me = null;
  go('login');
};
ACT.nav = el => go(el.dataset.v);

// ───────── 홈 ─────────

const newsLine = n => {
  const t = `「${esc(meta(Q.book(n.bookId)).title)}」`, who = esc(Q.shortName(n.from));
  if (n.type === 'cheer') return `<span class="chip s${n.s}">${esc(STICKERS[n.s] || '칭찬')}</span><span class="ell">${who} · ${t}</span>`;
  if (n.type === 'comment') return `<span class="chip s2">댓글</span><span class="ell">${who}: ${esc(n.text)}</span>`;
  if (n.type === 'via') return `<span class="chip s0">추천 성공</span><span class="ell">${who}, 내 추천으로 ${t} 읽음</span>`;
  if (n.type === 'revoke') return `<span class="chip warn">다시 쓰기</span><span class="ell">${t} ${esc(n.text || '')}</span>`;
  if (n.type === 'stamp') return `<span class="chip s3">도장</span><span class="ell">선생님이 ${t}에 도장을 찍었어요</span>`;
  return `<span class="chip s3">선생님</span><span class="ell">${esc(n.text || '')}</span>`;
};

export function goalCard() {
  const g = L.goalState(Q.cfg().goals, Q.classCount());
  if (g.none) return `<section class="card goal"><h2>우리 반 목표</h2><p>선생님이 목표를 정하면 여기에 보여요.</p></section>`;
  if (g.allDone) return `<section class="card goal"><h2>우리 반 목표 · 모두 달성</h2>
    <div class="bar" role="img" aria-label="모든 단계 달성"><i style="width:100%"></i></div>
    <p>우리 반이 함께 <b>${g.count}권</b>을 읽었어요. 정말 대단해요!</p></section>`;
  return `<section class="card goal">
    <div class="row between"><h2>우리 반 목표 · ${g.idx + 1}단계</h2><span class="big-n"><b>${g.count}권</b> / ${g.target}권</span></div>
    <div class="bar" role="img" aria-label="${g.target}권 가운데 ${g.count}권 달성"><i style="width:${g.pct}%"></i></div>
    <p>${g.remain}권 더 읽으면: <b>${esc(g.reward || '선생님이 준비한 선물')}</b></p>
  </section>`;
}

VIEWS.home = () => {
  const me = S.me, mine = Q.recs(me);
  const reading = mine.filter(r => r.status === 'reading').sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const nw = Q.news(me);
  const tile = (v, cls, ic, name) => `<button class="tile ${cls}" data-act="nav" data-v="${v}">${icon(ic, 48)}<span>${name}</span></button>`;
  const rb = reading ? Q.book(reading.bookId) : null;
  return `<main class="home">
    ${demoBar()}
    <header class="top">
      <div class="brand">${logo(46)}<h1>${esc(Q.cfg().appName)}</h1></div>
      <span class="grow"></span>
      <span class="hello"><b>${esc(Q.label(me))}</b>, 오늘은 어떤 책을 읽었나요?</span>
      <button class="btn white sm" data-act="logout">다른 친구로 바꾸기</button>
    </header>
    <div class="home-mid">
      <div class="col">
        <button class="cta" data-act="recNew">${icon('plus', 44)}<span>책 기록하기</span></button>
        ${reading ? `<section class="card reading">
          ${stand(rb, { act: 'recEdit', data: `data-id="${rb.id}"` })}
          <div class="grow"><p class="muted">지금 읽는 책</p><h2>${esc(meta(rb).title)}</h2>
            <p class="muted">${reading.startedOn ? fmtDay(reading.startedOn) + '부터' : ''}${reading.pages ? ` · ${reading.pages}쪽` : ''}</p></div>
          <button class="btn green" data-act="recFinish" data-id="${rb.id}">다 읽었어요</button>
        </section>` : `<section class="card reading empty-card"><p>지금 읽는 책이 없어요. 읽기 시작한 책을 기록해 볼까요?</p></section>`}
      </div>
      <div class="col side">
        ${goalCard()}
        <section class="card news">
          <div class="row between"><h2>새 소식${nw.length ? ` <span class="count">${nw.length}</span>` : ''}</h2>
            ${nw.length ? `<button class="linklike" data-act="seenAll">모두 확인</button>` : ''}</div>
          ${nw.length ? nw.slice(0, 3).map(n => `<button class="news-row" data-act="myRec" data-id="${n.bookId}">${newsLine(n)}</button>`).join('')
            : `<p class="muted">아직 새 소식이 없어요. 친구 감상문에 칭찬을 남겨 볼까요?</p>`}
        </section>
      </div>
    </div>
    <nav class="tiles" aria-label="메뉴">
      ${tile('shelf', 'green', 'shelf', '내 책장')}
      ${tile('classShelf', 'blue', 'grid', '우리 반 책장')}
      ${tile('recs', 'yellow', 'heart', '친구 추천 책')}
      ${tile('feed', 'purple', 'bubble', '함께 읽는 감상문')}
      ${tile('onbook', 'lime', 'book', '온책읽기')}
    </nav>
    ${credit(`${Q.bingoMonth() ? `<button class="linklike" data-act="nav" data-v="bingo">이달의 도전</button>` : ''}${teacherLink()}`)}
  </main>`;
};

ACT.seenAll = async () => { await D.markSeen(S.me); toast('새 소식을 모두 확인했어요'); };

// ───────── 내 책장 ─────────

const recState = r => {
  if (r.status !== 'done') return '';
  if (r.stamp === 'revoked') return r.resubmitted ? '<span class="pill wait">선생님 확인 중</span>' : '<span class="pill warn">다시 써 볼까요?</span>';
  return L.recognized(r) ? '' : '<span class="pill">도장 전</span>';
};
const doneSub = r => `${stars(r.rating)}${recState(r)}`;
const DECOR = [[5, 'pot', '화분'], [10, 'lamp', '스탠드'], [20, 'cat', '고양이']];

VIEWS.shelf = () => {
  const me = S.me, st = Q.stats(me), mine = Q.recs(me);
  const by = s => mine.filter(r => s.includes(r.status));
  const done = by(['done']).sort((a, b) => (b.finishedOn || '').localeCompare(a.finishedOn || '') || b.updatedAt - a.updatedAt);
  const reading = by(['reading', 'paused']), want = by(['want']), quotes = Q.quotesOf(me), bd = Q.badges(me);
  const tab = (id, name, n) => `<button class="tab ${S.shelfTab === id ? 'on' : ''}" data-act="shelfTab" data-t="${id}" aria-pressed="${S.shelfTab === id}">${name} ${n}</button>`;
  const grid = (list, fn) => list.length ? `<div class="stands">${list.map(fn).join('')}</div>` : '';
  let body = '';
  if (S.shelfTab === 'done') {
    const [first, ...rest] = done;
    body = first ? `<div class="shelf-main">
      <section class="featured">
        <p class="feat-h">가장 최근에 읽은 책</p>
        ${stand(Q.book(first.bookId), { act: 'myRec', data: `data-id="${first.bookId}"`, big: true, tag: first.onbookId ? '온책' : '' })}
        ${stars(first.rating, 'lg')}
        <p>${fmtDay(first.finishedOn)}에 다 읽음</p>
        <div class="row center">${L.recognized(first) ? '<span class="stamp">인정</span>' : `<button class="plain" data-act="myRec" data-id="${first.bookId}">${recState(first)}</button>`}
          <span class="pill white">받은 칭찬 <b>${Q.cheersOf(me, first.bookId).length}개</b></span></div>
        <div class="decor">${DECOR.filter(d => st.count >= d[0]).map(d => `<span title="${d[0]}권 달성">${icon(d[1], 30)}${d[2]}</span>`).join('')}</div>
      </section>
      <section class="card grow">${rest.length ? grid(rest, r => stand(Q.book(r.bookId), { act: 'myRec', data: `data-id="${r.bookId}"`, sub: doneSub(r), tag: r.onbookId ? '온책' : '' }))
        : '<p class="muted pad">두 번째 책을 읽으면 여기에 놓여요.</p>'}</section>
    </div>` : `<section class="card empty-card"><p>아직 다 읽은 책이 없어요. 첫 책을 기록해 볼까요?</p>
      <button class="btn primary" data-act="recNew">${icon('plus')} 책 기록하기</button></section>`;
  } else if (S.shelfTab === 'reading') {
    body = `<section class="card">${grid(reading, r => stand(Q.book(r.bookId), { act: 'recEdit', data: `data-id="${r.bookId}"`, sub: r.status === 'paused' ? '<span class="pill">잠시 덮어둠</span>' : '<span class="pill s1">읽는 중</span>' }))
      || '<p class="muted pad">읽는 중인 책이 없어요.</p>'}</section>`;
  } else if (S.shelfTab === 'want') {
    body = `<section class="card">${grid(want, r => stand(Q.book(r.bookId), { act: 'recEdit', data: `data-id="${r.bookId}"`, sub: r.viaRec ? `<span class="pill s0">${esc(Q.shortName(r.viaRec))} 추천</span>` : '' }))
      || '<p class="muted pad">읽고 싶은 책이 없어요. 친구 추천 책에서 담아 볼까요?</p>'}</section>`;
  } else if (S.shelfTab === 'quotes') {
    body = quotes.length ? `<div class="quotes">${quotes.map(r => `<blockquote class="card quote"><p>${nl2br(r.quote)}</p><footer>「${esc(meta(Q.book(r.bookId)).title)}」</footer></blockquote>`).join('')}</div>`
      : `<section class="card"><p class="muted pad">감상문을 쓸 때 '책 속 한 문장'을 적으면 여기에 모여요.</p></section>`;
  } else {
    body = `<div class="badges">${bd.map(b => `<div class="badge ${b.got ? 'got' : ''}">${icon(b.got ? 'star' : 'lock', 34)}<b>${b.name}</b><span>${b.desc}</span></div>`).join('')}</div>`;
  }
  return `<main class="page">
    ${topbar(`${Q.shortName(me)}의 책장`, `<span class="pill green">올해 <b>${st.count}권</b></span><span class="pill blue"><b>${fmtNum(st.pages)}쪽</b></span><span class="pill purple">분야 <b>${st.genres}가지</b></span>`)}
    <div class="tabs">${tab('done', '읽은 책', done.length)}${tab('reading', '읽는 중', reading.length)}${tab('want', '읽고 싶은 책', want.length)}${tab('quotes', '문장 수집함', quotes.length)}${tab('badges', '배지', bd.filter(b => b.got).length)}</div>
    ${body}
    ${credit('<span>표지를 누르면 내 기록과 받은 칭찬이 열려요</span>')}
  </main>`;
};
ACT.shelfTab = el => { S.shelfTab = el.dataset.t; render(true); };

// ───────── 내 기록 보기 ─────────

ACT.myRec = el => {
  const r = Q.rec(S.me, el.dataset.id);
  if (r) openModal({ type: 'myRec', id: el.dataset.id });
};

export function recBody(r, cfg) {
  const t = L.tplOf(cfg, r.tpl);
  return `${r.recLevel || r.recText ? `<p class="rec-line">${r.recLevel ? `<span class="chip s0">${esc(recLabel(r.recLevel))}</span> ` : '<span class="chip s1">추천 한마디</span> '}${r.recFor ? `<b>${esc(r.recFor)}</b>에게 추천 · ` : ''}${esc(r.recText || '')}</p>` : ''}
    ${r.review ? `<h3>${esc(t ? t.name : '감상문')}</h3><div class="review-text">${nl2br(r.review)}</div>` : ''}
    ${r.quote ? `<blockquote class="quote-in">${nl2br(r.quote)}</blockquote>` : ''}`;
}

MODALS.myRec = m => {
  const me = S.me, r = Q.rec(me, m.id), b = Q.book(m.id);
  if (!r) return `<div class="sheet narrow"><p>지워진 기록이에요.</p><button class="btn white" data-act="closeModal">닫기</button></div>`;
  const mt = meta(b), cheers = Q.cheersOf(me, m.id), comments = Q.commentsOf(me, m.id);
  const statusName = { want: '읽고 싶은 책', reading: '읽는 중', paused: '잠시 덮어둠', done: '다 읽음' }[r.status];
  const counts = STICKERS.map((name, i) => [name, cheers.filter(c => c.s === i).length]).filter(x => x[1]);
  return `<div class="sheet" role="dialog" aria-label="내 기록">
    <header class="sheet-head"><h2>${esc(mt.title)}</h2><button class="btn white sm" data-act="closeModal">닫기</button></header>
    <div class="rec-top">
      ${stand(b)}
      <div class="grow">
        <p class="muted">${esc([mt.author, mt.publisher].filter(Boolean).join(' · '))}</p>
        <p><span class="pill blue">${statusName}</span> ${r.finishedOn ? `${fmtDay(r.finishedOn)}에 다 읽음` : ''} ${r.pages ? `· ${r.pages}쪽` : ''}</p>
        ${r.status === 'done' ? `<p>${stars(r.rating, 'lg')} ${L.recognized(r) ? '<span class="stamp sm">인정</span>' : recState(r)}</p>` : ''}
        ${r.stamp === 'revoked' ? `<p class="note warn"><b>선생님:</b> ${esc(r.revokeReason || '조금 더 써 볼까요?')}${r.resubmitted ? ' (고쳐 썼어요. 선생님이 다시 볼 거예요)' : ''}</p>` : ''}
        ${r.tNote ? `<p class="note"><b>선생님 한마디:</b> ${esc(r.tNote)}</p>` : ''}
        ${mt.link ? `<p><a href="${esc(mt.link)}" target="_blank" rel="noopener">예스24에서 책 정보 보기</a></p>` : ''}
      </div>
    </div>
    ${recBody(r, Q.cfg())}
    ${r.status === 'done' && r.review ? `<h3>받은 칭찬과 댓글</h3>
      ${counts.length ? `<p class="chips">${counts.map(([n, c]) => `<span class="pill white">${esc(n)} <b>${c}</b></span>`).join('')}</p>` : ''}
      ${comments.map(c => `<p class="cm"><b>${esc(Q.shortName(c.from))}</b> ${esc(c.text)}</p>`).join('')}
      ${!counts.length && !comments.length ? `<p class="muted">${r.vis === 'teacher' ? '선생님만 보는 글이에요.' : '아직 없어요.'}</p>` : ''}` : ''}
    <div class="row8 end">
      ${r.status !== 'done' ? `<button class="btn white" data-act="recDelete" data-id="${m.id}">책장에서 빼기</button>` : ''}
      <button class="btn primary" data-act="recEdit" data-id="${m.id}">${icon('pencil')} ${r.status === 'done' ? '고쳐 쓰기' : '이어서 기록하기'}</button>
    </div>
  </div>`;
};

ACT.recDelete = async el => {
  await D.removeRecord(S.me, el.dataset.id);
  closeModal(); toast('책장에서 뺐어요');
};
