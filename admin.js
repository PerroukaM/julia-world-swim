// Admin page: one row per person (accounts with the same phone number are grouped),
// with their highest score and the date/time of every round they played.
// Needs an admin UID in the rules.
(() => {
'use strict';
const { http, dec, AUTH, DOCS, apiKey } = window.JuliaAPI._internals;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let auth = JSON.parse(sessionStorage.getItem('julia-admin') || 'null');
let people = [];        // grouped by phone number, best first
let duplicateScores = [];   // leaderboard entries of the lower accounts of a person
const open = new Set();     // people whose round list is expanded

async function listAll(collectionId, token, optional = false) {
  const out = [];
  let pageToken = '';
  try {
    do {
      const url = `${DOCS}/${collectionId}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
      const r = await http(url, { token });
      (r.documents || []).forEach((d) => out.push({ id: d.name.split('/').pop(), ...dec(d.fields) }));
      pageToken = r.nextPageToken || '';
    } while (pageToken);
  } catch (e) {
    // the round history needs the newer database rules; without them, carry on without it
    if (optional && e.code === 'PERMISSION_DENIED') return null;
    throw e;
  }
  return out;
}

// Which accounts are the same person: the same number, however it was typed
// (+30 69…, 0030 69…, or 69… without the country code). A number without a country
// code joins a number with one only if exactly one such number matches it.
function phoneDigits(phone) {
  const raw = String(phone || '').trim();
  let d = raw.replace(/\D/g, '');
  const intl = raw.startsWith('+') || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  return { d, intl };
}
function personKeys(accounts) {
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const union = (a, b) => parent.set(find(a), find(b));
  const nums = accounts.map((a) => ({ id: a.id, ...phoneDigits(a.phone) }));
  nums.forEach((n) => parent.set(n.id, n.id));
  const byDigits = new Map();
  for (const n of nums) {
    if (!n.d) continue;
    if (byDigits.has(n.d)) union(n.id, byDigits.get(n.d)); else byDigits.set(n.d, n.id);
  }
  const intlNums = [...new Set(nums.filter((n) => n.intl).map((n) => n.d))];
  for (const n of nums) {
    if (n.intl || n.d.length < 7) continue;
    const matches = intlNums.filter((d) => d.endsWith(n.d) && d.length - n.d.length >= 1 && d.length - n.d.length <= 3);
    if (matches.length === 1) union(n.id, byDigits.get(matches[0]));
  }
  return Object.fromEntries(nums.map((n) => [n.id, find(n.id)]));
}

const pad = (n) => String(n).padStart(2, '0');
function when(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function group(players, scores, games, rounds) {
  const best = Object.fromEntries(scores.map((s) => [s.id, s]));
  const accounts = players.map((p) => ({ ...p, best: best[p.id]?.best || 0, countries: best[p.id]?.countries || 0,
    bestAt: best[p.id]?.updatedAt || '', onBoard: !!best[p.id], rounds: [] }));
  const byId = Object.fromEntries(accounts.map((a) => [a.id, a]));

  // every round: the history, plus each account's last round from before the history existed
  for (const r of rounds || []) {
    if (byId[r.uid]) byId[r.uid].rounds.push({ at: r.endedAt, score: r.score, countries: r.countries, stamps: r.stamps });
  }
  for (const g of games) {
    const a = byId[g.id];
    if (!a || !g.used || !g.endedAt || a.rounds.some((r) => r.at === g.endedAt)) continue;
    a.rounds.push({ at: g.endedAt, score: g.score || 0, countries: g.countries || 0, stamps: g.stamps || 0 });
  }

  const keyOf = personKeys(accounts);
  const groups = new Map();
  for (const a of accounts) {
    const k = keyOf[a.id];
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(a);
  }
  duplicateScores = [];
  people = [...groups.values()].map((accs) => {
    // the account to keep: highest score, then whoever reached it first
    accs.sort((a, b) => b.best - a.best || String(a.bestAt || a.createdAt).localeCompare(String(b.bestAt || b.createdAt)));
    const keep = accs[0];
    accs.slice(1).filter((a) => a.onBoard).forEach((a) => duplicateScores.push(a));
    const rounds = accs.flatMap((a) => a.rounds.map((r) => ({ ...r, username: a.username })))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const registered = accs.map((a) => a.createdAt).filter(Boolean).sort()[0] || '';
    return {
      key: keyOf[keep.id], username: keep.username, others: accs.slice(1).map((a) => a.username),
      phone: keep.phone, best: keep.best, countries: keep.countries, rounds, registered,
      lastPlayed: rounds[0]?.at || '', firstPlayed: rounds[rounds.length - 1]?.at || '',
    };
  }).sort((a, b) => b.best - a.best || String(a.registered).localeCompare(String(b.registered)));
}

// ── Which game: main (exchange programs) or the recruitment version ──
// The recruitment version keeps its data in collections starting with rec_.
const GAMES = { programs: { prefix: '', label: 'Programs', item: 'Countries' }, rec: { prefix: 'rec_', label: 'Recruitment', item: 'Values' } };
let which = GAMES[location.hash.slice(1)] ? location.hash.slice(1) : (localStorage.getItem('julia-admin-game') || 'programs');
if (!GAMES[which]) which = 'programs';
const P = () => GAMES[which].prefix;
function paintTabs() {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.game === which));
  $('#itemHead').textContent = GAMES[which].item;
  $('#innerItem') && ($('#innerItem').textContent = GAMES[which].item);
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.game === which) return;
  which = b.dataset.game; localStorage.setItem('julia-admin-game', which); history.replaceState(null, '', '#' + which);
  people = []; duplicateScores = []; open.clear(); $('#rows').innerHTML = '<tr><td colspan="8">Loading…</td></tr>'; $('#summary').textContent = '';
  paintTabs(); load();
}));
paintTabs();

async function load() {
  if (!auth) return;
  if (Date.now() > auth.exp - 60000) { logout(); return; }
  $('#login').hidden = true;
  try {
    $('#recNote').hidden = true;
    const [players, scores, games, rounds] = await Promise.all([
      listAll(P() + 'players', auth.idToken), listAll(P() + 'scores', auth.idToken),
      listAll(P() + 'games', auth.idToken), listAll(P() + 'rounds', auth.idToken, true),
    ]);
    group(players, scores, games, rounds);
    $('#historyNote').hidden = rounds !== null;
    render(players.length);
    $('#panel').hidden = false; $('#notAdmin').hidden = true;
  } catch (e) {
    if (e.code === 'PERMISSION_DENIED' && P()) {
      // The recruitment collections need the latest rules to be published.
      people = []; duplicateScores = []; render(0);
      $('#recNote').hidden = false; $('#historyNote').hidden = true;
      $('#panel').hidden = false; $('#notAdmin').hidden = true;
    } else if (e.code === 'PERMISSION_DENIED') {
      $('#myUid').textContent = auth.uid;
      $('#notAdmin').hidden = false; $('#panel').hidden = true;
    } else {
      alert('Could not load players: ' + e.code);
    }
  }
}

function render(accountCount) {
  const played = people.filter((p) => p.rounds.length || p.best > 0).length;
  const dupPeople = people.filter((p) => p.others.length).length;
  $('#summary').textContent = `${people.length} people (${accountCount} accounts) · ${played} played`
    + (dupPeople ? ` · ${dupPeople} with more than one account` : '');
  $('#dedupe').hidden = !duplicateScores.length;
  $('#dedupe').textContent = `Remove ${duplicateScores.length} duplicate${duplicateScores.length === 1 ? '' : 's'} from the leaderboard`;
  $('#rows').innerHTML = people.map((p, i) => {
    const also = p.others.length ? `<div class="also">⚠️ same number as: ${p.others.map(esc).join(', ')}</div>` : '';
    const n = p.rounds.length;
    const roundsCell = n ? `<button class="link" data-key="${esc(p.key)}">${n} round${n === 1 ? '' : 's'} ${open.has(p.key) ? '▴' : '▾'}</button>` : '0';
    const detail = open.has(p.key) ? `<tr class="detail"><td></td><td colspan="7"><table class="inner">
        <tr><th>Date / time</th><th>Username</th><th>Score</th><th>${GAMES[which].item}</th></tr>
        ${p.rounds.map((r) => `<tr class="${r.score === p.best ? 'top' : ''}"><td>${esc(when(r.at))}</td><td>${esc(r.username)}</td><td class="num">${r.score}</td><td>${r.countries}</td></tr>`).join('')}
      </table></td></tr>` : '';
    return `<tr class="${p.others.length ? 'dup' : ''}"><td>${i + 1}</td><td><b>${esc(p.username)}</b>${also}</td>`
      + `<td><a href="tel:${esc(p.phone)}">${esc(p.phone)}</a></td><td class="num">${p.best}</td><td>${p.countries}</td>`
      + `<td>${roundsCell}</td><td>${esc(when(p.lastPlayed))}</td><td>${esc(when(p.registered))}</td></tr>${detail}`;
  }).join('') || '<tr><td colspan="8">No players yet.</td></tr>';
}

$('#rows').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-key]');
  if (!b) return;
  const k = b.dataset.key;
  if (open.has(k)) open.delete(k); else open.add(k);
  render(people.reduce((n, p) => n + 1 + p.others.length, 0));
});

// Keep each person's highest score on the public leaderboard; their other accounts'
// entries are removed (the round history stays).
$('#dedupe').addEventListener('click', async () => {
  const list = duplicateScores.map((a) => `${a.username} (${a.best})`).join(', ');
  if (!confirm(`Remove these from the public leaderboard? Each person keeps their highest score.\n\n${list}`)) return;
  $('#dedupe').disabled = true;
  try {
    for (const a of duplicateScores) await http(`${DOCS}/${P()}scores/${a.id}`, { method: 'DELETE', token: auth.idToken });
  } catch (e) {
    alert('Could not remove all of them: ' + e.code);
  }
  $('#dedupe').disabled = false;
  load();
});

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginError').hidden = true;
  try {
    const r = await http(`${AUTH}/accounts:signInWithPassword?key=${apiKey}`, { method: 'POST', body: { email: $('#email').value, password: $('#password').value, returnSecureToken: true } });
    auth = { uid: r.localId, idToken: r.idToken, exp: Date.now() + r.expiresIn * 1000 };
    sessionStorage.setItem('julia-admin', JSON.stringify(auth));
    load();
  } catch (err) {
    $('#loginError').textContent = /PASSWORD|EMAIL|CREDENTIAL/.test(err.code) ? 'Wrong email or password.' : 'Sign-in failed: ' + err.code;
    $('#loginError').hidden = false;
  }
});

function logout() {
  auth = null; sessionStorage.removeItem('julia-admin');
  $('#panel').hidden = true; $('#notAdmin').hidden = true; $('#login').hidden = false;
}
$('#logout').addEventListener('click', logout);
$('#refresh').addEventListener('click', load);

function download(name, rows) {
  // A leading ' stops spreadsheets treating text such as "-cmd" as a formula.
  const lines = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv' }));
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}
$('#csv').addEventListener('click', () => download(which === 'rec' ? 'julia-recruitment-people' : 'julia-people', [
  ['rank', 'username', 'other usernames (same number)', 'phone', 'best', GAMES[which].item.toLowerCase(), 'rounds', 'first round', 'last round', 'registered', 'every round (date/time · score)'],
  ...people.map((p, i) => [i + 1, p.username, p.others.join('; '), p.phone, p.best, p.countries, p.rounds.length,
    when(p.firstPlayed), when(p.lastPlayed), when(p.registered),
    p.rounds.slice().reverse().map((r) => `${when(r.at)} · ${r.score}`).join('; ')]),
]));
$('#csvRounds').addEventListener('click', () => download(which === 'rec' ? 'julia-recruitment-rounds' : 'julia-rounds', [
  ['date/time', 'username', 'phone', 'score', GAMES[which].item.toLowerCase(), 'stamps'],
  ...people.flatMap((p) => p.rounds.map((r) => [when(r.at), r.username, p.phone, r.score, r.countries, r.stamps]))
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
]));
// Light / dark mode button
const themeBtn = $('#themeBtn');
const paintTheme = () => { const d = document.documentElement.classList.contains('dark'); themeBtn.textContent = d ? '☀️' : '🌙'; themeBtn.title = d ? 'Light mode' : 'Dark mode'; };
themeBtn.addEventListener('click', () => {
  const d = document.documentElement.classList.toggle('dark');
  localStorage.setItem('julia-admin-theme', d ? 'dark' : 'light');
  paintTheme();
});
paintTheme();
load();
})();
