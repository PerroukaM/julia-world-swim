// ─────────────────────────────────────────────────────────────
//  Julia's World Swim: stand settings. Edit this file only.
// ─────────────────────────────────────────────────────────────
window.JULIA_CONFIG = {
  // Web app URL of the Google Apps Script backend (see backend/SETUP.md).
  // Leave empty for demo mode: scores stay on each device, no phone numbers are sent.
  apiUrl: "",

  // Public address of the game. The stand screen (display.html) turns it into the QR code.
  // Leave empty to use the address the stand screen was opened from.
  gameUrl: "",

  // Brand artwork. Put the files in assets/ and keep these names, or change the paths.
  // A missing file falls back to the built-in drawings.
  brand: {
    julia: "assets/julia.png",   // Julia facing RIGHT, transparent background (PNG/WebP)
    logo: "assets/logo.png",     // AIESEC logo for light backgrounds
  },

  eventName: "AIESEC · Go on exchange",

  // Registration
  phonePlaceholder: "+351 912 345 678",
  consentText: "I agree that AIESEC may contact me by phone about exchange opportunities.",
  privacyUrl: "",        // link to your privacy notice (recommended)

  // Optional button on the results screen, e.g. your exchange signup page.
  signupUrl: "https://aiesec.org/",
  signupLabel: "Explore exchanges",

  gameSeconds: 60,
  lives: 3,
  leaderboardSize: 10,
  leaderboardRefreshSeconds: 8,   // how often phones and the stand screen refresh the leaderboard
};
