// =========================================================
// MS StoneLine — Materials / Services (Products)
// =========================================================

const Products = (() => {
  let fuse = null;
  const ICONS = ['🪨','🧱','⬜','◻️','🔷','🧰','🪣','🧴','🧽','🛠️','📐','🧲','⚙️','🚚','🧾'];

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Materials &amp; Services</h1>
        <button class="icon-btn" onclick="Products.openForm()">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5v14"/></svg>
        </button>
      </div>
      <div class="screen">
        <div class="search-bar" style="margin-bottom:12px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input type="text" id="prod-search" placeholder="Search materials or services…" />
        </div>
        <div class="chip-row" id="type-chips">
          <div class="chip active" data-type="All">All</div>
          <div class="chip" data-type="material">Materials</div>
          <div class="chip" data-type="service">Services</div>
        </div>
        <div class="chip-row" id="cat-chips"></div>
        <div id="prod-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    let currentVirtualUpdate = null;
    window.onscroll = () => {
      GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
      if (currentVirtualUpdate) currentVirtualUpdate();
    };

    const products = await Repo.listProducts();
    fuse = new Fuse(products, { keys: ['name', 'barcode', 'category'], threshold: 0.34 });
    const cats = ['All', ...new Set(products.map(p => p.category).filter(Boolean))];
    GH.$('#cat-chips').innerHTML = cats.map((c, i) => `<div class="chip ${i === 0 ? 'active' : ''}" data-cat="${GH.escapeHtml(c)}">${GH.escapeHtml(c)}</div>`).join('');

    let activeCat = 'All';
    let activeType = 'All';
    const draw = (list) => {
      list = activeCat === 'All' ? list : list.filter(p => p.category === activeCat);
      list = activeType === 'All' ? list : list.filter(p => p.type === activeType);
      const listEl = GH.$('#prod-list');
      if (!list.length) {
        listEl.innerHTML = `<div class="empty-state">
          <div class="empty-icon"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20.91 8.84 8.56 21.19a1.93 1.93 0 0 1-2.73 0L3.16 18.5a1.93 1.93 0 0 1 0-2.73L15.5 3.4a2 2 0 0 1 1.41-.59h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a2 2 0 0 1-.59 1.41Z"/></svg></div>
          <h3>No items found</h3><p>Add tile/marble material or a service you offer.</p>
          <button class="btn btn-primary" onclick="Products.openForm()">Add Item</button>
        </div>`;
        return;
      }
      const rowHtml = (p) => {
        const lowStock = p.type === 'material' && p.trackStock && (p.stock ?? 0) <= (p.lowStockThreshold ?? 5);
        return `
        <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Products.openForm(${p.id})">
          <div class="avatar">${p.icon || (p.type === 'service' ? '🛠️' : '🪨')}</div>
          <div class="li-body">
            <div class="li-title">${GH.escapeHtml(p.name)}</div>
            <div class="li-sub mono">${p.category ? GH.escapeHtml(p.category) : (p.type === 'service' ? 'Service' : 'Material')}${p.type === 'material' && p.trackStock ? ' · Stock: ' + (p.stock ?? 0) : ''}</div>
          </div>
          <div class="li-trail">
            <div class="li-amount">${Fmt.money(p.price)}</div>
            <div class="text-faint" style="font-size:11px;">${GH.escapeHtml(p.unit || 'pc')}</div>
            ${lowStock ? `<span class="badge badge-danger" style="margin-top:4px;">Low stock</span>` : ''}
          </div>
        </div>
      `;
      };
      const vlist = GH.virtualList({ container: listEl, items: list, itemHeight: 74, renderItem: rowHtml });
      currentVirtualUpdate = vlist.update;
    };
    
    // Seed initial Pakistani market products if empty
    if (products.length === 0 && !localStorage.getItem('msl_seeded_pk')) {
      const demoProds = [
        { name: "Sunny White Marble", category: "Marble", price: 65, type: "material", unit: "sqft", icon: "🪨", trackStock: true, stock: 1000 },
        { name: "Boti Sina Marble", category: "Marble", price: 85, type: "material", unit: "sqft", icon: "🪨", trackStock: true, stock: 800 },
        { name: "Ziarat White Marble", category: "Marble", price: 250, type: "material", unit: "sqft", icon: "🪨", trackStock: true, stock: 500 },
        { name: "Verona Marble", category: "Marble", price: 95, type: "material", unit: "sqft", icon: "🪨", trackStock: true, stock: 600 },
        { name: "Master Tile 24x24", category: "Tiles", price: 1800, type: "material", unit: "box", icon: "🔲", trackStock: true, stock: 150 },
        { name: "Sonex Tile 24x24", category: "Tiles", price: 1750, type: "material", unit: "box", icon: "🔲", trackStock: true, stock: 200 },
        { name: "Time Ceramics 12x24", category: "Tiles", price: 1200, type: "material", unit: "box", icon: "🔲", trackStock: true, stock: 300 },
        { name: "Stile 24x48", category: "Tiles", price: 3200, type: "material", unit: "box", icon: "🔲", trackStock: true, stock: 100 },
        { name: "Bond / Tile Glue (Kastar)", category: "Adhesives", price: 850, type: "material", unit: "bag", icon: "📦", trackStock: true, stock: 50 },
        { name: "Tile Grout (Any Color)", category: "Adhesives", price: 150, type: "material", unit: "pc", icon: "🛍️", trackStock: true, stock: 200 },
        { name: "Tile Spacers 2mm", category: "Accessories", price: 120, type: "material", unit: "pc", icon: "✖️", trackStock: true, stock: 100 },
        { name: "Marble Installation", category: "Labor", price: 35, type: "service", unit: "sqft", icon: "🛠️", trackStock: false },
        { name: "Tile Installation", category: "Labor", price: 45, type: "service", unit: "sqft", icon: "🛠️", trackStock: false },
        { name: "Skirting Installation", category: "Labor", price: 20, type: "service", unit: "rft", icon: "🛠️", trackStock: false },
        { name: "Marble Polish", category: "Labor", price: 25, type: "service", unit: "sqft", icon: "✨", trackStock: false }
      ];
      for (const p of demoProds) {
        p.barcode = generateCode();
        await Repo.saveProduct(p);
      }
      localStorage.setItem('msl_seeded_pk', '1');
      products = await Repo.listProducts();
    }
    
    draw(products);

    GH.$('#prod-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      draw(q ? fuse.search(q).map(r => r.item) : products);
    }, 200));

    GH.$('#cat-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', GH.$('#cat-chips')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activeCat = chip.dataset.cat;
      draw(products);
    });

    GH.$('#type-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', GH.$('#type-chips')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activeType = chip.dataset.type;
      draw(products);
    });
  }

  async function openForm(id = null) {
    const existing = id ? await Repo.getProduct(id) : null;
    const genCode = existing?.barcode || generateCode();
    const type = existing?.type || 'material';
    const body = UI.openSheet(`
      <div class="sheet-title">${existing ? 'Edit Item' : 'Add Material / Service'}
        <button class="icon-btn" onclick="UI.closeSheet()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <form id="prod-form">
        <div class="field"><label>Type</label>
          <div class="chip-row" id="type-picker">
            <div class="chip ${type === 'material' ? 'active' : ''}" data-type="material">🪨 Material (Tile/Marble)</div>
            <div class="chip ${type === 'service' ? 'active' : ''}" data-type="service">🛠️ Service</div>
          </div>
        </div>
        <div class="field"><label>Name</label><input required name="name" value="${existing ? GH.escapeHtml(existing.name) : ''}" placeholder="e.g. White Marble Slab / Tile Installation" /></div>
        <div class="field-row">
          <div class="field"><label>Category</label><input name="category" value="${existing ? GH.escapeHtml(existing.category || '') : ''}" placeholder="Marble / Tile / Labor" /></div>
          <div class="field"><label>Unit</label>
            <select name="unit">
              <option value="sqft" ${existing?.unit === 'sqft' ? 'selected' : ''}>SqFt</option>
              <option value="sqm" ${existing?.unit === 'sqm' ? 'selected' : ''}>SqM (Meter)</option>
              <option value="pc" ${existing?.unit === 'pc' || (!existing) ? 'selected' : ''}>Piece (pc)</option>
              <option value="box" ${existing?.unit === 'box' ? 'selected' : ''}>Box</option>
              <option value="bag" ${existing?.unit === 'bag' ? 'selected' : ''}>Bag / Bori</option>
              <option value="rft" ${existing?.unit === 'rft' ? 'selected' : ''}>Rft (Running Foot)</option>
              <option value="kg" ${existing?.unit === 'kg' ? 'selected' : ''}>Kg</option>
              <option value="job" ${existing?.unit === 'job' ? 'selected' : ''}>Job / Lumpsum</option>
            </select>
          </div>
        </div>
        <div class="field"><label>Price (per unit)</label><input required name="price" type="number" step="0.01" value="${existing ? existing.price : ''}" placeholder="0.00" /></div>

        <div id="stock-fields" style="display:${type === 'material' ? 'block' : 'none'};">
          <div class="field-row">
            <div class="field"><label>Current stock</label><input name="stock" type="number" step="0.01" value="${existing ? existing.stock ?? '' : ''}" placeholder="e.g. 500" /></div>
            <div class="field"><label>Low stock alert below</label><input name="lowStockThreshold" type="number" step="0.01" value="${existing ? existing.lowStockThreshold ?? 5 : 5}" /></div>
          </div>
        </div>

        <div class="field"><label>Icon</label>
          <div class="chip-row" id="icon-picker">${ICONS.map(ic => `<div class="chip ${existing?.icon === ic ? 'active' : ''}" data-icon="${ic}" style="font-size:16px;">${ic}</div>`).join('')}</div>
        </div>
        <div class="field"><label>Barcode / QR value</label>
          <div class="input-group">
            <input name="barcode" value="${GH.escapeHtml(genCode)}" id="barcode-input" />
            <div class="ig-btn" id="regen-code"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg></div>
          </div>
          <div id="barcode-warn" class="text-danger" style="font-size:12px; margin-top:6px; display:none;">This code is already used by another item.</div>
        </div>
        <div style="display:flex; gap:16px; justify-content:center; margin: 12px 0;">
          <div style="text-align:center;"><svg id="barcode-svg"></svg></div>
          <div style="text-align:center;"><div id="qrcode-box"></div></div>
        </div>
        <input type="hidden" name="type" id="type-hidden" value="${type}" />
        <input type="hidden" name="trackStock" id="trackstock-hidden" value="${type === 'material' ? '1' : ''}" />
        <input type="hidden" name="icon" id="icon-hidden" value="${existing?.icon || ICONS[0]}" />
        
        <div style="display:flex; gap:12px; margin-top:12px;">
          <button type="submit" class="btn btn-primary" style="flex:1;">${existing ? 'Save Changes' : 'Add Item'}</button>
          ${existing ? `<button type="button" class="btn btn-outline" style="color:var(--c-danger); border-color:var(--c-danger-soft); flex:1;" onclick="Products.deleteProduct(${existing.id})">Delete Item</button>` : ''}
        </div>
      </form>
    `);

    body.querySelector('#type-picker').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', body.querySelector('#type-picker')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const t = chip.dataset.type;
      body.querySelector('#type-hidden').value = t;
      body.querySelector('#trackstock-hidden').value = t === 'material' ? '1' : '';
      body.querySelector('#stock-fields').style.display = t === 'material' ? 'block' : 'none';
    });

    const barcodeInput = body.querySelector('#barcode-input');
    const warnEl = body.querySelector('#barcode-warn');
    const submitBtn = body.querySelector('#prod-form button[type="submit"]');
    const drawCodes = () => {
      const val = barcodeInput.value || 'MSL0000';
      try { JsBarcode(body.querySelector('#barcode-svg'), val, { width: 1.6, height: 40, fontSize: 12, margin: 4 }); } catch (e) {}
      const qrBox = body.querySelector('#qrcode-box');
      qrBox.innerHTML = '';
      new QRCode(qrBox, { text: val, width: 64, height: 64 });
    };
    const checkDuplicate = GH.debounce(async () => {
      const taken = await Repo.isBarcodeTaken(barcodeInput.value, existing?.id || null);
      warnEl.style.display = taken ? 'block' : 'none';
      submitBtn.disabled = taken;
    }, 250);
    drawCodes();
    checkDuplicate();
    barcodeInput.addEventListener('input', GH.debounce(drawCodes, 250));
    barcodeInput.addEventListener('input', checkDuplicate);
    body.querySelector('#regen-code').addEventListener('click', () => { barcodeInput.value = generateCode(); drawCodes(); checkDuplicate(); });

    body.querySelector('#icon-picker').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', body.querySelector('#icon-picker')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      body.querySelector('#icon-hidden').value = chip.dataset.icon;
    });

    body.querySelector('#prod-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.price = GH.toNum(data.price, 0);
      data.trackStock = !!data.trackStock;
      if (data.type === 'material') {
        data.stock = GH.toNum(data.stock, 0);
        data.lowStockThreshold = GH.toNum(data.lowStockThreshold, 5);
      } else {
        data.stock = null;
        data.lowStockThreshold = null;
      }
      if (existing) data.id = existing.id;
      try {
        await Repo.saveProduct(data);
      } catch (err) {
        if (err.code === 'DUPLICATE_BARCODE') { UI.error(err.message); return; }
        UI.error('Could not save item'); return;
      }
      UI.closeSheet();
      UI.success(existing ? 'Item updated' : 'Item added');
      renderList();
    });
  }

  function generateCode() {
    return 'MSL' + Math.floor(100000 + Math.random() * 899999);
  }

  async function deleteProduct(id) {
    if (!await UI.confirm({ title: 'Delete Item?', text: 'Are you sure you want to delete this product? It will not be available for future bills.', confirmText: 'Delete', isDanger: true })) return;
    try {
      await db.products.delete(id);
      UI.closeSheet();
      UI.success('Item deleted');
      renderList();
    } catch (e) { UI.error('Could not delete item'); }
  }

  return { renderList, openForm, deleteProduct, generateCode };
})();

window.Products = Products;
