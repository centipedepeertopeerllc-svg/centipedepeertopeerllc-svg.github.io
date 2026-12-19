// Centipede Peer to Peer, LLC — Justice Support Center Case Tracker configuration.
// Built November 24, 2026 at the direction of the Chief Executive Officer:
// a Clio-style case tracker for the Justice Support Center, inside the
// Company Portal, in the Legal Department area. Centipede is NOT a law
// firm — this tracker supports people through the criminal justice
// process; it does not hold legal advice and it is not a law practice
// system. Access: the Chief Executive Officer (administrator),
// Amber Bellante (Legal Department / Justice Support Program), and
// Tom Clark (added November 24, 2026 at the CEO's direction — he will
// be working with people in the Justice Support Center; working access,
// not an administrator). Sign-in is the same as every dashboard: username + password
// + authenticator 2FA (assets/auth.js).
// Only the SHA-256 hash of each person's one-time TEMPORARY password is
// stored here; the temporary passwords themselves are never in any file.
// The seed hashes are the SAME hashes the other dashboards already
// carry for each person, so the Portal-wide sign-in agreement holds.
window.JUSTICE_DESK_CONFIG = {
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "91bf1f1a74d12f9164379eae1756458cdf4bba30b245746cd2e0dbac72082ac0" },
    { username: "levi.recovery", name: "Levi Allen Spears (Recovery)", role: "Chief Executive Officer — Recovery Login", admin: true, tempPasswordSha256: "bc1468a938c659bd1446aade44819cd273569daa5373b0bc2535d6f13645d25c" },
    { username: "amber.bellante", name: "Amber Bellante", role: "Counsel — Legal Department / Justice Support Program", admin: false, tempPasswordSha256: "ab35e5ad31d4fd4fe4f3853eca29f4794b1fd31701a19a62bbde10cc556a75f4" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Certified Peer Support Specialist — Justice Support Center", admin: false, tempPasswordSha256: "2f65570fa72f8aa00a46f7fd129019d8381521c6efe5833c984badaaa01cc3a3" }
  ],

  // Stages of a matter in the criminal justice process, in plain
  // language, in the order they usually happen. "Resolved / Closed"
  // matters no longer count as open.
  stages: [
    "Awaiting Filing",
    "Arraignment",
    "Pretrial",
    "Hearing",
    "Sentencing",
    "Probation / Compliance",
    "Resolved / Closed"
  ],

  // Kinds of court dates and deadlines the tracker watches.
  hearingTypes: [
    "Arraignment",
    "Pretrial Conference",
    "Hearing",
    "Sentencing",
    "Probation Check-In",
    "Filing Deadline",
    "Other Court Date"
  ],

  // Roles for the contact book — the people and offices a matter touches.
  contactRoles: [
    "Court",
    "Probation",
    "Attorney",
    "Family",
    "Support Person",
    "Agency",
    "Other"
  ]
};
