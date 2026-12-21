"use strict";
/* Centipede Peer to Peer, LLC — Housing Navigation Dashboard.
   Built Dec 21, 2026 at the CEO's direction (portal work order):
   member records by member number, referrals created and sent from
   inside the member's record, SOAP notes (on the fleet's EHR note
   field names — subjective/objective/assessment/plan — with DAP kept
   as a note type on the same fields), a Google Drive panel for the
   referral forms, and in-portal form completion (fill, save, send,
   print — never blank).

   Save path = the fleet pattern (same as DAP Notes / Client
   Dashboard): a Supabase table (housing_records) when it answers,
   with an always-kept local copy and an outbox that flushes when the
   database answers; local-only mode otherwise, with a banner that
   says so plainly. One-step SQL: supabase/housing_records.sql in the
   dashboard's build folder — Levi runs it in the Supabase SQL Editor.

   Records: { id, client_code (the member number), record_type
   (member | referral | note), payload, author, created_at }.
   No real member data is seeded here — the dashboard starts empty. */
const CFG = window.HOUSING_CONFIG;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const fmtD = (d) => { if (!d) return "Not set"; try { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); } catch { return d; } };
const fmtDT = (iso) => { try { return new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles" }); } catch { return iso || ""; } };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

const LS_LOCAL = "housingdash.records.v1";
const LS_OUTBOX = "housingdash.outbox.v1";
const state = { user: null, mode: "local", records: [], outbox: [], selectedMember: null, saveChain: Promise.resolve() };

/* ---------------- storage ---------------- */
const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LS_LOCAL) || "[]"); } catch { return []; } };
const saveLocal = (rows) => localStorage.setItem(LS_LOCAL, JSON.stringify(rows));
const loadOutbox = () => { try { return JSON.parse(localStorage.getItem(LS_OUTBOX) || "[]"); } catch { return []; } };
const saveOutbox = () => localStorage.setItem(LS_OUTBOX, JSON.stringify(state.outbox));
function sbHeaders(extra) { return Object.assign({ apikey: CFG.supabasePublishableKey, Authorization: "Bearer " + CFG.supabasePublishableKey, "Content-Type": "application/json" }, extra || {}); }
async function sbFetchRecords() {
  const res = await fetch(CFG.supabaseUrl + "/rest/v1/" + CFG.table + "?select=*&order=created_at.desc", { headers: sbHeaders() });
  if (!res.ok) throw new Error("fetch failed: " + res.status);
  return res.json();
}
async function sbInsertRecord(row) {
  const res = await fetch(CFG.supabaseUrl + "/rest/v1/" + CFG.table, { method: "POST", headers: sbHeaders({ Prefer: "return=representation" }), body: JSON.stringify(row) });
  if (!res.ok) throw new Error("insert failed: " + res.status);
  const data = await res.json();
  return data[0] || row;
}
function setStatus(msg) { const el = $("save-status"); if (el) el.textContent = msg; }
function renderBanner() {
  const b = $("mode-banner");
  if (state.mode === "supabase") { b.className = "banner ok"; b.textContent = "Connected to the Centipede database (Supabase). Members, referrals, and notes save to the database and are source-traced to their author."; }
  else { b.className = "banner warn"; b.textContent = "LOCAL MODE: the database table (housing_records) is not connected yet, so records are stored only on this device. Run the one-step SQL in the supabase folder to connect the database — do not enter real member records until Levi confirms the database is connected."; }
}
async function refreshRecords(quiet = false) {
  let remote = null;
  try { remote = await sbFetchRecords(); } catch { remote = null; }
  if (remote) {
    state.mode = "supabase";
    const remoteIds = new Set(remote.map((r) => r.id));
    const localOnly = loadLocal().filter((r) => !remoteIds.has(r.id));
    state.records = [...remote, ...localOnly].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    saveLocal(state.records);
  } else { state.mode = "local"; state.records = loadLocal(); }
  // Append-only store: a "mark as sent" writes a new version row whose
  // payload.supersedes names the draft it replaces — hide replaced drafts.
  const supersededIds = new Set(state.records.map((r) => (r.payload || {}).supersedes).filter(Boolean));
  if (supersededIds.size) state.records = state.records.filter((r) => !supersededIds.has(r.id));
  renderBanner();
  renderMemberList();
  renderMemberView();
  renderFormsLibrary();
  if (!quiet) setStatus(state.records.length ? "" : "No records yet — add the first member.");
}
function enqueueSave(row) { state.saveChain = state.saveChain.then(() => persistRow(row)).catch(() => persistRow(row)); return state.saveChain; }
async function persistRow(row) {
  setStatus("Saving…");
  const local = loadLocal();
  if (!local.some((r) => r.id === row.id)) { local.unshift(row); saveLocal(local); }
  state.records = [row, ...state.records.filter((r) => r.id !== row.id)];
  if (state.mode === "supabase") {
    try { const saved = await sbInsertRecord(row); const idx = state.records.findIndex((r) => r.id === row.id); if (idx >= 0) state.records[idx] = saved; saveLocal(state.records); setStatus("Saved ✓ " + fmtDT(saved.created_at || row.created_at)); }
    catch { state.outbox.push(row); saveOutbox(); setStatus("Saved on this device — will send to the database when it answers. Do not clear browser data."); }
  } else { state.outbox.push(row); saveOutbox(); setStatus("Saved on this device (database table not connected yet — see the supabase folder)."); }
  renderMemberList(); renderMemberView(); renderFormsLibrary();
}
async function flushOutbox() {
  if (!state.outbox.length) return;
  try { await sbFetchRecords(); } catch { return; }
  const pending = [...state.outbox]; state.outbox = [];
  for (const row of pending) { try { await sbInsertRecord(row); } catch { state.outbox.push(row); } }
  saveOutbox();
  if (!state.outbox.length) { state.mode = "supabase"; await refreshRecords(true); }
}

/* ---------------- members ---------------- */
const members = () => state.records.filter((r) => r.record_type === "member");
const memberByCode = (code) => members().find((r) => r.client_code === code) || null;
const recordsFor = (code, type) => state.records.filter((r) => r.client_code === code && r.record_type === type && !(r.payload || {}).supersededBy);

function renderMemberList() {
  const q = ($("member-search").value || "").toLowerCase();
  const list = members().filter((r) => { const p = r.payload || {}; return !q || (p.fullName || "").toLowerCase().includes(q) || r.client_code.toLowerCase().includes(q); });
  $("member-list").innerHTML = list.length ? list.map((r) => {
    const p = r.payload || {};
    return "<li><button type=\"button\" class=\"note-item\" data-member=\"" + esc(r.client_code) + "\"><strong>" + esc(p.fullName || r.client_code) + "</strong><br><span>Member no. " + esc(r.client_code) + "</span></button></li>";
  }).join("") : "<li>No members yet.</li>";
  $("member-list").querySelectorAll("[data-member]").forEach((b) => b.addEventListener("click", () => { state.selectedMember = b.getAttribute("data-member"); hideForms(); renderMemberView(); }));
}

function hideForms() { $("member-form").hidden = true; $("referral-form").hidden = true; $("note-form").hidden = true; $("member-view").hidden = false; }

function renderMemberView() {
  const el = $("member-view");
  const rec = state.selectedMember ? memberByCode(state.selectedMember) : null;
  if (!rec) { el.innerHTML = "<h2>Member record</h2><p>Pick a member on the left, or add a new member. Referrals and notes are created inside the member's record.</p>"; return; }
  const p = rec.payload || {};
  const refs = recordsFor(rec.client_code, "referral");
  const notes = recordsFor(rec.client_code, "note");
  let h = "<h2>" + esc(p.fullName || rec.client_code) + "</h2>"
    + "<p><strong>Member number:</strong> " + esc(rec.client_code)
    + (p.preferredName ? " · <strong>Preferred name:</strong> " + esc(p.preferredName) : "")
    + (p.dob ? " · <strong>DOB:</strong> " + esc(fmtD(p.dob)) : "")
    + (p.phone ? " · <strong>Phone:</strong> " + esc(p.phone) : "")
    + (p.email ? " · <strong>Email:</strong> " + esc(p.email) : "") + "</p>"
    + (p.currentLocation ? "<p><strong>Current location:</strong> " + esc(p.currentLocation) + "</p>" : "")
    + (p.housingStatus ? "<p><strong>Housing status:</strong> " + esc(p.housingStatus) + "</p>" : "")
    + (p.household ? "<p><strong>Household:</strong> " + esc(p.household) + "</p>" : "")
    + (p.notes ? "<p><strong>Member notes:</strong> " + esc(p.notes) + "</p>" : "")
    + "<p class=\"hint\">Entered by " + esc(rec.author) + " · " + esc(fmtDT(rec.created_at)) + "</p>"
    + "<p><button type=\"button\" class=\"btn-navy\" id=\"mv-new-referral\">New referral</button> "
    + "<button type=\"button\" class=\"btn-navy\" id=\"mv-new-note\">New note</button> "
    + "<button type=\"button\" class=\"btn-small\" id=\"mv-edit\">Edit member</button></p>"
    + "<h3>Referrals (" + refs.length + ")</h3>";
  h += refs.length ? refs.map((r) => referralSummaryHtml(r)).join("") : "<p>No referrals yet for this member.</p>";
  h += "<h3>Notes (" + notes.length + ")</h3>";
  h += notes.length ? notes.map((r) => noteHtml(r)).join("") : "<p>No notes yet for this member.</p>";
  el.innerHTML = h;
  $("mv-new-referral").addEventListener("click", () => openReferralForm(rec));
  $("mv-new-note").addEventListener("click", () => openNoteForm(rec));
  $("mv-edit").addEventListener("click", () => openMemberForm(rec));
  wireReferralButtons(el);
}

function referralSummaryHtml(r) {
  const p = r.payload || {};
  return "<div class=\"note-full\" style=\"border:1px solid var(--line);border-radius:8px;padding:.7rem;margin-bottom:.6rem\">"
    + "<p><strong>Referral to " + esc(p.agency || "—") + "</strong> <span class=\"badge\">" + esc(p.status || "Draft") + "</span>"
    + " · " + esc(fmtD(p.referralDate)) + " · Priority: " + esc(p.priority || "Routine") + " · By " + esc(r.author) + "</p>"
    + (p.servicesRequested ? "<p><strong>Services requested:</strong> " + esc(p.servicesRequested) + "</p>" : "")
    + (p.reasonSummary ? "<p>" + esc(p.reasonSummary) + "</p>" : "")
    + (p.status === "Sent" ? "<p class=\"hint\">Sent " + esc(fmtDT(p.sentAt)) + (p.sentTo ? " to " + esc(p.sentTo) : "") + " by " + esc(p.sentBy || "") + "</p>" : "")
    + "<p class=\"no-print\"><button type=\"button\" class=\"btn-small\" data-ref-print=\"" + esc(r.id) + "\">Print completed referral</button> "
    + "<button type=\"button\" class=\"btn-small\" data-ref-send=\"" + esc(r.id) + "\">Send by email</button> "
    + (p.status !== "Sent" ? "<button type=\"button\" class=\"btn-small\" data-ref-sent=\"" + esc(r.id) + "\">Mark as sent</button>" : "") + "</p></div>";
}
function wireReferralButtons(root) {
  root.querySelectorAll("[data-ref-print]").forEach((b) => b.addEventListener("click", () => printReferral(b.getAttribute("data-ref-print"))));
  root.querySelectorAll("[data-ref-send]").forEach((b) => b.addEventListener("click", () => sendReferral(b.getAttribute("data-ref-send"))));
  root.querySelectorAll("[data-ref-sent]").forEach((b) => b.addEventListener("click", () => markSent(b.getAttribute("data-ref-sent"))));
}
function referralText(r) {
  const m = memberByCode(r.client_code); const mp = m ? (m.payload || {}) : {}; const p = r.payload || {};
  return ["CENTIPEDE PEER TO PEER, LLC — HOUSING NAVIGATION REFERRAL",
    "Member: " + (mp.fullName || r.client_code) + " (Member no. " + r.client_code + ")",
    "Member phone: " + (mp.phone || "—") + " · Member email: " + (mp.email || "—"),
    "Referral date: " + fmtD(p.referralDate) + " · Priority: " + (p.priority || "Routine") + (p.requestedResponse ? " · Requested response: " + p.requestedResponse : ""),
    "Referred to: " + (p.agency || "—") + (p.contactName ? " (" + p.contactName + ")" : ""),
    "Services requested: " + (p.servicesRequested || "—"),
    "Reason / summary: " + (p.reasonSummary || "—"),
    "Payer: " + (p.payer || "—") + (p.payerOther ? " — " + p.payerOther : ""),
    "Referred by: " + (p.staffSignature || r.author) + (p.staffSignatureDate ? " · " + fmtD(p.staffSignatureDate) : ""),
    "Non-clinical peer support only. In an emergency, call 911."].join("\n");
}
function printReferral(id) {
  const r = state.records.find((x) => x.id === id); if (!r) return;
  const w = window.open("", "_blank"); if (!w) { setStatus("Pop-up blocked — allow pop-ups to print."); return; }
  w.document.write("<!DOCTYPE html><html><head><title>Housing Navigation Referral</title><style>body{font-family:Georgia,serif;color:#1d2733;margin:2rem;white-space:pre-wrap}.head{border-bottom:4px solid #dfc166;padding-bottom:.6rem;margin-bottom:1rem;white-space:normal}</style></head><body>"
    + "<div class=\"head\"><strong>Centipede Peer to Peer, LLC</strong> · (209) 649-0928 · www.centipedepeertopeer.llc<br>717 E. Longview Ave., Stockton, CA 95207 · LIC: 0714781</div>"
    + esc(referralText(r)) + "</body></html>");
  w.document.close(); w.focus(); w.print();
}
function sendReferral(id) {
  const r = state.records.find((x) => x.id === id); if (!r) return;
  const p = r.payload || {};
  const subject = encodeURIComponent("Housing Navigation Referral — " + (memberByCode(r.client_code)?.payload?.fullName || r.client_code));
  const body = encodeURIComponent(referralText(r));
  window.location.href = "mailto:" + encodeURIComponent(p.contactEmail || "") + "?subject=" + subject + "&body=" + body;
  setStatus("Your email app opened with the completed referral — review it and press send there, then use “Mark as sent” on the referral.");
}
async function markSent(id) {
  const r = state.records.find((x) => x.id === id); if (!r) return;
  const p = Object.assign({}, r.payload, { status: "Sent", sentAt: new Date().toISOString(), sentBy: state.user ? state.user.name : "", sentTo: (r.payload || {}).agency || "" });
  // Append-only store: the sent-status is a new version row of the referral.
  await enqueueSave({ id: uuid(), client_code: r.client_code, record_type: "referral", payload: Object.assign({}, p, { supersedes: r.id }), author: state.user ? state.user.name : r.author, created_at: new Date().toISOString() });
  // Hide the superseded draft from lists by marking it locally.
  const local = loadLocal().map((x) => x.id === r.id ? Object.assign({}, x, { payload: Object.assign({}, x.payload, { supersededBy: true }) }) : x);
  saveLocal(local); state.records = state.records.map((x) => x.id === r.id ? Object.assign({}, x, { payload: Object.assign({}, x.payload, { supersededBy: true }) }) : x);
  renderMemberView(); renderFormsLibrary();
}

function noteHtml(r) {
  const p = r.payload || {};
  let body = "";
  if (p.noteType === "SOAP") {
    body = (p.subjective ? "<p><strong>Subjective:</strong> " + esc(p.subjective) + "</p>" : "") + (p.objective ? "<p><strong>Objective:</strong> " + esc(p.objective) + "</p>" : "");
  } else if (p.noteType === "DAP") {
    body = p.data ? "<p><strong>Data:</strong> " + esc(p.data) + "</p>" : "";
  } else {
    body = (p.data ? "<p>" + esc(p.data) + "</p>" : "") + (p.subjective ? "<p><strong>Subjective:</strong> " + esc(p.subjective) + "</p>" : "") + (p.objective ? "<p><strong>Objective:</strong> " + esc(p.objective) + "</p>" : "");
  }
  body += (p.assessment ? "<p><strong>Assessment:</strong> " + esc(p.assessment) + "</p>" : "") + (p.plan ? "<p><strong>Plan:</strong> " + esc(p.plan) + "</p>" : "");
  return "<div class=\"note-full\" style=\"border:1px solid var(--line);border-radius:8px;padding:.7rem;margin-bottom:.6rem\">"
    + "<p><strong>" + esc(p.noteType || "Note") + "</strong> · Service date " + esc(fmtD(p.serviceDate)) + " · By " + esc(r.author) + " · " + esc(fmtDT(r.created_at)) + "</p>" + body + "</div>";
}

/* ---------------- forms ---------------- */
function authorOptions(sel) { return CFG.authors.map((a) => "<option" + (a === sel ? " selected" : "") + ">" + esc(a) + "</option>").join(""); }

function openMemberForm(existing) {
  hideForms();
  const f = $("member-form"); const p = existing ? (existing.payload || {}) : {};
  f.innerHTML = "<h2>" + (existing ? "Edit member" : "Add a member") + "</h2>"
    + "<label>Member number *</label><input type=\"text\" id=\"mf-number\" value=\"" + esc(existing ? existing.client_code : "") + "\"" + (existing ? " readonly" : "") + ">"
    + "<label>Full name *</label><input type=\"text\" id=\"mf-name\" value=\"" + esc(p.fullName || "") + "\">"
    + "<label>Preferred name</label><input type=\"text\" id=\"mf-preferred\" value=\"" + esc(p.preferredName || "") + "\">"
    + "<div class=\"grid2\"><div><label>Date of birth</label><input type=\"date\" id=\"mf-dob\" value=\"" + esc(p.dob || "") + "\"></div>"
    + "<div><label>Phone</label><input type=\"tel\" id=\"mf-phone\" value=\"" + esc(p.phone || "") + "\"></div></div>"
    + "<label>Email</label><input type=\"email\" id=\"mf-email\" value=\"" + esc(p.email || "") + "\">"
    + "<label>Current location / cross streets</label><textarea id=\"mf-location\" rows=\"2\">" + esc(p.currentLocation || "") + "</textarea>"
    + "<label>Housing status</label><input type=\"text\" id=\"mf-housing\" value=\"" + esc(p.housingStatus || "") + "\">"
    + "<label>Household (who is with the member)</label><textarea id=\"mf-household\" rows=\"2\">" + esc(p.household || "") + "</textarea>"
    + "<label>Member notes</label><textarea id=\"mf-notes\" rows=\"3\">" + esc(p.notes || "") + "</textarea>"
    + "<label>Author</label><select id=\"mf-author\">" + authorOptions(state.user ? state.user.name : "") + "</select>"
    + "<p><button type=\"submit\" class=\"btn-navy\">Save member</button> <button type=\"button\" class=\"btn-small\" id=\"mf-cancel\">Cancel</button></p>";
  f.hidden = false; $("member-view").hidden = true;
  $("mf-cancel").addEventListener("click", () => { hideForms(); renderMemberView(); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const code = $("mf-number").value.trim(); const name = $("mf-name").value.trim();
    if (!code || !name) { setStatus("Member number and full name are required."); return; }
    const payload = { memberNumber: code, fullName: name, preferredName: $("mf-preferred").value.trim(), dob: $("mf-dob").value, phone: $("mf-phone").value.trim(), email: $("mf-email").value.trim(), currentLocation: $("mf-location").value.trim(), housingStatus: $("mf-housing").value.trim(), household: $("mf-household").value.trim(), notes: $("mf-notes").value.trim() };
    await enqueueSave({ id: existing ? existing.id : uuid(), client_code: code, record_type: "member", payload, author: $("mf-author").value, created_at: existing ? existing.created_at : new Date().toISOString() });
    state.selectedMember = code; hideForms(); renderMemberView();
  };
}

function openReferralForm(memberRec) {
  hideForms();
  const mp = memberRec.payload || {};
  const f = $("referral-form");
  f.innerHTML = "<h2>New referral — " + esc(mp.fullName || memberRec.client_code) + " (Member no. " + esc(memberRec.client_code) + ")</h2>"
    + "<p class=\"hint\">Member name, number, and phone are filled in from the member's record. Complete the form here, save it, then send it or print it from the member's record — a referral is never sent or printed blank.</p>"
    + "<div class=\"grid2\"><div><label>Referral date</label><input type=\"date\" id=\"rf-date\" value=\"" + today() + "\"></div>"
    + "<div><label>Priority</label><select id=\"rf-priority\"><option>Routine</option><option>Time-sensitive</option><option>Same-day if available</option></select></div></div>"
    + "<label>Requested response</label><input type=\"text\" id=\"rf-response\">"
    + "<h3>Member (from the member record)</h3>"
    + "<div class=\"grid2\"><div><label>Member name</label><input type=\"text\" id=\"rf-mname\" value=\"" + esc(mp.fullName || "") + "\"></div>"
    + "<div><label>Member phone</label><input type=\"tel\" id=\"rf-mphone\" value=\"" + esc(mp.phone || "") + "\"></div></div>"
    + "<h3>Refer to</h3>"
    + "<label>Agency / program *</label><input type=\"text\" id=\"rf-agency\">"
    + "<div class=\"grid2\"><div><label>Contact name</label><input type=\"text\" id=\"rf-cname\"></div>"
    + "<div><label>Contact phone</label><input type=\"tel\" id=\"rf-cphone\"></div></div>"
    + "<label>Contact email</label><input type=\"email\" id=\"rf-cemail\">"
    + "<label>Services requested</label><textarea id=\"rf-services\" rows=\"2\"></textarea>"
    + "<label>Reason for referral, member goals, strengths, and immediate barriers</label><textarea id=\"rf-reason\" rows=\"4\"></textarea>"
    + "<label>Payer</label><select id=\"rf-payer\"><option>Member pays</option><option>Centipede Peer to Peer, LLC pays (separate CEO approval required per case)</option><option>Receiving agency or partner program pays</option><option>Other (specify below)</option></select>"
    + "<label>Other payer (specify)</label><input type=\"text\" id=\"rf-payer-other\">"
    + "<div class=\"grid2\"><div><label>Staff signature (type full name)</label><input type=\"text\" id=\"rf-ssig\" value=\"" + esc(state.user ? state.user.name : "") + "\"></div>"
    + "<div><label>Staff signature date</label><input type=\"date\" id=\"rf-ssig-date\" value=\"" + today() + "\"></div></div>"
    + "<label>Author</label><select id=\"rf-author\">" + authorOptions(state.user ? state.user.name : "") + "</select>"
    + "<p><button type=\"submit\" class=\"btn-navy\">Save referral</button> <button type=\"button\" class=\"btn-small\" id=\"rf-cancel\">Cancel</button></p>";
  f.hidden = false; $("member-view").hidden = true;
  $("rf-cancel").addEventListener("click", () => { hideForms(); renderMemberView(); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const agency = $("rf-agency").value.trim();
    if (!agency) { setStatus("Name the agency or program the member is referred to — a referral is never saved blank."); return; }
    const payload = { referralDate: $("rf-date").value, priority: $("rf-priority").value, requestedResponse: $("rf-response").value.trim(), memberName: $("rf-mname").value.trim(), memberPhone: $("rf-mphone").value.trim(), agency, contactName: $("rf-cname").value.trim(), contactPhone: $("rf-cphone").value.trim(), contactEmail: $("rf-cemail").value.trim(), servicesRequested: $("rf-services").value.trim(), reasonSummary: $("rf-reason").value.trim(), payer: $("rf-payer").value, payerOther: $("rf-payer-other").value.trim(), status: "Draft", staffSignature: $("rf-ssig").value.trim(), staffSignatureDate: $("rf-ssig-date").value };
    await enqueueSave({ id: uuid(), client_code: memberRec.client_code, record_type: "referral", payload, author: $("rf-author").value, created_at: new Date().toISOString() });
    hideForms(); renderMemberView();
  };
}

function openNoteForm(memberRec) {
  hideForms();
  const f = $("note-form");
  f.innerHTML = "<h2>New note — " + esc((memberRec.payload || {}).fullName || memberRec.client_code) + "</h2>"
    + "<p class=\"hint\">SOAP and DAP share the fleet's note fields (the EHR note form): a SOAP note uses Subjective / Objective / Assessment / Plan; a DAP note uses Data / Assessment / Plan. Pick the type and the matching fields appear — neither format is dropped.</p>"
    + "<div class=\"grid2\"><div><label>Note type</label><select id=\"nf-type\"><option>SOAP</option><option>DAP</option><option>Chart Note</option></select></div>"
    + "<div><label>Service date</label><input type=\"date\" id=\"nf-date\" value=\"" + today() + "\"></div></div>"
    + "<div id=\"nf-subj-wrap\"><label>Subjective (S) — what the member reports</label><textarea id=\"nf-subjective\" rows=\"3\"></textarea></div>"
    + "<div id=\"nf-obj-wrap\"><label>Objective (O) — what was observed</label><textarea id=\"nf-objective\" rows=\"3\"></textarea></div>"
    + "<div id=\"nf-data-wrap\" hidden><label>Data (D) — what happened, in plain language</label><textarea id=\"nf-data\" rows=\"4\"></textarea></div>"
    + "<label>Assessment (A) — non-clinical peer-support summary</label><textarea id=\"nf-assessment\" rows=\"3\"></textarea>"
    + "<label>Plan (P) — next steps</label><textarea id=\"nf-plan\" rows=\"3\"></textarea>"
    + "<label>Author</label><select id=\"nf-author\">" + authorOptions(state.user ? state.user.name : "") + "</select>"
    + "<p><button type=\"submit\" class=\"btn-navy\">Save note</button> <button type=\"button\" class=\"btn-small\" id=\"nf-cancel\">Cancel</button></p>";
  f.hidden = false; $("member-view").hidden = true;
  const swap = () => { const t = $("nf-type").value; $("nf-subj-wrap").hidden = t === "DAP"; $("nf-obj-wrap").hidden = t === "DAP"; $("nf-data-wrap").hidden = t !== "DAP"; };
  $("nf-type").addEventListener("change", swap); swap();
  $("nf-cancel").addEventListener("click", () => { hideForms(); renderMemberView(); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const payload = { noteType: $("nf-type").value, serviceDate: $("nf-date").value, subjective: $("nf-subjective").value, objective: $("nf-objective").value, data: $("nf-data").value, assessment: $("nf-assessment").value, plan: $("nf-plan").value };
    await enqueueSave({ id: uuid(), client_code: memberRec.client_code, record_type: "note", payload, author: $("nf-author").value, created_at: new Date().toISOString() });
    hideForms(); renderMemberView();
  };
}

/* ---------------- Drive + completed forms ---------------- */
function renderDrive() {
  const el = $("drive-view");
  const url = CFG.driveFolderUrl || "";
  let h = "";
  if (url) {
    h += "<p><a class=\"btn-small\" href=\"" + esc(url) + "\" target=\"_blank\" rel=\"noopener\">Open the referral forms folder in Google Drive</a></p>"
      + "<iframe title=\"Google Drive — referral forms\" src=\"" + esc(url.replace("/drive/folders/", "/embeddedfolderview?id=")) + "#grid\" style=\"width:100%;height:340px;border:1px solid var(--line);border-radius:8px\"></iframe>"
      + "<p class=\"hint\">Pull a form from Drive, then complete it in this dashboard (New referral, inside the member's record) so it is saved, sent, and printed completed — never blank.</p>";
  } else {
    h += "<p class=\"banner warn\">The Drive forms folder is not connected yet. LEVI-STEP: share the referral-forms folder in Google Drive and give Jarvis the folder link — it goes into this dashboard's configuration and the folder then opens right here. Until then, use the dashboard's built-in referral form (New referral, inside the member's record), which mirrors the Client Dashboard referral form.</p>";
  }
  if (Array.isArray(CFG.driveForms) && CFG.driveForms.length) {
    h += "<ul>" + CFG.driveForms.map((f) => "<li><a href=\"" + esc(f.url) + "\" target=\"_blank\" rel=\"noopener\">" + esc(f.name) + "</a></li>").join("") + "</ul>";
  }
  el.innerHTML = h;
}
function renderFormsLibrary() {
  const el = $("forms-view"); if (!el) return;
  const refs = state.records.filter((r) => r.record_type === "referral" && !(r.payload || {}).supersededBy);
  el.innerHTML = refs.length ? refs.map((r) => referralSummaryHtml(r)).join("") : "<p>No completed forms yet. Completed referral forms appear here and inside each member's record.</p>";
  wireReferralButtons(el);
}

/* ---------------- login / boot ---------------- */
function initLogin() {
  CPPAuth.mount({
    seedUsers: CFG.users,
    storeKey: "cpp.auth.housing.v1",
    sessionKey: "housingdash.user",
    onSignIn: (user) => { state.user = user; enterApp(); }
  });
}
async function enterApp() {
  $("login-screen").hidden = true;
  $("app").hidden = false;
  $("who").textContent = "Signed in: " + state.user.name + " (" + state.user.role + ")";
  $("member-add").addEventListener("click", () => openMemberForm(null));
  $("member-search").addEventListener("input", renderMemberList);
  $("logout-btn").addEventListener("click", () => { try { CPPAuth.signOut(); } catch { location.reload(); } });
  renderDrive();
  state.outbox = loadOutbox();
  await refreshRecords();
  flushOutbox();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushOutbox(); if (document.visibilityState === "visible" && state.user) refreshRecords(true); });
window.addEventListener("pagehide", flushOutbox);
(function boot() {
  initLogin();
  const user = CPPAuth.restoreSession();
  if (user) { state.user = user; enterApp(); }
})();
