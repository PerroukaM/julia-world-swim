# Connect the live leaderboard (Google Sheet), about 10 minutes

Registrations and scores go into a Google Sheet owned by your team.
Phone numbers stay in the sheet. The game only ever receives usernames and scores.

## 1. Create the sheet and script

1. Sign in with the **team Google account** that should own the player data, and create a new
   Google Sheet, e.g. *"Julia's World Swim – players"*. Keep it private (don't share it publicly).
2. In the sheet: **Extensions → Apps Script**.
3. Delete the sample code, paste in everything from [`Code.gs`](Code.gs), and click **Save**.
4. In the function dropdown pick **`setup`** and click **Run**. Google asks for permission
   ("this app isn't verified" → *Advanced* → *Go to project*). That's normal for your own script.
   The sheet now has **Players** and **Scores** tabs.

## 2. Publish it as a web app

1. **Deploy → New deployment** → gear icon → **Web app**.
2. *Execute as:* **Me** · *Who has access:* **Anyone**.
3. **Deploy**, then copy the **Web app URL** (ends in `/exec`).
4. Paste it into `config.js`:

   ```js
   apiUrl: "https://script.google.com/macros/s/AKfy.../exec",
   ```

   Then commit and push. GitHub Pages updates in about a minute.

"Anyone" lets phones reach the script, not your sheet. The script only gives out the leaderboard
(usernames and scores) and never returns phone numbers.

> **Changed `Code.gs` later?** Use **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
> This keeps the same URL. "New deployment" would create a new URL.

## 3. At and after the event

- **Players** tab: one row per student: username, phone, consent time, best score, number of plays.
  Sort by `bestScore` to find your top players and call them first.
- **Scores** tab: every round played. Rounds marked `rejected` had impossible scores (someone tampered with the game).
- **Reset for a new event:** delete the rows under the headers in both tabs (or make a copy of the sheet first).

## Good to know

- **Privacy:** you're collecting phone numbers. Set `privacyUrl` in `config.js` to your privacy
  notice, keep the sheet shared only with the people who follow up, and delete the data when
  you no longer need it.
- **Usernames** are unique. A student who switches phones signs in again with the same username and number.
- **Cheating:** the server checks every score against how long the round lasted and allows each round
  to be submitted once. That stops casual tampering but not a determined programmer, so check the top
  few scores before you hand out priority.
- **Capacity:** Google allows about 30 requests at the same moment, which is plenty for a stand.
  The leaderboard is cached for 5 seconds, so many screens can watch it at once.
