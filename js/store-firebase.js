// Firestore 저장소 어댑터. 보드게임 탐험대와 같은 Firebase 프로젝트를 쓴다.
import { firebaseConfig, FIREBASE_VERSION as V } from './config.js';

export async function create() {
  const base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, fs, { getAuth, signInAnonymously }] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-firestore.js'),
    import(base + 'firebase-auth.js')
  ]);
  const app = initializeApp(firebaseConfig);
  await signInAnonymously(getAuth(app));
  // 값이 비어 있는(undefined) 항목은 저장할 때 건너뛴다.
  const db = fs.initializeFirestore(app, { ignoreUndefinedProperties: true });
  const ref = path => fs.doc(db, path);
  const rows = snap => snap.docs.map(d => ({ ...d.data(), id: d.id }));

  return {
    watchDoc(path, cb, onErr) {
      return fs.onSnapshot(ref(path), s => cb(s.exists() ? s.data() : null), onErr);
    },
    // 한 묶음에서 field 값이 value인 문서들을 지켜본다. cb에는 { 문서id: 내용 } 을 준다.
    watchCol(col, field, value, cb, onErr) {
      const q = fs.query(fs.collection(db, col), fs.where(field, '==', value));
      return fs.onSnapshot(q, snap => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = d.data(); });
        cb(map);
      }, onErr);
    },
    async getDoc(path) {
      const s = await fs.getDoc(ref(path));
      return s.exists() ? s.data() : null;
    },
    setDoc(path, data) { return fs.setDoc(ref(path), data); },
    // fn은 읽기를 모두 끝낸 뒤에 쓰기를 해야 한다(Firestore 트랜잭션 규칙).
    runTx(fn) {
      return fs.runTransaction(db, t => fn({
        get: async path => { const s = await t.get(ref(path)); return s.exists() ? s.data() : null; },
        set: (path, data) => { t.set(ref(path), data); }
      }));
    },
    async queryEq(col, field, value) {
      return rows(await fs.getDocs(fs.query(fs.collection(db, col), fs.where(field, '==', value))));
    }
  };
}
