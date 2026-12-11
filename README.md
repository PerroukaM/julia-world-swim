# Julia's World Swim 🐬🌍

A 60-second stand game for AIESEC. Julia the dolphin swims through five oceans
(Atlantic → Mediterranean → North Sea & Baltic → Indian → Pacific). Players
collect country flag stamps, dodge plastic, and finish on a results screen with:

- a **leaderboard** (name, score, countries visited)
- a **QR code + "Sign up now" button** that opens your signup page with the
  player's `score` and a unique **code** (e.g. `JW-7KQ3P`) attached
- the code is also stored with the score, so the team can check which signups
  were top players and **give them priority**

Plain HTML/CSS/JS with no build step and no internet needed during play
(only the signup link needs a connection).

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

To host it for players' phones, drop the folder on any static host
(GitHub Pages, Netlify Drop, Cloudflare Pages).

## Set up for your stand: `config.js`

| Setting | What it does |
|---|---|
| `signupUrl` | Where the QR/button goes. `{score}`, `{code}`, `{name}`, `{countries}` are filled in. With a Google Form, use its "Get pre-filled link" to find the `entry.XXXX` ids. |
| `eventName` | Small line above the title |
| `gameSeconds`, `lives` | Difficulty / round length |
| `kioskResetSeconds` | Results screen returns to the start after this idle time (tablet mode) |

## At the stand

- **Admin:** open `index.html?admin` for an Admin button. Use it to download all scores as CSV
  (rank, name, score, countries, code, time) or to reset the leaderboard.
- **Quick demo round:** `index.html?seconds=15`
- Scores are saved **on each device** (localStorage). If you use one tablet,
  that tablet holds the leaderboard. If players use their own phones, each phone
  has its own leaderboard; the code in the signup form is then how you rank people.
- Controls: drag/touch up and down, mouse, or arrow keys / W-S.

## Files

```
index.html   screens and markup
style.css    look and layout (AIESEC blue, mobile-first)
game.js      game, drawing, sound, leaderboard, QR
config.js    stand settings
vendor/qrcode.js   QR generator (qrcode-generator, MIT)
```
