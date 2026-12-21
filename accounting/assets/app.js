"use strict";
/* Centipede Peer to Peer, LLC — Accounting Dashboard.
   Fleet-style static dashboard (Dec 8, 2026), mirroring the Accounting
   Portal Space. Rules enforced here:
   - No accounting data renders before login (assets/auth.js gate).
   - All records live in this browser's local storage on this device.
   - Journal entries are MANUAL — no bank connection anywhere in this
     dashboard. Entries must balance (debits = credits) to post.
   - Receipts and client expenses post to the ledger automatically when
     a paid-from account is chosen. Marking a purchase order Paid posts
     it to the ledger and files a client expense when the PO names one.
   - Statements are issued as numbered documents on the company
     letterhead. Statements only — this dashboard does not make invoices. */
const CFG = window.ACCOUNTING_CONFIG;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const toCents = (v) => { const n = Math.round(parseFloat(String(v).replace(/[^0-9.\-]/g, "")) * 100); return isNaN(n) ? 0 : n; };
const money = (c) => { const n = (c || 0) / 100; const sign = n < 0 ? "-" : ""; return sign + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const fmtDate = (iso) => { if (!iso) return ""; const p = String(iso).split("-"); return p.length === 3 ? p[1] + "/" + p[2] + "/" + p[0] : iso; };

/* ---------------- data store (localStorage) ---------------- */
const LS_KEY = "cpp.accounting.data.v1";
function emptyData() {
  return { accounts: [], journal: [], receipts: [], clientExpenses: [], purchaseOrders: [], statements: [],
           counters: { je: 0, po: 0, epo: 0, stmt: 0 } };
}
let DB = emptyData();
function loadData() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) { const p = JSON.parse(raw); if (p && Array.isArray(p.accounts)) DB = Object.assign(emptyData(), p); } }
  catch { DB = emptyData(); }
}
function saveData(note) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch { /* storage blocked — session only */ }
  const el = $("save-status"); if (el) el.textContent = note || ("Saved " + new Date().toLocaleTimeString("en-US"));
}
const acctById = (id) => DB.accounts.find((a) => a.id === id) || null;
const acctLabel = (a) => a ? (a.number + " — " + a.name) : "(account removed)";

/* ---------------- standard chart of accounts (26) ---------------- */
const STANDARD_ACCOUNTS = [
  ["1000", "Cash — Operating Checking", "Asset"], ["1010", "Cash — Savings", "Asset"],
  ["1020", "Petty Cash", "Asset"], ["1100", "Accounts Receivable", "Asset"],
  ["1200", "Prepaid Expenses", "Asset"], ["1500", "Vehicles", "Asset"],
  ["1510", "Equipment", "Asset"], ["1590", "Accumulated Depreciation", "Asset"],
  ["2000", "Accounts Payable", "Liability"], ["2100", "Credit Cards Payable", "Liability"],
  ["2200", "Payroll Liabilities", "Liability"], ["2300", "Loans Payable", "Liability"],
  ["3000", "Member Equity", "Equity"], ["3100", "Owner Draws", "Equity"],
  ["3200", "Retained Earnings", "Equity"],
  ["4000", "Service Revenue", "Income"], ["4100", "Other Income", "Income"],
  ["4200", "Reimbursements Received", "Income"],
  ["5000", "Fuel & Vehicle", "Expense"], ["5100", "Client Support — Transportation", "Expense"],
  ["5200", "Client Support — Food & Supplies", "Expense"], ["5300", "Office Supplies", "Expense"],
  ["5400", "Rent & Utilities", "Expense"], ["5500", "Insurance", "Expense"],
  ["5600", "Phone & Internet", "Expense"], ["5700", "Professional Services", "Expense"]
];

/* ---------------- ledger engine ---------------- */
function ledgerTotals() {
  const t = {}; // accountId -> {debits, credits} in cents
  for (const a of DB.accounts) t[a.id] = { debits: 0, credits: 0 };
  for (const je of DB.journal) {
    for (const ln of je.lines) {
      if (!t[ln.accountId]) t[ln.accountId] = { debits: 0, credits: 0 };
      t[ln.accountId].debits += ln.debit || 0;
      t[ln.accountId].credits += ln.credit || 0;
    }
  }
  return t;
}
function accountBalance(a, t) {
  const row = t[a.id] || { debits: 0, credits: 0 };
  if (a.type === "Asset" || a.type === "Expense") return row.debits - row.credits;
  return row.credits - row.debits; // Liability, Equity, Income
}
function postJournal(date, memo, lines, source) {
  DB.counters.je += 1;
  const je = { id: uuid(), ref: "JE-" + String(DB.counters.je).padStart(4, "0"), date, memo, lines, source: source || "manual", createdAt: new Date().toISOString() };
  DB.journal.push(je);
  return je;
}

/* ---------------- app shell / tabs ---------------- */
let currentUser = null;
function showTab(name) {
  document.querySelectorAll("#tab-bar .tab").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === name));
  document.querySelectorAll(".tab-page").forEach((s) => { s.hidden = s.id !== "tab-" + name; });
  ({ dashboard: renderDashboard, accounts: renderAccounts, journal: renderJournal, receipts: renderReceipts,
     "client-expenses": renderClientExpenses, "purchase-orders": renderPOs, reports: renderReports,
     statements: renderStatements })[name]();
}
function accountOptions(selectedId, types) {
  const list = DB.accounts.filter((a) => !types || types.includes(a.type));
  if (!list.length) return '<option value="">— load the chart of accounts first —</option>';
  return '<option value="">— choose —</option>' + list.map((a) =>
    `<option value="${a.id}" ${a.id === selectedId ? "selected" : ""}>${esc(acctLabel(a))}</option>`).join("");
}
function needAccounts() {
  return '<div class="empty-state">No accounts yet. Go to <strong>Chart of Accounts</strong> and tap “Load standard chart of accounts” first — the journal, receipts, expenses, and reports all run off it.</div>';
}

/* ---------------- Dashboard overview ---------------- */
function renderDashboard() {
  const el = $("tab-dashboard");
  const t = ledgerTotals();
  let income = 0, expenses = 0, cash = 0;
  for (const a of DB.accounts) {
    const b = accountBalance(a, t);
    if (a.type === "Income") income += b;
    if (a.type === "Expense") expenses += b;
    if (a.type === "Asset" && /^10/.test(a.number)) cash += b;
  }
  const openPOs = DB.purchaseOrders.filter((p) => !["paid", "cancelled"].includes(p.status));
  const waiting = DB.purchaseOrders.filter((p) => p.status === "waiting-approval");
  const emergencies = DB.purchaseOrders.filter((p) => p.kind === "emergency" && !["paid", "cancelled"].includes(p.status));
  const ceTotal = DB.clientExpenses.reduce((s, x) => s + x.amount, 0);
  const recent = [...DB.journal].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 5);
  el.innerHTML = `<h2>Dashboard</h2>
    ${DB.accounts.length ? "" : needAccounts()}
    ${emergencies.length ? `<div class="alert-box">Open emergency purchase orders: ${emergencies.length} — see the Purchase Orders tab.</div>` : ""}
    <div class="stat-grid">
      <div class="stat-tile"><div class="stat-label">Cash on the books</div><div class="stat-value">${money(cash)}</div></div>
      <div class="stat-tile"><div class="stat-label">Income (all time)</div><div class="stat-value">${money(income)}</div></div>
      <div class="stat-tile"><div class="stat-label">Expenses (all time)</div><div class="stat-value">${money(expenses)}</div></div>
      <div class="stat-tile"><div class="stat-label">Net income</div><div class="stat-value">${money(income - expenses)}</div></div>
      <div class="stat-tile"><div class="stat-label">Client expenses total</div><div class="stat-value">${money(ceTotal)}</div></div>
      <div class="stat-tile"><div class="stat-label">Open purchase orders</div><div class="stat-value">${openPOs.length}</div></div>
      <div class="stat-tile"><div class="stat-label">POs waiting approval</div><div class="stat-value">${waiting.length}</div></div>
      <div class="stat-tile"><div class="stat-label">Journal entries</div><div class="stat-value">${DB.journal.length}</div></div>
    </div>
    <h2>Most recent journal entries</h2>
    ${recent.length ? `<table class="acct-table"><tr><th>Ref</th><th>Date</th><th>Memo</th><th class="num">Amount</th></tr>
      ${recent.map((je) => `<tr><td>${esc(je.ref)}</td><td>${fmtDate(je.date)}</td><td>${esc(je.memo)}</td><td class="num">${money(je.lines.reduce((s, l) => s + (l.debit || 0), 0))}</td></tr>`).join("")}</table>`
      : '<div class="empty-state">No journal entries yet. Add one in the Journal Entries tab — by hand, no bank connection needed.</div>'}`;
}

/* ---------------- Chart of Accounts ---------------- */
function renderAccounts() {
  const el = $("tab-accounts");
  const t = ledgerTotals();
  const rows = [...DB.accounts].sort((a, b) => a.number.localeCompare(b.number)).map((a) =>
    `<tr><td>${esc(a.number)}</td><td>${esc(a.name)}</td><td>${esc(a.type)}</td><td class="num">${money(accountBalance(a, t))}</td>
     <td><button type="button" class="btn-danger" data-del-acct="${a.id}">Delete</button></td></tr>`).join("");
  el.innerHTML = `<h2>Chart of Accounts</h2>
    <p class="hint">The standard set has 26 accounts. Loading it adds any that are missing — it never overwrites accounts you already have.</p>
    <p><button type="button" class="btn-small" id="seed-accounts">Load standard chart of accounts (26)</button></p>
    ${DB.accounts.length ? `<table class="acct-table"><tr><th>Number</th><th>Name</th><th>Type</th><th class="num">Balance</th><th></th></tr>${rows}</table>` : needAccounts()}
    <form id="acct-form" class="inline-form">
      <h2>Add an account</h2>
      <div class="form-grid">
        <div><label for="ac-number">Account number</label><input type="text" id="ac-number" required placeholder="e.g. 5850"></div>
        <div><label for="ac-name">Account name</label><input type="text" id="ac-name" required></div>
        <div><label for="ac-type">Type</label><select id="ac-type">
          <option>Asset</option><option>Liability</option><option>Equity</option><option>Income</option><option>Expense</option></select></div>
      </div>
      <button type="submit" class="btn-primary">Add account</button>
    </form>`;
  $("seed-accounts").addEventListener("click", () => {
    let added = 0;
    for (const [number, name, type] of STANDARD_ACCOUNTS) {
      if (!DB.accounts.some((a) => a.number === number)) { DB.accounts.push({ id: uuid(), number, name, type }); added++; }
    }
    saveData("Standard chart loaded — " + added + " account(s) added.");
    renderAccounts();
  });
  el.querySelectorAll("[data-del-acct]").forEach((b) => b.addEventListener("click", () => {
    const a = acctById(b.getAttribute("data-del-acct"));
    if (a && confirm("Delete account " + acctLabel(a) + "? Journal lines that used it keep their amounts in the trial balance under the old account id.")) {
      DB.accounts = DB.accounts.filter((x) => x.id !== a.id); saveData("Account deleted."); renderAccounts();
    }
  }));
  $("acct-form").addEventListener("submit", (e) => {
    e.preventDefault();
    DB.accounts.push({ id: uuid(), number: $("ac-number").value.trim(), name: $("ac-name").value.trim(), type: $("ac-type").value });
    saveData("Account added."); renderAccounts();
  });
}

/* ---------------- Journal Entries (manual — no bank connection) ---------------- */
let jeEditId = null;
function jeLineRow(line) {
  line = line || { accountId: "", debit: "", credit: "" };
  return `<div class="je-line">
    <div><label>Account</label><select class="je-acct">${accountOptions(line.accountId)}</select></div>
    <div><label>Debit $</label><input type="number" step="0.01" min="0" class="je-debit" value="${line.debit ? (line.debit / 100) : ""}"></div>
    <div><label>Credit $</label><input type="number" step="0.01" min="0" class="je-credit" value="${line.credit ? (line.credit / 100) : ""}"></div>
    <div><button type="button" class="btn-danger je-remove">Remove line</button></div>
  </div>`;
}
function jeRecalc() {
  let d = 0, c = 0;
  document.querySelectorAll("#je-lines .je-line").forEach((row) => {
    d += toCents(row.querySelector(".je-debit").value);
    c += toCents(row.querySelector(".je-credit").value);
  });
  const box = $("je-balance");
  const btn = $("je-save");
  if (!box) return;
  if (d === c && d > 0) { box.className = "je-balance ok"; box.textContent = "Balanced — debits " + money(d) + " = credits " + money(c) + ". Ready to post."; if (btn) btn.disabled = false; }
  else { box.className = "je-balance off"; box.textContent = "Not balanced yet — debits " + money(d) + ", credits " + money(c) + ", difference " + money(Math.abs(d - c)) + "."; if (btn) btn.disabled = true; }
}
function renderJournal() {
  const el = $("tab-journal");
  const entries = [...DB.journal].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  el.innerHTML = `<h2>Journal Entries</h2>
    <p class="hint">Type entries in by hand — date, memo, and debit/credit lines. The entry must balance before it posts. Posting puts it in the ledger and the reports. No bank connection is used.</p>
    ${DB.accounts.length ? "" : needAccounts()}
    <form id="je-form" class="inline-form">
      <h2>${jeEditId ? "Edit journal entry" : "New journal entry"}</h2>
      <div class="form-grid">
        <div><label for="je-date">Date</label><input type="date" id="je-date" required value="${today()}"></div>
        <div><label for="je-memo">Memo</label><input type="text" id="je-memo" required placeholder="What this entry is for"></div>
      </div>
      <div id="je-lines">${jeLineRow() + jeLineRow()}</div>
      <p><button type="button" class="btn-small" id="je-add-line">Add line</button></p>
      <div id="je-balance" class="je-balance off">Not balanced yet.</div>
      <button type="submit" class="btn-primary" id="je-save" disabled>${jeEditId ? "Save changes" : "Post journal entry"}</button>
      ${jeEditId ? '<button type="button" class="btn-small" id="je-cancel-edit">Cancel edit</button>' : ""}
    </form>
    <h2>Posted entries</h2>
    ${entries.length ? entries.map((je) => `<div class="inline-form">
      <div class="row-between"><strong>${esc(je.ref)}</strong><span>${fmtDate(je.date)} · ${esc(je.source || "manual")}</span></div>
      <p>${esc(je.memo)}</p>
      <table class="acct-table"><tr><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>
      ${je.lines.map((l) => `<tr><td>${esc(acctLabel(acctById(l.accountId)) || "(removed account)")}</td><td class="num">${l.debit ? money(l.debit) : ""}</td><td class="num">${l.credit ? money(l.credit) : ""}</td></tr>`).join("")}
      <tr class="total-row"><td>Total</td><td class="num">${money(je.lines.reduce((s, l) => s + (l.debit || 0), 0))}</td><td class="num">${money(je.lines.reduce((s, l) => s + (l.credit || 0), 0))}</td></tr></table>
      <button type="button" class="btn-small" data-edit-je="${je.id}">Edit</button>
      <button type="button" class="btn-danger" data-del-je="${je.id}">Delete</button>
    </div>`).join("") : '<div class="empty-state">No journal entries yet.</div>'}`;
  const wire = () => {
    el.querySelectorAll("#je-lines .je-line input, #je-lines .je-line select").forEach((i) => { i.oninput = jeRecalc; i.onchange = jeRecalc; });
    el.querySelectorAll(".je-remove").forEach((b) => b.onclick = () => { b.closest(".je-line").remove(); jeRecalc(); });
  };
  wire(); jeRecalc();
  $("je-add-line").addEventListener("click", () => { $("je-lines").insertAdjacentHTML("beforeend", jeLineRow()); wire(); jeRecalc(); });
  const cancel = $("je-cancel-edit"); if (cancel) cancel.addEventListener("click", () => { jeEditId = null; renderJournal(); });
  el.querySelectorAll("[data-edit-je]").forEach((b) => b.addEventListener("click", () => {
    const je = DB.journal.find((x) => x.id === b.getAttribute("data-edit-je")); if (!je) return;
    jeEditId = je.id; renderJournal();
    $("je-date").value = je.date; $("je-memo").value = je.memo;
    $("je-lines").innerHTML = je.lines.map(jeLineRow).join(""); wire(); jeRecalc();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));
  el.querySelectorAll("[data-del-je]").forEach((b) => b.addEventListener("click", () => {
    const je = DB.journal.find((x) => x.id === b.getAttribute("data-del-je")); if (!je) return;
    if (confirm("Delete journal entry " + je.ref + " (" + esc(je.memo) + ")? This removes it from the ledger and reports.")) {
      DB.journal = DB.journal.filter((x) => x.id !== je.id); saveData("Journal entry " + je.ref + " deleted."); renderJournal();
    }
  }));
  $("je-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const lines = [];
    let valid = true;
    document.querySelectorAll("#je-lines .je-line").forEach((row) => {
      const accountId = row.querySelector(".je-acct").value;
      const debit = toCents(row.querySelector(".je-debit").value);
      const credit = toCents(row.querySelector(".je-credit").value);
      if (!accountId && (debit || credit)) valid = false;
      if (accountId && (debit || credit)) lines.push({ accountId, debit, credit });
    });
    if (!valid || lines.length < 2) { alert("Each line with an amount needs an account, and an entry needs at least two lines."); return; }
    if (jeEditId) {
      const je = DB.journal.find((x) => x.id === jeEditId);
      if (je) { je.date = $("je-date").value; je.memo = $("je-memo").value.trim(); je.lines = lines; }
      saveData("Journal entry updated."); jeEditId = null;
    } else {
      const je = postJournal($("je-date").value, $("je-memo").value.trim(), lines, "manual");
      saveData("Journal entry " + je.ref + " posted.");
    }
    renderJournal();
  });
}

/* ---------------- Receipts ---------------- */
function renderReceipts() {
  const el = $("tab-receipts");
  const rows = [...DB.receipts].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).map((r) =>
    `<tr><td>${fmtDate(r.date)}</td><td>${esc(r.vendor)}</td><td>${esc(r.items)}</td><td class="num">${money(r.total)}</td><td class="num">${money(r.tax)}</td>
     <td>${esc(r.paymentMethod)}</td><td>${esc(r.journalRef || "—")}</td>
     <td><button type="button" class="btn-danger" data-del-rcpt="${r.id}">Delete</button></td></tr>`).join("");
  el.innerHTML = `<h2>Receipts</h2>
    <p class="hint">Record a purchase receipt by hand. When you choose the account it was paid from and the expense account, saving the receipt posts it to the ledger automatically.</p>
    ${DB.accounts.length ? "" : needAccounts()}
    <form id="rcpt-form" class="inline-form">
      <h2>New receipt</h2>
      <div class="form-grid">
        <div><label for="rc-date">Date</label><input type="date" id="rc-date" required value="${today()}"></div>
        <div><label for="rc-vendor">Vendor / store</label><input type="text" id="rc-vendor" required></div>
        <div><label for="rc-items">What was bought</label><input type="text" id="rc-items" required></div>
        <div><label for="rc-total">Total $</label><input type="number" step="0.01" min="0" id="rc-total" required></div>
        <div><label for="rc-tax">Tax included in total $</label><input type="number" step="0.01" min="0" id="rc-tax" value="0"></div>
        <div><label for="rc-paymethod">Payment method</label><input type="text" id="rc-paymethod" placeholder="e.g. Debit card, Cash, Credit card" required></div>
        <div><label for="rc-paidfrom">Paid from account</label><select id="rc-paidfrom">${accountOptions("", ["Asset", "Liability"])}</select></div>
        <div><label for="rc-expense">Expense account</label><select id="rc-expense">${accountOptions("", ["Expense"])}</select></div>
        <div><label for="rc-notes">Notes</label><input type="text" id="rc-notes"></div>
      </div>
      <button type="submit" class="btn-primary">Save receipt</button>
    </form>
    <h2>Saved receipts</h2>
    ${DB.receipts.length ? `<table class="acct-table"><tr><th>Date</th><th>Vendor</th><th>Items</th><th class="num">Total</th><th class="num">Tax</th><th>Paid by</th><th>Journal</th><th></th></tr>${rows}</table>` : '<div class="empty-state">No receipts yet.</div>'}`;
  el.querySelectorAll("[data-del-rcpt]").forEach((b) => b.addEventListener("click", () => {
    const r = DB.receipts.find((x) => x.id === b.getAttribute("data-del-rcpt")); if (!r) return;
    if (confirm("Delete this receipt from " + r.vendor + "? Its journal entry (if any) stays — delete that separately in Journal Entries if needed.")) {
      DB.receipts = DB.receipts.filter((x) => x.id !== r.id); saveData("Receipt deleted."); renderReceipts();
    }
  }));
  $("rcpt-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const total = toCents($("rc-total").value);
    const paidFromId = $("rc-paidfrom").value, expenseId = $("rc-expense").value;
    let journalRef = "";
    if (paidFromId && expenseId && total > 0) {
      const je = postJournal($("rc-date").value, "Receipt — " + $("rc-vendor").value.trim() + ": " + $("rc-items").value.trim(),
        [{ accountId: expenseId, debit: total, credit: 0 }, { accountId: paidFromId, debit: 0, credit: total }], "receipt");
      journalRef = je.ref;
    }
    DB.receipts.push({ id: uuid(), date: $("rc-date").value, vendor: $("rc-vendor").value.trim(), items: $("rc-items").value.trim(),
      total, tax: toCents($("rc-tax").value), paymentMethod: $("rc-paymethod").value.trim(), paidFromId, expenseAccountId: expenseId,
      notes: $("rc-notes").value.trim(), journalRef, createdAt: new Date().toISOString() });
    saveData(journalRef ? "Receipt saved and posted as " + journalRef + "." : "Receipt saved (no ledger posting — pick both accounts to post).");
    renderReceipts();
  });
}

/* ---------------- Client Expenses ---------------- */
function renderClientExpenses() {
  const el = $("tab-client-expenses");
  const q = (el.dataset.q || "").toLowerCase();
  const list = DB.clientExpenses.filter((x) => !q || (x.clientName + " " + (x.clientNo || "")).toLowerCase().includes(q))
    .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  const byClient = {};
  for (const x of DB.clientExpenses) { const k = x.clientName + (x.clientNo ? " (#" + x.clientNo + ")" : ""); byClient[k] = (byClient[k] || 0) + x.amount; }
  el.innerHTML = `<h2>Client Expenses</h2>
    <p class="hint">Money spent for a client, recorded by hand. When you choose the account it was paid from, saving posts it to the ledger. Clients are tracked by name and client number — totals by client are below.</p>
    ${DB.accounts.length ? "" : needAccounts()}
    <form id="ce-form" class="inline-form">
      <h2>New client expense</h2>
      <div class="form-grid">
        <div><label for="ce-date">Date</label><input type="date" id="ce-date" required value="${today()}"></div>
        <div><label for="ce-amount">Amount $</label><input type="number" step="0.01" min="0" id="ce-amount" required></div>
        <div><label for="ce-client">Client name</label><input type="text" id="ce-client" required></div>
        <div><label for="ce-clientno">Client #</label><input type="text" id="ce-clientno" placeholder="e.g. CP-0001"></div>
        <div><label for="ce-category">Category</label><select id="ce-category">
          <option>Transportation</option><option>Food & supplies</option><option>Housing support</option>
          <option>Clothing</option><option>IDs & documents</option><option>Medical support</option><option>Other</option></select></div>
        <div><label for="ce-vendor">Vendor</label><input type="text" id="ce-vendor"></div>
        <div><label for="ce-paymethod">Payment method</label><input type="text" id="ce-paymethod" placeholder="e.g. Program card, Cash"></div>
        <div><label for="ce-status">Status</label><select id="ce-status"><option>Paid</option><option>Pending</option><option>Reimbursed</option></select></div>
        <div><label for="ce-paidfrom">Paid from account</label><select id="ce-paidfrom">${accountOptions("", ["Asset", "Liability"])}</select></div>
        <div><label for="ce-expense">Expense account</label><select id="ce-expense">${accountOptions("", ["Expense"])}</select></div>
        <div><label for="ce-notes">Notes</label><input type="text" id="ce-notes"></div>
      </div>
      <button type="submit" class="btn-primary">Save client expense</button>
    </form>
    <div class="form-grid"><div><label for="ce-search">Search by client</label><input type="text" id="ce-search" value="${esc(el.dataset.q || "")}" placeholder="Client name or number"></div></div>
    <h2>Totals by client</h2>
    ${Object.keys(byClient).length ? `<table class="acct-table"><tr><th>Client</th><th class="num">Total</th></tr>
      ${Object.entries(byClient).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${money(v)}</td></tr>`).join("")}
      <tr class="total-row"><td>All clients</td><td class="num">${money(DB.clientExpenses.reduce((s, x) => s + x.amount, 0))}</td></tr></table>` : '<div class="empty-state">No client expenses yet.</div>'}
    <h2>Client expense records</h2>
    ${list.length ? `<table class="acct-table"><tr><th>Date</th><th>Client</th><th>Category</th><th>Vendor</th><th class="num">Amount</th><th>Status</th><th>Journal</th><th></th></tr>
      ${list.map((x) => `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.clientName)}${x.clientNo ? " (#" + esc(x.clientNo) + ")" : ""}</td><td>${esc(x.category)}</td><td>${esc(x.vendor)}</td><td class="num">${money(x.amount)}</td><td>${esc(x.status)}</td><td>${esc(x.journalRef || "—")}</td>
      <td><button type="button" class="btn-danger" data-del-ce="${x.id}">Delete</button></td></tr>`).join("")}</table>` : '<div class="empty-state">No records match.</div>'}`;
  $("ce-search").addEventListener("input", () => { el.dataset.q = $("ce-search").value; const v = $("ce-search").value; renderClientExpenses(); const s = $("ce-search"); s.focus(); s.setSelectionRange(v.length, v.length); });
  el.querySelectorAll("[data-del-ce]").forEach((b) => b.addEventListener("click", () => {
    const x = DB.clientExpenses.find((y) => y.id === b.getAttribute("data-del-ce")); if (!x) return;
    if (confirm("Delete this client expense (" + x.clientName + ", " + money(x.amount) + ")? Its journal entry (if any) stays — delete that separately if needed.")) {
      DB.clientExpenses = DB.clientExpenses.filter((y) => y.id !== x.id); saveData("Client expense deleted."); renderClientExpenses();
    }
  }));
  $("ce-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = toCents($("ce-amount").value);
    const paidFromId = $("ce-paidfrom").value, expenseId = $("ce-expense").value;
    let journalRef = "";
    if (paidFromId && expenseId && amount > 0) {
      const je = postJournal($("ce-date").value, "Client expense — " + $("ce-client").value.trim() + " (" + $("ce-category").value + ")",
        [{ accountId: expenseId, debit: amount, credit: 0 }, { accountId: paidFromId, debit: 0, credit: amount }], "client-expense");
      journalRef = je.ref;
    }
    DB.clientExpenses.push({ id: uuid(), date: $("ce-date").value, clientName: $("ce-client").value.trim(), clientNo: $("ce-clientno").value.trim(),
      category: $("ce-category").value, vendor: $("ce-vendor").value.trim(), amount, paymentMethod: $("ce-paymethod").value.trim(),
      status: $("ce-status").value, paidFromId, expenseAccountId: expenseId, notes: $("ce-notes").value.trim(), journalRef, createdAt: new Date().toISOString() });
    saveData(journalRef ? "Client expense saved and posted as " + journalRef + "." : "Client expense saved (no ledger posting — pick both accounts to post).");
    renderClientExpenses();
  });
}

/* ---------------- Purchase Orders ---------------- */
const PO_FLOW = ["draft", "waiting-approval", "approved", "ordered", "received", "paid"];
function renderPOs() {
  const el = $("tab-purchase-orders");
  const openEmerg = DB.purchaseOrders.filter((p) => p.kind === "emergency" && !["paid", "cancelled"].includes(p.status));
  const rows = [...DB.purchaseOrders].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).map((p) => {
    const next = PO_FLOW[PO_FLOW.indexOf(p.status) + 1];
    return `<tr><td><strong>${esc(p.number)}</strong>${p.kind === "emergency" ? ' <span class="badge badge-urgent">EMERGENCY</span>' : ""}</td>
    <td>${fmtDate(p.date)}</td><td>${esc(p.vendor)}</td><td>${esc(p.description)}</td><td class="num">${money(p.amount)}</td>
    <td>${esc(p.clientName || "—")}${p.clientNo ? " (#" + esc(p.clientNo) + ")" : ""}</td>
    <td>${esc(p.priority)}</td><td>${esc(p.status)}</td><td>${esc(p.approver || "—")}</td>
    <td>
      ${next && p.status !== "paid" && p.status !== "cancelled" ? `<button type="button" class="btn-small" data-advance-po="${p.id}">Move to ${esc(next)}</button>` : ""}
      ${p.status !== "paid" && p.status !== "cancelled" ? `<button type="button" class="btn-small" data-pay-po="${p.id}">Mark paid</button>
      <button type="button" class="btn-small" data-cancel-po="${p.id}">Cancel</button>` : ""}
      <button type="button" class="btn-small" data-print-po="${p.id}">Print</button>
      <button type="button" class="btn-danger" data-del-po="${p.id}">Delete</button>
    </td></tr>`;
  }).join("");
  el.innerHTML = `<h2>Purchase Orders</h2>
    ${openEmerg.length ? `<div class="alert-box">Open emergency purchase orders: ${openEmerg.map((p) => esc(p.number)).join(", ")}</div>` : ""}
    <p class="hint">Regular POs are numbered PO-####. Emergency POs are numbered EPO-####, are set to Urgent priority automatically, and cannot be saved without an emergency reason. Workflow: draft → waiting approval → approved → ordered → received → paid. Marking a PO paid posts it to the ledger, and when the PO names a client it files a client expense automatically.</p>
    ${DB.accounts.length ? "" : needAccounts()}
    <form id="po-form" class="inline-form">
      <h2>New purchase order</h2>
      <div class="form-grid">
        <div><label for="po-kind">Type</label><select id="po-kind"><option value="regular">Regular PO</option><option value="emergency">Emergency PO</option></select></div>
        <div><label for="po-date">Date</label><input type="date" id="po-date" required value="${today()}"></div>
        <div><label for="po-vendor">Vendor</label><input type="text" id="po-vendor" required></div>
        <div><label for="po-amount">Amount $</label><input type="number" step="0.01" min="0" id="po-amount" required></div>
        <div><label for="po-desc">Description</label><input type="text" id="po-desc" required></div>
        <div><label for="po-reason">Emergency reason (required for Emergency PO)</label><input type="text" id="po-reason"></div>
        <div><label for="po-client">For client (optional)</label><input type="text" id="po-client"></div>
        <div><label for="po-clientno">Client # (optional)</label><input type="text" id="po-clientno" placeholder="e.g. CP-0001"></div>
        <div><label for="po-requestedby">Requested by</label><input type="text" id="po-requestedby"></div>
        <div><label for="po-expense">Expense account</label><select id="po-expense">${accountOptions("", ["Expense"])}</select></div>
        <div><label for="po-paidfrom">Pay from account (used when marked paid)</label><select id="po-paidfrom">${accountOptions("", ["Asset", "Liability"])}</select></div>
      </div>
      <p id="po-error" class="error" role="alert"></p>
      <button type="submit" class="btn-primary">Create purchase order</button>
    </form>
    <h2>Purchase order register</h2>
    ${DB.purchaseOrders.length ? `<table class="acct-table"><tr><th>Number</th><th>Date</th><th>Vendor</th><th>Description</th><th class="num">Amount</th><th>Client</th><th>Priority</th><th>Status</th><th>Approver</th><th>Actions</th></tr>${rows}</table>` : '<div class="empty-state">No purchase orders yet.</div>'}`;
  $("po-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const kind = $("po-kind").value;
    const reason = $("po-reason").value.trim();
    if (kind === "emergency" && !reason) { $("po-error").textContent = "An Emergency PO needs an emergency reason. Type the reason and save again."; return; }
    let number;
    if (kind === "emergency") { DB.counters.epo += 1; number = "EPO-" + String(DB.counters.epo).padStart(4, "0"); }
    else { DB.counters.po += 1; number = "PO-" + String(DB.counters.po).padStart(4, "0"); }
    DB.purchaseOrders.push({ id: uuid(), number, kind, emergencyReason: reason, priority: kind === "emergency" ? "Urgent" : "Standard",
      date: $("po-date").value, vendor: $("po-vendor").value.trim(), description: $("po-desc").value.trim(), amount: toCents($("po-amount").value),
      clientName: $("po-client").value.trim(), clientNo: $("po-clientno").value.trim(), requestedBy: $("po-requestedby").value.trim(),
      approver: "", status: "draft", expenseAccountId: $("po-expense").value, paidFromId: $("po-paidfrom").value, journalRef: "", createdAt: new Date().toISOString() });
    saveData("Purchase order " + number + " created.");
    renderPOs();
  });
  el.querySelectorAll("[data-advance-po]").forEach((b) => b.addEventListener("click", () => {
    const p = DB.purchaseOrders.find((x) => x.id === b.getAttribute("data-advance-po")); if (!p) return;
    const next = PO_FLOW[PO_FLOW.indexOf(p.status) + 1]; if (!next) return;
    if (next === "approved") { const who = prompt("Who approved " + p.number + "? (name recorded as approver)"); if (who === null) return; p.approver = who.trim(); }
    if (next === "paid") { payPO(p); } else { p.status = next; saveData(p.number + " moved to " + next + "."); }
    renderPOs();
  }));
  el.querySelectorAll("[data-pay-po]").forEach((b) => b.addEventListener("click", () => {
    const p = DB.purchaseOrders.find((x) => x.id === b.getAttribute("data-pay-po")); if (!p) return;
    payPO(p); renderPOs();
  }));
  el.querySelectorAll("[data-cancel-po]").forEach((b) => b.addEventListener("click", () => {
    const p = DB.purchaseOrders.find((x) => x.id === b.getAttribute("data-cancel-po")); if (!p) return;
    if (confirm("Cancel purchase order " + p.number + "?")) { p.status = "cancelled"; saveData(p.number + " cancelled."); renderPOs(); }
  }));
  el.querySelectorAll("[data-del-po]").forEach((b) => b.addEventListener("click", () => {
    const p = DB.purchaseOrders.find((x) => x.id === b.getAttribute("data-del-po")); if (!p) return;
    if (confirm("Delete purchase order " + p.number + "?")) { DB.purchaseOrders = DB.purchaseOrders.filter((x) => x.id !== p.id); saveData(p.number + " deleted."); renderPOs(); }
  }));
  el.querySelectorAll("[data-print-po]").forEach((b) => b.addEventListener("click", () => {
    const p = DB.purchaseOrders.find((x) => x.id === b.getAttribute("data-print-po")); if (!p) return;
    printDocument("Purchase Order " + p.number, poPrintBody(p));
  }));
}
function payPO(p) {
  if (p.status === "paid") return;
  p.status = "paid";
  let note = p.number + " marked paid.";
  if (p.paidFromId && p.expenseAccountId && p.amount > 0 && !p.journalRef) {
    const je = postJournal(today(), "PO " + p.number + " paid — " + p.vendor + ": " + p.description,
      [{ accountId: p.expenseAccountId, debit: p.amount, credit: 0 }, { accountId: p.paidFromId, debit: 0, credit: p.amount }], "purchase-order");
    p.journalRef = je.ref;
    note += " Posted to the ledger as " + je.ref + ".";
  }
  if (p.clientName && !p.clientExpenseFiled) {
    DB.clientExpenses.push({ id: uuid(), date: today(), clientName: p.clientName, clientNo: p.clientNo || "", category: "Other",
      vendor: p.vendor, amount: p.amount, paymentMethod: "Purchase order " + p.number, status: "Paid",
      paidFromId: p.paidFromId || "", expenseAccountId: p.expenseAccountId || "", notes: "Filed automatically from " + p.number + ".",
      journalRef: p.journalRef || "", createdAt: new Date().toISOString() });
    p.clientExpenseFiled = true;
    note += " Client expense filed for " + p.clientName + ".";
  }
  saveData(note);
}
function poPrintBody(p) {
  return `<p class="stmt-meta"><strong>Type:</strong> ${p.kind === "emergency" ? "Emergency purchase order" : "Purchase order"} · <strong>Priority:</strong> ${esc(p.priority)} · <strong>Status:</strong> ${esc(p.status)}<br>
  <strong>Date:</strong> ${fmtDate(p.date)} · <strong>Vendor:</strong> ${esc(p.vendor)}<br>
  ${p.kind === "emergency" ? "<strong>Emergency reason:</strong> " + esc(p.emergencyReason) + "<br>" : ""}
  ${p.clientName ? "<strong>For client:</strong> " + esc(p.clientName) + (p.clientNo ? " (#" + esc(p.clientNo) + ")" : "") + "<br>" : ""}
  <strong>Requested by:</strong> ${esc(p.requestedBy || "—")} · <strong>Approved by:</strong> ${esc(p.approver || "—")}</p>
  <table class="acct-table"><tr><th>Description</th><th class="num">Amount</th></tr>
  <tr><td>${esc(p.description)}</td><td class="num">${money(p.amount)}</td></tr>
  <tr class="total-row"><td>Total</td><td class="num">${money(p.amount)}</td></tr></table>`;
}

/* ---------------- Reports ---------------- */
function reportRows(type, t) {
  return DB.accounts.filter((a) => a.type === type).map((a) => ({ a, bal: accountBalance(a, t) }));
}
function renderReports() {
  const el = $("tab-reports");
  const t = ledgerTotals();
  const inc = reportRows("Income", t), exp = reportRows("Expense", t);
  const incTotal = inc.reduce((s, r) => s + r.bal, 0), expTotal = exp.reduce((s, r) => s + r.bal, 0);
  const net = incTotal - expTotal;
  const assets = reportRows("Asset", t), liabs = reportRows("Liability", t), equity = reportRows("Equity", t);
  const aTotal = assets.reduce((s, r) => s + r.bal, 0), lTotal = liabs.reduce((s, r) => s + r.bal, 0), eTotal = equity.reduce((s, r) => s + r.bal, 0);
  const lineRows = (rows) => rows.map((r) => `<tr><td>${esc(r.a.number)} — ${esc(r.a.name)}</td><td class="num">${money(r.bal)}</td></tr>`).join("");
  const tbRows = [...DB.accounts].sort((a, b) => a.number.localeCompare(b.number)).map((a) => {
    const row = t[a.id] || { debits: 0, credits: 0 };
    const netAmt = row.debits - row.credits;
    return `<tr><td>${esc(a.number)} — ${esc(a.name)}</td><td class="num">${netAmt > 0 ? money(netAmt) : ""}</td><td class="num">${netAmt < 0 ? money(-netAmt) : ""}</td></tr>`;
  }).join("");
  let tbD = 0, tbC = 0;
  for (const a of DB.accounts) { const row = t[a.id] || { debits: 0, credits: 0 }; const n = row.debits - row.credits; if (n > 0) tbD += n; else tbC += -n; }
  el.innerHTML = `<h2>Reports</h2>
    ${DB.accounts.length ? "" : needAccounts()}
    <h2>Profit &amp; Loss</h2>
    <table class="acct-table"><tr><th>Income</th><th class="num">Amount</th></tr>${lineRows(inc)}
    <tr class="total-row"><td>Total income</td><td class="num">${money(incTotal)}</td></tr></table>
    <table class="acct-table"><tr><th>Expenses</th><th class="num">Amount</th></tr>${lineRows(exp)}
    <tr class="total-row"><td>Total expenses</td><td class="num">${money(expTotal)}</td></tr>
    <tr class="total-row"><td>Net income</td><td class="num">${money(net)}</td></tr></table>
    <h2>Balance Sheet</h2>
    <table class="acct-table"><tr><th>Assets</th><th class="num">Amount</th></tr>${lineRows(assets)}
    <tr class="total-row"><td>Total assets</td><td class="num">${money(aTotal)}</td></tr></table>
    <table class="acct-table"><tr><th>Liabilities</th><th class="num">Amount</th></tr>${lineRows(liabs)}
    <tr class="total-row"><td>Total liabilities</td><td class="num">${money(lTotal)}</td></tr></table>
    <table class="acct-table"><tr><th>Equity</th><th class="num">Amount</th></tr>${lineRows(equity)}
    <tr><td>Net income (current)</td><td class="num">${money(net)}</td></tr>
    <tr class="total-row"><td>Total equity</td><td class="num">${money(eTotal + net)}</td></tr>
    <tr class="total-row"><td>Total liabilities + equity</td><td class="num">${money(lTotal + eTotal + net)}</td></tr></table>
    <h2>Trial Balance</h2>
    <table class="acct-table"><tr><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>${tbRows}
    <tr class="total-row"><td>Totals</td><td class="num">${money(tbD)}</td><td class="num">${money(tbC)}</td></tr></table>
    <p class="hint">${tbD === tbC ? "Trial balance ties — debits equal credits." : "Trial balance does NOT tie — check the journal for an unbalanced entry."}</p>`;
}

/* ---------------- Statements (numbered, letterhead — never invoices) ---------------- */
function letterheadHtml(title, docNumber) {
  return `<div class="letterhead">
    <img src="../dap/assets/centipede-logo.png" onerror="this.onerror=null;this.src='assets/centipede-logo.png';" alt="Centipede Peer to Peer, LLC logo">
    <div><div class="lh-name">Centipede Peer to Peer, LLC</div>
    <div>717 E. Longview Ave., Stockton, CA 95207 · LIC: 0714781</div>
    <div class="stmt-title">${esc(title)}</div>
    <div class="stmt-meta">Document number: ${esc(docNumber)} · Issued: ${fmtDate(today())}</div></div>
    <div class="lh-contact">Cell: (209) 649-0928<br>Email: levispears@centipedepeertopeer.llc<br>Board: board.centipedepeertopeer.llc@gmail.com<br>Web: www.centipedepeertopeer.llc<br>CalMHSA Driven</div>
  </div>`;
}
function legalLineHtml() {
  return `<div class="legal-line"><strong>Legal</strong> — Counsel: Fluetsch and Fluetsch, Attorney at Law. Centipede Peer to Peer, LLC is fully dealt with counsel.</div>
  <div class="legal-line">Centipede Peer to Peer, LLC — a California for-profit limited liability company. Peer support is non-clinical and is not medical, psychiatric, or legal advice. In an emergency, call 911.</div>`;
}
function printDocument(title, bodyHtml, docNumber) {
  $("print-area").innerHTML = letterheadHtml(title, docNumber || "") + bodyHtml + legalLineHtml();
  window.print();
}
function bankStatementBody(account, from, to) {
  const lines = [];
  let opening = 0;
  for (const je of DB.journal) {
    for (const l of je.lines) {
      if (l.accountId !== account.id) continue;
      const delta = (l.debit || 0) - (l.credit || 0);
      if (je.date < from) opening += delta;
      else if (je.date <= to) lines.push({ date: je.date, ref: je.ref, memo: je.memo, delta });
    }
  }
  lines.sort((a, b) => a.date.localeCompare(b.date));
  let run = opening;
  const rows = lines.map((x) => { run += x.delta; return `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.ref)}</td><td>${esc(x.memo)}</td><td class="num">${money(x.delta)}</td><td class="num">${money(run)}</td></tr>`; }).join("");
  return `<p class="stmt-meta"><strong>Account:</strong> ${esc(acctLabel(account))}<br><strong>Period:</strong> ${fmtDate(from)} to ${fmtDate(to)}<br>
  <strong>Opening balance:</strong> ${money(opening)} · <strong>Closing balance:</strong> ${money(run)}</p>
  <table class="acct-table"><tr><th>Date</th><th>Ref</th><th>Description</th><th class="num">Amount</th><th class="num">Balance</th></tr>
  ${rows || '<tr><td colspan="5">No activity in this period.</td></tr>'}
  <tr class="total-row"><td colspan="4">Closing balance</td><td class="num">${money(run)}</td></tr></table>
  <p class="hint">This statement is drawn from Centipede's own accounting records in this dashboard; it is a record of the books, labeled with its period — not a live bank feed.</p>`;
}
function accountingStatementBody(from, to) {
  const inPeriod = (je) => je.date >= from && je.date <= to;
  const sums = {};
  for (const je of DB.journal) { if (!inPeriod(je)) continue;
    for (const l of je.lines) { if (!sums[l.accountId]) sums[l.accountId] = { debits: 0, credits: 0 }; sums[l.accountId].debits += l.debit || 0; sums[l.accountId].credits += l.credit || 0; } }
  const bal = (a) => { const r = sums[a.id] || { debits: 0, credits: 0 }; return (a.type === "Asset" || a.type === "Expense") ? r.debits - r.credits : r.credits - r.debits; };
  const inc = DB.accounts.filter((a) => a.type === "Income"), exp = DB.accounts.filter((a) => a.type === "Expense");
  const incT = inc.reduce((s, a) => s + bal(a), 0), expT = exp.reduce((s, a) => s + bal(a), 0);
  const rows = (list) => list.map((a) => `<tr><td>${esc(a.number)} — ${esc(a.name)}</td><td class="num">${money(bal(a))}</td></tr>`).join("");
  return `<p class="stmt-meta"><strong>Statement of accounting activity</strong><br><strong>Period:</strong> ${fmtDate(from)} to ${fmtDate(to)}</p>
  <table class="acct-table"><tr><th>Income</th><th class="num">Amount</th></tr>${rows(inc)}
  <tr class="total-row"><td>Total income</td><td class="num">${money(incT)}</td></tr></table>
  <table class="acct-table"><tr><th>Expenses</th><th class="num">Amount</th></tr>${rows(exp)}
  <tr class="total-row"><td>Total expenses</td><td class="num">${money(expT)}</td></tr>
  <tr class="total-row"><td>Net for the period</td><td class="num">${money(incT - expT)}</td></tr></table>`;
}
function renderStatements() {
  const el = $("tab-statements");
  const assetAccounts = DB.accounts.filter((a) => a.type === "Asset");
  const issued = [...DB.statements].sort((a, b) => (b.issuedAt || "").localeCompare(a.issuedAt || ""));
  el.innerHTML = `<h2>Statements</h2>
    <p class="hint">Issue a numbered statement on the company letterhead, ready to print. This dashboard issues bank statements and accounting statements only — not invoices.</p>
    ${DB.accounts.length ? "" : needAccounts()}
    <form id="stmt-form" class="inline-form">
      <h2>Issue a statement</h2>
      <div class="form-grid">
        <div><label for="st-kind">Statement type</label><select id="st-kind"><option value="bank">Bank statement (one account)</option><option value="accounting">Accounting statement (income &amp; expenses)</option></select></div>
        <div><label for="st-account">Account (bank statement)</label><select id="st-account">${assetAccounts.length ? assetAccounts.map((a) => `<option value="${a.id}">${esc(acctLabel(a))}</option>`).join("") : '<option value="">— no asset accounts yet —</option>'}</select></div>
        <div><label for="st-from">From</label><input type="date" id="st-from" required value="${today().slice(0, 8)}01"></div>
        <div><label for="st-to">To</label><input type="date" id="st-to" required value="${today()}"></div>
      </div>
      <button type="submit" class="btn-primary">Issue statement</button>
    </form>
    <h2>Issued statements</h2>
    ${issued.length ? `<table class="acct-table"><tr><th>Number</th><th>Type</th><th>Period</th><th>Issued</th><th></th></tr>
      ${issued.map((s) => `<tr><td><strong>${esc(s.number)}</strong></td><td>${s.kind === "bank" ? "Bank statement" : "Accounting statement"}</td><td>${fmtDate(s.from)} – ${fmtDate(s.to)}</td><td>${fmtDate(s.issuedDate)}</td>
      <td><button type="button" class="btn-small" data-print-stmt="${s.id}">Print</button></td></tr>`).join("")}</table>` : '<div class="empty-state">No statements issued yet.</div>'}`;
  $("stmt-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const kind = $("st-kind").value, from = $("st-from").value, to = $("st-to").value;
    let body, title;
    if (kind === "bank") {
      const account = acctById($("st-account").value);
      if (!account) { alert("Pick an account for the bank statement first."); return; }
      body = bankStatementBody(account, from, to); title = "Bank Statement";
    } else { body = accountingStatementBody(from, to); title = "Accounting Statement"; }
    DB.counters.stmt += 1;
    const number = String(DB.counters.stmt).padStart(3, "0") + "-ACC-STM";
    DB.statements.push({ id: uuid(), number, kind, from, to, body, issuedDate: today(), issuedAt: new Date().toISOString() });
    saveData("Statement " + number + " issued.");
    renderStatements();
  });
  el.querySelectorAll("[data-print-stmt]").forEach((b) => b.addEventListener("click", () => {
    const s = DB.statements.find((x) => x.id === b.getAttribute("data-print-stmt")); if (!s) return;
    printDocument(s.kind === "bank" ? "Bank Statement" : "Accounting Statement", s.body, s.number);
  }));
}

/* ---------------- sign-in bootstrap ---------------- */
function startApp(user) {
  currentUser = user;
  loadData();
  $("login-screen").hidden = true;
  $("app").hidden = false;
  $("who").textContent = user.name + " · " + user.role;
  showTab("dashboard");
}
$("logout-btn").addEventListener("click", () => { try { sessionStorage.removeItem("acctdash.user"); } catch { /* ignore */ } location.reload(); });
document.querySelectorAll("#tab-bar .tab").forEach((b) => b.addEventListener("click", () => showTab(b.getAttribute("data-tab"))));
CPPAuth.mount({
  seedUsers: CFG.users,
  storeKey: "cpp.auth.accounting.v3",
  sessionKey: "acctdash.user",
  onSignIn: startApp
});
const restored = CPPAuth.restoreSession();
if (restored) startApp(restored);
