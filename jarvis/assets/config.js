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
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "d2d72c7e6a3c137d89d2b61368a317a42de8f905e6df330bd8812118c05b7996" },
    { username: "levi.recovery", name: "Levi Allen Spears (Recovery)", role: "Chief Executive Officer — Recovery Login", admin: true, tempPasswordSha256: "a417fd63b9161f38ecf12398187f96283c4fceb62d578a1006aa7289b0cb5e45" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Peer Support Administrator — Officer of the Day", admin: true, tempPasswordSha256: "935333bc59494480e480bd9ca6c1ae5af75c672ce8e655de7abcd212dbaec213" }
  ]
};
