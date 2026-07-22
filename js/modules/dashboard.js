// =========================================================
// MS StoneLine — Dashboard
// =========================================================

const Dashboard = (() => {
  function skeleton() {
    return `
      <div class="stat-grid stagger">
        <div class="skel skel-card" style="grid-column: span 2; height:100px;"></div>
        <div class="skel skel-card"></div>
        <div class="skel skel-card"></div>
        <div class="skel skel-card"></div>
        <div class="skel skel-card"></div>
      </div>
      <div class="section-title">Low stock alerts</div>
      <div class="skel skel-card"></div>
      <div class="skel skel-card"></div>
    `;
  }

  function iconSvg(name) {
    const icons = {
      sales: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
      wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
      alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>',
      receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>'
    };
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
  }

  async function render() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Dashboard</h1>
        <button class="icon-btn" onclick="Router.navigate('/settings')">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
      <div class="screen" id="dash-content">${skeleton()}</div>
    `;
    bindScroll();

    const [stats, lowStock, recent] = await Promise.all([
      Repo.dashboardStats(), Repo.lowStockProducts(), Repo.recentBills(5)
    ]);

    const content = GH.$('#dash-content');
    content.innerHTML = `
      <div class="stat-grid stagger">
        <div class="stat-card hero">
          <div class="stat-label">${iconSvg('sales')} Today's Sales</div>
          <div class="stat-value">${Fmt.money(stats.todaySales)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${iconSvg('wallet')} Net Profit</div>
          <div class="stat-value ${stats.profit >= 0 ? 'text-success' : 'text-danger'}">${Fmt.money(stats.profit)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${iconSvg('trend')} Monthly Sales</div>
          <div class="stat-value">${Fmt.money(stats.monthSales)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${iconSvg('receipt')} Expenses</div>
          <div class="stat-value">${Fmt.money(stats.monthExpenses)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">${iconSvg('users')} Salaries/Wages</div>
          <div class="stat-value text-brass">${Fmt.money(stats.monthSalaries || 0)}</div>
        </div>
      </div>
      
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:16px;">
        <button class="btn btn-outline" style="height:auto; padding:16px; border-radius:16px; border:1px solid var(--c-line); text-align:left; display:flex; flex-direction:column; gap:8px;" onclick="Router.navigate('/quotations')">
          <div style="font-size:24px;">📝</div>
          <div style="font-weight:800; color:var(--c-ink);">Quotations</div>
          <div style="font-size:11px; color:var(--c-ink-soft); font-weight:normal;">Pending estimates</div>
        </button>
        <button class="btn btn-outline" style="height:auto; padding:16px; border-radius:16px; border:1px solid rgba(47,158,99,0.3); background:rgba(47,158,99,0.05); text-align:left; display:flex; flex-direction:column; gap:8px;" onclick="Router.navigate('/contracts')">
          <div style="font-size:24px;">🤝</div>
          <div style="font-weight:800; color:#2f9e63;">Contracts</div>
          <div style="font-size:11px; color:var(--c-ink-soft); font-weight:normal;">Active agreements</div>
        </button>
      </div>

      <div class="section-title">
        <span>Low stock alerts</span>
        <a class="link" onclick="Router.navigate('/products')">See all</a>
      </div>
      ${lowStockHtml(lowStock)}

      <div class="section-title">
        <span>Recent bills</span>
        <a class="link" onclick="Router.navigate('/reports')">Reports</a>
      </div>
      ${recentBillsHtml(recent)}
    `;
  }

  function lowStockHtml(list) {
    if (!list.length) {
      return `<div class="empty-state" style="padding:24px 8px;">
        <p>All materials are sufficiently stocked.</p>
      </div>`;
    }
    return list.slice(0, 4).map(p => `
      <div class="list-item card-tap" onclick="Router.navigate('/products')">
        <div class="avatar">${p.icon || '🪨'}</div>
        <div class="li-body">
          <div class="li-title">${GH.escapeHtml(p.name)}</div>
          <div class="li-sub">${GH.escapeHtml(p.category || 'Material')} · ${p.unit || 'pc'}</div>
        </div>
        <div class="li-trail"><span class="badge badge-danger">${p.stock ?? 0} left</span></div>
      </div>`).join('');
  }

  function recentBillsHtml(list) {
    if (!list.length) {
      return `<div class="empty-state" style="padding:24px 8px;"><p>No bills yet — create your first bill.</p>
        <button class="btn btn-primary" onclick="Router.navigate('/billing/new')">New Bill</button></div>`;
    }
    return list.map(b => `
      <div class="list-item card-tap" onclick="Router.navigate('/bills/${b.id}')">
        <div class="avatar">${iconSvg('receipt')}</div>
        <div class="li-body">
          <div class="li-title">Bill #${b.id}</div>
          <div class="li-sub">${Fmt.dateTime(b.date)}</div>
        </div>
        <div class="li-trail">
          <div class="li-amount">${Fmt.money(b.total)}</div>
          ${statusBadge(b.status)}
        </div>
      </div>`).join('');
  }

  function statusBadge(status) {
    if (status === 'paid') return `<span class="badge badge-success">Paid</span>`;
    if (status === 'partial') return `<span class="badge badge-warning">Partial</span>`;
    return `<span class="badge badge-danger">Credit</span>`;
  }

  function bindScroll() {
    const topbar = GH.$('#topbar');
    window.onscroll = () => topbar && topbar.classList.toggle('raised', window.scrollY > 4);
  }

  return { render };
})();

window.Dashboard = Dashboard;
