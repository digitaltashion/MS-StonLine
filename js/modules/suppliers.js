// =========================================================
// MS StoneLine — Suppliers
// =========================================================

const Suppliers = (() => {
  let fuse = null;

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Suppliers</h1>
        <button class="icon-btn" onclick="Suppliers.openForm()">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg>
        </button>
      </div>
      <div class="screen">
        <div class="search-bar" style="margin-bottom:16px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input type="text" id="sup-search" placeholder="Search suppliers…" />
        </div>
        <div id="sup-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    window.onscroll = () => {
      GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
      if (currentVirtualUpdate) currentVirtualUpdate();
    };

    const suppliers = await Repo.listSuppliers();
    fuse = new Fuse(suppliers, { keys: ['name', 'phone'], threshold: 0.34 });
    let currentVirtualUpdate = null;

    const draw = (list) => {
      const listEl = GH.$('#sup-list');
      if (!list.length) {
        listEl.innerHTML = `<div class="empty-state">
          <div class="empty-icon"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="M22 8H2"/><path d="M22 16H2"/></svg></div>
          <h3>No suppliers yet</h3><p>Add your first material supplier here.</p>
          <button class="btn btn-primary" onclick="Suppliers.openForm()">Add Supplier</button>
        </div>`;
        return;
      }
      const rowHtml = (s) => `
        <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/suppliers/${s.id}')">
          <div class="avatar">${GH.initials(s.name)}</div>
          <div class="li-body">
            <div class="li-title">${GH.escapeHtml(s.name)}</div>
            <div class="li-sub">${GH.escapeHtml(s.phone || 'No phone')}</div>
          </div>
          <button class="icon-btn text-danger" style="margin-left:8px;" onclick="event.stopPropagation(); Suppliers.remove(${s.id})"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
        </div>`;
      const vlist = GH.virtualList({ container: listEl, items: list, itemHeight: 74, renderItem: rowHtml });
      currentVirtualUpdate = vlist.update;
    };
    draw(suppliers);

    GH.$('#sup-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      draw(q ? fuse.search(q).map(r => r.item) : suppliers);
    }, 200));
  }

  async function openForm(id = null) {
    let existing = null;
    if (id) existing = await Repo.getSupplier(Number(id));
    
    const body = UI.openSheet(`
      <div class="sheet-title">${existing ? 'Edit Supplier' : 'Add Supplier'}
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <form id="sup-form">
        <div class="field"><label>Supplier name</label><input required name="name" value="${existing ? GH.escapeHtml(existing.name) : ''}" placeholder="e.g. Master Tiles" /></div>
        <div class="field"><label>Phone</label><input name="phone" value="${existing ? GH.escapeHtml(existing.phone || '') : ''}" placeholder="03xx-xxxxxxx" inputmode="tel" /></div>
        <div class="field"><label>Address</label><input name="address" value="${existing ? GH.escapeHtml(existing.address || '') : ''}" placeholder="Optional" /></div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional notes">${existing ? GH.escapeHtml(existing.notes || '') : ''}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">${existing ? 'Save Changes' : 'Add Supplier'}</button>
      </form>
    `);
    body.querySelector('#sup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      if (existing) data.id = existing.id;
      await Repo.saveSupplier(data);
      UI.closeSheet();
      UI.success(existing ? 'Supplier updated' : 'Supplier added');
      renderList();
    });
  }

  async function remove(id) {
    const ok = await UI.confirm({ title: 'Delete supplier?', text: 'Are you sure you want to delete this supplier?', danger: true, confirmText: 'Delete' });
    if (!ok) return;
    await Repo.deleteSupplier(id);
    UI.success('Supplier deleted');
    renderList();
  }

  async function renderDetail(params) {
    const supplier = await Repo.getSupplier(Number(params.id));
    if (!supplier) { Router.navigate('/suppliers'); return; }

    const ledger = await Repo.getSupplierLedger(supplier.id);
    const purchases = await Repo.getSupplierPurchases(supplier.id);
    
    // Calculate balance: purchases increase balance, payments decrease balance.
    let balance = 0;
    ledger.forEach(l => {
      if (l.type === 'purchase') balance += l.amount;
      if (l.type === 'payment') balance -= l.amount;
    });

    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar raised" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/suppliers')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h1>Supplier Profile</h1>
        <button class="icon-btn" onclick="Suppliers.openForm(${supplier.id})">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
        </button>
      </div>

      <div class="screen" style="padding-bottom:100px;">
        <div style="text-align:center; padding:20px 0;">
          <div class="avatar" style="width:64px; height:64px; font-size:24px; margin:0 auto 12px;">${GH.initials(supplier.name)}</div>
          <h2 style="margin:0 0 4px; font-weight:800; font-size:22px;">${GH.escapeHtml(supplier.name)}</h2>
          <div class="text-faint">${GH.escapeHtml(supplier.phone || 'No phone')}</div>
          ${supplier.address ? `<div class="text-faint" style="font-size:13px; margin-top:4px;">${GH.escapeHtml(supplier.address)}</div>` : ''}
        </div>

        <div class="card" style="padding:20px; text-align:center; margin-bottom:20px; background:var(--c-surface-2); border:none; border-radius:16px;">
          <div style="font-size:13px; font-weight:700; color:var(--c-ink-soft); text-transform:uppercase; letter-spacing:0.5px;">Outstanding Balance</div>
          <div style="font-size:32px; font-weight:900; color:${balance > 0 ? 'var(--c-danger)' : 'var(--c-success)'}; margin:8px 0;">
            ${Fmt.money(balance)}
          </div>
          <div style="display:flex; gap:10px; margin-top:16px;">
            <button class="btn btn-primary" style="flex:1;" onclick="Router.navigate('/purchases/new?supplierId=${supplier.id}')">+ New Purchase</button>
            <button class="btn btn-outline" style="flex:1;" onclick="Suppliers.openPaymentForm(${supplier.id}, ${balance})">Pay Supplier</button>
          </div>
        </div>

        <div class="tabs" style="margin-bottom:16px;">
          <div class="tab active" data-target="tab-ledger">Ledger (Khata)</div>
          <div class="tab" data-target="tab-purchases">Purchase Bills</div>
        </div>

        <div id="tab-ledger" class="tab-content active">
          ${!ledger.length ? '<div class="empty-state"><p>No transactions yet.</p></div>' : 
            ledger.slice().reverse().map(l => `
            <div class="list-item" style="margin-bottom:8px; border:1px solid var(--c-line); border-radius:12px; padding:12px;">
              <div class="avatar" style="background:${l.type==='purchase' ? '#fff0f0' : '#f0fdf4'}; color:${l.type==='purchase' ? 'var(--c-danger)' : 'var(--c-success)'}; border:none;">
                ${l.type==='purchase' ? '↓' : '↑'}
              </div>
              <div class="li-body">
                <div class="li-title" style="font-size:14.5px;">${l.type === 'purchase' ? 'Stock Purchased' : 'Payment Made'}</div>
                <div class="li-sub" style="font-size:12px;">${Fmt.date(l.date)} • ${GH.escapeHtml(l.description || '')}</div>
              </div>
              <div style="font-weight:800; font-size:15px; color:${l.type==='purchase' ? 'var(--c-danger)' : 'var(--c-success)'}">
                ${l.type==='purchase' ? '+' : '-'}${Fmt.money(l.amount)}
              </div>
            </div>
          `).join('')}
        </div>

        <div id="tab-purchases" class="tab-content" style="display:none;">
          ${!purchases.length ? '<div class="empty-state"><p>No purchases yet.</p></div>' : 
            purchases.map(p => `
            <div class="list-item" style="margin-bottom:8px; border:1px solid var(--c-line); border-radius:12px; padding:12px;">
              <div class="li-body">
                <div class="li-title" style="font-size:14.5px;">Purchase #${p.id}</div>
                <div class="li-sub" style="font-size:12px;">${Fmt.date(p.date)} • Status: ${p.status}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:800; font-size:15px;">${Fmt.money(p.total)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    root.querySelectorAll('.tab').forEach(t => t.addEventListener('click', (e) => {
      root.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      root.querySelectorAll('.tab-content').forEach(x => x.style.display = 'none');
      e.target.classList.add('active');
      root.querySelector('#' + e.target.dataset.target).style.display = 'block';
    }));
  }

  function openPaymentForm(supplierId, balance) {
    const body = UI.openSheet(`
      <div class="sheet-title">Make Payment<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="sup-payment-form">
        <div class="field"><label>Amount</label><input required name="amount" type="number" step="0.01" value="${balance > 0 ? balance : ''}" placeholder="0.00" /></div>
        <div class="field"><label>Payment Method</label><select name="method"><option value="cash">Cash</option><option value="bank">Bank Transfer</option></select></div>
        <div class="field"><label>Notes</label><input name="notes" placeholder="Optional notes" /></div>
        <button type="submit" class="btn btn-primary btn-block">Confirm Payment</button>
      </form>
    `);
    body.querySelector('#sup-payment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      UI.loading('Saving payment...');
      await Repo.addSupplierPayment(supplierId, GH.toNum(data.amount), data.method, data.notes);
      UI.closeLoading();
      UI.closeSheet();
      UI.success('Payment recorded');
      Router.navigate('/suppliers/' + supplierId);
    });
  }

  return { renderList, renderDetail, openForm, openPaymentForm, remove };
})();

window.Suppliers = Suppliers;
