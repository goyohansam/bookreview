// 연습 모드에서 학생·교사 흐름을 눌러 보는 확인용 스크립트 (개발할 때만 쓴다)
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const base = 'http://localhost:8765/?demo';
const shot = process.argv[2] || '/tmp/shots';
const errors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1194, height: 834 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '-', e.message.split('\n')[0]); errors.push(name); await page.screenshot({ path: `${shot}/FAIL-${name}.png` }); } };
const click = (sel, opt) => page.click(sel, { timeout: 4000, ...opt });
const act = (a, extra = '') => click(`[data-act="${a}"]${extra}`);
const login = async no => { await click(`.num[data-no="${no}"]`); for (const k of '0000') await click(`.key[data-k="${k}"]`); await page.waitForSelector('.home'); };
const record = async (q, { rating = 5, level = 'must', recText, review, quote } = {}) => {
  await act('recNew'); await page.fill('[data-in="dq"]', q); await act('recSearch');
  await click('.pick >> nth=0');
  await click(`.star-btn[data-v="${rating}"]`);
  await click('.chip-btn[data-k="genre"] >> nth=0');
  if (level) await click(`[data-k="recLevel"][data-v="${level}"]`);
  if (recText) await page.fill('[data-k="recText"]', recText);
  if (review) { await act('recToReview'); await page.fill('[data-k="review"]', review); if (quote) await page.fill('[data-k="quote"]', quote); }
  await act('recSave');
  await page.waitForSelector('.sheet.wide', { state: 'detached' });
};

await page.goto(base); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.goto(base);
await page.waitForSelector('.login');
await page.screenshot({ path: `${shot}/01-login.png` });
await step('학생 7번 로그인', () => login(7));
await step('책 기록(추천+감상문)', () => record('달빛', { recText: '물속 장면이 정말 아름다워서 여름마다 다시 읽고 싶은 책이야.', review: '달빛이 비치는 수영장에서 친구를 기다리는 장면이 가장 기억에 남는다.', quote: '물은 기다리는 사람의 편이야.' }));
await step('두 번째 책', () => record('구름', { rating: 4, level: 'good', recText: '편지를 배달하는 구름이 귀엽고 마지막에 깜짝 놀랄 비밀이 있어.' }));
await step('도장 없는 기록', () => record('발명', { rating: 3, level: '' }));
await step('읽는 중 기록', async () => { await act('recNew'); await page.fill('[data-in="dq"]', '고양이'); await act('recSearch'); await click('.pick >> nth=0'); await click('[data-k="status"][data-v="reading"]'); await act('recSave'); await page.waitForSelector('.sheet.wide', { state: 'detached' }); });
await step('직접 입력 책', async () => { await act('recNew'); await page.fill('[data-in="dq"]', '우리 동네 새 도감'); await act('recManual'); await page.fill('[data-k="author"]', '우리 반'); await click('.sw.ic-sw[data-v="bird"]'); await act('recManualNext'); await click('.star-btn[data-v="4"]'); await page.fill('[data-k="recText"]', '동네에서 볼 수 있는 새를 사진으로 알려 줘서 산책이 즐거워져.'); await act('recSave'); await page.waitForSelector('.sheet.wide', { state: 'detached' }); });
await page.waitForTimeout(400); await page.screenshot({ path: `${shot}/02-home.png` });
await step('내 책장', async () => { await click('.tile.green'); await page.waitForSelector('.shelf-main'); });
await page.screenshot({ path: `${shot}/03-shelf.png` });
await step('내 기록 보기', async () => { await click('.featured .bk'); await page.waitForSelector('.sheet'); await page.screenshot({ path: `${shot}/04-myrec.png` }); await act('closeModal'); });
await step('배지 탭', async () => { await click('.tab[data-t="badges"]'); await page.waitForSelector('.badges'); });
await step('다른 학생 12번', async () => { await act('nav', '[data-v="home"]'); await act('logout'); await login(12); });
await step('친구 추천 책 → 읽고 싶어요', async () => { await click('.tile.yellow'); await page.waitForSelector('.rec-card'); await page.screenshot({ path: `${shot}/05-recs.png` }); await act('wantBook'); await page.waitForSelector('.rec-card .pill.green'); });
await step('감상문 칭찬과 댓글', async () => {
  await act('nav', '[data-v="home"]'); await click('.tile.purple'); await page.waitForSelector('.fd');
  await click('.stk[data-s="2"]'); await page.waitForSelector('.stk.on');
  await act('cmOpen'); await page.waitForSelector('.etq'); await act('etqAgree'); await page.fill('#cm-in', '수영장 장면을 나도 좋아해!'); await act('cmSend');
  await page.waitForSelector('.cms .cm');
  await act('cmOpen'); await page.fill('#cm-in', '이 바보 같은 책'); await act('cmSend'); await page.waitForSelector('.note.warn'); await act('closeModal');
});
await page.screenshot({ path: `${shot}/06-feed.png` });
await step('우리 반 책장', async () => { await act('nav', '[data-v="home"]'); await click('.tile.blue'); await page.waitForSelector('.stands'); await page.screenshot({ path: `${shot}/07-class.png` }); await click('.stands .bk >> nth=0'); await page.waitForSelector('.sheet'); await act('closeModal'); });
await step('추천받은 책 다 읽기(12번)', async () => { await act('nav', '[data-v="home"]'); await click('.tile.green'); await click('.tab[data-t="want"]'); await click('.stands .bk'); await click('[data-k="status"][data-v="done"]'); await click('.star-btn[data-v="5"]'); await page.fill('[data-k="recText"]', '추천받아 읽었는데 정말 재미있어서 단숨에 다 읽었어요.'); await act('recSave'); await page.waitForSelector('.sheet.wide', { state: 'detached' }); });
await step('교사 화면 들어가기', async () => { await act('nav', '[data-v="home"]'); await act('teacherGate'); await page.fill('[data-in="gate"]', '2026'); await act('gateOk'); await page.waitForSelector('.teacher'); });
await page.screenshot({ path: `${shot}/08-teacher-check.png`, fullPage: true });
await step('도장 회수', async () => { await click('[data-act="tAsk"][data-kind="revoke"] >> nth=0'); await page.fill('[data-in="tAsk"]', '좋았던 점을 한 가지만 더 써 볼까요?'); await act('tAskOk'); await page.waitForSelector('.sheet', { state: 'detached' }); });
await step('모두 확인함', async () => { await act('tSeenAll'); await page.waitForTimeout(300); });
await step('학급 현황', async () => { await click('.tab[data-t="class"]'); await page.waitForSelector('.tbl'); await page.screenshot({ path: `${shot}/09-teacher-class.png`, fullPage: true }); await click('[data-act="tStudent"] >> nth=0'); await page.waitForSelector('.ysum'); await act('closeModal'); });
await step('온책읽기 열기', async () => {
  await click('.tab[data-t="onbook"]'); await act('pickOpen'); await page.fill('[data-k="q"]', '고래'); await act('pickSearch'); await click('.pick >> nth=0');
  await page.waitForSelector('.ob-edit'); await page.fill('[data-p="sessions.0.range"]', '1~3장'); await page.fill('[data-p="sessions.0.q1"]', '고래는 왜 도서관에 왔을까요?'); await page.keyboard.press('Tab');
  await page.waitForTimeout(300); await act('obToggle'); await page.waitForTimeout(300); await act('obSessAdd'); await page.waitForTimeout(300);
});
await page.screenshot({ path: `${shot}/10-teacher-onbook.png`, fullPage: true });
await step('댓글 관리', async () => { await click('.tab[data-t="comments"]'); await page.waitForSelector('.trow'); });
await step('다독상', async () => { await click('.tab[data-t="award"]'); await page.waitForSelector('.tbl'); await page.screenshot({ path: `${shot}/11-teacher-award.png`, fullPage: true }); });
await step('설정 탭들', async () => {
  await click('.tab[data-t="settings"]');
  for (const s of ['templates', 'goals', 'talk', 'books', 'search', 'bingo', 'year', 'roster']) { await click(`.tab[data-s="${s}"]`); await page.waitForTimeout(120); }
  await page.fill('[data-no="7"][data-k="name"]', '하늘'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  await click('.tab[data-s="goals"]'); await page.fill('[data-p="goals.0.target"]', '4'); await page.keyboard.press('Tab'); await page.fill('[data-p="goals.0.reward"]', '새 보드게임 하나 열기'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  await click('.tab[data-s="bingo"]'); await act('bingoOpen'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${shot}/12-teacher-settings.png`, fullPage: true });
});
await step('학생 온책읽기(7번)', async () => {
  await act('leaveTeacher'); await page.waitForSelector('.home'); await act('logout'); await login(7);
  await page.screenshot({ path: `${shot}/13-home-after.png` });
  await click('.tile.lime'); await page.waitForSelector('.ob-head');
  await page.fill('[data-k="predict"]', '고래가 책을 읽으러 오는 이야기 같다.'); await act('obPredict'); await page.waitForTimeout(200);
  await page.fill('[data-k="0_a1"]', '바다에는 책이 없어서 궁금했기 때문이다.'); await act('obSubmit'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${shot}/14-onbook.png`, fullPage: true });
});
await step('목표 달성 축하', async () => { await act('nav', '[data-v="home"]'); await record('씨앗', { rating: 5, level: 'must', recText: '씨앗을 지키는 탐험대가 멋있어서 과학을 좋아하는 친구에게 추천해.' }).catch(async () => {}); await page.waitForSelector('.reward', { timeout: 3000 }); await page.screenshot({ path: `${shot}/15-celebrate.png` }); await act('closeModal'); });
await step('이달의 도전', async () => { await act('nav', '[data-v="bingo"]'); await page.waitForSelector('.bingo'); await click('.bg-cell >> nth=0'); await click('.sheet .bk >> nth=0'); await page.waitForSelector('.bg-cell.on'); await page.screenshot({ path: `${shot}/16-bingo.png` }); });
await step('회수된 기록 고쳐 쓰기', async () => { await act('nav', '[data-v="home"]'); await act('logout'); await login(12); await page.screenshot({ path: `${shot}/17a-home-12.png` }); await click('.tile.green'); await click('.tab[data-t="done"]'); await page.waitForSelector('.shelf-main'); await click('.pill.warn'); await page.waitForSelector('.note.warn'); await act('recEdit'); await page.fill('[data-k="recText"]', '수영장 물빛 묘사가 아름답고, 친구를 기다리는 마음이 잘 느껴졌어요.'); await act('recSave'); await page.waitForSelector('.pill.wait'); await page.screenshot({ path: `${shot}/17-shelf-after.png` }); });
await step('교사: 다시 봐 주세요 → 도장 찍기', async () => { await act('nav', '[data-v="home"]'); await act('teacherGate'); await page.waitForSelector('.teacher'); await click('.tab[data-t="check"]'); await page.waitForSelector('text=다시 봐 주세요'); await page.screenshot({ path: `${shot}/17b-teacher-resub.png` }); await act('tStamp'); await page.waitForTimeout(300); await act('leaveTeacher'); await page.waitForSelector('.home'); });
await step('휴대폰 폭', async () => { await page.setViewportSize({ width: 390, height: 780 }); await page.screenshot({ path: `${shot}/18-phone-home.png`, fullPage: true }); await click('.tile.green'); await page.screenshot({ path: `${shot}/19-phone-shelf.png`, fullPage: true }); });
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO ERRORS');
await browser.close();
