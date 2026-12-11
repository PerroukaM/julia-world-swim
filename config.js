// ─────────────────────────────────────────────────────────────
//  Julia's World Swim: stand settings. Edit this file only.
// ─────────────────────────────────────────────────────────────
window.JULIA_CONFIG = {
  // Where the QR code / "Sign up" button sends players.
  // Placeholders are filled in automatically (URL-encoded):
  //   {score} {code} {name} {countries}
  // Example with a prefilled Google Form:
  //   "https://docs.google.com/forms/d/e/XXXX/viewform?entry.111={name}&entry.222={score}&entry.333={code}"
  signupUrl: "https://aiesec.org/?utm_source=julia-game&utm_medium=stand&score={score}&code={code}",

  // Shown on the start screen, e.g. "AIESEC in Lisbon · Welcome Week"
  eventName: "AIESEC · Go on exchange",

  gameSeconds: 60,       // length of one round
  lives: 3,              // hearts before the round ends early
  leaderboardSize: 10,   // how many names to show

  // Stand tablet mode: go back to the start screen after this many
  // seconds without a touch on the results screen. 0 = never.
  kioskResetSeconds: 90,
};
