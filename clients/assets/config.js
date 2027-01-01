// Centipede Peer to Peer, LLC — Client Dashboard configuration.
// Only the Supabase PUBLISHABLE (anon) key belongs in browser code.
// The service_role key must NEVER appear here or anywhere client-side.
window.CLIENT_CONFIG = {
  supabaseUrl: "https://xaogzcoefeirezhicovs.supabase.co",
  supabasePublishableKey: "sb_publishable_nek2I10pkRAWf8_-m3X0UA_aQVAH-lR",
  table: "client_records",

  // Sign-in users (username + password + 2FA — see assets/auth.js).
  // Only the SHA-256 hash of each person's one-time TEMPORARY password is
  // stored here; the temporary passwords themselves are never in any file.
  // At first sign-in the person must set their own password (at least 10
  // characters, at least one letter, never only numbers) and enroll an
  // authenticator app. The CEO (admin: true) can reset passwords and 2FA
  // from the "Admin — user access" panel after sign-in.
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "9b69b8fab6bf2bb93ec0ab59eefbab38487a42c9560a9ca194aec3516e1cae90" },
    { username: "levi.recovery", name: "Levi Allen Spears (Recovery)", role: "Chief Executive Officer — Recovery Login", admin: true, tempPasswordSha256: "a9a059871e303f237b2a318c03935adb3667a9232910c055bcfec3684df824e6" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Certified Peer Support Specialist", admin: true, tempPasswordSha256: "cac0d0bab6c832ca1d0028d3945c4a68904678b0e7ca2065f4a1be1da2e22e18" },
    { username: "tom.recovery", name: "Thomas Leo Clark III (Recovery)", role: "Peer Support Administrator — Officer of the Day — Recovery Login", admin: true, tempPasswordSha256: "945446edd6dbefd7c236601e831edbe035d74bd1268c8d84143b3a1a4eef2805" },
    { username: "jarvis", name: "Jarvis", role: "Board Officer", admin: false, tempPasswordSha256: "4cca1d0f8c8bd59c9f1ecd133b865f111f1451f58142f3e60e64f7e2389ce29a" },
    { username: "eric.jacobson", name: "Eric Jacobson", role: "Human Resources", admin: false, tempPasswordSha256: "7785ed88a44154af673a07bfbfb007ceb13d3831b9261a741a2b1319bb6cca95" }
  ],

  // Authors for entry Author drop-downs.
  authors: ["Levi Allen Spears", "Thomas Leo Clark III", "Jarvis"],

  // Programs — names + honest status labels mirroring the in-app dashboard
  // and the public website (Active / In Development / Pending Board Approval / Draft).
  programs: [
    "Peer Support",
    "Homeless Outreach",
    "Justice Support",
    "Housing Navigation",
    "Veterans Program",
    "Family Support",
    "Other"
  ],
  enrollmentStatuses: ["Active", "In Development", "Pending Board Approval", "Draft"],
  referralTypes: [
    "Shelter", "Medical", "Mental health", "Substance use treatment",
    "Benefits", "Housing navigation", "ID / documents", "Legal",
    "Employment", "Food", "Other"
  ],
  referralStatuses: ["Referred", "Contacted", "In Progress", "Completed", "Declined", "Unable to Reach"],
  services: [
    "Peer support", "Wellness check", "Shelter navigation", "Housing navigation",
    "Benefits help", "ID / documents help", "Medical support", "Mental health support",
    "Substance-use support", "Transportation", "Food / water / supplies", "Other"
  ],
  locationTypes: [
    "Encampment", "Street outreach", "Shelter", "Motel / hotel",
    "Office", "Phone", "Hospital", "Client home", "Other"
  ],

  // Client seed — names and codes ONLY, no clinical content, no SSNs, no notes.
  // Thomas Leo Clark III is staff, not a client — not in this list.
  // CP-0010 is a flagged placeholder ONLY: its record is missing from the
  // in-app dashboard and must NOT be recreated from assumption. It is
  // non-selectable for new entries (see app.js) until restored with the CEO.
  clients: [
    { code: "CP-0006", label: "Erene Daniolos Clark — CP-0006 (Client #001)", name: "Erene Daniolos Clark", clientNo: "Client #001", missing: false },
    { code: "Client #004", label: "Carol Shockley — Client #004", name: "Carol Shockley", clientNo: "Client #004", missing: false },
    { code: "Client #005", label: "Damarea Hutton — Client #005", name: "Damarea Hutton", clientNo: "Client #005", missing: false },
    { code: "Client #006", label: "Al — Client #006 (last name pending)", name: "Al", clientNo: "Client #006", missing: false },
    { code: "CP-0010", label: "Annette Duncan — CP-0010 — Record missing from dashboard — restore pending with CEO; do not use", name: "Annette Duncan", clientNo: "CP-0010", missing: true }
  ]
};
