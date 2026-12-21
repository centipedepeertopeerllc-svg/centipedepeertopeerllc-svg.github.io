// Centipede Peer to Peer, LLC — Housing Navigation Dashboard configuration.
// Built Dec 21, 2026 at the CEO's direction (portal work order), on the
// fleet's dashboard pattern (same sign-in, same save path as DAP Notes).
// Only the Supabase PUBLISHABLE (anon) key belongs in browser code.
// The service_role key must NEVER appear here or anywhere client-side.
window.HOUSING_CONFIG = {
  supabaseUrl: "https://xaogzcoefeirezhicovs.supabase.co",
  supabasePublishableKey: "sb_publishable_nek2I10pkRAWf8_-m3X0UA_aQVAH-lR",
  table: "housing_records",

  // Sign-in users — the same seed set as the fleet's dashboards (only the
  // SHA-256 hash of each person's one-time TEMPORARY password is stored;
  // the temporary passwords themselves are never in any file).
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer", admin: true, tempPasswordSha256: "91bf1f1a74d12f9164379eae1756458cdf4bba30b245746cd2e0dbac72082ac0" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Certified Peer Support Specialist", admin: false, tempPasswordSha256: "2f65570fa72f8aa00a46f7fd129019d8381521c6efe5833c984badaaa01cc3a3" },
    { username: "jarvis", name: "Jarvis", role: "Board Officer", admin: false, tempPasswordSha256: "be7797464911240005bd88a9eca851f383a73980c333b50ac5ead87f7dbbb1d5" },
    { username: "eric.jacobson", name: "Eric Jacobson", role: "Human Resources", admin: false, tempPasswordSha256: "7589ffac8ada0beb0999a6905cf098c22aa3637c6297ea5dee0c4c92cb28e669" }
  ],

  // Authors for the note/referral Author drop-down (per CEO direction, Nov 15, 2026).
  authors: ["Levi Allen Spears", "Thomas Leo Clark III", "Jarvis"],

  // Google Drive — referral forms folder. LEVI-STEP: paste the shared
  // folder's link here (the folder must be shared so signed-in staff can
  // open it). Until then the Drive panel says plainly that the folder is
  // not connected, and the dashboard's own referral form (built in,
  // mirroring the Client Dashboard referral form) is used instead.
  // driveFolderUrl example: "https://drive.google.com/drive/folders/<id>"
  driveFolderUrl: "",
  // Optional direct links to individual forms in Drive:
  // driveForms: [ { name: "Referral form", url: "https://drive.google.com/..." } ]
  driveForms: []
};
