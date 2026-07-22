// =========================================================
// MS StoneLine — Sites (customer project/work locations)
// =========================================================

const Sites = (() => {
  const WORK_TYPES = ['Installation', 'Repair', 'Polishing', 'Fabrication', 'Other'];

  function openForm(existing = null, customerId = null) {
    const cid = existing ? existing.customerId : customerId;
    const body = UI.openSheet(`
      <div class="sheet-title">${existing ? 'Edit Site' : 'Add Site'}
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <form id="site-form">
        <div class="field"><label>Site address</label><input required name="address" value="${existing ? GH.escapeHtml(existing.address || '') : ''}" placeholder="e.g. House 12, Street 4, DHA Phase 5" /></div>
        <div class="field-row">
          <div class="field"><label>Work type</label>
            <select name="workType">${WORK_TYPES.map(t => `<option value="${t}" ${existing && existing.workType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
          </div>
          <div class="field"><label>Area (sq ft)</label><input name="areaSqft" type="number" step="0.1" value="${existing ? existing.areaSqft || '' : ''}" placeholder="1200" /></div>
        </div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Design, marble/tile type, special instructions…">${existing ? GH.escapeHtml(existing.notes || '') : ''}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? 'Save Changes' : 'Add Site'}</button>
      </form>
    `);
    body.querySelector('#site-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.customerId = Number(cid);
      data.areaSqft = GH.toNum(data.areaSqft, null);
      if (existing) data.id = existing.id;
      const id = await Repo.saveSite(data);
      UI.closeSheet();
      UI.success(existing ? 'Site updated' : 'Site added');
      if (Router.current === '/sites/:id') renderDetail({ id: existing ? existing.id : id });
      else if (Router.current === '/customers/:id') Customers.renderDetail({ id: cid });
    });
  }

  async function renderDetail(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="history.back()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Site Details</h1>
        <button class="icon-btn" id="site-edit-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
      </div>
      <div class="screen" id="site-detail"><div class="skel skel-card" style="height:140px;"></div></div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const site = await Repo.getSite(id);
    if (!site) { root.innerHTML = `<div class="screen empty-state"><h3>Site not found</h3></div>`; return; }
    const customer = await Repo.getCustomer(site.customerId);
    const bills = (await Repo.listBills()).filter(b => b.siteId === id);
    const expenses = (await Repo.listExpenses()).filter(e => e.siteId === id);
    const siteContracts = (await Repo.listQuotations()).filter(q => q.siteId === id && ['contract', 'completed', 'converted'].includes(q.status));

    const totalBilled = bills.reduce((s, b) => s + b.total, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = totalBilled - totalExpenses;

    GH.$('#site-edit-btn').onclick = () => openForm(site, site.customerId);

    GH.$('#site-detail').innerHTML = `
      <div class="card" style="text-align:center; padding:24px 16px;">
        <div style="font-size:40px;">🏗️</div>
        <h2 style="font-size:18px; margin-top:6px;">${GH.escapeHtml(site.address)}</h2>
        <div class="text-soft">${GH.escapeHtml(site.workType || 'Work type not set')}</div>
        <div class="divider"></div>
        <div style="display:flex; justify-content:space-around;">
          <div><div class="text-faint" style="font-size:11.5px;">Billed</div><div style="font-weight:800; color:var(--c-primary);">${Fmt.money(totalBilled)}</div></div>
          <div><div class="text-faint" style="font-size:11.5px;">Expenses</div><div style="font-weight:800; color:var(--c-danger);">${Fmt.money(totalExpenses)}</div></div>
          <div><div class="text-faint" style="font-size:11.5px;">Profit</div><div style="font-weight:800; color:var(--c-success);">${Fmt.money(netProfit)}</div></div>
        </div>
        ${site.notes ? `<div class="divider"></div><div class="text-soft" style="font-size:13px; text-align:left;">${GH.escapeHtml(site.notes)}</div>` : ''}
      </div>

      ${customer ? `<button class="btn btn-outline btn-block" style="margin-top:14px;" onclick="Router.navigate('/customers/${customer.id}')">View Owner Profile</button>` : ''}
      <button class="btn btn-primary btn-block" style="margin-top:10px;" onclick="Router.navigate('/billing/new?customerId=${site.customerId}&siteId=${site.id}')">Bill This Site</button>

      <div class="section-title"><span>Contracts</span></div>
      ${siteContracts.length ? siteContracts.map(c => `
        <div class="list-item card-tap" onclick="Router.navigate('/quotations/${c.id}')">
          <div class="avatar" style="background:rgba(47,158,99,0.1); color:#2f9e63;">🤝</div>
          <div class="li-body"><div class="li-title">Contract #${c.id}</div><div class="li-sub">${Fmt.date(c.date)}</div></div>
          <div class="li-trail"><div class="li-amount">${Fmt.money(c.total)}</div></div>
        </div>`).join('') : `<div class="empty-state" style="padding:20px 8px;"><p>No contracts for this site yet.</p></div>`}

      <div class="section-title"><span>Billing history</span></div>
      ${bills.length ? bills.map(b => `
        <div class="list-item card-tap" onclick="Router.navigate('/bills/${b.id}')">
          <div class="avatar">🧾</div>
          <div class="li-body"><div class="li-title">Bill #${b.id}</div><div class="li-sub">${Fmt.date(b.date)}</div></div>
          <div class="li-trail"><div class="li-amount">${Fmt.money(b.total)}</div></div>
        </div>`).join('') : `<div class="empty-state" style="padding:20px 8px;"><p>No billing history yet.</p></div>`}

      <button class="btn btn-danger btn-block" style="margin-top:12px;" onclick="Sites.remove(${site.id}, ${site.customerId})">Delete Site</button>
    `;
  }

  async function remove(id, customerId) {
    const ok = await UI.confirm({ title: 'Delete this site?', danger: true, confirmText: 'Delete' });
    if (!ok) return;
    await Repo.deleteSite(id);
    UI.success('Site deleted');
    Router.navigate('/customers/' + customerId);
  }

  return { openForm, renderDetail, remove, WORK_TYPES };
})();

window.Sites = Sites;
