// =========================================================
// MS StoneLine — Contracts
// =========================================================

const Contracts = (() => {

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Contracts</h1>
      </div>
      <div class="screen">
        <div id="contracts-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const quotes = await Repo.listQuotations();
    const contracts = quotes.filter(q => q.status === 'contract' || q.status === 'completed' || (q.status === 'converted' && q.terms));
    
    const listEl = GH.$('#contracts-list');
    
    if (contracts.length === 0) {
      listEl.innerHTML = `<div class="empty-state">
        <div class="empty-icon" style="font-size:32px;">🤝</div>
        <h3>No contracts yet</h3>
        <p>Convert an estimate to a contract</p>
      </div>`;
      return;
    }

    const customers = await Repo.listCustomers();
    const custMap = {}; customers.forEach(c => custMap[c.id] = c.name);

    contracts.sort((a, b) => b.date - a.date);

    listEl.innerHTML = contracts.map(q => {
      let badge = '';
      if (q.status === 'contract') badge = `<span class="badge" style="background:var(--c-warning-bg); color:var(--c-brass);">Active</span>`;
      else if (q.status === 'completed') badge = `<span class="badge badge-success">Completed</span>`;
      else if (q.status === 'converted') badge = `<span class="badge" style="background:#e0f2fe; color:#0284c7;">Billed</span>`;

      return `
      <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/quotations/${q.id}')">
        <div class="avatar" style="background:rgba(47,158,99,0.1); color:#2f9e63;">🤝</div>
        <div class="li-body">
          <div class="li-title">${q.customerId ? GH.escapeHtml(custMap[q.customerId] || 'Unknown') : 'Walk-in Customer'}</div>
          <div class="li-sub">Contract #${q.id} • ${Fmt.date(q.date)}</div>
          <div style="margin-top:4px;">${badge}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800; font-size:14.5px;">${Fmt.money(q.total)}</div>
        </div>
      </div>
    `}).join('');
  }

  async function toggleStatus(id, currentStatus) {
    const newStatus = currentStatus === 'completed' ? 'contract' : 'completed';
    const ok = await UI.confirm({
      title: 'Change Status',
      text: `Mark this contract as ${newStatus.toUpperCase()}?`,
      confirmText: 'Yes, change'
    });
    if (!ok) return;

    UI.loading('Updating…');
    await db.quotations.update(Number(id), { status: newStatus });
    UI.closeLoading();
    UI.success('Status updated');
    if (window.Quotations && Router.current === '/quotations/:id') {
      Quotations.renderDetail({ id });
    } else {
      renderList();
    }
  }

  return { renderList, toggleStatus };
})();

window.Contracts = Contracts;
