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
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${list.map(p => `
          <div class="list-item card-tap" style="border:1px solid var(--c-line); padding:12px; border-radius:14px; align-items:center;" onclick="Quotations.addProductToCart(${p.id})">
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
    UI.toast(`Added ${allProducts.find(pr => pr.id === productId).name} to quote`);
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
        <button type="submit" class="btn btn-primary btn-block">Add to Quote</button>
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
    const items = cart.map(l => ({ productId: l.productId, name: l.name, price: l.price, qty: l.qty, unit: l.unit, type: l.type || 'material', discount: l.discount || 0, calcDetails: l.calcDetails || null }));
    const quoteId = await Repo.createQuotation(quote, items);
    UI.closeLoading();
    UI.closeSheet();
    UI.success('Quotation saved');
    Router.navigate('/quotations/' + quoteId); 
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

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Quotations</h1>
        <button class="icon-btn" onclick="Router.navigate('/quotations/new')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
      <div class="screen">
        <div id="quotes-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const allQuotes = await Repo.listQuotations();
    const quotes = allQuotes.filter(q => q.status === 'pending');
    const listEl = GH.$('#quotes-list');
    
    if (quotes.length === 0) {
      listEl.innerHTML = `<div class="empty-state">
        <div class="empty-icon" style="font-size:32px;">📝</div>
        <h3>No quotations yet</h3>
        <p>Create your first estimate</p>
        <button class="btn btn-primary" onclick="Router.navigate('/quotations/new')">New Quotation</button>
      </div>`;
      return;
    }

    const customers = await Repo.listCustomers();
    const custMap = {}; customers.forEach(c => custMap[c.id] = c.name);

    listEl.innerHTML = quotes.map(q => `
      <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/quotations/${q.id}')">
        <div class="avatar" style="background:var(--c-primary-light); color:var(--c-primary);">📝</div>
        <div class="li-body">
          <div class="li-title">${q.customerId ? GH.escapeHtml(custMap[q.customerId] || 'Unknown') : 'Walk-in Customer'}</div>
          <div class="li-sub">Quote #${q.id} • ${Fmt.date(q.date)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800; font-size:14.5px;">${Fmt.money(q.total)}</div>
        </div>
      </div>
    `).join('');
  }

  async function renderDetail(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    const [quote, items, settings] = await Promise.all([Repo.getQuotation(id), Repo.getQuotationItems(id), Repo.getSettings()]);
    if (!quote) { root.innerHTML = `<div class="screen empty-state"><h3>Not found</h3></div>`; return; }
    
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('${quote.status === 'pending' ? '/quotations' : '/contracts'}')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1 id="quote-top-title">Quotation Details</h1>
        <button class="icon-btn" id="share-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg></button>
      </div>
      <div class="screen" id="quote-view"><div class="skel skel-card" style="height:300px;"></div></div>
    `;

    const customer = quote.customerId ? await Repo.getCustomer(quote.customerId) : null;
    const site = quote.siteId ? await Repo.getSite(quote.siteId) : null;
    const isContract = ['contract', 'completed', 'converted'].includes(quote.status);

    function getCalcHtml(it) {
      if (!it.calcDetails) return '';
      const c = it.calcDetails;
      let html = '<div style="margin-top:4px; padding:8px 12px; background:#f1f5f9; border:1px solid #e2e8f0; border-radius:6px; font-size:11.5px; color:#1e293b; line-height:1.5;">';
      
      if (c.areas && c.areas.length) {
        html += '<div>Areas</div>';
        html += c.areas.map(a => `<div style="padding-left:36px;">${GH.escapeHtml(a.label||'Area')} = ${a.l}h * ${a.w} w = ${GH.toNum((GH.toNum(a.l)*GH.toNum(a.w)).toFixed(2))} sq ft</div>`).join('');
      }
      if (c.deducts && c.deducts.length) {
        html += '<div>Deduction</div>';
        html += c.deducts.map(d => `<div style="padding-left:36px;">${GH.escapeHtml(d.label||'Door/Cut')} = ${d.l}h * ${d.w} w = ${GH.toNum((GH.toNum(d.l)*GH.toNum(d.w)).toFixed(2))} sq ft</div>`).join('');
      }
      if (c.waste) {
        html += `<div style="padding-left:36px;">Wastage = +${c.waste}%</div>`;
      }
      html += `<div style="padding-left:36px;">Total Sq Ft = ${it.qty}</div>`;
      html += '</div>';
      return html;
    }

    const thermalHtml = `
      <div id="receipt-node" style="position:absolute; left:-9999px; padding:24px; color:#1a1a1a; background:#fff; font-family:var(--f-mono); width:302px;">
        <div style="text-align:center; margin-bottom:16px;">
          <div style="font-weight:900; font-size:18px; text-transform:uppercase; letter-spacing:0.05em; color:#000; margin-bottom:4px;">${GH.escapeHtml(settings.shopName || 'MS StoneLine')}</div>
          ${settings.address ? `<div style="font-size:11.5px; color:#555;">${GH.escapeHtml(settings.address)}</div>` : ''}
          ${settings.phone ? `<div style="font-size:11.5px; color:#555; margin-top:2px;">Tel: ${GH.escapeHtml(settings.phone)}</div>` : ''}
          ${settings.website ? `<div style="font-size:11.5px; color:#555; margin-top:2px;">Web: ${GH.escapeHtml(settings.website)}</div>` : ''}
          <div style="font-size:14px; font-weight:700; margin-top:8px;">${isContract ? 'CONTRACT AGREEMENT' : 'ESTIMATE / QUOTATION'}</div>
        </div>
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        <table style="width:100%; font-size:11.5px; border-collapse:collapse; color:#333; margin-bottom:12px;">
          <tr><td style="padding:2px 0; color:#777;">Quote No:</td><td style="padding:2px 0; text-align:right; font-weight:700; color:#000;">#${quote.id}</td></tr>
          <tr><td style="padding:2px 0; color:#777;">Date:</td><td style="padding:2px 0; text-align:right; color:#000;">${Fmt.dateTime(quote.date)}</td></tr>
          ${customer ? `<tr><td style="padding:2px 0; color:#777;">Customer:</td><td style="padding:2px 0; text-align:right; font-weight:700; color:#000;">${GH.escapeHtml(customer.name)}</td></tr>` : ''}
          ${site ? `<tr><td style="padding:2px 0; color:#777;">Site:</td><td style="padding:2px 0; text-align:right; color:#000;">${GH.escapeHtml(site.address)}</td></tr>` : ''}
        </table>
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        <table style="width:100%; font-size:12px; border-collapse:collapse; margin-bottom:12px;">
          <thead><tr style="border-bottom:1px solid #000; font-weight:700;"><th style="text-align:left; padding-bottom:6px;">Item & Qty</th><th style="text-align:right; padding-bottom:6px;">Amount</th></tr></thead>
          <tbody>
            ${items.map(it => `
              <tr style="border-bottom:1px solid #f5f5f5;">
                <td style="padding:8px 0; line-height:1.4;">
                  <div style="font-weight:700; color:#000;">${GH.escapeHtml(it.name)}</div>
                  <div style="font-size:11px; color:#666;">${it.qty} <span style="font-size:9px;">${GH.escapeHtml(it.unit || 'pc')}</span> x ${Fmt.money(it.price)} <span style="font-size:9px;">/${GH.escapeHtml(it.unit || 'pc')}</span></div>
                </td>
                <td style="text-align:right; padding:8px 0; font-weight:700; vertical-align:middle; color:#000;">${Fmt.money(it.price * it.qty)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        <table style="width:100%; font-size:12px; border-collapse:collapse; margin-left:auto; max-width:240px; margin-bottom:12px;">
          <tr><td style="padding:4px 0; color:#555;">Subtotal:</td><td style="padding:4px 0; text-align:right; font-weight:700; color:#000;">${Fmt.money(quote.subtotal)}</td></tr>
          ${quote.discount ? `<tr><td style="padding:4px 0; color:#d9534f; font-weight:700;">Discount:</td><td style="padding:4px 0; text-align:right; color:#d9534f; font-weight:700;">-${Fmt.money(quote.discount)}</td></tr>` : ''}
          ${quote.tax ? `<tr><td style="padding:4px 0; color:#555;">Tax:</td><td style="padding:4px 0; text-align:right; color:#000;">${Fmt.money(quote.tax)}</td></tr>` : ''}
          <tr style="border-top:1px solid #ccc;"><td style="padding:8px 0 4px; font-weight:900; font-size:14px; color:#000;">Est Total:</td><td style="padding:8px 0 4px; text-align:right; font-weight:900; font-size:14px; color:#000;">${Fmt.money(quote.total)}</td></tr>
        </table>
        <div style="text-align:center; font-size:10px; color:#888; margin-top:8px; border-top:1px dashed #eee; padding-top:6px;">Software Developed By: D POS Technologies - 03286575000</div>
      </div>
    `;

    const a4Html = `
      <div id="a4-wrapper" class="screen-only" style="margin:0 auto 20px auto; overflow:hidden; position:relative;">
        <div id="a4-preview-node" style="width:800px; padding:40px; background:#fff; font-family:'Inter', sans-serif; color:#333; position:absolute; top:0; left:0; min-height:1131px; transform-origin:top left; box-shadow:0 10px 25px rgba(0,0,0,0.1); border-radius:8px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #1E3A8A; padding-bottom:20px; margin-bottom:30px;">
            <div>
              <h1 style="color:#1E3A8A; margin:0; font-size:36px; font-weight:900; letter-spacing:1px;">${GH.escapeHtml(settings.shopName || 'MS StoneLine')}</h1>
              <p style="margin:5px 0 0; color:#555; font-size:14px;">${GH.escapeHtml(settings.address)}</p>
              <p style="margin:2px 0 0; color:#555; font-size:14px;">Phone: ${GH.escapeHtml(settings.phone)}</p>
              ${settings.website ? `<p style="margin:2px 0 0; color:#555; font-size:14px;">Website: ${GH.escapeHtml(settings.website)}</p>` : ''}
            </div>
            <div style="text-align:right;">
              <h2 style="margin:0; color:#D4AF37; font-size:28px; text-transform:uppercase;">${isContract ? 'Contract Agreement' : 'Quotation'}</h2>
              <p style="margin:5px 0 0; font-size:14px;"><strong>${isContract ? 'Contract' : 'Quote'} #:</strong> ${quote.id}</p>
              <p style="margin:2px 0 0; font-size:14px;"><strong>Date:</strong> ${Fmt.dateTime(quote.date)}</p>
            </div>
          </div>
          
          <div style="display:flex; justify-content:space-between; margin-bottom:40px;">
            <div style="width:45%; background:#F8FAFC; padding:15px; border-radius:8px; border:1px solid #E2E8F0;">
              <h3 style="margin:0 0 10px; font-size:16px; color:#1E3A8A;">Prepared For:</h3>
              ${customer ? `
                <p style="margin:0 0 5px; font-weight:bold; font-size:15px;">${GH.escapeHtml(customer.name)}</p>
                ${customer.phone ? `<p style="margin:0 0 5px; font-size:14px;">${GH.escapeHtml(customer.phone)}</p>` : ''}
                ${customer.address ? `<p style="margin:0; font-size:14px;">${GH.escapeHtml(customer.address)}</p>` : ''}
              ` : '<p style="margin:0; font-style:italic;">Walk-in Customer</p>'}
            </div>
            ${site ? `
            <div style="width:45%; background:#F8FAFC; padding:15px; border-radius:8px; border:1px solid #E2E8F0;">
              <h3 style="margin:0 0 10px; font-size:16px; color:#1E3A8A;">Project Site:</h3>
              <p style="margin:0 0 5px; font-weight:bold; font-size:15px;">${GH.escapeHtml(site.address)}</p>
            </div>
            ` : ''}
          </div>

          <table style="width:100%; border-collapse:collapse; margin-bottom:30px;">
            <thead>
              <tr style="background:#1E3A8A; color:#ffffff;">
                <th style="padding:12px; text-align:left; font-size:14px;">Item Description</th>
                <th style="padding:12px; text-align:center; font-size:14px;">Qty</th>
                <th style="padding:12px; text-align:right; font-size:14px;">Price</th>
                <th style="padding:12px; text-align:right; font-size:14px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${(() => {
                const materials = items.filter(it => it.type !== 'service');
                const services = items.filter(it => it.type === 'service');
                const renderRow = (it) => `
                  <tr style="border-bottom:1px solid #E2E8F0;">
                    <td style="padding:12px; font-size:14px; vertical-align:top;">
                      <div style="font-weight:700;">${GH.escapeHtml(it.name)}</div>
                      ${getCalcHtml(it)}
                    </td>
                    <td style="padding:12px; text-align:center; font-size:14px; vertical-align:top;">${it.qty} <span style="font-size:11px; color:#777;">${GH.escapeHtml(it.unit || 'pc')}</span></td>
                    <td style="padding:12px; text-align:right; font-size:14px; vertical-align:top;">${Fmt.money(it.price)} <span style="font-size:11px; color:#777;">/${GH.escapeHtml(it.unit || 'pc')}</span></td>
                    <td style="padding:12px; text-align:right; font-size:14px; font-weight:bold; vertical-align:top;">${Fmt.money(it.price * it.qty)}</td>
                  </tr>
                `;
                let html = '';
                if (materials.length) {
                  html += `<tr><td colspan="4" style="padding:12px; font-weight:800; font-size:14px; background:#F1F5F9; color:#1E3A8A;">📦 Materials</td></tr>`;
                  html += materials.map(renderRow).join('');
                }
                if (services.length) {
                  html += `<tr><td colspan="4" style="padding:12px; font-weight:800; font-size:14px; background:#F1F5F9; color:#1E3A8A;">🛠️ Labor & Services</td></tr>`;
                  html += services.map(renderRow).join('');
                }
                return html;
              })()}
            </tbody>
          </table>

          <div style="display:flex; justify-content:flex-end;">
            <table style="width:350px; border-collapse:collapse;">
              <tr><td style="padding:8px; font-size:14px; color:#555;">Subtotal:</td><td style="padding:8px; text-align:right; font-size:14px; font-weight:bold;">${Fmt.money(quote.subtotal)}</td></tr>
              ${quote.discount ? `<tr><td style="padding:8px; font-size:14px; color:#D64545;">Discount:</td><td style="padding:8px; text-align:right; font-size:14px; font-weight:bold; color:#D64545;">-${Fmt.money(quote.discount)}</td></tr>` : ''}
              ${quote.tax ? `<tr><td style="padding:8px; font-size:14px; color:#555;">Tax:</td><td style="padding:8px; text-align:right; font-size:14px; font-weight:bold;">${Fmt.money(quote.tax)}</td></tr>` : ''}
              <tr style="border-top:2px solid #1E3A8A; border-bottom:2px solid #1E3A8A; background:#F8FAFC;">
                <td style="padding:12px 8px; text-align:right; font-size:18px; font-weight:900; color:#1E3A8A;">${Fmt.money(quote.total)}</td>
              </tr>
            </table>
          </div>
          <div style="margin-top:50px; padding-top:20px; border-top:1px solid #E2E8F0; font-size:12px; color:#777; text-align:center;">
            ${quote.notes ? `<p style="margin:0 0 10px;"><strong>Note:</strong> ${GH.escapeHtml(quote.notes)}</p>` : ''}
            ${isContract && quote.terms ? `
              <div style="text-align:left; margin-bottom:20px; padding:15px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px;">
                <h4 style="margin:0 0 10px; color:#1E3A8A; font-size:14px;">Terms & Conditions</h4>
                <div style="white-space:pre-wrap; font-size:13px; color:#333; line-height:1.5;">${GH.escapeHtml(quote.terms)}</div>
              </div>
            ` : ''}
            <p style="margin:0;">This is a ${isContract ? 'contract agreement' : 'quotation and not a final invoice'}. Prices are subject to change.</p>
            <p style="margin:5px 0 0;">Software Developed By: D POS Technologies - 03286575000</p>
          </div>
        </div>
      </div>
    `;

    GH.$('#quote-view').innerHTML = thermalHtml + a4Html + `
      ${isContract ? `
        <div style="margin-top:20px; padding:15px; background:var(--c-bg); border-radius:12px; border:1px solid var(--c-line);">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:700; margin-bottom:8px;">
            <span>Billed: ${Fmt.money(quote.billedAmount || 0)}</span>
            <span>Remaining: ${Fmt.money(quote.total - (quote.billedAmount || 0))}</span>
          </div>
          <div style="height:10px; background:#e2e8f0; border-radius:5px; overflow:hidden;">
            <div style="height:100%; width:${Math.min(100, ((quote.billedAmount || 0) / (quote.total || 1)) * 100)}%; background:linear-gradient(90deg, var(--c-primary), #2563EB); border-radius:5px;"></div>
          </div>
        </div>
      ` : ''}
      ${quote.status === 'pending' ? `<button class="btn btn-primary btn-block" style="margin-top:20px; font-weight:800; font-size:15px;" onclick="Quotations.openMakeContract(${quote.id})">📝 Make Contract</button>` : ''}
      ${(quote.status === 'contract' || quote.status === 'converted') ? `<button class="btn btn-primary btn-block" style="margin-top:20px; font-weight:800; font-size:15px; background:linear-gradient(135deg, var(--c-primary), #2563EB); border:none;" onclick="Quotations.convertToBill(${quote.id})">🔄 Convert to Official Bill</button>` : ''}
      ${(quote.status === 'contract' || quote.status === 'converted') ? `<button class="btn btn-outline btn-block text-success" style="margin-top:10px; border-color:var(--c-success);" onclick="Contracts.toggleStatus(${quote.id}, '${quote.status}')">✅ Mark as Completed</button>` : ''}
      ${quote.status === 'completed' ? `<button class="btn btn-outline btn-block" style="margin-top:20px;" onclick="Contracts.toggleStatus(${quote.id}, '${quote.status}')">Undo Completed Status</button>` : ''}
      <button class="btn btn-outline btn-block" style="margin-top:10px;" onclick="window.print()">Print (Thermal)</button>
      <button class="btn btn-brass btn-block" style="margin-top:10px;" onclick="Quotations.downloadA4Pdf(${quote.id})">Download Professional A4 PDF</button>
    `;

    if (isContract) GH.$('#quote-top-title').textContent = 'Contract Details';

    const a4Wrapper = GH.$('#a4-wrapper');
    const a4Node = GH.$('#a4-preview-node');
    if (a4Wrapper && a4Node) {
      const applyScale = () => {
        const cw = a4Wrapper.parentElement.clientWidth;
        const scale = Math.min(1, Math.max(0.3, (cw - 32) / 800));
        a4Node.style.transform = `scale(${scale})`;
        a4Wrapper.style.width = `${800 * scale}px`;
        a4Wrapper.style.height = `${a4Node.offsetHeight * scale}px`;
      };
      setTimeout(applyScale, 50);
      window.addEventListener('resize', applyScale);
    }

    GH.$('#share-btn').addEventListener('click', () => sharePdf(quote.id));
  }

  async function buildA4QuotePdf(quoteId) {
    const node = GH.$('#a4-preview-node');
    const oldTransform = node.style.transform;
    node.style.transform = 'none';
    await new Promise(r => setTimeout(r, 50));
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff' });
    node.style.transform = oldTransform;
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    return pdf;
  }

  async function downloadA4Pdf(quoteId) {
    UI.loading('Generating A4 PDF…');
    try {
      const pdf = await buildA4QuotePdf(quoteId);
      pdf.save(`quotation-${quoteId}-A4.pdf`);
      UI.closeLoading();
    } catch (e) { UI.closeLoading(); UI.error('Could not generate PDF'); }
  }

  async function buildPdf(quoteId) {
    const node = GH.$('#receipt-node');
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff' });
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'px', format: [canvas.width / 2 + 40, canvas.height / 2 + 40] });
    pdf.addImage(imgData, 'PNG', 20, 20, canvas.width / 2, canvas.height / 2);
    return pdf;
  }

  function sharePdf(quoteId) {
    const body = UI.openSheet(`
      <div class="sheet-title">Share Format<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <p class="text-faint" style="margin-top:-10px; margin-bottom:16px;">How would you like to share this quote?</p>
      <button class="btn btn-outline btn-block" style="margin-bottom:12px; padding:14px; text-align:left; display:flex; justify-content:space-between; align-items:center;" onclick="UI.closeSheet(); Quotations.executeShare(${quoteId}, 'thermal')">
        <div><div style="font-weight:800; color:var(--c-ink); font-size:15px;">Thermal Receipt</div><div style="font-size:12px; color:var(--c-ink-soft); margin-top:2px;">Small, tall format for phone screens</div></div>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="btn btn-brass btn-block" style="margin-bottom:12px; padding:14px; text-align:left; display:flex; justify-content:space-between; align-items:center;" onclick="UI.closeSheet(); Quotations.executeShare(${quoteId}, 'a4')">
        <div><div style="font-weight:800; font-size:15px;">Professional A4 Estimate</div><div style="font-size:12px; opacity:0.8; margin-top:2px;">Full page format, premium design</div></div>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    `);
  }

  async function executeShare(quoteId, format) {
    UI.loading('Preparing quotation…');
    try {
      const pdf = format === 'a4' ? await buildA4QuotePdf(quoteId) : await buildPdf(quoteId);
      const blob = pdf.output('blob');
      const filename = format === 'a4' ? `quotation-${quoteId}-A4.pdf` : `quotation-${quoteId}.pdf`;
      const file = new File([blob], filename, { type: 'application/pdf' });
      UI.closeLoading();
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Quotation #${quoteId}` });
      } else {
        pdf.save(filename);
        UI.info('Sharing not supported here — file downloaded instead');
      }
    } catch (e) { UI.closeLoading(); UI.error('Could not share quotation'); }
  }

  async function convertToBill(quoteId) {
    const quote = await Repo.getQuotation(Number(quoteId));
    const remaining = quote.total - (quote.billedAmount || 0);
    const amt = await UI.prompt(`Enter amount to bill (Remaining: ${Fmt.money(remaining)}):`, remaining.toString(), 'number');
    if (!amt) return;
    
    const aVal = parseFloat(amt);
    if (isNaN(aVal) || aVal <= 0 || aVal > remaining) { 
      UI.error('Invalid amount. Enter a value between 1 and ' + remaining); 
      return; 
    }
    
    const pVal = (aVal / quote.total) * 100;
    try {
      UI.success('Bill generated from contract');
      Router.navigate(`/billing/new?quoteId=${quoteId}&pct=${pVal.toFixed(6)}`);
    } catch (e) {
      UI.error('Could not convert quotation');
    }
  }

  async function openMakeContract(quoteId) {
    const quote = await Repo.getQuotation(Number(quoteId));
    
    if (!quote || !quote.customerId) {
      const customers = await Repo.listCustomers();
      const body = UI.openSheet(`
        <div class="sheet-title">Select Customer
          <button class="icon-btn" onclick="UI.closeSheet()">✕</button>
        </div>
        <div style="margin-bottom:12px; font-size:13px; color:var(--c-ink-soft);">
          A contract must be assigned to a specific customer. Please select one:
        </div>
        <div class="search-bar" style="margin-bottom:12px;"><input type="text" id="pick-cust-search" placeholder="Search…" /></div>
        <div id="pick-cust-list" style="max-height:50vh; overflow-y:auto;">
          ${customers.map(c => `<div class="list-item card-tap" data-id="${c.id}"><div class="avatar">${GH.initials(c.name)}</div><div class="li-body"><div class="li-title">${GH.escapeHtml(c.name)}</div><div class="li-sub">${GH.escapeHtml(c.phone || '')}</div></div></div>`).join('') || '<div class="empty-state"><p>No customers yet.</p></div>'}
        </div>
      `);
      
      body.querySelector('#pick-cust-list').addEventListener('click', async (e) => {
        const item = e.target.closest('[data-id]'); if (!item) return;
        const custId = Number(item.dataset.id);
        UI.closeSheet();
        UI.loading('Assigning customer...');
        await db.quotations.update(quote.id, { customerId: custId });
        UI.closeLoading();
        await renderDetail({ id: quote.id });
        openMakeContract(quote.id);
      });
      
      body.querySelector('#pick-cust-search').addEventListener('input', GH.debounce((e) => {
        const q = e.target.value.toLowerCase();
        Array.from(body.querySelectorAll('#pick-cust-list .list-item')).forEach(el => {
          const text = el.textContent.toLowerCase();
          el.style.display = text.includes(q) ? 'flex' : 'none';
        });
      }, 150));
      return;
    }

    const settings = await Repo.getSettings();
    const defaultTerms = settings.contractTermsDefault || '';
    
    const body = UI.openSheet(`
      <div class="sheet-title">Make Contract Agreement<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div style="margin-bottom:14px; font-size:13px; color:var(--c-ink-soft);">
        Convert this quotation into an official contract. You can modify the terms below for this specific customer before finalizing.
      </div>
      <div class="field">
        <label>Terms &amp; Conditions</label>
        <textarea id="contract-terms" style="min-height:120px;">${GH.escapeHtml(defaultTerms)}</textarea>
      </div>
      <button class="btn btn-primary btn-block" id="save-contract-btn">Finalize Contract</button>
    `);
    
    body.querySelector('#save-contract-btn').addEventListener('click', async () => {
      const terms = body.querySelector('#contract-terms').value;
      try {
        await db.quotations.update(Number(quoteId), { status: 'contract', terms });
        UI.closeSheet();
        UI.success('Contract finalized');
        renderDetail({ id: quoteId });
      } catch (e) {
        UI.error('Could not save contract');
      }
    });
  }

  return {
    renderList, renderDetail, renderNew, pickCustomer, clearCustomer, openManualAdd, openSaveSheet,
    openScanner, closeScanner, addProductToCart, openCartDrawer, downloadA4Pdf, sharePdf, executeShare, convertToBill, openMakeContract
  };
})();

window.Quotations = Quotations;
