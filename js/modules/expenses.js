// =========================================================
// MS StoneLine — Expenses
// =========================================================

const Expenses = (() => {
  const CATEGORIES = ['Rent', 'Utilities', 'Supplies', 'Salaries', 'Transport', 'Maintenance', 'Other'];

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Expenses</h1>
        <button class="icon-btn" onclick="Expenses.openForm()"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg></button>
      </div>
      <div class="screen">
        <div class="stat-grid" style="margin-bottom:8px;" id="exp-stats">
          <div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
        <div class="section-title"><span>All expenses</span></div>
        <div id="exp-list" class="stagger"><div class="skel skel-card"></div><div class="skel skel-card"></div></div>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const startMonth = dayjs().startOf('month').valueOf();
    const all = await Repo.listExpenses();
    const monthTotal = all.filter(e => e.date >= startMonth).reduce((s, e) => s + e.amount, 0);
    const todayTotal = all.filter(e => e.date >= dayjs().startOf('day').valueOf()).reduce((s, e) => s + e.amount, 0);

    GH.$('#exp-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Today</div><div class="stat-value">${Fmt.money(todayTotal)}</div></div>
      <div class="stat-card"><div class="stat-label">This Month</div><div class="stat-value">${Fmt.money(monthTotal)}</div></div>
    `;

    const listEl = GH.$('#exp-list');
    if (!all.length) {
      listEl.innerHTML = `<div class="empty-state"><h3>No expenses logged</h3><p>Track shop expenses to see accurate profit.</p>
        <button class="btn btn-primary" onclick="Expenses.openForm()">Add Expense</button></div>`;
      return;
    }
    listEl.innerHTML = all.map(e => `
      <div class="list-item card-tap" onclick="Expenses.openForm(${e.id})">
        <div class="avatar">💸</div>
        <div class="li-body"><div class="li-title">${GH.escapeHtml(e.category)}</div><div class="li-sub">${Fmt.date(e.date)} ${e.notes ? '· ' + GH.escapeHtml(e.notes) : ''}</div></div>
        <div class="li-trail"><div class="li-amount text-danger">-${Fmt.money(e.amount)}</div></div>
      </div>`).join('');
  }

  async function openForm(id = null) {
    const existing = id ? (await Repo.listExpenses()).find(e => e.id === id) : null;
    const sites = await Repo.listAllSites();
    
    const body = UI.openSheet(`
      <div class="sheet-title">${existing ? 'Edit Expense' : 'Add Expense'}<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="exp-form">
        <div class="field"><label>Category</label>
          <select name="category">${CATEGORIES.map(c => `<option ${existing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Project / Site (Optional)</label>
          <select name="siteId">
            <option value="">-- No Site --</option>
            ${sites.map(s => `<option value="${s.id}" ${existing?.siteId == s.id ? 'selected' : ''}>${GH.escapeHtml(s.address)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Amount</label><input required name="amount" type="number" step="0.01" value="${existing ? existing.amount : ''}" placeholder="0.00" /></div>
        <div class="field"><label>Date</label><input name="date" type="date" value="${dayjs(existing ? existing.date : Date.now()).format('YYYY-MM-DD')}" /></div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional">${existing ? GH.escapeHtml(existing.notes || '') : ''}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? 'Save Changes' : 'Add Expense'}</button>
        ${existing ? `<button type="button" class="btn btn-danger btn-block" style="margin-top:10px;" id="del-exp">Delete</button>` : ''}
      </form>
    `);
    body.querySelector('#exp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.amount = GH.toNum(data.amount, 0);
      data.siteId = data.siteId ? Number(data.siteId) : null;
      data.date = new Date(data.date).getTime();
      if (existing) data.id = existing.id;
      await Repo.saveExpense(data);
      UI.closeSheet(); UI.success('Expense saved'); renderList();
    });
    if (existing) body.querySelector('#del-exp').addEventListener('click', async () => {
      const ok = await UI.confirm({ title: 'Delete expense?', danger: true, confirmText: 'Delete' });
      if (!ok) return;
      await Repo.deleteExpense(existing.id);
      UI.closeSheet(); UI.success('Deleted'); renderList();
    });
  }

  return { renderList, openForm, CATEGORIES };
})();

window.Expenses = Expenses;
