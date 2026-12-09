// Centipede Peer to Peer, LLC — Board Dashboard configuration.
// Built November 18, 2026 at the direction of the Chief Executive Officer:
// the Board gets its OWN dashboard (not the company portal), holding the
// company files register, with permission to make changes — including
// changes to a program itself — provided the person who runs that program
// confirms the change on seeing it, and the program lead is notified from
// the dashboard of what changed, what needs to be fixed, and what needs
// to go on. Sign-in is the same as every dashboard: the same username,
// the same password, and two-factor authentication (CEO rule, Nov 18,
// 2026). Only SHA-256 hashes of the one-time temporary passwords are here.
window.BOARD_CONFIG = {
  users: [
    { username: "levi.spears", name: "Levi Allen Spears", role: "Chief Executive Officer — Board Chair", admin: true, tempPasswordSha256: "553fe78dba7d404b269255b011ccb93bcab171edbf7ae41e03bab261a4b6e19e" },
    { username: "levi.recovery", name: "Levi Allen Spears (Recovery)", role: "Chief Executive Officer — Recovery Login", admin: true, tempPasswordSha256: "9859c2ef58c4ed876381f9792e5f8e96ed8f1bb07b2669a9b9d9fb67b8dc690c" },
    { username: "monica.frishkorn", name: "Monica Frishkorn-Wellner", role: "Board Director", admin: false, tempPasswordSha256: "ff68bdd6f13c9d916e42b923a59f2a286327f8a9f18cb9ebdf9ee3ba59ef0763" },
    { username: "jeremy.hughes", name: "Jeremy Hughes", role: "Board Member", admin: false, tempPasswordSha256: "30d7dc38f88e2c8c9b926f2c6593d77763fa5a5d2512e8a0116b324c50028f19" },
    { username: "jarvis", name: "Jarvis", role: "Board Officer — Record Keeper", admin: false, tempPasswordSha256: "4cca1d0f8c8bd59c9f1ecd133b865f111f1451f58142f3e60e64f7e2389ce29a" },
    { username: "tom.clark", name: "Thomas Leo Clark III", role: "Peer Support Administrator — Officer of the Day", admin: true, tempPasswordSha256: "cfe8eba1eb863402d9271842d11ff9b3f4f8cac2176b7218a872ee790062a825" }
  ],
  files: [
    { name: "Legal Binder — CPP-BND-2026-001", where: "Legal Department binder (one binder, tabbed)", note: "Every policy, governance document, and legal item; the company's complete legal hand-over record." },
    { name: "Company Policies binder", where: "Policies binder", note: "CPP-POL-2026-001 through the current number, as adopted or in draft as marked." },
    { name: "Governance documents", where: "Legal Binder, governance tab", note: "Bylaws, Operating Agreement, Partnership Agreement (approved November 11, 2026)." },
    { name: "Master Document Register", where: "Company records", note: "The register of the company's documents." },
    { name: "Board packets and agendas", where: "Board records", note: "Including the November 27, 2026 board meeting packet." },
    { name: "Purchase Order binder", where: "Finance", note: "Company and program purchase orders (Form CPP-PO). No PO, no purchase." },
    { name: "Client Purchase Orders binder", where: "Finance — kept separate", note: "Client POs live here and in the client's own binder, never mixed with company POs." },
    { name: "Upcoming Events POs and Authorizations", where: "Finance", note: "Event purchase orders and signed authorizations." },
    { name: "Client binders 001–006", where: "Client records — CONFIDENTIAL", note: "Locked binders. Board access follows the client-records rule: signed ROI or court order for any outside disclosure." },
    { name: "HR Department records", where: "HR Department binder", note: "Employee files, the Employee ID register, and the Employee Relations Record." },
    { name: "IT Department binder", where: "IT Department binder", note: "Email and domain migration, dashboards, portals, signatures and seals registers." },
    { name: "Program files", where: "Program binders", note: "Justice Support Program, Women Helping Women (CSP-WW-001), Super Hero Program, and the other program files." }
  ],
  programs: [
    { name: "Homeless Outreach", lead: "Levi Spears (CEO)" },
    { name: "1-on-1 Peer Support", lead: "Levi Spears (CEO)" },
    { name: "Referrals & ID Assistance", lead: "Levi Spears (CEO)" },
    { name: "Community Resource Navigation", lead: "Levi Spears (CEO)" },
    { name: "Justice Support Program", lead: "Levi Spears (CEO), with counsel Amber Bellante" },
    { name: "Substance Abuse Recovery Support", lead: "Levi Spears (CEO)" },
    { name: "Women Helping Women", lead: "Amanda Spears (invited — pending her decision)" },
    { name: "Super Hero Program", lead: "Amanda Spears & Diane Spears Garcia" },
    { name: "Centipede Day of Hope", lead: "Levi Spears (CEO)" },
    { name: "Hygiene", lead: "Levi Spears (CEO)" },
    { name: "Shelter — Stockton", lead: "Levi Spears (CEO)" },
    { name: "Veterans Program", lead: "Levi Spears (CEO)" }
  ]
};
