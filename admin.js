// Admin page: lists every registered player with phone and best score. Needs an admin UID in the rules.
(() => {
'use strict';
const { http, dec, AUTH, DOCS, apiKey } = window.JuliaAPI._internals;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let auth = JSON.parse(sessionStorage.getItem('julia-admin') || 'null');
let rows = [];

async function listAll(collectionId, token) {
  const out = [];
  let pageToken = '';
  do {
    const url = `${DOCS}/${collectionId}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const r = await http(url, { token });
    (r.documents || []).forEach((d) => out.push({ id: d.name.split('/').pop(), ...dec(d.fields) }));
    pageToken = r.nextPageToken || '';
  } while (pageToken);
  return out;
}

async function load() {
  if (!auth) return;
  if (Date.now() > auth.exp - 60000) { logout(); return; }
  $('#login').hidden = true;
  try {
    const [players, scores] = await Promise.all([listAll('players', auth.idToken), listAll('scores', auth.idToken)]);
    const best = Object.fromEntries(scores.map((s) => [s.id, s]));
    rows = players.map((p) => ({ ...p, best: best[p.id]?.best || 0, countries: best[p.id]?.countries || 0 }))
      .sort((a, b) => b.best - a.best || String(a.createdAt).localeCompare(String(b.createdAt)));
    render();
    $('#panel').hidden = false; $('#notAdmin').hidden = true;
  } catch (e) {
    if (e.code === 'PERMISSION_DENIED') {
      $('#myUid').textContent = auth.uid;
      $('#notAdmin').hidden = false; $('#panel').hidden = true;
    } else {
      alert('Could not load players: ' + e.code);
    }
  }
}

function render() {
  const played = rows.filter((r) => r.best > 0).length;
  $('#summary').textContent = `${rows.length} registered · ${played} with a score`;
  $('#rows').innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.username)}</td><td><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></td><td class="num">${r.best}</td><td>${r.countries}</td><td>${esc(new Date(r.createdAt).toLocaleString())}</td></tr>`).join('')
    || '<tr><td colspan="6">No players yet.</td></tr>';
}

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
$('#csv').addEventListener('click', () => {
  const head = ['rank', 'username', 'phone', 'best', 'countries', 'registered'];
  const lines = [head, ...rows.map((r, i) => [i + 1, r.username, r.phone, r.best, r.countries, r.createdAt])]
    // A leading ' stops spreadsheets treating text such as "-cmd" as a formula.
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = `julia-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});
load();
})();
