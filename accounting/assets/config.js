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
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "9b69b8fab6bf2bb93ec0ab59eefbab38487a42c9560a9ca194aec3516e1cae90" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Peer Support Administrator — Officer of the Day", admin: true, tempPasswordSha256: "cac0d0bab6c832ca1d0028d3945c4a68904678b0e7ca2065f4a1be1da2e22e18" }
  ]
};
