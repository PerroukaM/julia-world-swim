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
  ],

  lives: 3,
  leaderboardSize: 50,           // players shown; more than 10 scroll
  leaderboardRefreshSeconds: 8,   // how often phones and the stand screen refresh the leaderboard

  // ── Recruitment version (the pages under /rec/) ──────────────
  // Same game, but Julia collects AIESEC values & skills instead of flags, and it has
  // its own players, leaderboard and history (database collections starting with rec_).
  // Anything set here replaces the setting above for the recruitment pages only.
  modes: {
    rec: {
      dataPrefix: "rec_",
      eventName: "AIESEC · Join us",
      consentText: "I agree that AIESEC may contact me by phone about becoming a member.",
      signupLinks: [
        { label: "AIESEC Member", logo: "assets/brand/aiesec-member.png", sub: "Join AIESEC at your university: lead, travel and grow", url: "https://aiesec.org/membership", color: "#037EF3" },
      ],
      // What Julia collects, in groups (each group gets its own sea and colour).
      // Keep each item to 3 words at most so it fits on the bubble.
      items: [
        { group: "AIESEC Values", color: "#037EF3", list: ["Striving for Excellence", "Demonstrating Integrity", "Activating Leadership", "Living Diversity", "Enjoying Participation", "Acting Sustainably"] },
        { group: "Leadership", color: "#F85A40", list: ["Self-Aware", "Solution Oriented", "Empowering Others", "World Citizen"] },
        { group: "Skills", color: "#0CB9C1", list: ["Teamwork", "Communication", "Public Speaking", "Project Management", "Problem Solving", "Time Management", "Creativity", "Negotiation", "Networking", "Adaptability", "Critical Thinking", "Event Planning", "Marketing", "Sales"] },
        { group: "Global Goals", color: "#00A85A", list: ["Quality Education", "Climate Action", "Gender Equality", "Zero Hunger", "Life Below Water", "Good Health", "Clean Water", "Decent Work", "Reduced Inequalities", "Peace & Justice", "Partnerships"] },
      ],
      texts: {
        lead: "Sign up once to play and join the <b>live leaderboard</b>. Collect AIESEC values &amp; skills with Julia!",
        kicker: "AIESEC · Join us",
        rule: "Values &amp; skills = points, new ones = bonus",
        ruleIcon: "✨",
        signupTitle: "Ready to grow for real? 🚀",
        signupText: "Top players get <b>priority</b>. Become an AIESEC member:",
        perk: "✨ Top players get <b>priority</b> to join AIESEC",
        description: "Swim with Julia the dolphin, collect AIESEC values and skills and top the live leaderboard.",
        bannerPrefix: "NOW COLLECTING",
        newItem: "New skill!",
        itemOne: "value", itemMany: "values & skills",
        itemIcon: "✨",
        consentRequired: "Please tick the box so we can contact you about joining AIESEC.",
        title: "Julia's World Swim · Join AIESEC",
      },
    },
  },
};

// Apply the page's mode (the /rec/ pages set window.JULIA_MODE = "rec").
(() => {
  const C = window.JULIA_CONFIG, m = window.JULIA_MODE && C.modes && C.modes[window.JULIA_MODE];
  C.mode = m ? window.JULIA_MODE : "";
  if (m) Object.assign(C, m);
  C.dataPrefix = C.dataPrefix || "";
  C.texts = C.texts || {};
})();
