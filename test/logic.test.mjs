// 규칙 계산 확인: node test/logic.test.mjs
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { seedConfig } from '../js/seed.js';

const cfg = seedConfig();
const done = extra => ({ status: 'done', finishedOn: '2027-03-10', rating: 4, recText: '', review: '', tpl: 'one', ...extra });
const long = n => '가'.repeat(1) + '나다라마바사아자차카타파하'.repeat(Math.ceil(n / 13)).slice(0, n - 1);

// 자동 인정 조건
assert.equal(L.meetsAuto(done({}), cfg), false, '추천 한마디도 감상문도 없으면 인정하지 않는다');
assert.equal(L.meetsAuto(done({ recText: long(20) }), cfg), true, '추천 한마디 20자면 인정');
assert.equal(L.meetsAuto(done({ recText: long(19) }), cfg), false, '19자는 부족');
assert.equal(L.meetsAuto(done({ review: long(20), tpl: 'one' }), cfg), true, '한 줄 평 20자면 인정');
assert.equal(L.meetsAuto(done({ review: long(149), tpl: 'scene' }), cfg), false, '마음에 남은 장면은 150자');
assert.equal(L.meetsAuto(done({ review: 'ㅋ'.repeat(40), tpl: 'one' }), cfg), false, '같은 글자 반복은 인정하지 않는다');
assert.equal(L.meetsAuto(done({ review: '왜 떠났을까?\n누가 도왔을까?\n나라면 어땠을까?', tpl: 'ask' }), cfg), true, '질문 만들기는 3줄');
assert.equal(L.meetsAuto(done({ recText: long(30), rating: 0 }), cfg), false, '별점이 없으면 인정하지 않는다');
assert.equal(L.meetsAuto({ ...done({ recText: long(30) }), status: 'reading' }, cfg), false, '읽는 중은 인정하지 않는다');

// 도장 상태
let r = L.restamp(null, done({ recText: long(25) }), cfg, 1000);
assert.equal(r.stamp, 'auto'); assert.equal(r.stampAt, 1000); assert.equal(L.recognized(r), true);
r = L.restamp({ stamp: 'revoked' }, done({ recText: long(60) }), cfg);
assert.equal(r.stamp, 'revoked', '회수된 기록은 고쳐 써도 자동으로 다시 찍히지 않는다');
assert.equal(r.resubmitted, true); assert.equal(L.recognized(r), false);
r = L.restamp({ stamp: 'teacher' }, done({}), cfg);
assert.equal(r.stamp, 'teacher', '교사가 찍은 도장은 그대로');
r = L.restamp({ stamp: 'auto', stampAt: 5 }, done({ recText: '짧음' }), cfg);
assert.equal(r.stamp, null, '조건이 깨지면 도장이 사라진다');

// 집계와 순위
const shelf = recs => ({ recs: Object.fromEntries(recs.map((x, i) => ['b' + i, { bookId: 'b' + i, ...x }])) });
const rec = (day, pages, stamp = 'auto') => ({ status: 'done', finishedOn: day, rating: 5, pages, stamp, doneAt: Date.parse(day + 'T03:00:00Z') });
const st = L.statsOf(shelf([rec('2027-03-08', 100), rec('2027-03-09', 50), rec('2027-03-20', 200), rec('2027-04-01', 300, 'revoked'), rec('2027-04-02', 80, null)]), () => '이야기');
assert.deepEqual([st.count, st.pages, st.weeks, st.genres], [3, 350, 2, 1], '회수·도장 전 기록은 세지 않는다');
assert.equal(L.statsOf(shelf([rec('2027-03-08', 100), rec('2027-05-01', 100)]), () => '', { from: '2027-04-01', to: '2027-12-31' }).count, 1, '집계 기간');
const ranked = L.rankSort([{ no: 1, count: 5, pages: 100, weeks: 3 }, { no: 2, count: 5, pages: 300, weeks: 1 }, { no: 3, count: 6, pages: 10, weeks: 1 }, { no: 4, count: 5, pages: 300, weeks: 2 }]);
assert.deepEqual(ranked.map(x => x.no), [3, 4, 2, 1], '권수 → 쪽수 → 기록한 주');

// 학급 목표
const goals = [{ target: 50, reward: 'A' }, { target: 120, reward: 'B' }];
assert.deepEqual((({ idx, remain, pct }) => [idx, remain, pct])(L.goalState(goals, 37)), [0, 13, 74]);
assert.deepEqual((({ idx, remain, pct }) => [idx, remain, pct])(L.goalState(goals, 50)), [1, 70, 0]);
assert.equal(L.goalState(goals, 120).allDone, true);
assert.equal(L.goalState([], 3).none, true);
assert.deepEqual(L.goalsPassed(goals, 49, 50).map(g => g.reward), ['A']);
assert.deepEqual(L.goalsPassed(goals, 50, 51), []);

// 그 밖
assert.equal(L.weekKey('2027-03-14'), '2027-03-08', '일요일은 그 주 월요일에 속한다');
assert.equal(L.longestWeekRun(['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-29', '2027-03-22']), 5);
assert.equal(L.longestWeekRun(['2027-03-01', '2027-03-15']), 1);
assert.equal(L.bingoLines({ 0: 'a', 1: 'b', 2: 'c', 4: 'd', 8: 'e' }), 2);
assert.equal(L.findBanned('너 진짜 바 보 야', cfg.banned), '바보');
assert.equal(L.findBanned('수영장 장면이 좋았어', cfg.banned), '');
assert.equal(L.semesterOf('2027-09-01'), 2); assert.equal(L.semesterOf('2028-02-10'), 2); assert.equal(L.semesterOf('2027-03-02'), 1);
console.log('규칙 계산 확인: 모두 통과');
