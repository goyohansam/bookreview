// 교사 화면: 온책읽기 관리, 설정, 책 고르기, 내보내기
import { S, MODALS, ACT, IN, CH, esc, nl2br, icon, fmtDay, render, renderModal, openModal, closeModal, toast, downloadCsv } from './ui.js';
import * as D from './data.js';
import * as L from './logic.js';
import * as Q from './sel.js';
import { meta, cover, stand, search, toBook, proxyReady, ping } from './books.js';
import { TABS, yearSummary } from './teacher.js';
import { sessionCount } from './extra.js';
import { seedConfig } from './seed.js';

// 점으로 이은 길(예: 'goals.0.target')을 따라가 값을 넣는다.
const setPath = (obj, path, value) => {
  const ks = path.split('.');
  let o = obj;
  ks.slice(0, -1).forEach(k => { o = o[/^\d+$/.test(k) ? Number(k) : k]; });
  o[ks[ks.length - 1]] = value;
};
const conv = el => {
  const t = el.dataset.type;
  if (el.type === 'checkbox') return el.checked;
  if (t === 'n') return Math.max(0, Number(el.value) || 0);
  if (t === 'lines') return el.value.split('\n').map(s => s.trim()).filter(Boolean);
  if (t === 'words') return el.value.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
  return el.value.trim();
};
CH.cfg = el => D.updateCfg(c => setPath(c, el.dataset.p, conv(el)));
CH.ob = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o) setPath(o, el.dataset.p, conv(el)); });

// ───────── 책 고르기(온책읽기, 학급 문고) ─────────

ACT.pickOpen = el => openModal({ type: 'pick', purpose: el.dataset.purpose, q: '', results: null, title: '', author: '' });
IN.pick = el => { if (S.modal) S.modal[el.dataset.k] = el.value; };
ACT.pickSearch = async () => {
  const m = S.modal, q = (m.q || '').trim();
  if (q.length < 2) return toast('두 글자 이상 입력해 주세요');
  m.local = Q.books().filter(b => L.norm(meta(b).title + meta(b).author).includes(L.norm(q))).slice(0, 6);
  m.error = '';
  if (proxyReady()) {
    m.busy = true; renderModal(true);
    try { m.results = await search(q); } catch (e) { console.warn(e); m.results = []; m.error = '책 검색에 실패했어요. 설정 → 책 검색에서 연결을 확인해 주세요.'; }
    m.busy = false;
  } else m.results = [];
  if (S.modal === m) renderModal(true);
};
async function picked(book) {
  const m = S.modal;
  if (m.purpose === 'lib') {
    await D.addBook({ ...book, lib: true }, 0);
    toast('학급 문고에 넣었어요');
  } else {
    const b = await D.addBook(book, 0);
    await D.updateOnbooks(list => {
      list.forEach(o => { if (o.status === 'active') o.status = 'done'; });
      list.push({ id: D.newId('o'), year: Q.cfg().year, bookId: b.id, from: L.todayKey(), to: '', status: 'active', finalOpen: false,
        sessions: [{ range: '', q1: '', q2: '', open: false }], createdAt: Date.now() });
    });
    toast('온책읽기를 열었어요. 회차와 질문을 정해 주세요');
  }
  closeModal();
}
ACT.pickLocal = el => { const b = Q.book(el.dataset.id); if (b) picked(b); };
ACT.pickItem = el => { const it = S.modal.results[Number(el.dataset.i)]; picked(Q.books().find(b => b.itemId && Number(b.itemId) === Number(it.itemId)) || toBook(it)); };
ACT.pickManual = () => {
  const m = S.modal, title = (m.title || '').trim();
  if (!title) return toast('책 제목을 입력해 주세요');
  picked({ id: D.newId('m'), manual: true, title, author: (m.author || '').trim() });
};
MODALS.pick = m => {
  const row = (b, act, data) => `<button class="pick" data-act="${act}" ${data}>${cover(b, 'sm')}
    <span class="grow"><b>${esc(meta(b).title)}</b><span class="muted">${esc([meta(b).author, meta(b).publisher].filter(Boolean).join(' · '))}</span></span></button>`;
  return `<div class="sheet" role="dialog" aria-label="책 고르기">
    <header class="sheet-head"><h2>${m.purpose === 'lib' ? '학급 문고에 책 넣기' : '온책읽기 책 고르기'}</h2><button class="btn white sm" data-act="closeModal">닫기</button></header>
    <div class="row8"><input class="field grow" placeholder="책 제목이나 지은이" value="${esc(m.q)}" data-in="pick" data-k="q" data-enter="pickSearch" aria-label="책 제목이나 지은이">
      <button class="btn primary fit" data-act="pickSearch">${icon('search')} 찾기</button></div>
    ${!proxyReady() ? '<p class="muted">책 검색 중계 서버 주소가 아직 없어요. 아래에서 직접 입력할 수 있어요.</p>' : ''}
    ${m.busy ? '<p class="muted">찾는 중이에요…</p>' : ''}${m.error ? `<p class="note warn">${esc(m.error)}</p>` : ''}
    ${m.local && m.local.length ? `<h3>이미 학급 책장에 있는 책</h3><div class="picks">${m.local.map(b => row(b, 'pickLocal', `data-id="${b.id}"`)).join('')}</div>` : ''}
    ${m.results && m.results.length ? `<h3>찾은 책 ${m.results.length}권</h3><div class="picks">${m.results.map((it, i) => row({ id: 'y' + it.itemId, itemId: it.itemId, title: it.title, author: it.author, publisher: it.publisher, cover: it.cover }, 'pickItem', `data-i="${i}"`)).join('')}</div>` : ''}
    <h3>직접 입력</h3>
    <div class="two"><label class="lab">책 제목<input class="field" value="${esc(m.title)}" data-in="pick" data-k="title" maxlength="60"></label>
      <label class="lab">지은이<input class="field" value="${esc(m.author)}" data-in="pick" data-k="author" maxlength="40"></label></div>
    <div class="row8 end"><button class="btn white" data-act="pickManual">이 제목으로 넣기</button></div>
  </div>`;
};

// ───────── 온책읽기 관리 ─────────

ACT.obSessAdd = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o) o.sessions.push({ range: '', q1: '', q2: '', open: false }); });
ACT.obSessDel = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o && o.sessions.length > 1) o.sessions.pop(); });
ACT.obToggle = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o) { const s = o.sessions[Number(el.dataset.i)]; s.open = !s.open; } });
ACT.obFinal = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o) o.finalOpen = !o.finalOpen; });
ACT.obClose = el => D.updateOnbooks(list => { const o = list.find(x => x.id === el.dataset.id); if (o) o.status = 'done'; }).then(() => toast('온책읽기를 마쳤어요. 기록은 보관돼요'));
ACT.obReopen = el => D.updateOnbooks(list => { list.forEach(o => { if (o.status === 'active') o.status = 'done'; }); const o = list.find(x => x.id === el.dataset.id); if (o) o.status = 'active'; });
ACT.obView = el => { S.t.obView = { id: el.dataset.id, i: Number(el.dataset.i) }; render(true); window.scrollTo(0, 0); };
ACT.obViewClose = () => { S.t.obView = null; render(true); };
ACT.obHide = () => { S.t.hideNames = !S.t.hideNames; render(true); };

function obBoard(o, i) {
  const s = o.sessions[i], pre = i < 0, n = Q.active().length;
  const rows = Q.active().map(no => { const e = Q.entries(o.id)[no] || { s: {} }; return [no, pre ? (e.predict ? { a1: e.predict } : null) : (e.s || {})[i]]; });
  const got = rows.filter(r => r[1]), miss = rows.filter(r => !r[1]);
  return `<div class="row between"><h2 class="sec">${pre ? '읽기 전 예상' : `${i + 1}회${s.range ? ' · ' + esc(s.range) : ''}`} 모아보기 <span class="count">${got.length}/${n}</span></h2>
      <div class="row8 fit"><button class="btn white sm" data-act="obHide">${S.t.hideNames ? '이름 보이기' : '이름 가리기'}</button><button class="btn white sm" data-act="obViewClose">돌아가기</button></div></div>
    ${!pre && (s.q1 || s.q2) ? `<p class="lead">${[s.q1, s.q2].filter(Boolean).map(esc).join(' / ')}</p>` : ''}
    <div class="board">${got.map(([no, x]) => `<div class="card board-c">${S.t.hideNames ? '' : `<b>${esc(Q.label(no))}</b>`}
      ${x.a1 ? `<p>${nl2br(x.a1)}</p>` : ''}${x.a2 ? `<p>${nl2br(x.a2)}</p>` : ''}${x.sentence ? `<blockquote class="quote-in">${esc(x.sentence)}</blockquote>` : ''}${x.question ? `<p class="note">질문: ${esc(x.question)}</p>` : ''}</div>`).join('') || '<p class="muted">아직 낸 학생이 없어요.</p>'}</div>
    ${miss.length ? `<p class="muted">아직 내지 않은 학생: ${miss.map(r => esc(Q.label(r[0]))).join(', ')}</p>` : ''}`;
}

TABS.onbook = () => {
  const list = Q.onbooks(), o = list.find(x => x.status === 'active'), past = list.filter(x => x.status !== 'active'), n = Q.active().length;
  if (S.t.obView) { const v = list.find(x => x.id === S.t.obView.id); if (v) return obBoard(v, S.t.obView.i); }
  const id = o ? `data-id="${o.id}"` : '';
  return `<div class="row between"><h2 class="sec">지금 함께 읽는 책</h2><button class="btn primary sm" data-act="pickOpen" data-purpose="onbook">${icon('plus', 20)} 새 온책읽기 열기</button></div>
    ${o ? `<section class="card ob-head">${stand(Q.book(o.bookId))}
      <div class="grow col"><h2>${esc(meta(Q.book(o.bookId)).title)}</h2>
        <div class="filters"><label>시작일 <input type="date" class="field date" value="${esc(o.from || '')}" data-ch="ob" ${id} data-p="from"></label>
          <label>끝나는 날 <input type="date" class="field date" value="${esc(o.to || '')}" data-ch="ob" ${id} data-p="to"></label></div>
        <div class="row8 fit"><button class="btn white sm" data-act="obView" ${id} data-i="-1">읽기 전 예상 모아보기</button>
          <button class="btn white sm" data-act="obFinal" ${id}>${o.finalOpen ? '최종 감상문 닫기' : '최종 감상문 미리 열기'}</button>
          <button class="btn white sm" data-act="obClose" ${id}>이 책 마치기</button></div>
      </div></section>
      ${o.sessions.map((s, i) => `<section class="card ob-edit"><div class="row between"><h2>${i + 1}회 <span class="count">${sessionCount(o, i)}/${n}</span></h2>
          <div class="row8 fit"><button class="btn ${s.open ? 'green' : 'white'} sm" data-act="obToggle" ${id} data-i="${i}" aria-pressed="${!!s.open}">${s.open ? '열림 · 누르면 닫기' : '닫힘 · 누르면 열기'}</button>
            <button class="btn white sm" data-act="obView" ${id} data-i="${i}">모아보기</button></div></div>
        <div class="two"><label class="lab">읽을 범위<input class="field" value="${esc(s.range)}" data-ch="ob" ${id} data-p="sessions.${i}.range" placeholder="예: 1~3장, 7~42쪽"></label><span></span></div>
        <label class="lab">질문 1<input class="field" value="${esc(s.q1)}" data-ch="ob" ${id} data-p="sessions.${i}.q1" maxlength="120"></label>
        <label class="lab">질문 2 <span class="muted">(없어도 돼요)</span><input class="field" value="${esc(s.q2)}" data-ch="ob" ${id} data-p="sessions.${i}.q2" maxlength="120"></label></section>`).join('')}
      <div class="row8 fit"><button class="btn white sm" data-act="obSessAdd" ${id}>${icon('plus', 20)} 회차 추가</button>
        ${o.sessions.length > 1 ? `<button class="btn white sm" data-act="obSessDel" ${id}>마지막 회차 지우기</button>` : ''}</div>`
      : '<section class="card"><p class="muted pad">진행 중인 온책읽기가 없어요. 책을 골라 열어 주세요.</p></section>'}
    ${past.length ? `<h2 class="sec">지난 온책읽기</h2>${past.map(x => `<section class="card row between"><b>「${esc(meta(Q.book(x.bookId)).title)}」</b>
      <span class="muted">${fmtDay(x.from)}${x.to ? '~' + fmtDay(x.to) : ''} · ${x.sessions.length}회</span>
      <button class="btn white sm" data-act="obReopen" data-id="${x.id}">다시 열기</button></section>`).join('')}` : ''}`;
};

// ───────── 설정 ─────────

const SECS = [['roster', '명렬과 핀'], ['templates', '감상문 양식'], ['goals', '학급 목표'], ['talk', '댓글'], ['books', '학급 문고'], ['search', '책 검색'], ['bingo', '이달의 도전'], ['year', '학년도·내보내기']];
ACT.tSec = el => { S.t.sec = el.dataset.s; render(true); };

CH.st = el => {
  const no = Number(el.dataset.no), k = el.dataset.k;
  let v = el.type === 'checkbox' ? el.checked : el.value.trim();
  if (k === 'pin' && !/^\d{4}$/.test(v)) { toast('핀번호는 숫자 4자리예요'); return render(true); }
  return D.updateStudents(list => { const s = list.find(x => x.no === no); if (s) s[k] = v; });
};
IN.newNo = el => { S.t.newNo = el.value; };
ACT.stAdd = async () => {
  const no = Number(S.t.newNo);
  if (!Number.isInteger(no) || no < 1 || no > 99) return toast('1~99 사이 번호를 입력해 주세요');
  if (Q.student(no)) return toast('이미 있는 번호예요');
  await D.updateStudents(list => { list.push({ no, name: '', pin: '0000', excluded: false }); list.sort((a, b) => a.no - b.no); });
  S.t.newNo = ''; toast(`${no}번을 추가했어요`);
};

ACT.goalAdd = () => D.updateCfg(c => { const last = c.goals[c.goals.length - 1]; c.goals.push({ target: (last ? Number(last.target) : 0) + 50, reward: '' }); });
ACT.goalDel = el => D.updateCfg(c => { c.goals.splice(Number(el.dataset.i), 1); });
ACT.goalMove = el => D.updateCfg(c => { const i = Number(el.dataset.i), j = i + Number(el.dataset.d); if (j >= 0 && j < c.goals.length) [c.goals[i], c.goals[j]] = [c.goals[j], c.goals[i]]; });
ACT.tplAdd = () => D.updateCfg(c => { c.templates.push({ id: D.newId('t'), name: '새 양식', questions: [], min: 100, minLines: 0, hidden: false }); });
ACT.libOff = el => D.updateBooks(list => { const b = list.find(x => x.id === el.dataset.id); if (b) b.lib = false; });
ACT.bingoOpen = () => D.updateCfg(c => { c.bingo.month = L.todayKey().slice(0, 7); }).then(() => toast('이달의 도전을 열었어요'));
ACT.bingoClose = () => D.updateCfg(c => { c.bingo.month = ''; });
ACT.proxyTest = async () => {
  S.t.ping = '확인하는 중…'; render(true);
  try { const r = await ping(); S.t.ping = r.key ? '연결됐어요. 예스24 키도 들어 있어요.' : '중계 서버는 연결됐지만 예스24 키가 없어요. 스크립트 속성 YES24_API_KEY를 확인해 주세요.'; }
  catch (e) { S.t.ping = '연결하지 못했어요. 주소가 /exec로 끝나는지, 배포의 액세스 권한이 "모든 사용자"인지 확인해 주세요.'; }
  render(true);
};
ACT.yearAsk = () => openModal({ type: 'yearAsk', year: Q.cfg().year + 1 });
IN.yearAsk = el => { if (S.modal) S.modal.year = el.value; };
MODALS.yearAsk = m => `<div class="sheet narrow" role="dialog" aria-label="새 학년도 시작">
  <h2>새 학년도 시작</h2>
  <p>지금은 <b>${Q.cfg().year}학년도</b>예요. 새 학년도를 시작하면 책장·칭찬·댓글·온책읽기가 빈 상태로 시작합니다. 지난 기록은 지워지지 않고, 학년도를 되돌리면 다시 보입니다.</p>
  <p class="muted">명렬은 그대로 남아요. 새 학급 이름과 핀번호는 '명렬과 핀'에서 고쳐 주세요.</p>
  <label class="lab">시작할 학년도<input class="field center" type="number" value="${esc(m.year)}" data-in="yearAsk" min="2020" max="2100"></label>
  <div class="row8"><button class="btn white" data-act="closeModal">취소</button><button class="btn primary" data-act="yearOk">시작하기</button></div></div>`;
ACT.yearOk = async () => {
  const y = Number(S.modal.year);
  if (!Number.isInteger(y) || y < 2020 || y > 2100) return toast('학년도를 숫자로 입력해 주세요');
  await D.startYear(y); closeModal(); toast(`${y}학년도를 시작했어요`);
};

ACT.resetAsk = () => openModal({ type: 'resetAsk', text: '' });
IN.resetAsk = el => { if (S.modal) S.modal.text = el.value; };
MODALS.resetAsk = m => `<div class="sheet narrow" role="dialog" aria-label="기록 모두 지우기">
  <h2>${Q.cfg().year}학년도 기록 모두 지우기</h2>
  <p><b>지워지는 것:</b> 모든 학생의 독서 기록과 감상문, 칭찬과 댓글, 온책읽기와 회차 기록, 이달의 도전 표시</p>
  <p><b>남는 것:</b> 학생 명단과 핀번호, 설정(감상문 양식·학급 목표·댓글 약속 등), 학급 문고</p>
  <p class="note warn">지운 기록은 되돌릴 수 없어요. 남겨 둘 기록이 있으면 먼저 '모든 독서 기록 내려받기'를 해 주세요.</p>
  <label class="lab"><span>확인을 위해 아래 칸에 <b>초기화</b>라고 써 주세요</span>
    <input class="field center" value="${esc(m.text)}" data-in="resetAsk" data-enter="resetOk" autocomplete="off" aria-label="초기화라고 입력"></label>
  <div class="row8"><button class="btn white" data-act="closeModal">취소</button><button class="btn primary" data-act="resetOk">모두 지우기</button></div></div>`;
ACT.resetOk = async () => {
  const m = S.modal;
  if ((m.text || '').trim() !== '초기화') return toast("칸에 '초기화'라고 써 주세요");
  if (m.busy) return;
  m.busy = true;
  try { await D.resetYear(); } catch (e) { m.busy = false; throw e; }
  Object.keys(localStorage).filter(k => k.startsWith('forest_draft_')).forEach(k => localStorage.removeItem(k));
  closeModal(); toast('기록을 모두 지웠어요. 빈 책장으로 다시 시작해요');
};

ACT.exportCsv = () => {
  const name = { want: '읽고 싶은 책', reading: '읽는 중', paused: '잠시 덮어둠', done: '다 읽음' };
  const rows = [['번호', '이름', '책 제목', '지은이', '분야', '상태', '다 읽은 날', '별점', '쪽수', '추천', '이런 친구에게', '추천 한마디', '양식', '감상문', '책 속 한 문장', '공개 범위', '도장', '온책읽기']];
  Q.allRecs().forEach(({ no, rec: r }) => {
    const b = Q.book(r.bookId), m = meta(b), t = L.tplOf(Q.cfg(), r.tpl);
    rows.push([no, (Q.student(no) || {}).name || '', m.title, m.author, Q.genreOf(r.bookId), name[r.status], r.finishedOn || '', r.rating || '', r.pages || '',
      { must: '꼭 읽어 봐', good: '읽어 볼 만해', soso: '글쎄' }[r.recLevel] || '', r.recFor || '', r.recText || '', r.review ? (t ? t.name : '') : '', r.review || '', r.quote || '',
      r.vis === 'teacher' ? '선생님만' : '친구들과 함께', L.recognized(r) ? '인정' : r.stamp === 'revoked' ? '회수' : '', r.onbookId ? '온책' : '']);
  });
  downloadCsv(`책숲_독서기록_${Q.cfg().year}_${L.todayKey()}.csv`, rows);
};
ACT.yearPrint = () => openModal({ type: 'yearAll' });
MODALS.yearAll = () => `<div class="sheet wide printable" role="dialog" aria-label="나의 독서 한 해">
  <header class="sheet-head no-print"><h2>나의 독서 한 해 · 학생별 한 장</h2>
    <button class="btn white sm" data-act="print">${icon('print', 20)} 인쇄</button><button class="btn white sm" data-act="closeModal">닫기</button></header>
  ${Q.active().map(no => `<div class="page-break">${yearSummary(no)}</div>`).join('')}</div>`;

const SEC = {
  roster: () => `<p class="muted">보드게임 탐험대와 함께 쓰는 명단이에요. 여기서 고치면 그 앱에도 똑같이 바뀝니다. 번호는 1~13, 31~43으로 만들어져 있어요.</p>
    <section class="card scroll-x"><table class="tbl"><thead><tr><th>번호</th><th>이름</th><th>핀번호(4자리)</th><th>명단에서 빼기(전출)</th></tr></thead><tbody>
    ${Q.students().map(s => `<tr><td><b>${s.no}</b></td>
      <td><input class="field sm" value="${esc(s.name)}" maxlength="10" data-ch="st" data-no="${s.no}" data-k="name" aria-label="${s.no}번 이름"></td>
      <td><input class="field sm pin" value="${esc(s.pin)}" maxlength="4" inputmode="numeric" data-ch="st" data-no="${s.no}" data-k="pin" aria-label="${s.no}번 핀번호"></td>
      <td><input type="checkbox" ${s.excluded ? 'checked' : ''} data-ch="st" data-no="${s.no}" data-k="excluded" aria-label="${s.no}번 빼기"></td></tr>`).join('')}</tbody></table></section>
    <div class="row8 fit"><input class="field sm pin" type="number" min="1" max="99" placeholder="번호" value="${esc(S.t.newNo || '')}" data-in="newNo" aria-label="추가할 번호"><button class="btn white sm" data-act="stAdd">${icon('plus', 20)} 학생 추가</button></div>`,

  templates: () => { const c = Q.cfg(); return `<label class="lab inline">추천 한마디 최소 글자 수 <input class="field sm pin" type="number" min="0" max="200" value="${c.recMin}" data-ch="cfg" data-p="recMin" data-type="n"></label>
    ${c.templates.map((t, i) => `<section class="card tpl"><div class="two">
        <label class="lab">양식 이름<input class="field sm" value="${esc(t.name)}" maxlength="20" data-ch="cfg" data-p="templates.${i}.name"></label>
        <div class="row8 fit"><label class="lab">최소 글자 수<input class="field sm pin" type="number" min="0" max="1000" value="${t.min}" data-ch="cfg" data-p="templates.${i}.min" data-type="n"></label>
          <label class="lab">최소 줄 수<input class="field sm pin" type="number" min="0" max="10" value="${t.minLines || 0}" data-ch="cfg" data-p="templates.${i}.minLines" data-type="n"></label>
          <label class="check"><input type="checkbox" ${t.hidden ? 'checked' : ''} data-ch="cfg" data-p="templates.${i}.hidden"> 숨기기</label></div></div>
      <label class="lab">생각을 돕는 질문 <span class="muted">(한 줄에 하나)</span><textarea class="field sm" rows="3" data-ch="cfg" data-p="templates.${i}.questions" data-type="lines">${esc(t.questions.join('\n'))}</textarea></label></section>`).join('')}
    <button class="btn white sm" data-act="tplAdd">${icon('plus', 20)} 양식 추가</button>
    <p class="muted">최소 줄 수를 1 이상으로 두면 글자 수 대신 줄 수로 분량을 봅니다(질문 만들기).</p>`; },

  goals: () => { const c = Q.cfg(), n = Q.classCount(); return `<p class="lead">지금 학급 인정 권수는 <b>${n}권</b>이에요. 목표 권수는 처음부터 센 누적 권수로 적어 주세요.</p>
    ${c.goals.map((g, i) => `<section class="card row8 goal-row"><b>${i + 1}단계</b>
      <label class="lab">목표 권수<input class="field sm pin" type="number" min="1" max="9999" value="${g.target}" data-ch="cfg" data-p="goals.${i}.target" data-type="n"></label>
      <label class="lab grow">보상<input class="field sm" value="${esc(g.reward)}" maxlength="40" data-ch="cfg" data-p="goals.${i}.reward" placeholder="예: 새 보드게임 하나 열기"></label>
      <button class="btn xs" data-act="goalMove" data-i="${i}" data-d="-1" aria-label="위로">${icon('up', 18)}</button><button class="btn xs" data-act="goalMove" data-i="${i}" data-d="1" aria-label="아래로">${icon('down', 18)}</button>
      <button class="btn xs" data-act="goalDel" data-i="${i}">지우기</button></section>`).join('')}
    <button class="btn white sm" data-act="goalAdd">${icon('plus', 20)} 단계 추가</button>`; },

  talk: () => { const c = Q.cfg(); return `<h3>댓글 예절 약속 세 가지</h3>
    ${[0, 1, 2].map(i => `<label class="lab">약속 ${i + 1}<input class="field sm" value="${esc(c.etiquette[i] || '')}" maxlength="40" data-ch="cfg" data-p="etiquette.${i}"></label>`).join('')}
    <label class="lab">문장 시작 도우미 <span class="muted">(한 줄에 하나)</span><textarea class="field sm" rows="4" data-ch="cfg" data-p="starters" data-type="lines">${esc(c.starters.join('\n'))}</textarea></label>
    <label class="lab">금칙어 <span class="muted">(쉼표나 줄바꿈으로 나눠요. 이 말이 든 댓글은 올라가지 않고 선생님 화면에 표시돼요)</span>
      <textarea class="field sm" rows="4" data-ch="cfg" data-p="banned" data-type="words">${esc(c.banned.join(', '))}</textarea></label>`; },

  books: () => { const lib = Q.books().filter(b => b.lib); return `<div class="row between"><p class="lead">교실에 있는 책을 미리 넣어 두면 학생이 '책 기록하기'에서 바로 고를 수 있어요.</p>
      <button class="btn primary sm" data-act="pickOpen" data-purpose="lib">${icon('plus', 20)} 책 넣기</button></div>
    <section class="card">${lib.length ? lib.map(b => `<div class="row between lib-row"><span><b>${esc(meta(b).title)}</b> <span class="muted">${esc(meta(b).author)}</span></span>
      <button class="btn xs" data-act="libOff" data-id="${b.id}">문고에서 빼기</button></div>`).join('') : '<p class="muted pad">아직 넣은 책이 없어요.</p>'}</section>
    <p class="muted">학급 책장에 올라온 책은 모두 ${Q.books().length}권이에요.</p>`; },

  search: () => { const c = Q.cfg(); return `<p class="lead">예스24 책 검색은 구글 앱스 스크립트 중계 서버를 거쳐요. 저장소의 <b>gas/Code.gs</b>를 배포한 뒤 웹 앱 주소를 넣어 주세요.</p>
    <label class="lab">중계 서버 주소 <span class="muted">(https://script.google.com/macros/s/…/exec)</span>
      <input class="field sm" value="${esc(c.proxyUrl)}" data-ch="cfg" data-p="proxyUrl" placeholder="https://script.google.com/macros/s/…/exec"></label>
    <div class="row8 fit"><button class="btn white sm" data-act="proxyTest">연결 시험</button><span class="muted">${esc(S.t.ping || '')}</span></div>
    <p class="muted">예스24 API 키는 여기에 넣지 않아요. 앱스 스크립트의 스크립트 속성에만 넣습니다.</p>
    <label class="check"><input type="checkbox" ${c.storeBookInfo ? 'checked' : ''} data-ch="cfg" data-p="storeBookInfo"> 책 제목·지은이·표지 주소를 독서 기록과 함께 저장하기</label>
    <p class="muted">예스24는 책 정보를 자체 DB처럼 계속 보관하는 것을 허용하지 않아요. 그래서 기본은 꺼져 있고, 책 식별값만 저장한 뒤 화면을 열 때 받아 옵니다. 예스24에 문의해 저장해도 된다는 답을 받았을 때만 켜 주세요. 켠 뒤에 새로 올라오는 책부터 적용돼요.</p>`; },

  bingo: () => { const c = Q.cfg(), on = !!c.bingo.month; return `<div class="row between"><p class="lead">${on ? `<b>${c.bingo.month.replace('-', '년 ')}월</b>의 도전이 열려 있어요.` : '지금은 닫혀 있어요.'} 그 달에 다 읽은 책으로 칸을 채웁니다.</p>
      <div class="row8 fit">${on ? '<button class="btn white sm" data-act="bingoClose">닫기</button>' : ''}<button class="btn primary sm" data-act="bingoOpen">${on ? '이번 달로 새로 열기' : '이번 달 도전 열기'}</button></div></div>
    <div class="bingo edit">${c.bingo.cells.map((t, i) => `<input class="field sm" value="${esc(t)}" maxlength="24" data-ch="cfg" data-p="bingo.cells.${i}" aria-label="${i + 1}번 칸">`).join('')}</div>`; },

  year: () => { const c = Q.cfg(); return `<section class="card col"><h3>학년도</h3><p>지금은 <b>${c.year}학년도</b>예요.</p>
      <div class="row8 fit"><button class="btn white sm" data-act="yearAsk">새 학년도 시작</button></div></section>
    <section class="card col"><h3>내보내기</h3><p class="muted">학교생활기록부 작성과 학부모 상담에 참고할 수 있어요.</p>
      <div class="row8 fit"><button class="btn white sm" data-act="exportCsv">모든 독서 기록 내려받기(CSV)</button><button class="btn white sm" data-act="yearPrint">${icon('print', 20)} 나의 독서 한 해 인쇄</button></div></section>
    <section class="card col"><h3>기록 모두 지우기</h3><p class="muted">시험 삼아 넣은 기록을 지우고 빈 책장으로 다시 시작할 때 써요. 이번 학년도(${c.year})의 독서 기록, 칭찬과 댓글, 온책읽기가 지워지고 명단과 설정은 남습니다.</p>
      <div class="row8 fit"><button class="btn white sm" data-act="resetAsk">기록 모두 지우기</button></div></section>
    <section class="card col"><h3>그 밖</h3>
      <label class="lab inline">기록이 뜸한 친구로 보는 기준(일) <input class="field sm pin" type="number" min="3" max="120" value="${c.slowDays}" data-ch="cfg" data-p="slowDays" data-type="n"></label>
      <label class="lab inline">선생님 인증번호 <input class="field sm pin wide-pin" value="${esc(c.teacherCode)}" maxlength="12" data-ch="cfg" data-p="teacherCode"></label>
      <p class="muted">${D.state.bg && D.state.bg.teacherCode ? '지금은 보드게임 탐험대의 인증번호를 함께 쓰고 있어요. 위 번호는 그 앱에 인증번호가 없을 때만 쓰입니다.' : '보드게임 탐험대를 실행하면 그 앱의 인증번호를 함께 씁니다.'}</p></section>`; }
};

TABS.settings = () => `<div class="tabs sub">${SECS.map(([id, name]) => `<button class="tab sm ${S.t.sec === id ? 'on' : ''}" data-act="tSec" data-s="${id}" aria-pressed="${S.t.sec === id}">${name}</button>`).join('')}</div>
  <div class="settings">${(SEC[S.t.sec] || SEC.roster)()}</div>`;
