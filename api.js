// Talks to Firebase (Authentication + Firestore) over their REST APIs. See firebase/SETUP.md.
// With no Firebase project configured it runs in demo mode: everything stays on this device.
(() => {
'use strict';
const C = window.JULIA_CONFIG || {};
const params = new URLSearchParams(location.search);
const fb = C.firebase || {};

// Local testing only: ?emulator uses the Firebase emulators on this machine.
// Never honoured on a real domain.
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const emu = isLocal && params.has('emulator');
const projectId = emu ? 'demo-julia' : fb.projectId;
const apiKey = emu ? 'demo-key' : fb.apiKey;
const AUTH = emu ? 'http://localhost:9099/identitytoolkit.googleapis.com/v1' : 'https://identitytoolkit.googleapis.com/v1';
const TOKEN = emu ? 'http://localhost:9099/securetoken.googleapis.com/v1' : 'https://securetoken.googleapis.com/v1';
const FS = emu ? 'http://localhost:8085' : 'https://firestore.googleapis.com';
const DB = `projects/${projectId}/databases/(default)`;
const DOCS = `${FS}/v1/${DB}/documents`;

// Demo mode and each Firebase project keep separate saved players, so a phone that
// played in demo mode is asked to register for real.
const KEY = 'julia-world-swim:' + (projectId && apiKey ? projectId : 'demo') + (C.mode ? ':' + C.mode : '');
// The recruitment version keeps its own data: collections named rec_players, rec_scores…
const P = C.dataPrefix || '';
const store = {
  get: (k, d = null) => { try { return JSON.parse(localStorage.getItem(`${KEY}:${k}`)) ?? d; } catch (_) { return d; } },
  set: (k, v) => localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v)),
  del: (k) => localStorage.removeItem(`${KEY}:${k}`),
};

// ── HTTP ────────────────────────────────────────────────────
class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}
async function http(url, { method = 'GET', body, token, form } = {}, retries = 2) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
      else if (body) headers['Content-Type'] = 'application/json';
      res = await fetch(url, { method, headers, body: form ? new URLSearchParams(form) : body ? JSON.stringify(body) : undefined });
    } catch (_) {
      if (attempt >= retries) throw new ApiError('network');
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      continue;
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    const err = Array.isArray(data) ? data[0]?.error : data.error;
    throw new ApiError(err?.status || err?.message || `http_${res.status}`, res.status);
  }
}

// ── Firestore values ────────────────────────────────────────
function enc(v) {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === 'number') return { doubleValue: v };
  if (v === null) return { nullValue: null };
  throw new Error('unsupported value');
}
const fields = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, enc(v)]));
function dec(f = {}) {
  const out = {};
  for (const [k, v] of Object.entries(f)) {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = v.doubleValue;
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else if ('timestampValue' in v) out[k] = v.timestampValue;
    else out[k] = null;
  }
  return out;
}
const name = (path) => `${DB}/documents/${path}`;
const serverTime = (field) => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });

// ── Anonymous sign-in, one account per phone ────────────────
async function session() {
  let s = store.get('session');
  if (!s) {
    const r = await http(`${AUTH}/accounts:signUp?key=${apiKey}`, { method: 'POST', body: { returnSecureToken: true } });
    s = { uid: r.localId, idToken: r.idToken, refreshToken: r.refreshToken, exp: Date.now() + r.expiresIn * 1000 };
    store.set('session', s);
  } else if (Date.now() > s.exp - 60000) {
    const r = await http(`${TOKEN}/token?key=${apiKey}`, { method: 'POST', form: { grant_type: 'refresh_token', refresh_token: s.refreshToken } });
    s = { uid: r.user_id, idToken: r.id_token, refreshToken: r.refresh_token, exp: Date.now() + r.expires_in * 1000 };
    store.set('session', s);
  }
  return s;
}

async function getDoc(path, token) {
  try { return dec((await http(`${DOCS}/${path}`, { token })).fields); }
  catch (e) { if (e.status === 404) return null; throw e; }
}
async function commit(writes, token) {
  return http(`${DOCS}:commit`, { method: 'POST', token, body: { writes } });
}

const BOARD_SIZE = Math.max(10, Math.min(100, C.leaderboardSize || 50));
async function topScores(limit = BOARD_SIZE) {
  const rows = await http(`${DOCS}:runQuery`, { method: 'POST', body: { structuredQuery: {
    from: [{ collectionId: P + 'scores' }],
    // Sorting on one field only: two fields would need a custom index in Firestore.
    orderBy: [{ field: { fieldPath: 'best' }, direction: 'DESCENDING' }],
    limit,
  } } });
  return rows.filter((r) => r.document).map((r) => {
    const d = dec(r.document.fields);
    return { id: r.document.name.split('/').pop().slice(0, 8), username: d.username, score: d.best, countries: d.countries || 0, at: d.updatedAt || '' };
  }).sort((a, b) => b.score - a.score || String(a.at).localeCompare(String(b.at))); // ties: who got there first
}
// The most recent leaderboard change: one read, so phones and the stand screen only
// download the full list when a score has changed (keeps within Firebase's free reads).
async function latestScoreChange() {
  const rows = await http(`${DOCS}:runQuery`, { method: 'POST', body: { structuredQuery: {
    from: [{ collectionId: P + 'scores' }],
    orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'DESCENDING' }],
    limit: 1,
  } } });
  const d = rows.find((r) => r.document);
  return d ? d.document.name + '@' + (d.document.fields.updatedAt?.timestampValue || '') : 'none';
}
let boardCache = null;   // { top, stamp, at }
const FULL_REFRESH_MS = 120000;   // re-download anyway every 2 minutes (e.g. after an admin deletes a score)

async function count(collectionId, where) {
  const q = { from: [{ collectionId }] };
  if (where) q.where = where;
  const r = await http(`${DOCS}:runAggregationQuery`, { method: 'POST', body: { structuredAggregationQuery: { structuredQuery: q, aggregations: [{ alias: 'n', count: {} }] } } });
  return Number(r[0]?.result?.aggregateFields?.n?.integerValue || 0);
}

// ── Demo mode (no Firebase) ─────────────────────────────────
const demo = {
  players: () => store.get('demo-players', []),
  save: (list) => store.set('demo-players', list),
  board() {
    const list = demo.players().filter((p) => p.best > 0).sort((a, b) => b.best - a.best);
    return { ok: true, players: demo.players().length, top: list.slice(0, BOARD_SIZE).map((p) => ({ id: p.uid.slice(0, 8), username: p.username, score: p.best, countries: p.countries })) };
  },
};

const errorCode = (e) => (e.code === 'network' ? 'network' : e.code === 'PERMISSION_DENIED' ? 'rejected' : 'server_error');

const api = {
  demo: !(projectId && apiKey),

  player() {
    const p = store.get('player');
    // A real player always has a sign-in session; anything else is stale.
    if (p && !api.demo && (!p.uid || !store.get('session'))) { store.del('player'); return null; }
    return p;
  },
  signOut() { store.del('player'); store.del('session'); },

  async register(username, phone, consent) {
    phone = phone.replace(/[\s\-().]/g, '').replace(/^00/, '+');
    if (api.demo) {
      const list = demo.players();
      let p = list.find((x) => x.username.toLowerCase() === username.toLowerCase());
      if (p) return { ok: false, error: 'username_taken' };
      p = { uid: Math.random().toString(36).slice(2, 14), username, best: 0, countries: 0 };
      list.push(p); demo.save(list);
      store.set('player', { uid: p.uid, username, best: 0 });
      return { ok: true };
    }
    try {
      const s = await session();
      // This phone may already have a profile (e.g. the page was reloaded mid-signup).
      const existing = await getDoc(`${P}players/${s.uid}`, s.idToken);
      if (existing) return api._restore(s, existing.username);

      const key = username.toLowerCase();
      try {
        await commit([
          { update: { name: name(`${P}usernames/${key}`), fields: fields({ uid: s.uid }) }, currentDocument: { exists: false } },
          { update: { name: name(`${P}players/${s.uid}`), fields: fields({ username, phone, consent: consent === true }) },
            currentDocument: { exists: false }, updateTransforms: [serverTime('createdAt')] },
        ], s.idToken);
      } catch (e) {
        if (e.code === 'network') throw e;
        const owner = await getDoc(`${P}usernames/${key}`);
        if (owner && owner.uid !== s.uid) return { ok: false, error: 'username_taken' };
        throw e;
      }
      return api._restore(s, username);
    } catch (e) {
      return { ok: false, error: errorCode(e) };
    }
  },

  async _restore(s, username) {
    const score = await getDoc(`${P}scores/${s.uid}`);
    const best = score ? score.best : 0;
    store.set('player', { uid: s.uid, username, best });
    return { ok: true, best };
  },

  async start() {
    if (!api.player()) return { ok: false, error: 'not_registered' };
    if (api.demo) return { ok: true, gameId: 'demo' };
    try {
      const s = await session();
      await commit([{ update: { name: name(`${P}games/${s.uid}`), fields: fields({ used: false }) }, updateTransforms: [serverTime('startedAt')] }], s.idToken);
      return { ok: true, gameId: s.uid };
    } catch (e) {
      return { ok: false, error: errorCode(e) };
    }
  },

  async submit(gameId, result) {
    const p = api.player();
    if (!p) return { ok: false, error: 'not_registered' };
    const score = Math.max(0, Math.floor(result.score));
    const countries = Math.floor(result.countries) || 0;
    const stamps = Math.floor(result.stamps) || 0;

    if (api.demo) {
      const list = demo.players();
      const me = list.find((x) => x.uid === p.uid);
      if (!me) return { ok: false, error: 'not_registered' };
      const improved = score > me.best;
      if (improved) { me.best = score; me.countries = countries; demo.save(list); }
      const b = demo.board();
      const rank = me.best ? b.top.findIndex((x) => p.uid.startsWith(x.id)) + 1 || null : null;
      store.set('player', { ...p, best: me.best });
      return { ok: true, best: me.best, improved, rank, players: b.players, top: b.top };
    }

    if (!gameId) return { ok: false, error: 'network' };
    try {
      const s = await session();
      const prev = await getDoc(`${P}scores/${s.uid}`);
      const prevBest = prev ? prev.best : 0;
      const improved = score > prevBest;
      const writes = [{
        update: { name: name(`${P}games/${s.uid}`), fields: fields({ used: true, score, countries, stamps }) },
        updateMask: { fieldPaths: ['used', 'score', 'countries', 'stamps'] },
        updateTransforms: [serverTime('endedAt')],
        currentDocument: { exists: true },
      }];
      if (improved) {
        writes.push({ update: { name: name(`${P}scores/${s.uid}`), fields: fields({ username: p.username, best: score, countries }) }, updateTransforms: [serverTime('updatedAt')] });
      }
      // History: every round, low scores included, with the time it ended.
      const roundId = `${s.uid}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const historyWrite = { update: { name: name(`${P}rounds/${roundId}`), fields: fields({ uid: s.uid, score, countries, stamps }) },
        currentDocument: { exists: false }, updateTransforms: [serverTime('endedAt')] };
      try {
        await commit([...writes, historyWrite], s.idToken);
      } catch (e) {
        // Database rules from before the round history existed refuse the history
        // write: save the score without it rather than lose it.
        if (e.code !== 'PERMISSION_DENIED') throw e;
        await commit(writes, s.idToken);
      }
      const best = Math.max(prevBest, score);
      store.set('player', { ...p, best });
      boardCache = null;   // the list just changed
      const [top, players] = await Promise.all([topScores(), count(P + 'usernames')]);
      let rank = null;
      if (best > 0) {
        const i = top.findIndex((x) => s.uid.startsWith(x.id));
        rank = i >= 0 ? i + 1 : (await count(P + 'scores', { fieldFilter: { field: { fieldPath: 'best' }, op: 'GREATER_THAN', value: enc(best) } })) + 1;
      }
      return { ok: true, best, improved, rank, players, top };
    } catch (e) {
      return { ok: false, error: errorCode(e) };
    }
  },

  async leaderboard() {
    if (api.demo) return demo.board();
    try {
      const [stamp, players] = await Promise.all([latestScoreChange(), count(P + 'usernames')]);
      if (!boardCache || boardCache.stamp !== stamp || Date.now() - boardCache.at > FULL_REFRESH_MS) {
        boardCache = { top: await topScores(), stamp, at: Date.now() };
      }
      return { ok: true, top: boardCache.top, players };
    } catch (e) {
      return { ok: false, error: e.code || 'network' };
    }
  },

  isMe(entry) {
    const p = api.player();
    return !!p && !!entry && p.uid.startsWith(entry.id) && p.username === entry.username;
  },

  // used by admin.html
  _internals: { http, dec, enc, AUTH, DOCS, apiKey, emu },
};

window.JuliaAPI = api;
})();
