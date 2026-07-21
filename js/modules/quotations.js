// =========================================================
// MS StoneLine — Quotations
// =========================================================

const Quotations = (() => {
  let cart = [];
  let allProducts = [];
  let fuse = null;
  let selectedCustomer = null;
  let selectedSite = null;
  let scannerInstance = null;
  let taxPct = 0;
  let discountAmt = 0;

  function resetState() {
    cart = []; selectedCustomer = null; selectedSite = null; discountAmt = 0;
  }

  async function renderNew(params = {}) {
    resetState();
    const settings = await Repo.getSettings();
    taxPct = settings.taxDefault || 0;

    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="history.back()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>New Quotation</h1>
      </div>
      <div class="screen" id="quote-content" style="padding-bottom: 100px;">
        <div id="customer-picker-slot"></div>
        
        <div style="display:flex; gap:10px; margin:14px 0;">
          <div class="search-bar" style="flex:1; margin:0;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="text" id="prod-search" placeholder="Search product or scan…" />
          </div>
          <button class="btn btn-outline" id="scan-btn" style="padding:12px; border-radius:12px; height:46px; width:46px; flex-shrink:0; display:inline-flex; align-items:center; justify-content:center;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>
          </button>
        </div>

        <div class="section-title"><span>Products</span></div>
        <div id="products-list-container"></div>
        
        <div class="field" style="margin-top:20px;"><label>Notes</label><textarea id="quote-notes" placeholder="Optional notes for this quotation"></textarea></div>
      </div>

      <div id="floating-cart-bar" style="position:fixed; bottom:calc(var(--nav-h) + var(--safe-b) + 12px); left:50%; transform:translateX(-50%); width:calc(100% - 32px); max-width:528px; background:var(--c-primary); color:#fff; padding:14px 18px; z-index:52; display:none; justify-content:space-between; align-items:center; border-radius:18px; box-shadow:0 8px 30px rgba(0,0,0,0.2); cursor:pointer; border:1px solid rgba(255,255,255,0.15);" onclick="Quotations.openCartDrawer()">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="font-size:24px; position:relative; display:inline-flex;">
            🛒
            <span id="cart-badge-count" style="position:absolute; top:-6px; right:-8px; background:var(--c-brass); color:#fff; font-size:10px; font-weight:800; padding:2px 6px; border-radius:99px; border:1.5px solid var(--c-primary); line-height:1.2;">0</span>
          </div>
          <div>
            <div style="font-weight:800; font-size:15px;" id="cart-summary-total">Total: $0.00</div>
            <div style="font-size:11px; color:rgba(255,255,255,0.75);">Tap to view items & edit details</div>
          </div>
        </div>
        <button class="btn btn-brass btn-sm" style="border-radius:10px; padding:8px 16px; font-weight:800; color:#fff; border:none; box-shadow:none;">View Quote ➜</button>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    allProducts = await Repo.listProducts();
    fuse = new Fuse(allProducts, { keys: ['name', 'barcode'], threshold: 0.3 });

    if (params.customerId) {
      selectedCustomer = await Repo.getCustomer(Number(params.customerId));
      if (params.siteId) selectedSite = await Repo.getSite(Number(params.siteId));
    }
    renderCustomerSlot();
    renderProductsList();
    updateFloatingCart();

    GH.$('#prod-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      renderProductsList(q);
    }, 120));

    GH.$('#scan-btn').addEventListener('click', openScanner);
  }

  function renderCustomerSlot() {
    const slot = GH.$('#customer-picker-slot');
    if (selectedCustomer) {
      slot.innerHTML = `
        <div class="list-item">
          <div class="avatar">${GH.initials(selectedCustomer.name)}</div>
          <div class="li-body"><div class="li-title">${GH.escapeHtml(selectedCustomer.name)}</div>
          <div class="li-sub">${selectedSite ? GH.escapeHtml(selectedSite.address) : 'Walk-in / no site selected'}</div></div>
          <button class="btn btn-sm btn-ghost" onclick="Quotations.clearCustomer()">Change</button>
        </div>`;
    } else {
      slot.innerHTML = `<button class="btn btn-outline btn-block" onclick="Quotations.pickCustomer()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        Select Customer (optional)</button>`;
    }
  }

  function clearCustomer() { selectedCustomer = null; selectedSite = null; renderCustomerSlot(); }

  async function pickCustomer() {
    const customers = await Repo.listCustomers();
    const body = UI.openSheet(`
      <div class="sheet-title">Select Customer
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="search-bar" style="margin-bottom:12px;"><input type="text" id="pick-cust-search" placeholder="Search…" /></div>
      <div id="pick-cust-list" style="max-height:50vh; overflow-y:auto;">
        ${customers.map(c => `<div class="list-item card-tap" data-id="${c.id}"><div class="avatar">${GH.initials(c.name)}</div><div class="li-body"><div class="li-title">${GH.escapeHtml(c.name)}</div><div class="li-sub">${GH.escapeHtml(c.phone || '')}</div></div></div>`).join('') || '<div class="empty-state"><p>No customers yet.</p></div>'}
      </div>
      <button class="btn btn-ghost btn-block" onclick="UI.closeSheet(); Customers.openForm();">+ Add New Customer</button>
    `);
    body.querySelector('#pick-cust-list').addEventListener('click', async (e) => {
      const item = e.target.closest('[data-id]'); if (!item) return;
      selectedCustomer = await Repo.getCustomer(Number(item.dataset.id));
      const sites = await Repo.listSitesForCustomer(selectedCustomer.id);
      UI.closeSheet();
      if (sites.length === 1) { selectedSite = sites[0]; renderCustomerSlot(); }
      else if (sites.length > 1) pickSite(sites);
      else renderCustomerSlot();
    });
  }

  function pickSite(sites) {
    const body = UI.openSheet(`
      <div class="sheet-title">Select Site<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      ${sites.map(s => `<div class="list-item card-tap" data-id="${s.id}"><div class="avatar">🏗️</div><div class="li-body"><div class="li-title">${GH.escapeHtml(s.address)}</div><div class="li-sub">${GH.escapeHtml(s.workType || '')}</div></div></div>`).join('')}
      <button class="btn btn-ghost btn-block" onclick="UI.closeSheet()">Skip</button>
    `);
    body.addEventListener('click', (e) => {
      const item = e.target.closest('[data-id]'); if (!item) return;
      selectedSite = sites.find(s => s.id === Number(item.dataset.id));
      UI.closeSheet(); renderCustomerSlot();
    });
  }

  function renderProductsList(query = '') {
    const list = query ? fuse.search(query).map(r => r.item) : allProducts;
    const container = GH.$('#products-list-container');
    if (!container) return;
    if (!list.length) {
      container.innerHTML = `<div class="empty-state" style="padding: 30px 10px;"><p>No products match your search.</p></div>`;
      return;
    }
    container.innerHTML = `
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
        ${list.map(p => `
          <div class="card card-tap product-card" style="padding:14px; border-radius:16px; text-align:left; display:flex; flex-direction:column; justify-content:space-between; border:1px solid var(--c-line);" onclick="Quotations.addProductToCart(${p.id})">
            <div>
              <div style="font-size:14px; font-weight:800; color:var(--c-ink); margin-bottom:2px; line-height:1.3; overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; height:36px;">${GH.escapeHtml(p.name)}</div>
              <div style="font-size:10.5px; color:var(--c-ink-soft); text-transform:uppercase; font-weight:700; letter-spacing:0.04em;">${GH.escapeHtml(p.category || 'General')}</div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px;">
              <span style="font-weight:800; font-size:14.5px; color:var(--c-primary);">${Fmt.money(p.price)}</span>
              <button class="btn btn-sm" style="padding:4px 10px; border-radius:8px; background:var(--c-primary-light); color:var(--c-primary); font-size:12px; font-weight:800; border:none; pointer-events:none;">+ Add</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function addProductToCart(productId) {
    const existing = cart.find(l => l.productId === productId);
    if (existing) {
      existing.qty += 1;
    } else {
      const p = allProducts.find(pr => pr.id === productId);
      cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1, discount: 0 });
    }
    GH.haptic(6);
    updateFloatingCart();
    UI.toast(`Added ${allProducts.find(pr => pr.id === productId).name} to quote`);
  }

  function openManualAdd() {
    const body = UI.openSheet(`
      <div class="sheet-title">Manual Item<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="manual-form">
        <div class="field"><label>Description</label><input required name="name" placeholder="Labor charges" /></div>
        <div class="field-row">
          <div class="field"><label>Price</label><input required name="price" type="number" step="0.01" placeholder="0.00" /></div>
          <div class="field"><label>Qty</label><input name="qty" type="number" value="1" min="1" /></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add to Quote</button>
      </form>`);
    body.querySelector('#manual-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const d = Object.fromEntries(fd.entries());
      cart.push({ productId: null, name: d.name, price: GH.toNum(d.price), qty: GH.toNum(d.qty, 1), discount: 0 });
      UI.closeSheet();
      updateFloatingCart();
      UI.toast(`Added manual item: ${d.name}`);
    });
  }

  function totals() {
    const subtotal = cart.reduce((s, l) => s + l.price * l.qty, 0);
    const afterDiscount = Math.max(0, subtotal - discountAmt);
    const taxAmt = afterDiscount * (taxPct / 100);
    const total = afterDiscount + taxAmt;
    return { subtotal, taxAmt, total };
  }

  function updateFloatingCart() {
    const bar = GH.$('#floating-cart-bar');
    if (!bar) return;
    if (cart.length === 0) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    const badge = GH.$('#cart-badge-count');
    const totalEl = GH.$('#cart-summary-total');
    
    badge.textContent = cart.reduce((s, l) => s + l.qty, 0);
    const { total } = totals();
    totalEl.textContent = `Total: ${Fmt.money(total)}`;
  }

  function openCartDrawer() {
    const drawer = UI.openSheet(`
      <div class="sheet-title" style="margin-bottom: 16px;">
        <span>Manage Quotation</span>
        <button class="icon-btn" onclick="UI.closeSheet()">✕</button>
      </div>
      
      <div id="drawer-lines-container" style="max-height:45vh; overflow-y:auto; margin-bottom:16px; padding-right:4px;">
      </div>
      
      <div class="divider" style="margin:16px 0;"></div>
      
      <div class="card" style="padding:16px; background:var(--c-surface-2); border:none; border-radius:16px; margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:13.5px; font-weight:700; color:var(--c-ink-soft);">Global Discount</span>
          <input type="number" id="drawer-discount-input" value="${discountAmt || ''}" placeholder="0" style="width:90px; text-align:right; border:1.5px solid var(--c-line); border-radius:10px; padding:6px 10px; font-size:14px; background:#fff;" />
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:13.5px; font-weight:700; color:var(--c-ink-soft);">Tax %</span>
          <input type="number" id="drawer-tax-input" value="${taxPct || ''}" placeholder="0" style="width:90px; text-align:right; border:1.5px solid var(--c-line); border-radius:10px; padding:6px 10px; font-size:14px; background:#fff;" />
        </div>
        <div class="divider" style="margin:10px 0;"></div>
        <div style="display:flex; justify-content:space-between; font-weight:800; font-size:18px; color:var(--c-ink);">
          <span>Grand Total</span>
          <span id="drawer-grand-total">$0.00</span>
        </div>
      </div>
      
      <button class="btn btn-outline btn-block" style="margin-bottom:10px; border-radius:14px; padding:12px;" onclick="Quotations.openManualAdd()">+ Add Manual Item</button>
      <button class="btn btn-primary btn-block" id="drawer-checkout-btn" style="padding:14px; font-size:15px; border-radius:14px;">Save Quotation</button>
    `);

    function renderDrawerLines() {
      const container = document.getElementById('drawer-lines-container');
      if (!cart.length) {
        container.innerHTML = `<div class="empty-state" style="padding:20px 0;"><p>Quote is empty</p></div>`;
        document.getElementById('drawer-checkout-btn').disabled = true;
        return;
      }
      document.getElementById('drawer-checkout-btn').disabled = false;
      container.innerHTML = cart.map((l, i) => `
        <div class="cart-line" style="display:flex; flex-direction:column; gap:10px; padding:12px; border-radius:14px; border:1px solid var(--c-line); background:var(--c-surface); margin-bottom:10px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="flex:1; min-width:0; padding-right:24px;">
              <div style="font-weight:800; font-size:14.5px; color:var(--c-ink);">${GH.escapeHtml(l.name)}</div>
            </div>
            <button class="icon-btn" data-drawer-remove="${i}" style="width:28px; height:28px; color:var(--c-danger); position:absolute; top:8px; right:8px;">✕</button>
          </div>
          
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="display:flex; align-items:center; gap:4px;">
              <span style="font-size:12px; color:var(--c-ink-soft);">Price:</span>
              <input type="number" data-drawer-price-idx="${i}" value="${l.price}" style="width:80px; padding:6px 8px; border-radius:8px; border:1px solid var(--c-line); font-size:13px; font-weight:700;" />
            </div>
            <div class="qty-stepper" style="border:1.5px solid var(--c-line); border-radius:10px; display:inline-flex; align-items:center;">
              <button data-drawer-dec="${i}" style="border:none; background:transparent; padding:6px 12px; font-weight:800;">−</button>
              <input type="number" data-drawer-qty-idx="${i}" value="${l.qty}" style="width:34px; text-align:center; border:none; background:transparent; font-size:13.5px; font-weight:700;" />
              <button data-drawer-inc="${i}" style="border:none; background:transparent; padding:6px 12px; font-weight:800;">+</button>
            </div>
          </div>
        </div>
      `).join('');

      container.querySelectorAll('input[data-drawer-price-idx]').forEach(input => {
        input.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.drawerPriceIdx);
          cart[idx].price = GH.toNum(e.target.value, 0);
          updateDrawerTotals();
          updateFloatingCart();
        });
      });
      container.querySelectorAll('input[data-drawer-qty-idx]').forEach(input => {
        input.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.drawerQtyIdx);
          cart[idx].qty = Math.max(1, GH.toNum(e.target.value, 1));
          updateDrawerTotals();
          updateFloatingCart();
        });
      });
    }

    function updateDrawerTotals() {
      const { total } = totals();
      document.getElementById('drawer-grand-total').textContent = Fmt.money(total);
    }

    document.getElementById('drawer-lines-container').addEventListener('click', (e) => {
      const inc = e.target.closest('[data-drawer-inc]');
      const dec = e.target.closest('[data-drawer-dec]');
      const rem = e.target.closest('[data-drawer-remove]');
      
      if (inc) {
        const idx = Number(inc.dataset.drawerInc);
        cart[idx].qty += 1;
        renderDrawerLines();
        updateDrawerTotals();
        updateFloatingCart();
      }
      if (dec) {
        const idx = Number(dec.dataset.drawerDec);
        cart[idx].qty = Math.max(1, cart[idx].qty - 1);
        renderDrawerLines();
        updateDrawerTotals();
        updateFloatingCart();
      }
      if (rem) {
        const idx = Number(rem.dataset.drawerRemove);
        cart.splice(idx, 1);
        renderDrawerLines();
        updateDrawerTotals();
        updateFloatingCart();
        if (cart.length === 0) {
          UI.closeSheet();
        }
      }
    });

    const discountInput = document.getElementById('drawer-discount-input');
    const taxInput = document.getElementById('drawer-tax-input');

    discountInput.addEventListener('input', (e) => {
      discountAmt = GH.toNum(e.target.value, 0);
      updateDrawerTotals();
      updateFloatingCart();
    });
    taxInput.addEventListener('input', (e) => {
      taxPct = GH.toNum(e.target.value, 0);
      updateDrawerTotals();
      updateFloatingCart();
    });

    renderDrawerLines();
    updateDrawerTotals();

    document.getElementById('drawer-checkout-btn').addEventListener('click', () => {
      UI.closeSheet();
      setTimeout(openSaveSheet, 300);
    });
  }

  function openSaveSheet() {
    if (!cart.length) { UI.error('Add at least one item'); return; }
    const { subtotal, taxAmt, total } = totals();
    const body = UI.openSheet(`
      <div class="sheet-title">Save Quotation<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div style="text-align:center; margin-bottom:14px;">
        <div class="text-faint" style="font-size:12px;">Estimated Total</div>
        <div style="font-size:28px; font-weight:800;">${Fmt.money(total)}</div>
      </div>
      <button class="btn btn-primary btn-block" id="confirm-save">Confirm &amp; Save Quotation</button>
    `);
    
    body.querySelector('#confirm-save').addEventListener('click', async () => {
      await saveQuotation({ subtotal, taxAmt, total });
    });
  }

  async function saveQuotation({ subtotal, taxAmt, total }) {
    UI.loading('Saving quotation…');
    const quote = {
      customerId: selectedCustomer ? selectedCustomer.id : null,
      siteId: selectedSite ? selectedSite.id : null,
      date: Date.now(),
      subtotal, discount: discountAmt, tax: taxAmt, total,
      status: 'pending',
      notes: GH.$('#quote-notes') ? GH.$('#quote-notes').value : ''
    };
    const items = cart.map(l => ({ productId: l.productId, name: l.name, price: l.price, qty: l.qty, discount: l.discount || 0 }));
    const quoteId = await Repo.createQuotation(quote, items);
    UI.closeLoading();
    UI.closeSheet();
    UI.success('Quotation saved');
    // TODO: implement quotation detail view
    Router.navigate('/dashboard'); 
  }

  function openScanner() {
    const body = UI.openSheet(`
      <div class="sheet-title">Scan Barcode / QR<button class="icon-btn" onclick="Quotations.closeScanner()">✕</button></div>
      <div class="scanner-frame" style="border-radius:16px; overflow:hidden; background:#000;">
        <div id="reader" style="width:100%;"></div>
        <div class="scanner-line"></div>
      </div>
      <p class="text-faint" style="text-align:center; margin-top:10px; font-size:12.5px;">Point the camera at a product barcode or QR code.</p>
      <button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Quotations.openManualAdd(); Quotations.closeScanner();">Enter Code Manually</button>
    `);
    scannerInstance = new Html5Qrcode('reader');
    scannerInstance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 230, height: 150 } },
      async (decodedText) => {
        const product = await Repo.findProductByCode(decodedText);
        if (product) {
          addProductToCart(product.id);
          closeScanner();
        } else {
          UI.error('No product matches this code');
        }
      },
      () => {}
    ).catch(() => {
      body.querySelector('#reader').innerHTML = `<div style="padding:30px; text-align:center; color:#fff; font-size:13px;">Camera unavailable. Please allow camera access or enter the code manually.</div>`;
    });
  }
  function closeScanner() {
    if (scannerInstance) {
      scannerInstance.stop().then(() => scannerInstance.clear()).catch(() => {});
      scannerInstance = null;
    }
    UI.closeSheet();
  }

  return {
    renderNew, pickCustomer, clearCustomer, openManualAdd, openSaveSheet,
    openScanner, closeScanner, addProductToCart, openCartDrawer
  };
})();

window.Quotations = Quotations;
