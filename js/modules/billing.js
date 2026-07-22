// =========================================================
// MS StoneLine — Billing
// =========================================================

const Billing = (() => {
  let cart = [];
  let allProducts = [];
  let fuse = null;
  let selectedCustomer = null;
  let selectedSite = null;
  let scannerInstance = null;
  let taxPct = 0;
  let discountAmt = 0;
  let currentQuoteId = null;

  function resetState() {
    cart = []; selectedCustomer = null; selectedSite = null; discountAmt = 0; currentQuoteId = null;
  }

  async function renderNew(params = {}) {
    resetState();
    const settings = await Repo.getSettings();
    taxPct = settings.taxDefault || 0;

    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>New Bill</h1>
      </div>
      <div class="screen" id="bill-content" style="padding-bottom: 100px;">
        <div id="customer-picker-slot"></div>
        
        <!-- Search and Scan next to each other -->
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
        
        <div class="field" style="margin-top:20px;"><label>Notes</label><textarea id="bill-notes" placeholder="Optional notes for this bill"></textarea></div>
      </div>

      <!-- Floating bottom cart row style, only shown when items exist -->
      <div id="floating-cart-bar" style="position:fixed; bottom:calc(var(--nav-h) + var(--safe-b) + 12px); left:50%; transform:translateX(-50%); width:calc(100% - 32px); max-width:528px; background:var(--c-primary); color:#fff; padding:14px 18px; z-index:52; display:none; justify-content:space-between; align-items:center; border-radius:18px; box-shadow:0 8px 30px rgba(0,0,0,0.2); cursor:pointer; border:1px solid rgba(255,255,255,0.15);" onclick="Billing.openCartDrawer()">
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
        <button class="btn btn-brass btn-sm" style="border-radius:10px; padding:8px 16px; font-weight:800; color:#fff; border:none; box-shadow:none;">View Cart ➜</button>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    allProducts = await Repo.listProducts();
    fuse = new Fuse(allProducts, { keys: ['name', 'barcode'], threshold: 0.3 });

    if (params.quoteId) {
      currentQuoteId = Number(params.quoteId);
      const quote = await Repo.getQuotation(currentQuoteId);
      if (quote) {
        if (quote.customerId) selectedCustomer = await Repo.getCustomer(quote.customerId);
        if (quote.siteId) selectedSite = await Repo.getSite(quote.siteId);
        discountAmt = quote.discount || 0;
        if (quote.tax !== undefined) taxPct = quote.tax;
        const qItems = await Repo.getQuotationItems(quote.id);
        const pct = params.pct ? parseFloat(params.pct) / 100 : 1;
        cart = qItems.map(it => ({
          productId: it.productId || null,
          name: it.name,
          price: it.price,
          qty: Number((it.qty * pct).toFixed(2)),
          discount: it.discount || 0,
          unit: it.unit || 'pc',
          type: it.type || 'material',
          calcDetails: it.calcDetails || null
        }));
      }
    } else if (params.customerId) {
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
          <button class="btn btn-sm btn-ghost" onclick="Billing.clearCustomer()">Change</button>
        </div>`;
    } else {
      slot.innerHTML = `<button class="btn btn-outline btn-block" onclick="Billing.pickCustomer()">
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
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${list.map(p => `
          <div class="list-item card-tap" style="border:1px solid var(--c-line); padding:12px; border-radius:14px; align-items:center;" onclick="Billing.addProductToCart(${p.id})">
            <div class="li-body" style="flex:1;">
              <div class="li-title" style="font-size:14.5px; font-weight:800; line-height:1.2;">${GH.escapeHtml(p.name)}</div>
              <div class="li-sub" style="font-size:11px; text-transform:uppercase; margin-top:4px;">${GH.escapeHtml(p.category || 'General')}</div>
            </div>
            <div style="display:flex; align-items:center; gap:12px; text-align:right;">
              <div style="font-weight:800; color:var(--c-primary); font-size:15px;">${Fmt.money(p.price)}</div>
              <button class="btn btn-sm" style="padding:6px 14px; border-radius:10px; background:var(--c-primary-light); color:var(--c-primary); font-size:12px; font-weight:800; border:none; pointer-events:none;">Add</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function addProductToCart(productId) {
    const p = allProducts.find(pr => pr.id === productId);
    cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1, discount: 0, unit: p.unit, type: p.type || 'material' });
    GH.haptic(6);
    updateFloatingCart();
    UI.toast(`Added ${allProducts.find(pr => pr.id === productId).name} to cart`);
  }

  function openManualAdd() {
    const body = UI.openSheet(`
      <div class="sheet-title">Manual Item<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="manual-form">
        <div class="field"><label>Description</label><input required name="name" placeholder="Labor charges / Custom tile" /></div>
        <div class="field-row">
          <div class="field"><label>Price</label><input required name="price" type="number" step="0.01" placeholder="0.00" /></div>
          <div class="field">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label>Qty</label>
              <button type="button" class="btn btn-sm btn-ghost text-primary" id="calc-trigger-btn" style="font-size:11px; padding:0 4px; margin-bottom:2px;">📐 Area Calc</button>
            </div>
            <input name="qty" id="manual-qty-input" type="number" step="0.01" value="1" min="0.01" />
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Unit</label>
            <select name="unit" id="manual-unit-input">
              <option value="pc">Piece (pc)</option>
              <option value="sqft">SqFt</option>
              <option value="sqm">SqM (Meter)</option>
              <option value="box">Box</option>
              <option value="bag">Bag / Bori</option>
              <option value="rft">Rft (Running Foot)</option>
              <option value="kg">Kg</option>
              <option value="job">Job / Lumpsum</option>
            </select>
          </div>
          <div class="field"><label>Type</label>
            <select name="type">
              <option value="service">Service / Labor</option>
              <option value="material">Material</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add to Bill</button>
      </form>`);

    let pendingCalcDetails = null;
    body.querySelector('#calc-trigger-btn').addEventListener('click', () => {
      CalculatorModal.open((totalSqft, calcDetails) => {
        body.querySelector('#manual-qty-input').value = totalSqft;
        body.querySelector('#manual-unit-input').value = 'sqft';
        if (calcDetails) pendingCalcDetails = calcDetails;
      });
    });

    body.querySelector('#manual-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const d = Object.fromEntries(fd.entries());
      cart.push({ productId: null, name: d.name, price: GH.toNum(d.price), qty: GH.toNum(d.qty, 1), discount: 0, unit: d.unit || 'pc', type: d.type || 'service', calcDetails: pendingCalcDetails });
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
    // Open drawer to manage quantities, pricing, discount, and tax
    const drawer = UI.openSheet(`
      <div class="sheet-title" style="margin-bottom: 16px;">
        <span>Manage Cart</span>
        <button class="icon-btn" onclick="UI.closeSheet()">✕</button>
      </div>
      
      <div id="drawer-lines-container" style="max-height:45vh; overflow-y:auto; margin-bottom:16px; padding-right:4px;">
        <!-- Filled dynamically -->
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
      
      <button class="btn btn-outline btn-block" style="margin-bottom:10px; border-radius:14px; padding:12px;" onclick="Billing.openManualAdd()">+ Add Manual Item</button>
      <button class="btn btn-primary btn-block" id="drawer-checkout-btn" style="padding:14px; font-size:15px; border-radius:14px;">Proceed to Checkout</button>
    `);

    function renderDrawerLines() {
      const container = document.getElementById('drawer-lines-container');
      if (!cart.length) {
        container.innerHTML = `<div class="empty-state" style="padding:20px 0;"><p>Cart is empty</p></div>`;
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
            <!-- Price Input -->
            <div style="display:flex; align-items:center; gap:4px;">
              <span style="font-size:12px; color:var(--c-ink-soft);">Price:</span>
              <input type="number" data-drawer-price-idx="${i}" value="${l.price}" style="width:80px; padding:6px 8px; border-radius:8px; border:1px solid var(--c-line); font-size:13px; font-weight:700;" />
            </div>
            <!-- Quantity Stepper & Calc -->
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="btn btn-sm btn-ghost text-primary" data-drawer-calc="${i}" style="padding:2px 6px; font-size:11px;">📐 Calc</button>
              <div class="qty-stepper" style="border:1.5px solid var(--c-line); border-radius:10px; display:inline-flex; align-items:center;">
                <button data-drawer-dec="${i}" style="border:none; background:transparent; padding:6px 10px; font-weight:800;">−</button>
                <input type="number" step="0.01" data-drawer-qty-idx="${i}" value="${l.qty}" style="width:45px; text-align:center; border:none; background:transparent; font-size:13.5px; font-weight:700;" />
                <button data-drawer-inc="${i}" style="border:none; background:transparent; padding:6px 10px; font-weight:800;">+</button>
              </div>
            </div>
          </div>
        </div>
      `).join('');

      // Setup inner handlers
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
          cart[idx].qty = Math.max(0.01, GH.toNum(e.target.value, 1));
          updateDrawerTotals();
          updateFloatingCart();
        });
      });

      container.querySelectorAll('[data-drawer-calc]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = Number(e.currentTarget.dataset.drawerCalc);
          CalculatorModal.open((totalSqft, calcDetails) => {
            cart[idx].qty = totalSqft;
            cart[idx].unit = 'sqft';
            if (calcDetails) {
              cart[idx].calcDetails = calcDetails;
            }
            renderDrawerLines();
            updateDrawerTotals();
            updateFloatingCart();
          });
        });
      });
    }

    function updateDrawerTotals() {
      const { total } = totals();
      document.getElementById('drawer-grand-total').textContent = Fmt.money(total);
    }

    // Attach listener for buttons inside container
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

    // Discount and Tax event listeners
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

    // Initialize drawer details
    renderDrawerLines();
    updateDrawerTotals();

    // Checkout click handler
    document.getElementById('drawer-checkout-btn').addEventListener('click', () => {
      UI.closeSheet();
      setTimeout(openCheckoutSheet, 300);
    });
  }

  function openCheckoutSheet() {
    if (!cart.length) { UI.error('Add at least one item'); return; }
    const { subtotal, taxAmt, total } = totals();
    const body = UI.openSheet(`
      <div class="sheet-title">Checkout<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div style="text-align:center; margin-bottom:14px;">
        <div class="text-faint" style="font-size:12px;">Total Payable</div>
        <div style="font-size:28px; font-weight:800;">${Fmt.money(total)}</div>
      </div>
      <div class="chip-row" id="pay-mode-chips">
        <div class="chip active" data-mode="full">Full Payment</div>
        <div class="chip" data-mode="partial">Partial Payment</div>
        <div class="chip" data-mode="credit">Credit (Pay Later)</div>
      </div>
      <div id="pay-amount-wrap" class="field" style="display:none;">
        <label>Amount received now</label><input type="number" id="paid-now" placeholder="0.00" />
      </div>
      <div class="field">
        <label>Payment method</label>
        <select id="pay-method"><option value="cash">Cash</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="mobile_wallet">Mobile Wallet</option></select>
      </div>
      <button class="btn btn-primary btn-block" id="confirm-checkout">Confirm &amp; Save Bill</button>
    `);
    let mode = 'full';
    body.querySelector('#pay-mode-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', body.querySelector('#pay-mode-chips')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active'); mode = chip.dataset.mode;
      body.querySelector('#pay-amount-wrap').style.display = mode === 'partial' ? 'block' : 'none';
    });
    body.querySelector('#confirm-checkout').addEventListener('click', async () => {
      let paid = 0;
      if (mode === 'full') paid = total;
      else if (mode === 'partial') paid = GH.toNum(body.querySelector('#paid-now').value, 0);
      else paid = 0;
      const method = body.querySelector('#pay-method').value;
      await saveBill({ subtotal, taxAmt, total, paid, method });
    });
  }

  async function saveBill({ subtotal, taxAmt, total, paid, method }) {
    UI.loading('Saving bill…');
    const balance = Math.max(0, total - paid);
    const status = balance <= 0 ? 'paid' : (paid > 0 ? 'partial' : 'credit');
    const bill = {
      customerId: selectedCustomer ? selectedCustomer.id : null,
      siteId: selectedSite ? selectedSite.id : null,
      quoteId: currentQuoteId,
      date: Date.now(),
      subtotal, discount: discountAmt, tax: taxAmt, total,
      paid, balance, status, paymentMethod: method, paidNow: paid,
      notes: GH.$('#bill-notes') ? GH.$('#bill-notes').value : ''
    };
    const items = cart.map(l => ({ productId: l.productId, name: l.name, price: l.price, qty: l.qty, unit: l.unit, type: l.type || 'material', discount: l.discount || 0, calcDetails: l.calcDetails || null }));
    const billId = await Repo.createBill(bill, items);
    
    if (currentQuoteId) {
      const q = await Repo.getQuotation(currentQuoteId);
      if (q) {
        const newBilled = (q.billedAmount || 0) + total;
        await db.quotations.update(currentQuoteId, { billedAmount: newBilled });
      }
    }
    UI.closeLoading();
    UI.closeSheet();
    UI.success('Bill saved');
    Router.navigate('/bills/' + billId);
  }

  // ---- Scanner ------------------------------------------------------------
  function openScanner() {
    const body = UI.openSheet(`
      <div class="sheet-title">Scan Barcode / QR<button class="icon-btn" onclick="Billing.closeScanner()">✕</button></div>
      <div class="scanner-frame" style="border-radius:16px; overflow:hidden; background:#000;">
        <div id="reader" style="width:100%;"></div>
        <div class="scanner-line"></div>
      </div>
      <p class="text-faint" style="text-align:center; margin-top:10px; font-size:12.5px;">Point the camera at a product barcode or QR code.</p>
      <button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Billing.openManualAdd(); Billing.closeScanner();">Enter Code Manually</button>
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
    renderNew, pickCustomer, clearCustomer, openManualAdd, openCheckoutSheet,
    openScanner, closeScanner, addProductToCart, openCartDrawer
  };
})();

window.Billing = Billing;
window.Billing = Billing;
