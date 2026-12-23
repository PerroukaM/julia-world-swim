// Checks the Firestore rules against the local emulators.
//   npx firebase-tools emulators:start --only auth,firestore --project demo-julia
//   node tools/test-rules.js
const AUTH = 'http://localhost:9099/identitytoolkit.googleapis.com/v1';
const DB = 'projects/demo-julia/databases/(default)';
const DOCS = `http://localhost:8085/v1/${DB}/documents`;
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(label, cond) { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) failures++; }

async function req(url, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const S = (v) => ({ stringValue: v }), I = (v) => ({ integerValue: String(v) }), B = (v) => ({ booleanValue: v });
// P: '' for the main game, 'rec_' for the recruitment version (both run below)
let P = '';
const name = (p) => `${DB}/documents/${P}${p}`;
const now = (f) => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' });
const commit = (writes, token) => req(`${DOCS}:commit`, { method: 'POST', token, body: { writes } });
const ok = (r) => r.status === 200;

async function anon() { const r = await req(`${AUTH}/accounts:signUp?key=k`, { method: 'POST', body: { returnSecureToken: true } }); return { uid: r.data.localId, token: r.data.idToken }; }
async function register(u, username, phone = '+351912345678', extra = {}) {
  return commit([
    { update: { name: name(`usernames/${username.toLowerCase()}`), fields: { uid: S(u.uid) } }, currentDocument: { exists: false } },
    { update: { name: name(`players/${u.uid}`), fields: { username: S(username), phone: S(phone), consent: B(true), ...extra } }, currentDocument: { exists: false }, updateTransforms: [now('createdAt')] },
  ], u.token);
}
const start = (u) => commit([{ update: { name: name(`games/${u.uid}`), fields: { used: B(false) } }, updateTransforms: [now('startedAt')] }], u.token);
function finish(u, username, score, { scoreDoc = true, best = score, countries = 3, round = null } = {}) {
  const w = [{ update: { name: name(`games/${u.uid}`), fields: { used: B(true), score: I(score), countries: I(countries), stamps: I(5) } }, updateMask: { fieldPaths: ['used', 'score', 'countries', 'stamps'] }, updateTransforms: [now('endedAt')] }];
  if (scoreDoc) w.push({ update: { name: name(`scores/${u.uid}`), fields: { username: S(username), best: I(best), countries: I(countries) } }, updateTransforms: [now('updatedAt')] });
  // round: also write the history entry ({ uid, score, countries, stamps } overrides)
  if (round) {
    const r = { uid: u.uid, score, countries, stamps: 5, ...round };
    w.push({ update: { name: name(`rounds/${u.uid}_${Math.random().toString(36).slice(2)}`), fields: { uid: S(r.uid), score: I(r.score), countries: I(r.countries), stamps: I(r.stamps) } }, currentDocument: { exists: false }, updateTransforms: [now('endedAt')] });
  }
  return commit(w, u.token);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // fresh database + rules with a test admin
  await req(`http://localhost:8085/emulator/v1/projects/demo-julia/databases/(default)/documents`, { method: 'DELETE' });
  await req('http://localhost:9099/emulator/v1/projects/demo-julia/accounts', { method: 'DELETE' });
  const admin = await req(`${AUTH}/accounts:signUp?key=k`, { method: 'POST', body: { email: 'admin@example.com', password: 'secret123', returnSecureToken: true } });
  const adminUser = { uid: admin.data.localId, token: admin.data.idToken };
  const rules = fs.readFileSync(path.join(__dirname, '../firebase/firestore.rules'), 'utf8').replace(/request\.auth\.uid in \[[^\]]*\]/, `request.auth.uid in ['${adminUser.uid}']`);
  const put = await req('http://localhost:8085/emulator/v1/projects/demo-julia:securityRules', { method: 'PUT', body: { rules: { files: [{ name: 'firestore.rules', content: rules }] } } });
  check('rules compile and load', ok(put));

  let firstAna = null;
  for (P of ['', 'rec_']) {
  console.log(`\n════ ${P ? 'Recruitment version (rec_ collections)' : 'Main game'} ════`);
  const ana = await anon(), bob = await anon(), eve = await anon();

  console.log('\nRegistration');
  check('Ana registers', ok(await register(ana, 'Ana')));
  check('Bob cannot take "ana" (any case)', !ok(await register(bob, 'ANA')));
  check('Bob registers', ok(await register(bob, 'Bob', '+351934000111')));
  check('Ana cannot register a second username', !ok(await register(ana, 'Ana2')));
  check('invalid phone refused', !ok(await register(eve, 'Eve', '12ab')));
  check('extra fields refused', !ok(await register(eve, 'Eve', '+351911111111', { best: I(9999) })));
  check('username/player mismatch refused', !ok(await commit([
    { update: { name: name('usernames/zed'), fields: { uid: S(eve.uid) } }, currentDocument: { exists: false } },
    { update: { name: name(`players/${eve.uid}`), fields: { username: S('Other'), phone: S('+351911111111'), consent: B(true) } }, updateTransforms: [now('createdAt')] },
  ], eve.token)));
  check('no consent refused', !ok(await commit([
    { update: { name: name('usernames/eve'), fields: { uid: S(eve.uid) } }, currentDocument: { exists: false } },
    { update: { name: name(`players/${eve.uid}`), fields: { username: S('Eve'), phone: S('+351911111111'), consent: B(false) } }, updateTransforms: [now('createdAt')] },
  ], eve.token)));

  console.log('\nPrivacy');
  check('Ana can read her own profile', ok(await req(`${DOCS}/${P}players/${ana.uid}`, { token: ana.token })));
  check('Bob cannot read Ana\'s phone', !ok(await req(`${DOCS}/${P}players/${ana.uid}`, { token: bob.token })));
  check('anonymous visitors cannot list players', !ok(await req(`${DOCS}/${P}players`)));
  check('Ana cannot change her profile', !ok(await commit([{ update: { name: name(`players/${ana.uid}`), fields: { username: S('Ana'), phone: S('+351900000000'), consent: B(true) } }, updateMask: { fieldPaths: ['phone'] } }], ana.token)));
  check('admin can list players', ok(await req(`${DOCS}/${P}players`, { token: adminUser.token })));

  console.log('\nScores');
  check('unregistered player cannot start a round', !ok(await start(eve)));
  check('Ana starts a round', ok(await start(ana)));
  check('Ana cannot write a score without finishing a round', !ok(await commit([{ update: { name: name(`scores/${ana.uid}`), fields: { username: S('Ana'), best: I(100), countries: I(3) } }, updateTransforms: [now('updatedAt')] }], ana.token)));
  check('impossible score right after start is refused', !ok(await finish(ana, 'Ana', 5000)));
  check('score that doesn\'t match the round is refused', !ok(await finish(ana, 'Ana', 120, { best: 900 })));
  check('score under another username is refused', !ok(await finish(ana, 'Bob', 120)));
  check('Ana finishes with 120', ok(await finish(ana, 'Ana', 120)));
  check('the same round cannot be submitted twice', !ok(await finish(ana, 'Ana', 150)));
  check('Bob cannot write Ana\'s score', !ok(await commit([{ update: { name: name(`scores/${ana.uid}`), fields: { username: S('Ana'), best: I(1), countries: I(0) } }, updateTransforms: [now('updatedAt')] }], bob.token)));
  await start(ana);
  check('a lower score cannot overwrite the best', !ok(await finish(ana, 'Ana', 50)));
  check('...but the round still finishes without a leaderboard write', ok(await finish(ana, 'Ana', 50, { scoreDoc: false })));
  await start(bob); await sleep(1500);
  check('Bob finishes with 200', ok(await finish(bob, 'Bob', 200)));
  // A long run visits lots of the 112 countries.
  check('Bob starts another round', ok(await start(bob)));
  await sleep(1500);
  check('a round with 45 countries is saved', ok(await finish(bob, 'Bob', 300, { countries: 45 })));
  check('Bob starts another round', ok(await start(bob)));
  check('a round with more countries than exist is refused', !ok(await finish(bob, 'Bob', 300, { countries: 500 })));
  // Round history
  check('Bob starts a round', ok(await start(bob)));
  check('history entry with a different score is refused', !ok(await finish(bob, 'Bob', 20, { scoreDoc: false, round: { score: 999 } })));
  check('history entry in someone else\'s name is refused', !ok(await finish(bob, 'Bob', 20, { scoreDoc: false, round: { uid: ana.uid } })));
  check('a low round is saved with its history entry', ok(await finish(bob, 'Bob', 20, { scoreDoc: false, round: {} })));
  check('a history entry without finishing a round is refused', !ok(await commit([{ update: { name: name(`rounds/${bob.uid}_x`), fields: { uid: S(bob.uid), score: I(20), countries: I(3), stamps: I(5) } }, updateTransforms: [now('endedAt')] }], bob.token)));
  check('players cannot read the history', !ok(await req(`${DOCS}/${P}rounds`, { token: bob.token })));
  const hist = await req(`${DOCS}/${P}rounds`, { token: adminUser.token });
  check('admin can read the history', ok(hist) && (hist.data.documents || []).length === 1);
  check('anyone can read the leaderboard', ok(await req(`${DOCS}/${P}scores`)));
  check('anyone can count usernames', ok(await req(`${DOCS}:runAggregationQuery`, { method: 'POST', body: { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: P + 'usernames' }] }, aggregations: [{ alias: 'n', count: {} }] } } })));
  check('players cannot delete leaderboard entries', !ok(await req(`${DOCS}/${P}scores/${bob.uid}`, { method: 'DELETE', token: ana.token })));
  check('admin can delete a leaderboard entry', ok(await req(`${DOCS}/${P}scores/${bob.uid}`, { method: 'DELETE', token: adminUser.token })));
  if (!P) firstAna = ana;
  }

  console.log('\nThe two versions stay apart');
  P = '';
  check('anonymous visitors cannot list recruitment players', !ok(await req(`${DOCS}/rec_players`)));
  P = 'rec_';
  const kim = await anon();
  P = '';
  check('Kim registers in the main game', ok(await register(kim, 'Kim')));
  check('Kim\'s main-game round', ok(await start(kim)) && ok(await finish(kim, 'Kim', 40)));
  P = 'rec_';
  check('that main-game round cannot be posted to the recruitment leaderboard', !ok(await finish(kim, 'Kim', 40)));
  check('Kim can register in the recruitment version too, even with the same name', ok(await register(kim, 'Kim')));
  check('and play there', ok(await start(kim)) && ok(await finish(kim, 'Kim', 25, { round: {} })));
  P = '';
  const main = await req(`${DOCS}/scores/${kim.uid}`), rec = await req(`${DOCS}/rec_scores/${kim.uid}`);
  check('each leaderboard keeps its own score', main.data.fields && main.data.fields.best.integerValue === '40' && rec.data.fields && rec.data.fields.best.integerValue === '25');

  console.log(failures ? `\n${failures} FAILED` : '\nAll rules checks passed');
  process.exit(failures ? 1 : 0);
})();
