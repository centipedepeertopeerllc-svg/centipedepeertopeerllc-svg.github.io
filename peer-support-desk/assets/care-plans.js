"use strict";
/* Centipede Peer to Peer, LLC — shared Peer Support Care Plan module.
   Added Dec 21, 2026 at the CEO's direction (portal work order): the
   portals that held only notes now hold care plans too.

   FIELD SET = the EHR Support Plan record, unchanged (template
   simple/basic/advanced; concern, goals, objectives, steps
   [{step, who, byWhen}], frequency, strengths, status, reviewDate,
   reviewAfterDays, planText), PLUS the signature block the Client
   Dashboard paperwork pattern uses (typed-name client signature +
   date, typed-name staff signature + date) because every care plan
   must be signed and dated by the client and printable for the State
   of California and insurers (goal goal_f0ee0c2984a1).

   SAVE PATH = the fleet pattern: a Supabase table (care_plans) when it
   answers, with an always-kept local copy and an outbox that flushes
   when the database answers; local-only mode otherwise, with a banner
   that says so plainly. In localOnly mounts (Justice Support desk,
   whose own store is this device's database) the plan rides the
   desk's device store under its own key.

   No real client data is seeded here — codes and labels only, passed
   in by the host dashboard's config. */
window.CentipedeCarePlans = (function () {
  let seq = 0;

  function mount(root, opts) {
    if (!root) return;
    seq += 1;
    const P = "cp" + seq + "-";
    const $ = (id) => root.querySelector("#" + id);
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
    const fmtD = (d) => { if (!d) return "Not set"; try { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); } catch { return d; } };
    const fmtDT = (iso) => { try { return new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles" }); } catch { return iso || ""; } };
    const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

    const LS = opts.lsKey || "cpp.careplans.v1";
    const LS_OUT = LS + ".outbox";
    const state = { mode: opts.localOnly ? "local" : "local", plans: [], editing: null, client: null };

    const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; } };
    const saveLocal = (rows) => localStorage.setItem(LS, JSON.stringify(rows));
    const loadOutbox = () => { try { return JSON.parse(localStorage.getItem(LS_OUT) || "[]"); } catch { return []; } };
    const saveOutbox = (rows) => localStorage.setItem(LS_OUT, JSON.stringify(rows));

    function sbHeaders(extra) {
      return Object.assign({ apikey: opts.supabaseKey, Authorization: "Bearer " + opts.supabaseKey, "Content-Type": "application/json" }, extra || {});
    }
    async function sbFetch() {
      const res = await fetch(opts.supabaseUrl + "/rest/v1/" + opts.table + "?select=*&order=created_at.desc", { headers: sbHeaders() });
      if (!res.ok) throw new Error("care_plans fetch failed: " + res.status);
      return res.json();
    }
    async function sbInsert(row) {
      const res = await fetch(opts.supabaseUrl + "/rest/v1/" + opts.table, { method: "POST", headers: sbHeaders({ Prefer: "return=representation" }), body: JSON.stringify(row) });
      if (!res.ok) throw new Error("care_plans insert failed: " + res.status);
      const data = await res.json();
      return data[0] || row;
    }

    async function refresh() {
      if (!opts.localOnly && opts.supabaseUrl && opts.table) {
        try {
          const remote = await sbFetch();
          state.mode = "supabase";
          const ids = new Set(remote.map((r) => r.id));
          const localOnlyRows = loadLocal().filter((r) => !ids.has(r.id));
          state.plans = [...remote, ...localOnlyRows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          saveLocal(state.plans);
        } catch { state.mode = "local"; state.plans = loadLocal(); }
      } else {
        state.plans = loadLocal();
      }
      renderBanner();
      renderList();
    }
    async function flushOutbox() {
      if (opts.localOnly) return;
      const pending = loadOutbox();
      if (!pending.length) return;
      try { await sbFetch(); } catch { return; }
      const left = [];
      for (const row of pending) { try { await sbInsert(row); } catch { left.push(row); } }
      saveOutbox(left);
      if (!left.length) { state.mode = "supabase"; await refresh(); }
    }
    async function persist(row) {
      const local = loadLocal();
      if (!local.some((r) => r.id === row.id)) { local.unshift(row); saveLocal(local); }
      state.plans = [row, ...state.plans.filter((r) => r.id !== row.id)];
      if (state.mode === "supabase") {
        try { const saved = await sbInsert(row); const i = state.plans.findIndex((r) => r.id === row.id); if (i >= 0) state.plans[i] = saved; saveLocal(state.plans); setStatus("Care plan saved to the database ✓ " + fmtDT(saved.created_at || row.created_at)); }
        catch { const ob = loadOutbox(); ob.push(row); saveOutbox(ob); setStatus("Saved on this device — will send to the database when it answers. Do not clear browser data."); }
      } else if (!opts.localOnly) {
        const ob = loadOutbox(); ob.push(row); saveOutbox(ob);
        setStatus("Saved on this device (care_plans database table not connected yet — see the SQL in the supabase folder).");
      } else {
        setStatus("Saved ✓ " + fmtDT(row.created_at));
      }
      renderList();
    }
    function setStatus(msg) { const el = $(P + "status"); if (el) el.textContent = msg; }

    function renderBanner() {
      const b = $(P + "banner"); if (!b) return;
      if (opts.localOnly) {
        b.className = "banner warn";
        b.textContent = "Care plans here save to this dashboard's own record store on this device (the same save path this desk already uses). The locked client binder remains the official record.";
      } else if (state.mode === "supabase") {
        b.className = "banner ok";
        b.textContent = "Connected to the Centipede database (Supabase). Care plans save to the database and are source-traced to their author.";
      } else {
        b.className = "banner warn";
        b.textContent = "LOCAL MODE: the database table (care_plans) is not connected yet, so care plans are stored only on this device. Run the one-step SQL in the supabase folder to connect the database — do not enter real client care plans until Levi confirms the database is connected.";
      }
    }

    function planBody(p) {
      const t = p.template || "basic";
      let h = "";
      if (t === "simple") { h += "<blockquote>" + esc(p.planText || "—") + "</blockquote>"; }
      else {
        if (p.concern) h += "<h4>Presenting concern</h4><blockquote>" + esc(p.concern) + "</blockquote>";
        h += "<h4>Goal</h4><blockquote>" + esc(p.goals || "—") + "</blockquote>";
        if (t === "basic") h += "<h4>Objective</h4><blockquote>" + esc(p.objectives || "—") + "</blockquote>";
        if (t === "advanced" && Array.isArray(p.steps) && p.steps.length) {
          h += "<h4>Steps</h4><table><thead><tr><th>Step</th><th>Who</th><th>By when</th></tr></thead><tbody>"
            + p.steps.map((s) => "<tr><td>" + esc(s.step || "—") + "</td><td>" + esc(s.who || "—") + "</td><td>" + esc(s.byWhen || "—") + "</td></tr>").join("") + "</tbody></table>";
        }
        if (p.frequency) h += "<p><strong>Support frequency:</strong> " + esc(p.frequency) + "</p>";
        if (p.strengths) h += "<h4>Strengths &amp; supports</h4><blockquote>" + esc(p.strengths) + "</blockquote>";
      }
      h += "<p><strong>Status:</strong> " + esc(p.status || "Active") + " · <strong>Review by:</strong> " + esc(fmtD(p.reviewDate)) + "</p>";
      h += "<p><strong>Client signature:</strong> " + (p.clientSignature ? esc(p.clientSignature) + " — signed " + esc(fmtD(p.clientSignedDate)) : "<em>Not yet signed</em>")
        + "<br><strong>Staff signature:</strong> " + (p.staffSignature ? esc(p.staffSignature) + " — signed " + esc(fmtD(p.staffSignedDate)) : "<em>Not yet signed</em>") + "</p>";
      return h;
    }

    function visiblePlans() {
      if (!state.client) return state.plans;
      return state.plans.filter((r) => r.client_code === state.client);
    }
    function renderList() {
      const el = $(P + "list"); if (!el) return;
      const rows = visiblePlans();
      if (!rows.length) { el.innerHTML = "<p>No care plans yet" + (state.client ? " for this client" : "") + ".</p>"; return; }
      el.innerHTML = rows.map((r) => {
        const p = r.payload || {};
        return "<div class=\"note-full\" style=\"border:1px solid var(--line);border-radius:8px;padding:.7rem;margin-bottom:.6rem\">"
          + "<p><strong>" + esc(r.client_name || r.client_code) + "</strong> <span class=\"badge\">" + esc(p.status || "Active") + "</span> <span class=\"badge\">" + esc(p.template || "basic") + " template</span>"
          + " · Review by " + esc(fmtD(p.reviewDate)) + " · By " + esc(r.author) + " · " + esc(fmtDT(r.created_at)) + "</p>"
          + planBody(p)
          + "<p class=\"no-print\"><button type=\"button\" class=\"btn-small\" data-print=\"" + esc(r.id) + "\">Print this care plan</button></p></div>";
      }).join("");
      el.querySelectorAll("[data-print]").forEach((b) => b.addEventListener("click", () => printPlan(b.getAttribute("data-print"))));
    }

    function printPlan(id) {
      const r = state.plans.find((x) => x.id === id);
      if (!r) return;
      const p = r.payload || {};
      const w = window.open("", "_blank");
      if (!w) { setStatus("Pop-up blocked — allow pop-ups to print."); return; }
      w.document.write("<!DOCTYPE html><html><head><title>Peer Support Care Plan — " + esc(r.client_name || r.client_code) + "</title>"
        + "<style>body{font-family:Georgia,serif;color:#1d2733;margin:2rem}h1{color:#10243e;font-size:1.3rem}h4{color:#10243e;margin:.8rem 0 .3rem}blockquote{border-left:3px solid #dfc166;margin:.3rem 0 .8rem;padding:.2rem .8rem}table{border-collapse:collapse}td,th{border:1px solid #d8d2c0;padding:.3rem .6rem;text-align:left}.head{border-bottom:4px solid #dfc166;padding-bottom:.6rem;margin-bottom:1rem}.sig{margin-top:2rem;border-top:1px solid #d8d2c0;padding-top:.8rem}</style></head><body>"
        + "<div class=\"head\"><strong>Centipede Peer to Peer, LLC</strong> · (209) 649-0928 · www.centipedepeertopeer.llc<br>717 E. Longview Ave., Stockton, CA 95207 · LIC: 0714781</div>"
        + "<h1>Peer Support Care Plan — " + esc(r.client_name || r.client_code) + "</h1>"
        + "<p>Client code: " + esc(r.client_code) + " · Plan entered by " + esc(r.author) + " · " + esc(fmtDT(r.created_at)) + " · Source: dashboard entry (author + timestamp on the record)</p>"
        + planBody(p)
        + "<div class=\"sig\"><p>Client signature: " + esc(p.clientSignature || "________________________") + " &nbsp; Date: " + esc(p.clientSignedDate ? fmtD(p.clientSignedDate) : "____________") + "</p>"
        + "<p>Staff signature: " + esc(p.staffSignature || "________________________") + " &nbsp; Date: " + esc(p.staffSignedDate ? fmtD(p.staffSignedDate) : "____________") + "</p>"
        + "<p>Non-clinical peer support only. Centipede Peer to Peer, LLC is a California for-profit limited liability company. In an emergency, call 911.</p></div>"
        + "</body></html>");
      w.document.close();
      w.focus();
      w.print();
    }

    function stepRow(s) {
      s = s || {};
      return "<div class=\"cp-step-row\" style=\"display:flex;gap:.4rem;margin-bottom:.3rem\">"
        + "<input type=\"text\" class=\"cp-step\" placeholder=\"Step\" value=\"" + esc(s.step || "") + "\" style=\"flex:3\">"
        + "<input type=\"text\" class=\"cp-who\" placeholder=\"Who\" value=\"" + esc(s.who || "") + "\" style=\"flex:1\">"
        + "<input type=\"text\" class=\"cp-when\" placeholder=\"By when\" value=\"" + esc(s.byWhen || "") + "\" style=\"flex:1\">"
        + "<button type=\"button\" class=\"btn-small cp-remove\">Remove</button></div>";
    }

    function renderForm() {
      const el = $(P + "form-wrap"); if (!el) return;
      const clientField = opts.clients && opts.clients.length
        ? "<label>Client</label><select id=\"" + P + "client\">" + opts.clients.map((c) => "<option value=\"" + esc(c.code) + "\">" + esc(c.label) + "</option>").join("") + "</select>"
        : "<label>Client / member code</label><input type=\"text\" id=\"" + P + "client\">"
          + "<label>Client / member name</label><input type=\"text\" id=\"" + P + "clientname\">";
      el.innerHTML = "<form id=\"" + P + "form\">"
        + clientField
        + "<label>Template</label><select id=\"" + P + "template\"><option value=\"simple\">Simple</option><option value=\"basic\" selected>Basic</option><option value=\"advanced\">Advanced</option></select>"
        + "<div id=\"" + P + "f-simple\" hidden><label>Plan</label><textarea id=\"" + P + "plantext\" rows=\"4\"></textarea></div>"
        + "<div id=\"" + P + "f-basic\">"
        + "<label>Presenting concern</label><textarea id=\"" + P + "concern\" rows=\"3\"></textarea>"
        + "<label>Goals</label><textarea id=\"" + P + "goals\" rows=\"3\"></textarea>"
        + "<label>Objectives</label><textarea id=\"" + P + "objectives\" rows=\"3\"></textarea>"
        + "<label>Support frequency</label><input type=\"text\" id=\"" + P + "frequency\">"
        + "<label>Strengths &amp; supports</label><textarea id=\"" + P + "strengths\" rows=\"2\"></textarea></div>"
        + "<div id=\"" + P + "f-advanced\" hidden>"
        + "<label>Presenting concern</label><textarea id=\"" + P + "a-concern\" rows=\"3\"></textarea>"
        + "<label>Goals</label><textarea id=\"" + P + "a-goals\" rows=\"3\"></textarea>"
        + "<label>Steps</label><div id=\"" + P + "steps\">" + stepRow({}) + "</div>"
        + "<p><button type=\"button\" class=\"btn-small\" id=\"" + P + "add-step\">Add a step</button></p>"
        + "<label>Support frequency</label><input type=\"text\" id=\"" + P + "a-frequency\">"
        + "<label>Strengths &amp; supports</label><textarea id=\"" + P + "a-strengths\" rows=\"2\"></textarea></div>"
        + "<div class=\"grid2\"><div><label>Review date</label><input type=\"date\" id=\"" + P + "review\"></div>"
        + "<div><label>Status</label><select id=\"" + P + "status\"><option>Active</option><option>Completed</option></select></div></div>"
        + "<h4>Signatures — typed full name is the signature on this record</h4>"
        + "<div class=\"grid2\"><div><label>Client signature (type full name)</label><input type=\"text\" id=\"" + P + "csig\"></div>"
        + "<div><label>Client signature date</label><input type=\"date\" id=\"" + P + "csigdate\"></div></div>"
        + "<div class=\"grid2\"><div><label>Staff signature (type full name)</label><input type=\"text\" id=\"" + P + "ssig\" value=\"" + esc(opts.user ? opts.user.name : "") + "\"></div>"
        + "<div><label>Staff signature date</label><input type=\"date\" id=\"" + P + "ssigdate\" value=\"" + today() + "\"></div></div>"
        + "<p><button type=\"submit\" class=\"btn-navy\">Save care plan</button> <span class=\"save-status\" id=\"" + P + "status\"></span></p></form>";
      const tmpl = $(P + "template");
      const swap = () => { const t = tmpl.value; $(P + "f-simple").hidden = t !== "simple"; $(P + "f-basic").hidden = t !== "basic"; $(P + "f-advanced").hidden = t !== "advanced"; };
      tmpl.addEventListener("change", swap);
      const wireRemove = (row) => { const b = row.querySelector(".cp-remove"); if (b) b.addEventListener("click", () => row.remove()); };
      el.querySelectorAll(".cp-step-row").forEach(wireRemove);
      const addBtn = $(P + "add-step");
      if (addBtn) addBtn.addEventListener("click", () => { const div = document.createElement("div"); div.innerHTML = stepRow({}); const row = div.firstChild; $(P + "steps").appendChild(row); wireRemove(row); });
      $(P + "form").addEventListener("submit", (e) => {
        e.preventDefault();
        const t = tmpl.value;
        const p = { template: t, status: $(P + "status").value, reviewDate: $(P + "review").value, reviewAfterDays: "", concern: "", goals: "", objectives: "", strengths: "", frequency: "", planText: "", steps: [],
          clientSignature: $(P + "csig").value.trim(), clientSignedDate: $(P + "csigdate").value, staffSignature: $(P + "ssig").value.trim(), staffSignedDate: $(P + "ssigdate").value };
        if (t === "simple") p.planText = $(P + "plantext").value;
        else if (t === "basic") { p.concern = $(P + "concern").value; p.goals = $(P + "goals").value; p.objectives = $(P + "objectives").value; p.frequency = $(P + "frequency").value.trim(); p.strengths = $(P + "strengths").value; }
        else { p.concern = $(P + "a-concern").value; p.goals = $(P + "a-goals").value; p.frequency = $(P + "a-frequency").value.trim(); p.strengths = $(P + "a-strengths").value;
          p.steps = Array.from(el.querySelectorAll(".cp-step-row")).map((row) => ({ step: row.querySelector(".cp-step").value.trim(), who: row.querySelector(".cp-who").value.trim(), byWhen: row.querySelector(".cp-when").value.trim() })).filter((s) => s.step || s.who || s.byWhen); }
        let code, name;
        if (opts.clients && opts.clients.length) { const sel = $(P + "client"); code = sel.value; const found = opts.clients.find((c) => c.code === code); name = found ? found.label : code; }
        else { code = $(P + "client").value.trim(); name = $(P + "clientname").value.trim(); }
        if (!code) { setStatus("Pick or enter the client first."); return; }
        const row = { id: uuid(), client_code: code, client_name: name, payload: p, author: opts.user ? opts.user.name : "", created_at: new Date().toISOString() };
        persist(row).then(() => { $(P + "form").reset(); const sd = $(P + "ssigdate"); if (sd) sd.value = today(); });
      });
    }

    root.innerHTML = "<div id=\"" + P + "banner\" class=\"banner warn\"></div>"
      + (opts.clients && opts.clients.length
          ? "<p><label>Show care plans for</label> <select id=\"" + P + "filter\">" + opts.clients.map((c) => "<option value=\"" + esc(c.code) + "\">" + esc(c.label) + "</option>").join("") + "</select></p>"
          : "")
      + "<div id=\"" + P + "list\"></div>"
      + "<h3>New care plan</h3><div id=\"" + P + "form-wrap\"></div>";
    const filter = $(P + "filter");
    if (filter) { state.client = filter.value; filter.addEventListener("change", () => { state.client = filter.value; renderList(); }); }
    renderForm();
    refresh().then(flushOutbox);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushOutbox(); if (document.visibilityState === "visible") refresh(); });
    window.addEventListener("pagehide", flushOutbox);
    return { refresh };
  }

  return { mount };
})();
