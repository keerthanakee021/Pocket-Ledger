// PocketLedger – all data is saved per user in this browser (localStorage).
(function () {
  const CUR = '₹';
  const $ = (id) => document.getElementById(id);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ---------- session ---------- */
  const email = localStorage.getItem('ft_session');
  const users = JSON.parse(localStorage.getItem('ft_users') || '{}');
  if (!email || !users[email]) { location.replace('index.html'); return; }
  $('userName').textContent = users[email].name;

  const KEY = 'ft_data_' + email;
  const db = Object.assign({ salary: 0, tx: [], bills: [], savings: [], wishes: [] },
                           JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));

  /* ---------- helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => iso(new Date());
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const money = (n) => CUR + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (s) => parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const monthKey = (s) => s.slice(0, 7);
  const sum = (arr) => arr.reduce((a, x) => a + Number(x.amount), 0);
  const startOfWeek = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800); }
  const empty = (msg) => '<div class="empty">' + msg + '</div>';

  /* ---------- clock ---------- */
  function tick() {
    const n = new Date();
    $('clock').textContent = n.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) +
      ' · ' + n.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  tick(); setInterval(tick, 1000);

  /* ---------- drawer & navigation ---------- */
  const drawer = $('drawer'), overlay = $('overlay'), menuBtn = $('menuBtn');
  function setDrawer(open) {
    drawer.classList.toggle('open', open);
    overlay.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
  }
  menuBtn.onclick = () => setDrawer(!drawer.classList.contains('open'));
  overlay.onclick = () => setDrawer(false);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });

  function show(view) {
    $$('.view').forEach(v => v.hidden = v.id !== 'view-' + view);
    $$('.nav-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    setDrawer(false);
    window.scrollTo(0, 0);
    ({ dashboard: renderDashboard, add: renderTx, activity: renderActivity, bills: renderBills, savings: renderSavings })[view]();
  }
  $$('.nav-item[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
  $('logoutBtn').onclick = () => { localStorage.removeItem('ft_session'); location.replace('index.html'); };

  /* ---------- DASHBOARD ---------- */
  const QUOTES = [
    ['Do not save what is left after spending; spend what is left after saving.', 'Warren Buffett'],
    ['A budget tells your money where to go instead of wondering where it went.', 'Dave Ramsey'],
    ['Beware of little expenses; a small leak will sink a great ship.', 'Benjamin Franklin'],
    ['It’s not how much money you make, but how much money you keep.', 'Robert Kiyosaki'],
    ['The best time to start saving was yesterday. The next best time is today.', ''],
    ['Wealth is built by small, steady habits repeated for years.', ''],
    ['Price is what you pay. Value is what you get.', 'Warren Buffett'],
    ['Track every rupee for one month and you will never lose control of your money.', '']
  ];

  function stats() {
    const now = new Date(), mk = today().slice(0, 7), td = today();
    const monthTx = db.tx.filter(t => monthKey(t.date) === mk);
    const income = sum(monthTx.filter(t => t.type === 'income'));
    const expense = sum(monthTx.filter(t => t.type === 'expense'));
    const paidBillsMonth = sum(db.bills.filter(b => b.paid && b.paidOn && monthKey(b.paidOn) === mk));
    const savedMonth = sum(db.savings.filter(s => monthKey(s.date) === mk));
    const spentToday = sum(db.tx.filter(t => t.type === 'expense' && t.date === td)) +
      sum(db.bills.filter(b => b.paid && b.paidOn === td)) +
      sum(db.savings.filter(s => s.date === td));
    const pending = db.bills.filter(b => !b.paid);
    return {
      income, expense, spentToday, pending,
      remaining: Number(db.salary) + income - expense - paidBillsMonth - savedMonth
    };
  }

  function renderDashboard() {
    const day = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const q = QUOTES[day % QUOTES.length];
    $('quote').innerHTML = '“' + esc(q[0]) + '”' + (q[1] ? '<cite>— ' + esc(q[1]) + '</cite>' : '');

    const s = stats();
    $('sSalary').textContent = money(db.salary);
    $('sIncome').textContent = money(s.income);
    $('sExpense').textContent = money(s.expense);
    $('sToday').textContent = money(s.spentToday);
    $('sPending').textContent = money(sum(s.pending));
    $('sPendingCount').textContent = s.pending.length + (s.pending.length === 1 ? ' bill' : ' bills') + ' unpaid';
    $('sRemaining').textContent = money(s.remaining);
    $('salaryInput').value = db.salary || '';
    $('salaryHint').textContent = db.salary ? 'Current monthly salary: ' + money(db.salary) : 'Add your salary to see your remaining balance.';
    renderWishes();
    renderCal();
  }

  $('salaryForm').onsubmit = (e) => {
    e.preventDefault();
    db.salary = Number($('salaryInput').value); save(); renderDashboard(); toast('Salary saved');
  };

  /* wishlist */
  function renderWishes() {
    $('wishList').innerHTML = db.wishes.map(w =>
      '<li><span><span class="wt">' + esc(w.text) + '</span><span class="wa">' + money(w.amount) +
      '</span><button class="x" data-del-wish="' + w.id + '" aria-label="Remove wish">×</button></span></li>').join('');
    $('wishTotal').textContent = db.wishes.length ? 'Total expected: ' + money(sum(db.wishes)) : 'No wishes yet. Add one above.';
  }
  $('wishForm').onsubmit = (e) => {
    e.preventDefault();
    db.wishes.push({ id: uid(), text: $('wishText').value.trim(), amount: Number($('wishAmt').value) });
    save(); e.target.reset(); renderWishes(); toast('Wish added');
  };
  $('wishList').onclick = (e) => {
    const id = e.target.dataset.delWish; if (!id) return;
    db.wishes = db.wishes.filter(w => w.id !== id); save(); renderWishes();
  };

  /* calendar */
  let calY = new Date().getFullYear(), calM = new Date().getMonth(), calSel = null;
  function renderCal() {
    $('calTitle').textContent = new Date(calY, calM, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const first = new Date(calY, calM, 1).getDay(), days = new Date(calY, calM + 1, 0).getDate();
    let html = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => '<div class="dow">' + d + '</div>').join('');
    for (let i = 0; i < first; i++) html += '<button class="blank" tabindex="-1" aria-hidden="true"></button>';
    for (let d = 1; d <= days; d++) {
      const ds = calY + '-' + pad(calM + 1) + '-' + pad(d);
      const hasTx = db.tx.some(t => t.date === ds) || db.savings.some(s => s.date === ds);
      const hasBill = db.bills.some(b => b.date === ds);
      html += '<button data-d="' + ds + '" class="' + (ds === today() ? 'today ' : '') + (ds === calSel ? 'sel' : '') + '">' + d +
        '<span class="dots">' + (hasTx ? '<i class="dot d-tx"></i>' : '') + (hasBill ? '<i class="dot d-bill"></i>' : '') + '</span></button>';
    }
    $('cal').innerHTML = html;
    if (calSel) showDay(calSel);
  }
  function showDay(ds) {
    const tx = db.tx.filter(t => t.date === ds), bills = db.bills.filter(b => b.date === ds), sv = db.savings.filter(s => s.date === ds);
    let h = '<b>' + fmtDate(ds) + '</b>';
    if (!tx.length && !bills.length && !sv.length) { $('dayDetail').innerHTML = h + '<br>Nothing recorded.'; return; }
    h += '<ul>' +
      tx.map(t => '<li>' + (t.type === 'income' ? 'Income' : 'Expense') + ' – ' + esc(t.category) + ': ' + money(t.amount) + '</li>').join('') +
      bills.map(b => '<li>Bill due – ' + esc(b.name) + ': ' + money(b.amount) + ' (' + (b.paid ? 'paid' : 'pending') + ')</li>').join('') +
      sv.map(s => '<li>Saved – ' + esc(s.purpose) + ': ' + money(s.amount) + '</li>').join('') + '</ul>';
    $('dayDetail').innerHTML = h;
  }
  $('cal').onclick = (e) => {
    const b = e.target.closest('button[data-d]'); if (!b) return;
    calSel = b.dataset.d; renderCal();
  };
  $('calPrev').onclick = () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCal(); };
  $('calNext').onclick = () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCal(); };

  /* ---------- ADD TRANSACTIONS ---------- */
  const CATS = {
    expense: ['Food', 'Transport', 'Shopping', 'Rent', 'Health', 'Entertainment', 'Education', 'Groceries', 'Other'],
    income: ['Freelance', 'Bonus', 'Gift', 'Interest', 'Refund', 'Other']
  };
  const txType = () => document.querySelector('input[name="txType"]:checked').value;
  function fillCats() { $('txCat').innerHTML = CATS[txType()].map(c => '<option>' + c + '</option>').join(''); }
  $$('input[name="txType"]').forEach(r => r.onchange = fillCats);

  function renderTx() {
    fillCats();
    if (!$('txDate').value) $('txDate').value = today();
    const rows = db.tx.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 10);
    $('txList').innerHTML = rows.length ? rows.map(t =>
      '<div class="item"><div class="main"><div class="t">' + esc(t.category) + '</div><div class="s">' + fmtDate(t.date) +
      (t.note ? ' · ' + esc(t.note) : '') + '</div></div><div class="amt ' + (t.type === 'income' ? 'pos' : 'neg') + '">' +
      (t.type === 'income' ? '+' : '−') + money(t.amount) + '</div><button class="x" data-del-tx="' + t.id + '" aria-label="Delete">×</button></div>').join('')
      : empty('No transactions yet. Add your first expense or income above.');
  }
  $('txForm').onsubmit = (e) => {
    e.preventDefault();
    db.tx.push({ id: uid(), type: txType(), category: $('txCat').value, amount: Number($('txAmt').value), date: $('txDate').value, note: $('txNote').value.trim() });
    save(); $('txAmt').value = ''; $('txNote').value = ''; renderTx(); toast('Transaction added');
  };
  $('txList').onclick = (e) => {
    const id = e.target.dataset.delTx; if (!id) return;
    db.tx = db.tx.filter(t => t.id !== id); save(); renderTx();
  };

  /* ---------- EXPENSE ACTIVITY ---------- */
  const range = () => document.querySelector('input[name="range"]:checked').value;
  $$('input[name="range"]').forEach(r => r.onchange = renderActivity);
  const expenses = () => db.tx.filter(t => t.type === 'expense');
  const between = (list, a, b) => list.filter(t => t.date >= iso(a) && t.date <= iso(b));

  function renderActivity() {
    const r = range(), now = new Date(), ex = expenses();
    let bars = [], periodList = [], label = '';
    if (r === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = addDays(now, -i);
        bars.push({ l: d.toLocaleDateString('en-IN', { weekday: 'short' }), v: sum(ex.filter(t => t.date === iso(d))), cur: i === 0 });
      }
      periodList = ex.filter(t => t.date === today()); label = 'Spent today';
    } else if (r === 'weekly') {
      for (let i = 3; i >= 0; i--) {
        const s = addDays(startOfWeek(now), -7 * i);
        bars.push({ l: s.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), v: sum(between(ex, s, addDays(s, 6))), cur: i === 0 });
      }
      const s = startOfWeek(now); periodList = between(ex, s, addDays(s, 6)); label = 'Spent this week';
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1), k = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        bars.push({ l: d.toLocaleDateString('en-IN', { month: 'short' }), v: sum(ex.filter(t => monthKey(t.date) === k)), cur: i === 0 });
      }
      periodList = ex.filter(t => monthKey(t.date) === today().slice(0, 7)); label = 'Spent this month';
    }
    $('actLabel').textContent = label;
    $('actTotal').textContent = money(sum(periodList));
    const max = Math.max(1, ...bars.map(b => b.v));
    $('bars').innerHTML = bars.map(b =>
      '<div class="bar' + (b.cur ? ' cur' : '') + '"><span class="v">' + (b.v ? money(b.v) : '') + '</span><div class="col" style="height:' +
      Math.round(b.v / max * 130) + 'px"></div><span class="l">' + esc(b.l) + '</span></div>').join('');

    const byCat = {}; periodList.forEach(t => byCat[t.category] = (byCat[t.category] || 0) + t.amount);
    const total = sum(periodList);
    $('catBreak').innerHTML = Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) =>
      '<div class="cat"><div class="top"><span>' + esc(c) + '</span><b>' + money(v) + '</b></div><div class="track"><div class="fill" style="width:' +
      Math.round(v / total * 100) + '%"></div></div></div>').join('') : empty('No expenses in this period.');
    $('actList').innerHTML = periodList.length ? periodList.sort((a, b) => b.date.localeCompare(a.date)).map(t =>
      '<div class="item"><div class="main"><div class="t">' + esc(t.category) + '</div><div class="s">' + fmtDate(t.date) +
      (t.note ? ' · ' + esc(t.note) : '') + '</div></div><div class="amt neg">' + money(t.amount) + '</div></div>').join('') : empty('Nothing spent in this period.');
  }

  /* ---------- BILLS ---------- */
  function renderBills() {
    if (!$('billDate').value) $('billDate').value = today();
    const rows = db.bills.slice().sort((a, b) => b.id.localeCompare(a.id)).slice(0, 15);
    $('billList').innerHTML = rows.length ? rows.map(b => {
      const overdue = !b.paid && b.date < today();
      return '<div class="item"><div class="main"><div class="t">' + esc(b.name) + '</div><div class="s">' + esc(b.category) + ' · Due ' + fmtDate(b.date) +
        '</div></div><div class="amt">' + money(b.amount) + '</div><span class="badge ' + (b.paid ? 'paid' : overdue ? 'overdue' : 'pending') + '">' +
        (b.paid ? 'Paid' : overdue ? 'Overdue' : 'Pending') + '</span><button class="btn sm" data-toggle-bill="' + b.id + '">' +
        (b.paid ? 'Mark unpaid' : 'Mark paid') + '</button><button class="x" data-del-bill="' + b.id + '" aria-label="Delete">×</button></div>';
    }).join('') : empty('No bills yet. Add one above to start tracking.');
  }
  $('billForm').onsubmit = (e) => {
    e.preventDefault();
    db.bills.push({ id: uid(), category: $('billCat').value, name: $('billName').value.trim(), amount: Number($('billAmt').value), date: $('billDate').value, paid: false, paidOn: null });
    save(); $('billName').value = ''; $('billAmt').value = ''; renderBills(); toast('Bill added');
  };
  $('billList').onclick = (e) => {
    const t = e.target.dataset;
    if (t.toggleBill) { const b = db.bills.find(x => x.id === t.toggleBill); b.paid = !b.paid; b.paidOn = b.paid ? today() : null; save(); renderBills(); }
    if (t.delBill) { db.bills = db.bills.filter(x => x.id !== t.delBill); save(); renderBills(); }
  };

  /* ---------- SAVINGS ---------- */
  function renderSavings() {
    $('saveTotal').textContent = 'Total saved so far: ' + money(sum(db.savings));
    const rows = db.savings.slice().sort((a, b) => b.id.localeCompare(a.id)).slice(0, 15);
    $('saveList').innerHTML = rows.length ? rows.map(s =>
      '<div class="item"><div class="main"><div class="t">' + esc(s.purpose) + '</div><div class="s">' + fmtDate(s.date) +
      '</div></div><div class="amt pos">' + money(s.amount) + '</div><button class="x" data-del-save="' + s.id + '" aria-label="Delete">×</button></div>').join('')
      : empty('No savings yet. Add an amount and a purpose above.');
  }
  $('saveForm').onsubmit = (e) => {
    e.preventDefault();
    db.savings.push({ id: uid(), amount: Number($('saveAmt').value), purpose: $('savePurpose').value.trim(), date: today() });
    save(); e.target.reset(); renderSavings(); toast('Saving added');
  };
  $('saveList').onclick = (e) => {
    const id = e.target.dataset.delSave; if (!id) return;
    db.savings = db.savings.filter(s => s.id !== id); save(); renderSavings();
  };

  show('dashboard');
})();
