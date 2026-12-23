// ─────────────────────────────────────────────────────────────
//  Julia's World Swim: stand settings. Edit this file only.
// ─────────────────────────────────────────────────────────────
window.JULIA_CONFIG = {
  // Firebase project (see firebase/SETUP.md). Both values come from
  // Firebase console → Project settings → Your apps → Web app.
  // Leave empty for demo mode: scores stay on each device, no phone numbers are sent.
  firebase: {
    apiKey: "AIzaSyBdAVfz8qaZEfo2nyr1JLrU4o1myX_a7XA",
    projectId: "julia-world-swim",
  },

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

  // Signup buttons on the results screen. Replace with your own signup pages if you have them.
  signupLinks: [
    // logo: optional image shown instead of the label (official AIESEC product logos)
    { label: "Global Volunteer", logo: "assets/brand/global-volunteer.png", sub: "Volunteer abroad · 6–8 weeks", url: "https://aiesec.gr/global-volunteer", color: "#F85A40" },
    { label: "Global Talent", logo: "assets/brand/global-talent.png", sub: "Professional internship abroad", url: "https://aiesec.gr/global-talent", color: "#0CB9C1" },
    // Global Teacher (logo ready): add its signup link and uncomment to show it
    // { label: "Global Teacher", logo: "assets/brand/global-teacher.png", sub: "Teach abroad", url: "", color: "#F48924" },
    { label: "Membership", logo: "assets/brand/aiesec-member.png", sub: "Join AIESEC at your university", url: "https://aiesec.org/membership", color: "#037EF3" },
  ],

  lives: 3,
  leaderboardSize: 50,           // players shown; more than 10 scroll
  leaderboardRefreshSeconds: 8,   // how often phones and the stand screen refresh the leaderboard
};
