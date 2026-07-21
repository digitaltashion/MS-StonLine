// =========================================================
// MS StoneLine — Purchases
// =========================================================

const Purchases = (() => {
  let cart = [];
  let allProducts = [];
  let fuse = null;
  let selectedSupplier = null;
  let taxPct = 0;
  let discountAmt = 0;

  function resetState() {
    cart = []; selectedSupplier = null; discountAmt = 0;
  }

  async function renderNew(params = {}) {
    resetState();
    const settings = await Repo.getSettings();
    taxPct = settings.taxDefault || 0;

    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/suppliers')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>New Purchase</h1>
      </div>
      <div class="screen" id="purchase-content" style="padding-bottom: 100px;">
        <div id="supplier-picker-slot"></div>
        
        <div style="display:flex; gap:10px; margin:14px 0;">
          <div class="search-bar" style="flex:1; margin:0;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="text" id="prod-search" placeholder="Search product to buy…" />
          </div>
        </div>

        <div class="section-title"><span>Products</span></div>
        <div id="products-list-container"></div>
      </div>

      <div id="floating-cart-bar" style="position:fixed; bottom:calc(var(--nav-h) + var(--safe-b) + 12px); left:50%; transform:translateX(-50%); width:calc(100% - 32px); max-width:528px; background:var(--c-primary); color:#fff; padding:14px 18px; z-index:52; display:none; justify-content:space-between; align-items:center; border-radius:18px; box-shadow:0 8px 30px rgba(0,0,0,0.2); cursor:pointer;" onclick="Purchases.openCartDrawer()">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="font-size:24px; position:relative; display:inline-flex;">
            📦
            <span id="cart-badge-count" style="position:absolute; top:-6px; right:-8px; background:var(--c-brass); color:#fff; font-size:10px; font-weight:800; padding:2px 6px; border-radius:99px; border:1.5px solid var(--c-primary); line-height:1.2;">0</span>
          </div>
          <div>
            <div style="font-weight:800; font-size:15px;" id="cart-summary-total">Total: $0.00</div>
            <div style="font-size:11px; color:rgba(255,255,255,0.75);">Tap to view items & edit details</div>
          </div>
        </div>
        <button class="btn btn-brass btn-sm" style="border-radius:10px; padding:8px 16px; font-weight:800; color:#fff; border:none;">Review ➜</button>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar')?.classList.toggle('raised', window.scrollY > 4);

    allProducts = await Repo.listProducts();
    fuse = new Fuse(allProducts, { keys: ['name', 'barcode'], threshold: 0.3 });

    if (params.supplierId) {
      selectedSupplier = await Repo.getSupplier(Number(params.supplierId));
    }
    renderSupplierSlot();
    renderProductsList();
    updateFloatingCart();

    GH.$('#prod-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      renderProductsList(q);
    }, 120));
  }

  function renderSupplierSlot() {
    const slot = GH.$('#supplier-picker-slot');
    if (selectedSupplier) {
      slot.innerHTML = `
        <div class="list-item">
          <div class="avatar">${GH.initials(selectedSupplier.name)}</div>
          <div class="li-body"><div class="li-title">${GH.escapeHtml(selectedSupplier.name)}</div>
          <div class="li-sub">Supplier</div></div>
          <button class="btn btn-sm btn-ghost" onclick="Purchases.clearSupplier()">Change</button>
        </div>`;
    } else {
      slot.innerHTML = `<button class="btn btn-outline btn-block" onclick="Purchases.pickSupplier()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        Select Supplier</button>`;
    }
  }

  function clearSupplier() { selectedSupplier = null; renderSupplierSlot(); }

  async function pickSupplier() {
    const suppliers = await Repo.listSuppliers();
    const body = UI.openSheet(`
      <div class="sheet-title">Select Supplier
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="search-bar" style="margin-bottom:12px;"><input type="text" id="pick-sup-search" placeholder="Search…" /></div>
      <div id="pick-sup-list" style="max-height:50vh; overflow-y:auto;">
        ${suppliers.map(s => `<div class="list-item card-tap" data-id="${s.id}"><div class="avatar">${GH.initials(s.name)}</div><div class="li-body"><div class="li-title">${GH.escapeHtml(s.name)}</div><div class="li-sub">${GH.escapeHtml(s.phone || '')}</div></div></div>`).join('') || '<div class="empty-state"><p>No suppliers yet.</p></div>'}
      </div>
    `);
    body.querySelector('#pick-sup-list').addEventListener('click', async (e) => {
      const item = e.target.closest('[data-id]'); if (!item) return;
      selectedSupplier = await Repo.getSupplier(Number(item.dataset.id));
      UI.closeSheet();
      renderSupplierSlot();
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
          <div class="list-item card-tap" style="border:1px solid var(--c-line); padding:12px; border-radius:14px; align-items:center;" onclick="Purchases.addProductToCart(${p.id})">
            <div class="li-body" style="flex:1;">
              <div class="li-title" style="font-size:14.5px; font-weight:800; line-height:1.2;">${GH.escapeHtml(p.name)}</div>
              <div class="li-sub" style="font-size:11px; text-transform:uppercase; margin-top:4px;">Stock: ${p.stock || 0}</div>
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
    const existing = cart.find(l => l.productId === productId);
    if (existing) {
      existing.qty += 1;
    } else {
      const p = allProducts.find(pr => pr.id === productId);
      cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1, unit: p.unit });
    }
    GH.haptic(6);
    updateFloatingCart();
    UI.toast(`Added ${allProducts.find(pr => pr.id === productId).name} to purchase`);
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
    if (cart.length === 0) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    GH.$('#cart-badge-count').textContent = cart.reduce((s, l) => s + l.qty, 0);
    GH.$('#cart-summary-total').textContent = `Total: ${Fmt.money(totals().total)}`;
  }

  function openCartDrawer() {
    const drawer = UI.openSheet(`
      <div class="sheet-title" style="margin-bottom: 16px;">
        <span>Purchase Details</span>
        <button class="icon-btn" onclick="UI.closeSheet()">✕</button>
      </div>
      <div id="drawer-lines-container" style="max-height:45vh; overflow-y:auto; margin-bottom:16px; padding-right:4px;"></div>
      
      <div class="divider" style="margin:16px 0;"></div>
      
      <div class="card" style="padding:16px; background:var(--c-surface-2); border:none; border-radius:16px; margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:13.5px; font-weight:700; color:var(--c-ink-soft);">Global Discount</span>
          <input type="number" id="drawer-discount-input" value="${discountAmt || ''}" placeholder="0" style="width:90px; text-align:right; border:1.5px solid var(--c-line); border-radius:10px; padding:6px 10px; font-size:14px;" />
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:13.5px; font-weight:700; color:var(--c-ink-soft);">Tax %</span>
          <input type="number" id="drawer-tax-input" value="${taxPct || ''}" placeholder="0" style="width:90px; text-align:right; border:1.5px solid var(--c-line); border-radius:10px; padding:6px 10px; font-size:14px;" />
        </div>
        <div class="divider" style="margin:10px 0;"></div>
        <div style="display:flex; justify-content:space-between; font-weight:800; font-size:18px; color:var(--c-ink);">
          <span>Grand Total</span>
          <span id="drawer-grand-total">$0.00</span>
        </div>
      </div>
      
      <button class="btn btn-primary btn-block" id="drawer-checkout-btn" style="padding:14px; font-size:15px; border-radius:14px;">Proceed to Save Purchase</button>
    `);

    function renderDrawerLines() {
      const container = document.getElementById('drawer-lines-container');
      if (!cart.length) {
        container.innerHTML = `<div class="empty-state" style="padding:20px 0;"><p>No items added</p></div>`;
        document.getElementById('drawer-checkout-btn').disabled = true;
        return;
      }
      document.getElementById('drawer-checkout-btn').disabled = false;
      container.innerHTML = cart.map((l, i) => `
        <div class="cart-line" style="display:flex; flex-direction:column; gap:10px; padding:12px; border-radius:14px; border:1px solid var(--c-line); background:var(--c-surface); margin-bottom:10px; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="flex:1; padding-right:24px;">
              <div style="font-weight:800; font-size:14.5px;">${GH.escapeHtml(l.name)}</div>
            </div>
            <button class="icon-btn" data-drawer-remove="${i}" style="width:28px; height:28px; color:var(--c-danger); position:absolute; top:8px; right:8px;">✕</button>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="display:flex; align-items:center; gap:4px;">
              <span style="font-size:12px; color:var(--c-ink-soft);">Cost:</span>
              <input type="number" data-drawer-price-idx="${i}" value="${l.price}" style="width:80px; padding:6px 8px; border-radius:8px; border:1px solid var(--c-line); font-size:13px; font-weight:700;" />
            </div>
            <div class="qty-stepper" style="border:1.5px solid var(--c-line); border-radius:10px; display:inline-flex; align-items:center;">
              <button data-drawer-dec="${i}" style="border:none; background:transparent; padding:6px 10px; font-weight:800;">−</button>
              <input type="number" step="0.01" data-drawer-qty-idx="${i}" value="${l.qty}" style="width:45px; text-align:center; border:none; background:transparent; font-size:13.5px; font-weight:700;" />
              <button data-drawer-inc="${i}" style="border:none; background:transparent; padding:6px 10px; font-weight:800;">+</button>
            </div>
          </div>
        </div>
      `).join('');

      container.querySelectorAll('input[data-drawer-price-idx]').forEach(input => {
        input.addEventListener('input', (e) => {
          cart[Number(e.target.dataset.drawerPriceIdx)].price = GH.toNum(e.target.value, 0);
          updateDrawerTotals(); updateFloatingCart();
        });
      });
      container.querySelectorAll('input[data-drawer-qty-idx]').forEach(input => {
        input.addEventListener('input', (e) => {
          cart[Number(e.target.dataset.drawerQtyIdx)].qty = Math.max(0.01, GH.toNum(e.target.value, 1));
          updateDrawerTotals(); updateFloatingCart();
        });
      });
    }

    function updateDrawerTotals() {
      document.getElementById('drawer-grand-total').textContent = Fmt.money(totals().total);
    }

    document.getElementById('drawer-lines-container').addEventListener('click', (e) => {
      const inc = e.target.closest('[data-drawer-inc]');
      const dec = e.target.closest('[data-drawer-dec]');
      const rem = e.target.closest('[data-drawer-remove]');
      if (inc) { cart[Number(inc.dataset.drawerInc)].qty += 1; }
      if (dec) { const i=Number(dec.dataset.drawerDec); cart[i].qty = Math.max(1, cart[i].qty - 1); }
      if (rem) { cart.splice(Number(rem.dataset.drawerRemove), 1); }
      if (inc || dec || rem) { renderDrawerLines(); updateDrawerTotals(); updateFloatingCart(); }
      if (cart.length === 0) UI.closeSheet();
    });

    document.getElementById('drawer-discount-input').addEventListener('input', (e) => { discountAmt = GH.toNum(e.target.value, 0); updateDrawerTotals(); updateFloatingCart(); });
    document.getElementById('drawer-tax-input').addEventListener('input', (e) => { taxPct = GH.toNum(e.target.value, 0); updateDrawerTotals(); updateFloatingCart(); });

    renderDrawerLines(); updateDrawerTotals();
    document.getElementById('drawer-checkout-btn').addEventListener('click', () => { UI.closeSheet(); setTimeout(openCheckoutSheet, 300); });
  }

  function openCheckoutSheet() {
    if (!selectedSupplier) { UI.error('Select a supplier first'); return; }
    if (!cart.length) { UI.error('Add at least one item'); return; }
    const { subtotal, taxAmt, total } = totals();
    const body = UI.openSheet(`
      <div class="sheet-title">Save Purchase<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div style="text-align:center; margin-bottom:14px;">
        <div class="text-faint" style="font-size:12px;">Total Payable</div>
        <div style="font-size:28px; font-weight:800;">${Fmt.money(total)}</div>
      </div>
      <div class="chip-row" id="pay-mode-chips">
        <div class="chip active" data-mode="full">Paid Full</div>
        <div class="chip" data-mode="partial">Paid Partial</div>
        <div class="chip" data-mode="credit">Credit (Paid Nothing)</div>
      </div>
      <div id="pay-amount-wrap" class="field" style="display:none;">
        <label>Amount paid now</label><input type="number" id="paid-now" placeholder="0.00" />
      </div>
      <div class="field">
        <label>Payment method</label>
        <select id="pay-method"><option value="cash">Cash</option><option value="bank_transfer">Bank Transfer</option><option value="mobile_wallet">Mobile Wallet</option></select>
      </div>
      <button class="btn btn-primary btn-block" id="confirm-checkout">Save &amp; Update Stock</button>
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
      
      UI.loading('Saving purchase and updating stock...');
      const balance = Math.max(0, total - paid);
      const status = balance <= 0 ? 'paid' : (paid > 0 ? 'partial' : 'credit');
      const purchase = {
        supplierId: selectedSupplier.id,
        date: Date.now(),
        subtotal, discount: discountAmt, tax: taxAmt, total,
        paid, balance, status, paymentMethod: body.querySelector('#pay-method').value
      };
      
      await Repo.createPurchase(purchase, cart);
      UI.closeLoading();
      UI.closeSheet();
      UI.success('Purchase saved! Stock updated.');
      Router.navigate('/suppliers');
    });
  }

  return { renderNew, pickSupplier, clearSupplier, addProductToCart, openCartDrawer };
})();

window.Purchases = Purchases;
