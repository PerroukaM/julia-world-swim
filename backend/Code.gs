/**
 * Julia's World Swim: backend (Google Apps Script bound to a Google Sheet).
 *
 * The sheet is the database:
 *   Players: one row per registered player (phone numbers stay here, never sent to the game)
 *   Scores:  every submitted round, accepted or rejected (audit log)
 *
 * Endpoints (deploy as Web app → Execute as: Me → Who has access: Anyone):
 *   GET  ?action=leaderboard            → public top list (usernames + scores only)
 *   POST {action:"register", ...}       → create or re-open a player
 *   POST {action:"start", ...}          → begin a round, returns a one-time gameId
 *   POST {action:"submit", ...}         → finish a round, updates best score
 * See SETUP.md.
 */

var SETTINGS = {
  leaderboardSize: 20,
  // A round can't earn more than this many points per second (the real
  // maximum is about 55/s), plus a small allowance. Anything above is rejected.
  maxPointsPerSecond: 80,
  maxPointsAllowance: 300,
  maxRoundSeconds: 15 * 60,
};

var PLAYER_HEADERS = ['playerId', 'username', 'phone', 'consentAt', 'createdAt', 'bestScore', 'bestCountries', 'plays', 'lastPlayedAt', 'token'];
var SCORE_HEADERS = ['time', 'playerId', 'username', 'score', 'countries', 'stamps', 'seconds', 'status'];

// ── HTTP entry points ───────────────────────────────────────
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'leaderboard';
  if (action === 'leaderboard') return json_(leaderboard_());
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  var handlers = { register: register_, start: start_, submit: submit_, leaderboard: leaderboard_ };
  var fn = handlers[body.action];
  if (!fn) return json_({ ok: false, error: 'unknown_action' });
  try {
    return json_(fn(body));
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server_error' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ── Sheets ──────────────────────────────────────────────────
function sheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}
function players_() { return sheet_('Players', PLAYER_HEADERS); }
function scores_() { return sheet_('Scores', SCORE_HEADERS); }

/** Run once from the editor to create the tabs (optional, they are also created on first use). */
function setup() { players_(); scores_(); }

// A leading apostrophe makes Sheets keep a value as text: "+351…" stays a
// phone number, and nothing a player types can become a formula.
function text_(s) { return "'" + String(s); }
function untext_(v) { return String(v).replace(/^'/, ''); }

function readPlayers_() {
  var values = players_().getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (!r[0]) continue;
    rows.push({
      row: i + 1, playerId: untext_(r[0]), username: untext_(r[1]), phone: untext_(r[2]),
      bestScore: Number(r[5]) || 0, bestCountries: Number(r[6]) || 0, plays: Number(r[7]) || 0,
      token: untext_(r[9]),
    });
  }
  return rows;
}

function findPlayer_(playerId, token) {
  if (!playerId || !token) return null;
  var all = readPlayers_();
  for (var i = 0; i < all.length; i++) {
    if (all[i].playerId === String(playerId) && all[i].token === String(token)) return all[i];
  }
  return null;
}

// ── Validation ──────────────────────────────────────────────
function cleanUsername_(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 18) return null;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(s)) return null;
  return s;
}
function cleanPhone_(s) {
  s = String(s || '').replace(/[\s\-().]/g, '');
  if (s.indexOf('00') === 0) s = '+' + s.slice(2);
  if (!/^\+?\d{7,15}$/.test(s)) return null;
  return s;
}
function newId_(len) {
  var a = 'abcdefghijkmnpqrstuvwxyz23456789', out = '';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random());
  for (var i = 0; i < len; i++) out += a[(bytes[i % bytes.length] + 256) % a.length];
  return out;
}

// ── Actions ─────────────────────────────────────────────────
function register_(b) {
  var username = cleanUsername_(b.username);
  if (!username) return { ok: false, error: 'invalid_username' };
  var phone = cleanPhone_(b.phone);
  if (!phone) return { ok: false, error: 'invalid_phone' };
  if (b.consent !== true) return { ok: false, error: 'consent_required' };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var all = readPlayers_();
    var key = username.toLowerCase();
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      if (p.phone === phone) {
        // Same number + same username = signing in again on another device.
        if (p.username.toLowerCase() === key) return { ok: true, playerId: p.playerId, token: p.token, username: p.username, best: p.bestScore, returning: true };
        return { ok: false, error: 'phone_registered' };
      }
      if (p.username.toLowerCase() === key) return { ok: false, error: 'username_taken' };
    }
    var player = { playerId: newId_(10), token: newId_(24), username: username };
    var now = new Date();
    players_().appendRow([text_(player.playerId), text_(username), text_(phone), now, now, 0, 0, 0, '', text_(player.token)]);
    return { ok: true, playerId: player.playerId, token: player.token, username: username, best: 0 };
  } finally {
    lock.releaseLock();
  }
}

function start_(b) {
  var p = findPlayer_(b.playerId, b.token);
  if (!p) return { ok: false, error: 'not_registered' };
  var gameId = newId_(16);
  CacheService.getScriptCache().put('game:' + gameId, JSON.stringify({ playerId: p.playerId, startedAt: Date.now() }), SETTINGS.maxRoundSeconds);
  return { ok: true, gameId: gameId };
}

function submit_(b) {
  var p = findPlayer_(b.playerId, b.token);
  if (!p) return { ok: false, error: 'not_registered' };

  var cache = CacheService.getScriptCache();
  var raw = b.gameId && cache.get('game:' + b.gameId);
  if (!raw) return { ok: false, error: 'unknown_game' };
  cache.remove('game:' + b.gameId); // each round can be submitted once
  var game = JSON.parse(raw);
  if (game.playerId !== p.playerId) return { ok: false, error: 'unknown_game' };

  var score = Math.floor(Number(b.score));
  var countries = Math.floor(Number(b.countries)) || 0;
  var stamps = Math.floor(Number(b.stamps)) || 0;
  var seconds = (Date.now() - game.startedAt) / 1000;
  var cap = seconds * SETTINGS.maxPointsPerSecond + SETTINGS.maxPointsAllowance;
  var valid = isFinite(score) && score >= 0 && score <= cap && countries >= 0 && countries <= 30;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    scores_().appendRow([new Date(), text_(p.playerId), text_(p.username), score, countries, stamps, Math.round(seconds), valid ? 'ok' : 'rejected']);
    if (!valid) return { ok: false, error: 'rejected' };

    var fresh = readPlayers_().filter(function (x) { return x.playerId === p.playerId; })[0] || p;
    var improved = score > fresh.bestScore;
    var sh = players_();
    sh.getRange(fresh.row, 8, 1, 2).setValues([[fresh.plays + 1, new Date()]]);
    if (improved) {
      sh.getRange(fresh.row, 6, 1, 2).setValues([[score, countries]]);
      CacheService.getScriptCache().remove('leaderboard');
    }
    var best = Math.max(score, fresh.bestScore);
    var lb = leaderboard_();
    return { ok: true, best: best, improved: improved, rank: rankOf_(best, p.playerId), players: lb.players, top: lb.top };
  } finally {
    lock.releaseLock();
  }
}

function sortedPlayers_() {
  return readPlayers_()
    .filter(function (p) { return p.bestScore > 0; })
    .sort(function (a, b) { return b.bestScore - a.bestScore || a.row - b.row; });
}

function rankOf_(best, playerId) {
  var list = sortedPlayers_();
  for (var i = 0; i < list.length; i++) if (list[i].playerId === playerId) return i + 1;
  return null;
}

function leaderboard_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('leaderboard');
  if (hit) return JSON.parse(hit);
  var list = sortedPlayers_();
  var out = {
    ok: true,
    players: readPlayers_().length,
    top: list.slice(0, SETTINGS.leaderboardSize).map(function (p) {
      return { id: p.playerId.slice(0, 4), username: p.username, score: p.bestScore, countries: p.bestCountries };
    }),
    updatedAt: Date.now(),
  };
  cache.put('leaderboard', JSON.stringify(out), 5);
  return out;
}
