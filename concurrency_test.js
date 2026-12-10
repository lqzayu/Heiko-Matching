// 1人で「複数人が同時に使う」状況を試すテスト。テスト用アカウントを使い、同じ瞬間にまとめて送って結果を確かめる。
//   TEST_USERS="id1,id2,id3" TEST_PASSWORD=（テスト用の共通パスワード） k6 run concurrency_test.js
// 本番に募集とメッセージが実際に保存される。募集とメモは最後に消すが、メッセージはシートに残る。
import http from 'k6/http';
import { check, sleep, fail } from 'k6';

export const options = {
  batch: 100,
  batchPerHost: 100, // 全員分を本当に同時に送る
  // 人数が多いと、順番に行うログインや確認に時間がかかる
  setupTimeout: '600s',
  teardownTimeout: '600s',
  scenarios: { main: { executor: 'shared-iterations', vus: 1, iterations: 1, maxDuration: '30m' } },
  thresholds: { checks: ['rate==1.00'] },
};

const GAS_URL = __ENV.GAS_URL || 'https://script.google.com/macros/s/AKfycbyQgkizdGw9MiZjxtlxAHpfMXw5ehLfj9HkzDcR9YLRo1Cm11kfEp4cWYqnNBdDR96w/exec';
const IDS = (__ENV.TEST_USERS || '').split(',').map(id => id.trim()).filter(Boolean);
const PASSWORD = __ENV.TEST_PASSWORD || '';

const request = body => ({ method: 'POST', url: GAS_URL, body: JSON.stringify(body), params: { headers: { 'Content-Type': 'text/plain;charset=UTF-8' } } });
const read = response => {
  try { return response.json(); } catch (error) { return { status: 'error', message: `HTTP ${response.status}（JSONではない応答）` }; }
};
const send = body => read(http.post(GAS_URL, JSON.stringify(body), request(body).params));
const together = bodies => http.batch(bodies.map(request)).map(read);
// 全員分が成功したかを確かめ、失敗した理由を表示する
function allOk(label, results) {
  results.filter(r => r.status !== 'success').forEach(r => console.error(`${label}: ${r.message}`));
  check(results, { [label]: list => list.every(r => r.status === 'success') });
}

export function setup() {
  if (IDS.length < 3 || !PASSWORD) fail('TEST_USERS に3つ以上のID、TEST_PASSWORD にパスワードを指定してください');
  if (IDS.some(id => id.toLowerCase() === 'admin')) fail('管理者アカウントは使わないでください');
  const users = IDS.map(id => {
    const result = send({ mode: 'login', email: id, password: PASSWORD });
    if (result.status !== 'success') fail(`${id} でログインできません: ${result.message}`);
    return { id: result.message.userId, token: result.message.sessionToken };
  });
  // 本番のGASが古いままだと意味のある結果にならないので、何も投稿する前に止める
  const memo = send({ mode: 'getMemo', userId: users[0].id, sessionToken: users[0].token });
  if (memo.status !== 'success') fail(`本番のGASが古いようです。再デプロイしてから実行してください（${memo.message}）`);
  return users;
}

export default function (users) {
  const run = Date.now().toString(36);
  const auth = u => ({ sessionToken: u.token });
  const post = (u, content) => ({ mode: 'postRecruitment', email: u.id, content, tags: 'テスト', durationMinutes: 15, ...auth(u) });
  const remove = u => ({ mode: 'deleteRecruitment', email: u.id, ...auth(u) });
  const posts = () => {
    const result = send({ mode: 'getRecruitments', email: users[0].id, ...auth(users[0]) });
    return result.status === 'success' ? result.message.filter(p => users.some(u => u.id === p.email)) : [];
  };
  const exactly = (list, owners, content) => {
    const ok = list.length === owners.length && owners.every(u => list.filter(p => p.email === u.id && p.content === content(u)).length === 1);
    // 失敗したときは、実際に何が残っていたかを表示する
    if (!ok) console.error(`期待: ${owners.map(u => u.id).join(', ')} が1件ずつ / 実際: ${list.map(p => `${p.email}「${p.content}」`).join(', ') || 'なし'}`);
    return ok;
  };

  // 1. 全員が同時に募集を投稿する
  const first = u => `【テスト】初回 ${u.id} ${run}`;
  allOk('同時投稿が全部成功', together(users.map(u => post(u, first(u)))));
  sleep(2);
  check(posts(), { '全員の募集が1件ずつある': list => exactly(list, users, first) });

  // 2. 半分が削除し、残りが同時に書き直す
  const leaving = users.filter((_, i) => i % 2 === 0);
  const staying = users.filter((_, i) => i % 2 === 1);
  const second = u => `【テスト】更新 ${u.id} ${run}`;
  allOk('同時の削除と更新が全部成功', together([...leaving.map(remove), ...staying.map(u => post(u, second(u)))]));
  sleep(2);
  check(posts(), { '残る人の募集だけが正しく残る': list => exactly(list, staying, second) });

  // 3. 同じ人が2台から同時に投稿しても、二重にならない
  const twin = leaving[0];
  allOk('2台からの同時投稿が成功', together([post(twin, `【テスト】A ${run}`), post(twin, `【テスト】B ${run}`)]));
  sleep(2);
  check(posts(), { '同じ人の募集は1件だけ': list => list.filter(p => p.email === twin.id).length === 1 });

  // 4. 全員が1人にメッセージを送り、同じものも送り直す
  const target = users[0];
  const senders = users.slice(1);
  const message = u => ({ mode: 'sendMessage', from: u.id, to: target.id, text: `【テスト】${u.id} ${run}`, requestId: `ct-${run}-${users.indexOf(u)}`, ...auth(u) });
  allOk('同時送信が全部成功', together([...senders.map(message), ...senders.slice(0, 2).map(message)]));
  sleep(3);
  senders.forEach(u => {
    const result = send({ mode: 'getMessages', user1: target.id, user2: u.id, ...auth(target) });
    const count = result.status === 'success' ? result.message.filter(m => m.text === message(u).text).length : -1;
    if (count !== 1) console.error(`${u.id} のメッセージ: 1件のはずが ${count < 0 ? result.message : `${count}件`}`);
    check(count, { 'メッセージが欠けも二重もなく届く': n => n === 1 });
  });

  // 5. 全員が同時にメモを保存する
  const memo = u => `テストメモ ${u.id} ${run}`;
  allOk('メモの同時保存が全部成功', together(users.map(u => ({ mode: 'saveMemo', userId: u.id, text: memo(u), ...auth(u) }))));
  sleep(2);
  users.forEach(u => {
    const result = send({ mode: 'getMemo', userId: u.id, ...auth(u) });
    const ok = result.status === 'success' && result.message.text === memo(u);
    if (!ok) console.error(`${u.id} のメモ: ${result.status === 'success' ? `「${result.message.text}」` : result.message}`);
    check(ok, { '自分のメモが正しく読める': value => value });
  });
}

// 後片付けは、混み合って失敗した分を1件ずつやり直す（テストの募集を残さないため）
function cleanUp(bodies) {
  together(bodies).forEach((result, i) => {
    for (let n = 0; n < 3 && result.status !== 'success'; n++) { sleep(2); result = send(bodies[i]); }
    if (result.status !== 'success') console.error(`後片付けに失敗（手で確認してください）: ${bodies[i].email || bodies[i].userId} ${result.message}`);
  });
}

export function teardown(users) {
  // 二重に保存されていた場合に備えて、2回消す
  for (let i = 0; i < 2; i++) cleanUp(users.map(u => ({ mode: 'deleteRecruitment', email: u.id, sessionToken: u.token })));
  cleanUp(users.map(u => ({ mode: 'saveMemo', userId: u.id, text: '', sessionToken: u.token })));
}
