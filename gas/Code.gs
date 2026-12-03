/**
 * 책숲 · 예스24 책 검색 중계 서버 (구글 앱스 스크립트)
 *
 * 예스24 Open API는 키를 브라우저 코드에 넣지 못하게 한다. 그래서 앱은 이 중계 서버를 부르고,
 * 중계 서버가 키를 붙여 예스24를 부른다. 키는 스크립트 속성 YES24_API_KEY 에만 넣는다.
 *
 * 받은 책 정보는 화면을 보여 주는 데 필요한 동안만(최대 6시간) 임시로 기억한다.
 *
 *   ?action=ping              연결 확인. { ok, key: 키가 들어 있는지 }
 *   ?action=search&q=검색어    책 찾기. { ok, items: [...] }
 *   ?action=lookup&ids=1,2,3  상품번호로 책 정보 받기(한 번에 40권까지). { ok, items: [...] }
 */
var API = 'https://apis.yes24.com/v1/goods';
var CACHE_SEC = 21600; // 6시간. 앱스 스크립트 캐시가 허용하는 가장 긴 시간
var BURST = 8;         // 한꺼번에 보내는 요청 수(예스24 기본 키는 초당 10회까지)

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'ping') return json_({ ok: true, key: !!key_() });
    if (!key_()) return json_({ ok: false, error: 'no-key' });
    if (p.action === 'search') return json_({ ok: true, items: search_(String(p.q || '')) });
    if (p.action === 'lookup') return json_({ ok: true, items: lookup_(String(p.ids || '')) });
    return json_({ ok: false, error: 'unknown-action' });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function key_() { return PropertiesService.getScriptProperties().getProperty('YES24_API_KEY') || ''; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

// 앱이 쓰는 항목만 남긴다.
function slim_(it) {
  return {
    itemId: it.itemId, isbn13: it.isbn13 || '', title: it.title || '', author: it.author || '',
    publisher: it.publisher || '', cover: it.cover || '', link: it.link || '', pages: it.pages || null
  };
}

function request_(path, params) {
  var qs = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
  return { url: API + path + '?' + qs, method: 'get', headers: { 'X-Api-Key': key_() }, muteHttpExceptions: true };
}

// 예스24 응답에서 책 목록을 꺼낸다. 찾는 책이 없으면(404) 빈 목록.
function items_(res) {
  var code = res.getResponseCode();
  if (code === 404) return [];
  if (code !== 200) throw new Error('yes24-' + code);
  var body = JSON.parse(res.getContentText());
  return (body && body.data && body.data.items) || [];
}

function search_(q) {
  q = q.replace(/\s+/g, ' ').trim();
  if (q.length < 2) return [];
  var cache = CacheService.getScriptCache();
  var ck = 's:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, q, Utilities.Charset.UTF_8));
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var r = request_('/itemList', { query: q, category: 'BOOK', pageSize: 20, detail: 'Y' });
  var items = items_(UrlFetchApp.fetch(r.url, r))
    .filter(function (it) { return it.adultYn !== 'Y' && it.itemId; })
    .map(slim_);
  put_(cache, ck, items);
  items.forEach(function (it) { put_(cache, 'i:' + it.itemId, it); });
  return items;
}

function lookup_(ids) {
  var list = ids.split(',').map(function (s) { return s.trim(); }).filter(function (s) { return /^\d+$/.test(s); }).slice(0, 40);
  if (!list.length) return [];
  var cache = CacheService.getScriptCache();
  var hits = cache.getAll(list.map(function (id) { return 'i:' + id; }));
  var out = [], miss = [];
  list.forEach(function (id) {
    var h = hits['i:' + id];
    if (h) out.push(JSON.parse(h)); else miss.push(id);
  });
  for (var i = 0; i < miss.length; i += BURST) {
    if (i > 0) Utilities.sleep(1100);
    var part = miss.slice(i, i + BURST);
    var res = UrlFetchApp.fetchAll(part.map(function (id) { return request_('/itemDetail', { searchType: 'ItemId', query: id, detail: 'Y' }); }));
    res.forEach(function (r) {
      try {
        var it = items_(r)[0];
        if (it) { it = slim_(it); put_(cache, 'i:' + it.itemId, it); out.push(it); }
      } catch (err) { /* 한 권이 실패해도 나머지는 돌려준다 */ }
    });
  }
  return out;
}

function put_(cache, key, value) {
  var text = JSON.stringify(value);
  if (text.length < 90000) cache.put(key, text, CACHE_SEC);
}

// 편집기에서 직접 실행해 키와 연결을 확인하는 함수(실행할 함수에서 testSearch 선택). 로그에 첫 책 제목이 나오면 성공.
// 이름이 밑줄(_)로 끝나는 함수는 실행 목록에 나오지 않으므로, 이 함수만 밑줄 없이 이름을 지었다.
function testSearch() {
  var items = search_('어린 왕자');
  Logger.log(items.length + '권 · ' + (items[0] ? items[0].title : '결과 없음'));
}
