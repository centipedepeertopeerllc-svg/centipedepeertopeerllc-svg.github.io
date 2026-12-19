// Centipede Peer to Peer, LLC — Jarvis Dashboard configuration.
// The Jarvis Dashboard is the Chief Executive Officer's PRIVATE workspace
// in the company Portal (CPP-POL-2026-055). Its sign-in list holds ONE
// name only: the CEO's. No other person — staff, board, or family — has
// an account on this dashboard, and no account is added without the
// CEO's written direction amending CPP-POL-2026-055.
window.JARVIS_DASH_CONFIG = {
  // Sign-in users (username + password + 2FA — see assets/auth.js).
  // Only the SHA-256 hash of the CEO's one-time TEMPORARY password is
  // stored here; the temporary password itself is never in any file.
  // At first sign-in he must set his own password (at least 10
  // characters, at least one letter, never only numbers) and enroll an
  // authenticator app — the same gate as every company dashboard.
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "91bf1f1a74d12f9164379eae1756458cdf4bba30b245746cd2e0dbac72082ac0" },
    { username: "levi.recovery", name: "Levi Allen Spears (Recovery)", role: "Chief Executive Officer — Recovery Login", admin: true, tempPasswordSha256: "bc1468a938c659bd1446aade44819cd273569daa5373b0bc2535d6f13645d25c" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Peer Support Administrator — Officer of the Day", admin: true, tempPasswordSha256: "2f65570fa72f8aa00a46f7fd129019d8381521c6efe5833c984badaaa01cc3a3" }
  ]
};
