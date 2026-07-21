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
        <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Suppliers.openForm(${s.id})">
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

  return { renderList, openForm, remove };
})();

window.Suppliers = Suppliers;
