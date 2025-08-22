/* script.js — Fixed: currency dropdown + delete confirm + empty state + clearAll */

// --- Config & storage keys
const LOCALE = navigator.language || "en-US";
let CURRENCY = localStorage.getItem("bt_currency_v1") || "NGN";

const STORAGE_TRANSACTIONS = "bt_transactions_v1";
const STORAGE_THEME = "bt_theme_v1";
const STORAGE_CURRENCY = "bt_currency_v1";

// --- Elements (defensive lookups for slightly different ids)
const balanceEl     = document.getElementById("balance");
const incomeEl      = document.getElementById("money-plus");
const expenseEl     = document.getElementById("money-minus");
const listEl        = document.getElementById("list");
const formEl        = document.getElementById("form");
const typeEl        = document.getElementById("type");
const categoryEl    = document.getElementById("category");
const amountEl      = document.getElementById("amount");
const dateEl        = document.getElementById("date");
const textEl        = document.getElementById("text");
const themeToggleEl = document.getElementById("theme-toggle");
const clearAllEl    = document.getElementById("clear-all");
const currencyEl    = document.getElementById("currency") || document.getElementById("currency-select");
const emptyMsgEl    = document.getElementById("empty-msg");

// --- State
let transactions = loadTransactions();
let editingId = null;
let fmt = makeFormatter(CURRENCY);

// --- Helpers
function makeFormatter(currency) {
  try {
    return new Intl.NumberFormat(LOCALE, { style: "currency", currency });
  } catch (e) {
    console.warn("Formatter init failed for currency:", currency, e);
    return new Intl.NumberFormat(LOCALE);
  }
}
function formatMoney(n) {
  const num = typeof n === "number" ? n : parseFloat(n || "0");
  return fmt.format(num);
}
function formatDate(iso) {
  if (!iso) return "No date";
  try {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString(LOCALE, { year: "numeric", month: "short", day: "2-digit" });
  } catch {
    return iso;
  }
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

// --- Storage
function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_TRANSACTIONS);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.warn("Failed to load transactions:", e);
    return [];
  }
}
function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_TRANSACTIONS, JSON.stringify(transactions));
  } catch (e) {
    console.warn("Failed to save transactions:", e);
  }
}

// --- Rendering
function renderTotals() {
  const amounts = transactions.map(t => t.amount);
  const total = amounts.reduce((a,b) => a + b, 0);
  const income = amounts.filter(a => a > 0).reduce((a,b) => a + b, 0);
  const expense = amounts.filter(a => a < 0).reduce((a,b) => a + b, 0);

  if (balanceEl) balanceEl.textContent = formatMoney(total);
  if (incomeEl) incomeEl.textContent = "+" + formatMoney(income);
  if (expenseEl) expenseEl.textContent = "-" + formatMoney(Math.abs(expense));
}

function renderList() {
  if (!listEl) return;

  listEl.innerHTML = "";

  if (!transactions.length) {
    // show existing empty-msg element if present, else create fallback
    if (emptyMsgEl) {
      emptyMsgEl.style.display = "";
    } else {
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = "No transactions yet. Add one above!";
      listEl.appendChild(p);
    }
    return;
  }

  if (emptyMsgEl) emptyMsgEl.style.display = "none";

  const sorted = [...transactions].sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));
  for (const t of sorted) {
    const li = document.createElement("li");
    li.className = t.amount < 0 ? "expense" : "income";

    const left = document.createElement("div");
    const title = document.createElement("div");
    title.innerHTML = `<strong>${escapeHtml(t.category)}</strong> ${t.note ? `— ${escapeHtml(t.note)}` : ""}`;
    const meta = document.createElement("div");
    meta.className = "txn-meta";
    meta.textContent = `${t.type.toUpperCase()} • ${formatDate(t.date)}`;
    left.appendChild(title);
    left.appendChild(meta);

    const amt = document.createElement("div");
    amt.className = "amount";
    const sign = t.amount < 0 ? "-" : "+";
    amt.textContent = `${sign}${formatMoney(Math.abs(t.amount))}`;

    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.className = "edit-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => editTransaction(t.id));

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to delete this transaction?")) {
        removeTransaction(t.id);
      }
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(left);
    li.appendChild(amt);
    li.appendChild(actions);

    listEl.appendChild(li);
  }
}

function escapeHtml(str) {
  return (str || "").replace(/[&<>"']/g, s => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[s]));
}

function renderAll() {
  renderTotals();
  renderList();
  saveTransactions();
}

// --- Actions
function addTransaction(e) {
  e.preventDefault();
  if (!formEl) return;

  const tType = typeEl ? typeEl.value : "expense";
  const cat   = categoryEl ? categoryEl.value.trim() : "";
  const amt   = amountEl ? parseFloat(amountEl.value) : NaN;
  const date  = dateEl ? dateEl.value : "";
  const note  = textEl ? textEl.value.trim() : "";

  if (!cat) { alert("Please enter/select a category."); return; }
  if (!(amt > 0)) { alert("Please enter a valid amount greater than 0."); return; }

  const amount = tType === "income" ? amt : -Math.abs(amt);

  if (editingId) {
    transactions = transactions.map(t => t.id === editingId ? { ...t, type: tType, category: cat, amount, date, note } : t);
    editingId = null;
    const btn = formEl.querySelector(".add-btn");
    if (btn) btn.textContent = "Add Transaction";
  } else {
    transactions.push({
      id: uid(),
      type: tType,
      category: cat,
      amount,
      date,
      note,
      createdAt: Date.now()
    });
  }

  formEl.reset();
  if (dateEl) dateEl.value = new Date().toISOString().slice(0,10);
  renderAll();
}

function editTransaction(id) {
  const t = transactions.find(txn => txn.id === id);
  if (!t) return;
  if (typeEl) typeEl.value = t.type;
  if (categoryEl) categoryEl.value = t.category;
  if (amountEl) amountEl.value = Math.abs(t.amount);
  if (dateEl) dateEl.value = t.date;
  if (textEl) textEl.value = t.note;
  editingId = id;
  const btn = formEl ? formEl.querySelector(".add-btn") : null;
  if (btn) btn.textContent = "Update Transaction";
}

function removeTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  renderAll();
}

// clearAll implementation (previously missing — caused script to crash)
function clearAll() {
  if (!transactions.length) return;
  if (confirm("This will delete ALL transactions. Continue?")) {
    transactions = [];
    renderAll();
  }
}

// --- Theme
function applyStoredTheme() {
  const stored = localStorage.getItem(STORAGE_THEME);
  const isDark = stored === "dark" || (stored == null && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.body.classList.toggle("dark", isDark);
  if (themeToggleEl) themeToggleEl.textContent = isDark ? "☀️ Light Mode" : "🌙 Dark Mode";
}
function toggleTheme() {
  const nowDark = !document.body.classList.contains("dark");
  document.body.classList.toggle("dark", nowDark);
  localStorage.setItem(STORAGE_THEME, nowDark ? "dark" : "light");
  if (themeToggleEl) themeToggleEl.textContent = nowDark ? "☀️ Light Mode" : "🌙 Dark Mode";
}

// --- Currency functions
function applyStoredCurrency() {
  const stored = localStorage.getItem(STORAGE_CURRENCY);
  if (stored) {
    CURRENCY = stored;
    fmt = makeFormatter(CURRENCY);
    if (currencyEl) currencyEl.value = stored;
  } else {
    // ensure dropdown reflects default
    if (currencyEl) currencyEl.value = CURRENCY;
  }
}
function changeCurrency(e) {
  CURRENCY = e.target.value;
  fmt = makeFormatter(CURRENCY);
  localStorage.setItem(STORAGE_CURRENCY, CURRENCY);
  renderAll();
}

// --- Events (attach conditionally so missing elements won't break)
if (formEl) formEl.addEventListener("submit", addTransaction);
if (themeToggleEl) themeToggleEl.addEventListener("click", toggleTheme);
if (clearAllEl) clearAllEl.addEventListener("click", clearAll);
if (currencyEl) currencyEl.addEventListener("change", changeCurrency);

// --- Init
(function init() {
  if (dateEl) dateEl.value = new Date().toISOString().slice(0,10);
  applyStoredTheme();
  applyStoredCurrency();
  renderAll();
})();
