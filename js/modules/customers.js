// =========================================================
// MS StoneLine — Customers
// =========================================================

const Customers = (() => {
  let fuse = null;

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Customers</h1>
        <button class="icon-btn" onclick="Customers.openForm()">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg>
        </button>
      </div>
      <div class="screen">
        <div class="search-bar" style="margin-bottom:16px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input type="text" id="cust-search" placeholder="Search customers…" />
        </div>
        <div id="cust-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    window.onscroll = () => {
      GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
      if (currentVirtualUpdate) currentVirtualUpdate();
    };

    const customers = await Repo.listCustomers();
    const balances = {};
    for (const c of customers) balances[c.id] = await Repo.customerBalance(c.id);
    fuse = new Fuse(customers, { keys: ['name', 'phone'], threshold: 0.34 });
    let currentVirtualUpdate = null;

    const draw = (list) => {
      const listEl = GH.$('#cust-list');
      if (!list.length) {
        listEl.innerHTML = `<div class="empty-state">
          <div class="empty-icon"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
          <h3>No customers yet</h3><p>Add your first customer to start billing.</p>
          <button class="btn btn-primary" onclick="Customers.openForm()">Add Customer</button>
        </div>`;
        return;
      }
      const rowHtml = (c) => `
        <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/customers/${c.id}')">
          <div class="avatar">${GH.initials(c.name)}</div>
          <div class="li-body">
            <div class="li-title">${GH.escapeHtml(c.name)}</div>
            <div class="li-sub">${GH.escapeHtml(c.phone || 'No phone')}</div>
          </div>
          <div class="li-trail">
            ${balances[c.id] > 0
              ? `<div class="li-amount text-danger">${Fmt.money(balances[c.id])}</div><div class="text-faint" style="font-size:11px;">due</div>`
              : `<span class="badge badge-success">Clear</span>`}
          </div>
        </div>`;
      const vlist = GH.virtualList({ container: listEl, items: list, itemHeight: 74, renderItem: rowHtml });
      currentVirtualUpdate = vlist.update;
    };
    draw(customers);

    GH.$('#cust-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      draw(q ? fuse.search(q).map(r => r.item) : customers);
    }, 200));
  }

  function openForm(existing = null) {
    const body = UI.openSheet(`
      <div class="sheet-title">${existing ? 'Edit Customer' : 'Add Customer'}
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <form id="cust-form">
        <div class="field"><label>Full name</label><input required name="name" value="${existing ? GH.escapeHtml(existing.name) : ''}" placeholder="e.g. Ali Raza" /></div>
        <div class="field"><label>Phone</label><input name="phone" value="${existing ? GH.escapeHtml(existing.phone || '') : ''}" placeholder="03xx-xxxxxxx" inputmode="tel" /></div>
        <div class="field"><label>Address</label><input name="address" value="${existing ? GH.escapeHtml(existing.address || '') : ''}" placeholder="Optional" /></div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional notes">${existing ? GH.escapeHtml(existing.notes || '') : ''}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? 'Save Changes' : 'Add Customer'}</button>
      </form>
    `);
    body.querySelector('#cust-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      if (existing) data.id = existing.id;
      await Repo.saveCustomer(data);
      UI.closeSheet();
      UI.success(existing ? 'Customer updated' : 'Customer added');
      if (Router.current && Router.current.includes('customers/:id')) renderDetail({ id: existing.id });
      else renderList();
    });
  }

  async function renderDetail(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="history.back()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Customer</h1>
        <button class="icon-btn" id="cust-edit-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
      </div>
      <div class="screen" id="cust-detail"><div class="skel skel-card" style="height:120px;"></div><div class="skel skel-card"></div></div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const [customer, sites, bills, quotes, balance] = await Promise.all([
      Repo.getCustomer(id), Repo.listSitesForCustomer(id), Repo.listBills(), Repo.listQuotations(), Repo.customerBalance(id)
    ]);
    if (!customer) { root.innerHTML = `<div class="screen empty-state"><h3>Customer not found</h3></div>`; return; }
    const custBills = bills.filter(b => b.customerId === id);
    const custContracts = quotes.filter(q => q.customerId === id && ['contract', 'completed', 'converted'].includes(q.status));

    GH.$('#cust-edit-btn').onclick = () => openForm(customer);

    GH.$('#cust-detail').innerHTML = `
      <div class="card" style="text-align:center; padding: 24px 16px;">
        <div class="avatar" style="width:64px;height:64px;font-size:22px;margin:0 auto 10px;">${GH.initials(customer.name)}</div>
        <h2 style="font-size:18px;">${GH.escapeHtml(customer.name)}</h2>
        <div class="text-soft" style="margin-top:2px;">${GH.escapeHtml(customer.phone || 'No phone number')}</div>
        ${customer.address ? `<div class="text-faint" style="margin-top:4px; font-size:12.5px;">${GH.escapeHtml(customer.address)}</div>` : ''}
        <div class="divider"></div>
        <div style="display:flex; justify-content:space-around;">
          <div><div class="text-faint" style="font-size:11.5px;">Outstanding</div><div style="font-weight:800; font-size:17px;" class="${balance > 0 ? 'text-danger' : 'text-success'}">${Fmt.money(balance)}</div></div>
          <div><div class="text-faint" style="font-size:11.5px;">Sites</div><div style="font-weight:800; font-size:17px;">${sites.length}</div></div>
          <div><div class="text-faint" style="font-size:11.5px;">Bills</div><div style="font-weight:800; font-size:17px;">${custBills.length}</div></div>
        </div>
        ${customer.notes ? `<div class="divider"></div><div class="text-soft" style="font-size:13px; text-align:left;">${GH.escapeHtml(customer.notes)}</div>` : ''}
      </div>

      <div style="display:flex; gap:10px; margin-top:16px;">
        <button class="btn btn-primary btn-block" onclick="Router.navigate('/billing/new?customerId=${id}')">New Bill</button>
        <button class="btn btn-outline btn-block" onclick="Sites.openForm(null, ${id})">Add Site</button>
      </div>
      <button class="btn btn-brass btn-block" style="margin-top:10px;" onclick="Customers.downloadLedgerPdf(${id})">Download Ledger PDF</button>

      <div class="section-title"><span>Sites</span></div>
      ${sites.length ? sites.map(siteCardHtml).join('') : `<div class="empty-state" style="padding:20px 8px;"><p>No sites added yet.</p></div>`}

      <div class="section-title"><span>Contracts</span></div>
      ${custContracts.length ? custContracts.map(c => `
        <div class="list-item card-tap" onclick="Router.navigate('/quotations/${c.id}')">
          <div class="avatar" style="background:rgba(47,158,99,0.1); color:#2f9e63;">🤝</div>
          <div class="li-body">
            <div class="li-title">Contract #${c.id}</div>
            <div class="li-sub">${Fmt.date(c.date)}</div>
          </div>
          <div class="li-trail"><div class="li-amount">${Fmt.money(c.total)}</div></div>
        </div>`).join('') : `<div class="empty-state" style="padding:20px 8px;"><p>No contracts yet.</p></div>`}

      <div class="section-title"><span>Billing history</span></div>
      ${custBills.length ? custBills.map(billRowHtml).join('') : `<div class="empty-state" style="padding:20px 8px;"><p>No bills yet.</p></div>`}

      <div style="height:8px"></div>
      <button class="btn btn-danger btn-block" onclick="Customers.remove(${id})">Delete Customer</button>
    `;
  }

  function siteCardHtml(s) {
    return `
    <div class="list-item card-tap" onclick="Router.navigate('/sites/${s.id}')">
      <div class="avatar">🏗️</div>
      <div class="li-body">
        <div class="li-title">${GH.escapeHtml(s.address)}</div>
        <div class="li-sub">${GH.escapeHtml(s.workType || '')}${s.areaSqft ? ' · ' + s.areaSqft + ' sq ft' : ''}</div>
      </div>
    </div>`;
  }

  function billRowHtml(b) {
    const statusMap = { paid: 'badge-success', partial: 'badge-warning', credit: 'badge-danger' };
    return `
    <div class="list-item card-tap" onclick="Router.navigate('/bills/${b.id}')">
      <div class="avatar">🧾</div>
      <div class="li-body">
        <div class="li-title">Bill #${b.id}</div>
        <div class="li-sub">${Fmt.date(b.date)}</div>
      </div>
      <div class="li-trail">
        <div class="li-amount">${Fmt.money(b.total)}</div>
        <span class="badge ${statusMap[b.status] || 'badge-neutral'}">${b.status}</span>
      </div>
    </div>`;
  }

  async function remove(id) {
    const ok = await UI.confirm({ title: 'Delete customer?', text: 'This will also remove their registered sites. Bills stay in history.', danger: true, confirmText: 'Delete' });
    if (!ok) return;
    await Repo.deleteCustomer(id);
    UI.success('Customer deleted');
    Router.navigate('/customers');
  }

  async function downloadLedgerPdf(id) {
    UI.loading('Generating Ledger…');
    try {
      const [customer, bills, payments, settings] = await Promise.all([
        Repo.getCustomer(id),
        Repo.listBills(),
        Repo.getPaymentsForCustomer(id),
        Repo.getSettings()
      ]);
      const custBills = bills.filter(b => b.customerId === id);
      
      let events = [];
      for (const b of custBills) {
        events.push({ date: b.date, desc: 'Bill #' + b.id, debit: b.total, credit: 0 });
      }
      for (const p of payments) {
        let desc = 'Payment Received';
        if (p.method) desc += ' (' + p.method + ')';
        events.push({ date: p.date, desc, debit: 0, credit: p.amount });
      }
      events.sort((a, b) => a.date - b.date);

      let running = 0;
      const tableData = events.map(ev => {
        running += ev.debit - ev.credit;
        return [
          Fmt.date(ev.date),
          ev.desc,
          ev.debit > 0 ? Fmt.money(ev.debit) : '',
          ev.credit > 0 ? Fmt.money(ev.credit) : '',
          Fmt.money(running)
        ];
      });

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ format: 'a4' });
      
      doc.setFontSize(22);
      doc.setTextColor(30, 58, 138);
      doc.text(settings.shopName || 'MS StoneLine', 14, 20);
      
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(settings.address || '', 14, 26);
      doc.text('Phone: ' + (settings.phone || ''), 14, 31);
      
      doc.setFontSize(16);
      doc.setTextColor(0);
      doc.text('Customer Account Ledger', 14, 45);
      
      doc.setFontSize(11);
      doc.text('Name: ' + customer.name, 14, 52);
      doc.text('Phone: ' + (customer.phone || 'N/A'), 14, 57);
      doc.text('Date Generated: ' + Fmt.date(Date.now()), 14, 62);
      
      doc.autoTable({
        startY: 70,
        head: [['Date', 'Description', 'Billed (Debit)', 'Paid (Credit)', 'Balance']],
        body: tableData,
        headStyles: { fillColor: [30, 58, 138] },
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: {
          2: { halign: 'right' },
          3: { halign: 'right', textColor: [47, 158, 99] },
          4: { halign: 'right', fontStyle: 'bold' }
        }
      });
      
      const finalY = doc.lastAutoTable.finalY || 70;
      doc.setFontSize(12);
      doc.text('Total Outstanding Balance: ' + Fmt.money(running), 14, finalY + 15);
      
      doc.save('Ledger-' + customer.name.replace(/ /g, '_') + '.pdf');
      UI.closeLoading();
    } catch (e) {
      console.error(e);
      UI.closeLoading();
      UI.error('Could not generate ledger');
    }
  }

  return { renderList, renderDetail, openForm, remove, downloadLedgerPdf };
})();

window.Customers = Customers;
