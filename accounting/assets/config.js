// Centipede Peer to Peer, LLC — Accounting Dashboard configuration.
// STANDALONE config for this dashboard only (created Dec 8, 2026).
// Sign-in users (username + password + 2FA — see assets/auth.js).
// Only the SHA-256 hash of the one-time TEMPORARY password is stored
// here; the temporary password itself is never in any file. At first
// sign-in the person must set their own password (at least 10
// characters, at least one letter, never only numbers) and enroll an
// authenticator app — the same security as the other fleet portals.
window.ACCOUNTING_CONFIG = {
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "5b963bd0fa7471dbca8c03cb4f8c6760dc4287919cabe531e8e9890250a89c29" }
  ]
};
