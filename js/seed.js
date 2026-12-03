// 앱을 처음 실행할 때 넣는 초기 데이터. 모두 교사 화면에서 고칠 수 있다.
import { schoolYear } from './logic.js';

const STUDENT_NOS = [
  ...Array.from({ length: 13 }, (_, i) => i + 1),
  ...Array.from({ length: 13 }, (_, i) => i + 31)
];
// 보드게임 탐험대와 같은 모양(app/students). 그 앱이 먼저 만들어 두었으면 그대로 쓴다.
export const seedStudents = () => ({
  list: STUDENT_NOS.map(no => ({ no, name: '', pin: '0000', excluded: false }))
});

export const GENRES = ['이야기', '지식정보', '역사·인물', '시', '만화', '그 밖'];
export const STICKERS = ['나도 읽고 싶어', '생각이 깊어', '표현이 멋져', '나도 그렇게 느꼈어'];
export const REC_LEVELS = [['must', '꼭 읽어 봐'], ['good', '읽어 볼 만해'], ['soso', '글쎄']];
export const COVER_COLORS = ['#7FB8E6', '#FFD84D', '#8FCB9B', '#B9A6E0', '#9AD0F5', '#2F7552', '#2F5D8A', '#5B4FC4'];
export const COVER_ICONS = ['star', 'heart', 'leaf', 'moon', 'sun', 'bird', 'fish', 'rocket'];

const T = (id, name, questions, min, minLines) => ({ id, name, questions, min, minLines: minLines || 0, hidden: false });
export const seedTemplates = () => [
  T('one', '한 줄 평', ['이 책을 한 문장으로 말한다면?'], 20),
  T('scene', '마음에 남은 장면', ['어떤 장면이 가장 기억에 남나요?', '왜 그 장면이 마음에 남았나요?', '그때 나라면 어떻게 했을까요?'], 150),
  T('sentence', '책 속 한 문장', ['옮겨 적고 싶은 문장은 무엇인가요? (아래 칸에 적어요)', '그 문장을 고른 까닭은?'], 100),
  T('letter', '인물에게 쓰는 편지', ['누구에게 쓰나요?', '칭찬하거나 묻고 싶은 것은?', '내 이야기도 들려준다면?'], 200),
  T('ifme', '내가 주인공이라면', ['주인공과 내가 닮은 점, 다른 점은?', '같은 일을 겪었다면 나는 어떤 선택을 했을까요?'], 200),
  T('after', '뒷이야기 상상하기', ['이야기가 끝난 뒤 인물들은 어떻게 지낼까요?', '결말을 바꾼다면?'], 200),
  T('know', '새로 알게 된 것(지식책)', ['새로 알게 된 것 세 가지는?', '놀라웠던 사실은?', '더 알고 싶은 것은?'], 150),
  T('ask', '질문 만들기', ['책을 읽고 생긴 질문 세 가지를 한 줄에 하나씩 써요', '친구와 이야기 나누고 싶은 질문은?'], 0, 3),
  T('ad', '책 광고 만들기', ['이 책의 매력 포인트는?', '광고 문구 한 줄은?', '누가 읽으면 좋을까요?'], 100),
  T('free', '자유 감상문', [], 200)
];

export const seedConfig = () => ({
  appName: '책숲',
  year: schoolYear(),
  teacherCode: '2026', // 보드게임 탐험대에 인증번호가 있으면 그것을 먼저 쓴다
  recMin: 20,
  proxyUrl: '',          // 구글 앱스 스크립트 중계 서버 주소
  storeBookInfo: false,  // 예스24가 허용하면 켠다: 제목·지은이·표지 주소를 함께 저장
  goals: [{ target: 50, reward: '' }, { target: 120, reward: '' }, { target: 200, reward: '' }],
  etiquette: ['친구의 생각을 존중해요', '좋은 점을 먼저 찾아 말해요', '얼굴을 보고 할 수 없는 말은 쓰지 않아요'],
  starters: ['~한 점이 좋았어', '나는 ~라고 생각했어', '~가 궁금해', '나도 ~한 적이 있어'],
  banned: ['바보', '멍청', '꺼져', '닥쳐', '죽어', '재수없', '찐따', '병신', '시발', '씨발', '존나', '개새', '미친놈', '미친년'],
  templates: seedTemplates(),
  genres: GENRES,
  bingo: {
    month: '',
    cells: ['친구가 추천한 책', '지식정보책 한 권', '처음 읽는 작가의 책', '시집 한 권', '200쪽 넘는 책', '역사·인물 책', '학급 문고에서 고른 책', '감상문을 쓴 책', '친구에게 추천한 책']
  },
  award: { from: '', to: '' },
  slowDays: 21
});

export const seedBooks = () => ({ list: [] });
export const seedOnbooks = () => ({ list: [] });
