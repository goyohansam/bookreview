// 화면 공통 도구: 상태, 그리기, 아이콘, 알림
export const S = {
  me: null,            // 로그인한 학생 번호
  view: 'boot',        // login | home | shelf | classShelf | recs | feed | onbook | bingo | teacher
  modal: null,         // { type, ... }
  pin: '', pinFails: 0, pinLockUntil: 0,
  shelfTab: 'done',    // 내 책장 탭
  classSort: 'recent', // 우리 반 책장 정렬
  classGenre: '',
  feed: { book: '', who: '', tpl: '' }, // 함께 읽는 감상문 고르기
  open: {},            // 펼친 결말 포함 글
  d: null,             // 쓰는 중인 독서 기록
  ob: { id: null, sess: null }, // 온책읽기 화면
  t: { tab: 'check', sec: 'roster', obView: null, hideNames: false, showAll: false },
  dirty: false,
  demo: false
};

export const VIEWS = {};   // 화면 이름 → HTML 문자열 함수
export const MODALS = {};  // 창 종류 → HTML 문자열 함수
export const ACT = {};     // data-act 클릭 처리
export const IN = {};      // data-in 입력(input) 처리
export const CH = {};      // data-ch 변경(change) 처리

export const $ = (sel, root = document) => root.querySelector(sel);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
export const nl2br = s => esc(s).replace(/\n/g, '<br>');

const ICONS = {
  tree: '<path d="M12 3c-4 0-7 3-7 6.5 0 3 2.3 5.3 5.2 5.9h3.6c2.9-.6 5.2-2.9 5.2-5.9C19 6 16 3 12 3z"/><path d="M12 10v11M12 14.5l-2.8-2.200M12 17l2.8-2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  shelf: '<rect x="4" y="4" width="4.5" height="14" rx="1"/><rect x="10" y="7" width="4.5" height="11" rx="1"/><path d="M16.5 8l3.5 1-2.2 9.5-3.5-1z"/><path d="M3 21h18"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M8 6v4M12 6v4M16 7v3M8 15v4M13 15v4M17 15v4"/>',
  heart: '<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/>',
  bubble: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12.500h5"/>',
  book: '<path d="M12 6.500C9.7 4.8 6.5 4.3 3 4.800v13.500c3.5-.5 6.7 0 9 1.7 2.3-1.7 5.5-2.2 9-1.700V4.800c-3.5-.5-6.7 0-9 1.700z"/><path d="M12 6.500V20"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.100L12 17l-5.4 2.9 1-6.100L3.2 9.500l6.1-.9z"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  flag: '<path d="M5 21V4h12l-2.5 4L17 12H5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21h4"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l8-8"/>',
  moon: '<path d="M19 14.500A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.500z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.600l1.4 1.400M17 17l1.4 1.400M5.6 18.400L7 17M17 7l1.4-1.4"/>',
  bird: '<path d="M4 14c0-5 4-9 9-9 2.2 0 4 1.7 4 3.900l3.3 1.7-3.3 1.100C16.5 16 13 18.5 9 18.500H4z"/><path d="M10 18.500V21M13 18v3"/>',
  fish: '<path d="M3 12c3-4.5 7-6 11-5 2.5.6 4.5 2.4 6 5-1.5 2.6-3.5 4.4-6 5-4 1-8-.5-11-5z"/><path d="M3 8v8M16 11h.01"/>',
  cat: '<path d="M5 9l1-5 4 3h4l4-3 1 5v6a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path d="M9.5 13h.01M14.5 13h.01M11 16h2"/>',
  lamp: '<path d="M8 3h8l3 8H5z"/><path d="M12 11v9M8 21h8"/>',
  pot: '<path d="M7 14h10l-1.5 7h-7z"/><path d="M12 14V8M12 8c0-3 2-5 5-5 0 3-2 5-5 5zM12 10c0-2-1.5-3.5-4-3.500 0 2 1.5 3.5 4 3.5z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  print: '<path d="M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  rocket: '<path d="M12 3c3 2 5 5.5 5 9.500l-2 3.500H9l-2-3.500C7 8.5 9 5 12 3z"/><path d="M10 16v4l2-1.5 2 1.500v-4M12 9.500h.01"/>'
};

export const icon = (name, size = 24) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

export const stars = (n, cls = '') => {
  const k = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  return `<span class="stars ${cls}" role="img" aria-label="별점 5점 만점에 ${k}점">${'★'.repeat(k)}${'☆'.repeat(5 - k)}</span>`;
};
export const fmtDay = day => {
  if (!day) return '';
  const [, m, d] = String(day).split('-').map(Number);
  return `${m}월 ${d}일`;
};
export const fmtNum = n => Number(n || 0).toLocaleString('ko-KR');

// 입력 중일 때는 화면을 다시 그리지 않고 미뤄 둔다(글자 입력이 끊기지 않게).
export function render(force = false) {
  const el = $('#app'), a = document.activeElement;
  if (!force && a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { S.dirty = true; return; }
  S.dirty = false;
  el.innerHTML = (VIEWS[S.view] || (() => ''))();
}

export function renderModal(force = false) {
  const el = $('#modal'), m = S.modal;
  if (!m || !MODALS[m.type]) {
    el.innerHTML = ''; el.hidden = true; document.body.classList.remove('modal-open');
    return;
  }
  const a = document.activeElement;
  if (!force && !el.hidden && a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { S.mdirty = true; return; }
  S.mdirty = false;
  const top = el.querySelector('.sheet') ? el.querySelector('.sheet').scrollTop : 0;
  el.hidden = false; document.body.classList.add('modal-open');
  el.innerHTML = `<div class="backdrop" data-act="backdrop"></div>${MODALS[m.type](m)}`;
  if (m.keep && el.querySelector('.sheet')) el.querySelector('.sheet').scrollTop = top;
  m.keep = true;
}

export function openModal(m) { S.modal = m; renderModal(true); }
export function closeModal() { S.modal = null; renderModal(true); }
export function go(view) { S.view = view; S.modal = null; renderModal(true); render(true); window.scrollTo(0, 0); }

let toastTimer = null;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

const CONFETTI = ['#FFDD55', '#2FB574', '#BFE1FF', '#DAD0FF', '#DDF3A0', '#8FDDB0'];
export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 48; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = CONFETTI[i % CONFETTI.length];
    p.style.animationDelay = Math.random() * 0.5 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

// 처리 중 오류를 학생이 이해할 말로 알려 준다.
export function fail(e) {
  console.error(e);
  toast('저장하지 못했어요. 다시 해 볼까요?');
}

// CSV 파일로 내려받기(엑셀에서 한글이 깨지지 않게 BOM을 붙인다)
export function downloadCsv(name, rows) {
  const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
