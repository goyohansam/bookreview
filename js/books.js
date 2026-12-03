// 책 정보: 예스24 검색·조회(중계 서버 경유)와 표지 그리기
//
// 예스24는 책 정보와 이미지를 자체 DB처럼 계속 보관하는 것을 허용하지 않는다.
// 그래서 Firestore에는 상품번호와 ISBN만 두고, 제목·지은이·표지 주소는 중계 서버에서 받아
// 이 탭이 열려 있는 동안만(sessionStorage) 기억한다.
// 설정에서 '책 정보를 함께 저장'을 켜면(예스24가 허용한 경우) 받아 온 값을 책과 함께 저장한다.
import { state } from './data.js';
import { S, esc, icon, render, renderModal } from './ui.js';
import { COVER_COLORS, COVER_ICONS } from './seed.js';

const KEY = 'forest_meta';
let cache = {};
try { cache = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { cache = {}; }
const failed = new Set();
const saveCache = () => { try { sessionStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* 없어도 동작 */ } };

// 연습 모드에서 검색해 볼 수 있는 지어낸 책들(실제 책이 아니다)
const DEMO = [
  [9000001, '달빛 수영장', '한여름', '물결책방', 168], [9000002, '구름 우체국의 비밀', '서하늘', '물결책방', 152],
  [9000003, '열두 살 발명 일기', '오지후', '씨앗출판', 204], [9000004, '고래가 사는 도서관', '문바다', '씨앗출판', 236],
  [9000005, '우주 정거장의 고양이', '김은하', '별빛서가', 184], [9000006, '할머니의 지도', '이솔', '별빛서가', 128],
  [9000007, '번개 축구단', '강산', '운동장북스', 176], [9000008, '씨앗 은행 탐험대', '윤새봄', '초록문고', 212],
  [9000009, '바람이 쓴 편지', '정가을', '초록문고', 96], [9000010, '개미 도시 이야기', '박도윤', '돋보기', 144],
  [9000011, '한밤의 과학실', '최우주', '돋보기', 192], [9000012, '세종 임금의 하루', '한글샘', '역사마루', 160]
].map(([itemId, title, author, publisher, pages]) => ({ itemId, isbn13: '979000' + itemId, title, author, publisher, pages, cover: '', link: '' }));
const demoOn = () => S.demo && !state.cfg.proxyUrl;

export const proxyReady = () => !!state.cfg.proxyUrl || S.demo;

async function call(params) {
  const url = state.cfg.proxyUrl + (state.cfg.proxyUrl.includes('?') ? '&' : '?') + new URLSearchParams(params).toString();
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const data = await res.json();
  if (!data || data.ok === false) throw new Error((data && data.error) || 'proxy');
  return data;
}

const slim = it => ({
  itemId: Number(it.itemId), isbn13: it.isbn13 || '', title: it.title || '', author: it.author || '',
  publisher: it.publisher || '', cover: it.cover || '', link: it.link || '', pages: it.pages || null
});

// 제목이나 지은이로 책을 찾는다.
export async function search(q) {
  if (demoOn()) {
    const k = q.replace(/\s/g, '');
    return DEMO.filter(b => (b.title + b.author).replace(/\s/g, '').includes(k));
  }
  const data = await call({ action: 'search', q });
  const items = (data.items || []).map(slim).filter(it => it.itemId);
  items.forEach(it => { cache[it.itemId] = it; });
  saveCache();
  return items;
}

export async function ping() { return call({ action: 'ping' }); }

// 책 한 권의 보여 줄 정보
export function meta(b) {
  if (!b) return { title: '지워진 책', author: '', cover: '', link: '' };
  if (b.manual || b.title) return { title: b.title || '', author: b.author || '', publisher: b.publisher || '', cover: b.cover || '', link: b.link || '', pages: b.pages || null };
  const m = cache[b.itemId];
  if (m) return m;
  if (failed.has(b.itemId)) return { title: '책 정보를 불러오지 못했어요', author: '', cover: '', link: '', fail: true };
  return { title: '책 정보를 불러오는 중…', author: '', cover: '', link: '', pending: true };
}
export const titleOf = b => meta(b).title;

// 화면에 필요한 책 정보를 한꺼번에 받아 온다. 받아 오면 화면을 다시 그린다.
let loading = false;
export async function ensureMeta() {
  if (loading) return;
  const need = state.books.list.filter(b => !b.manual && !b.title && b.itemId && !cache[b.itemId] && !failed.has(b.itemId)).map(b => b.itemId);
  if (!need.length) return;
  loading = true;
  try {
    if (demoOn()) {
      need.forEach(id => { const d = DEMO.find(x => x.itemId === id); if (d) cache[id] = d; else failed.add(id); });
    } else if (state.cfg.proxyUrl) {
      for (let i = 0; i < need.length; i += 30) {
        const part = need.slice(i, i + 30);
        try {
          const data = await call({ action: 'lookup', ids: part.join(',') });
          (data.items || []).map(slim).forEach(it => { cache[it.itemId] = it; });
        } catch (e) { console.warn('책 정보 조회 실패', e); }
        part.forEach(id => { if (!cache[id]) failed.add(id); });
      }
    } else {
      need.forEach(id => failed.add(id));
    }
    saveCache();
  } finally {
    loading = false;
  }
  render(); renderModal();
}

// 검색 결과를 학급 책장에 올릴 책으로 바꾼다.
export function toBook(it, extra = {}) {
  const b = { id: 'y' + it.itemId, itemId: Number(it.itemId), isbn13: it.isbn13 || '', ...extra };
  if (state.cfg.storeBookInfo) Object.assign(b, { title: it.title, author: it.author, publisher: it.publisher, cover: it.cover, link: it.link });
  cache[it.itemId] = slim(it); saveCache();
  return b;
}

// ───────── 표지 그리기 ─────────

const DARK = new Set(['#2F7552', '#2F5D8A', '#5B4FC4', '#4A3F6B']);
const hash = s => Array.from(String(s)).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const colorOf = b => (b && b.color) || COVER_COLORS[hash(b ? b.id : 'x') % COVER_COLORS.length];

// 표지 한 장. 예스24 표지가 있으면 그 그림을, 없으면 색과 제목으로 만든 표지를 보여 준다.
export function cover(b, cls = '') {
  const m = meta(b), col = colorOf(b);
  const ic = b && b.icon && COVER_ICONS.includes(b.icon) ? icon(b.icon, 30) : '';
  const img = m.cover ? `<img src="${esc(m.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-cover>` : '';
  return `<span class="cv ${cls} ${DARK.has(col) ? 'dark' : ''}" style="background:${col}"><span class="cv-t">${esc(m.title)}</span>${ic}${img}</span>`;
}

// 북스탠드에 세운 책 한 권: 표지 + 받침대 + 제목 + 아랫줄
export function stand(b, { act = '', data = '', sub = '', tag = '', big = false } = {}) {
  const m = meta(b);
  const inner = `${tag ? `<span class="cv-tag">${esc(tag)}</span>` : ''}${cover(b, big ? 'big' : '')}<span class="st"></span>
    <span class="bk-t">${esc(m.title)}</span>${sub ? `<span class="bk-s">${sub}</span>` : ''}`;
  return act ? `<button class="bk ${big ? 'big' : ''}" data-act="${act}" ${data}>${inner}</button>` : `<span class="bk ${big ? 'big' : ''}">${inner}</span>`;
}

// 표지 그림을 불러오지 못하면 만든 표지가 보이게 그림만 뺀다.
document.addEventListener('error', e => {
  const el = e.target;
  if (el && el.tagName === 'IMG' && el.hasAttribute('data-cover')) el.remove();
}, true);
