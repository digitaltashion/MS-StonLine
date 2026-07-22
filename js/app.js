// =========================================================
// MS StoneLine — App bootstrap
// =========================================================

const App = (() => {
  // Bottom-nav / FAB chrome uses Lucide (data-lucide + lucide.createIcons()).
  // Per-screen icons elsewhere stay as hand-written inline SVGs — both are
  // valid stroke-based icon sources and mixing lets the persistent shell
  // pick up any Lucide icon by name without shipping the whole set inline.
  function renderShell() {
    document.body.innerHTML = `
      <div id="app">
        <div id="screen-root"></div>
        <div class="bottom-nav">
          <div class="nav-item" data-route="dashboard" onclick="Router.navigate('/dashboard')"><i data-lucide="house"></i><span>Home</span><div class="nav-dot"></div></div>
          <div class="nav-item" data-route="customers" onclick="Router.navigate('/customers')"><i data-lucide="users"></i><span>Customers</span><div class="nav-dot"></div></div>
          <div style="flex:1;"></div>
          <div class="nav-item" data-route="products" onclick="Router.navigate('/products')"><i data-lucide="package"></i><span>Products</span><div class="nav-dot"></div></div>
          <div class="nav-item" data-route="more" onclick="App.openMoreSheet()"><i data-lucide="layout-grid"></i><span>More</span><div class="nav-dot"></div></div>
        </div>
        <button class="fab" onclick="Router.navigate('/billing/new')" aria-label="New Bill"><i data-lucide="plus" style="width:26px;height:26px;"></i></button>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  }

  function openMoreSheet() {
    const body = UI.openSheet(`
      <div class="sheet-title">More<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/quotations')"><div class="avatar">📝</div><div class="li-body"><div class="li-title">Quotations</div><div class="li-sub">Manage price estimates</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/contracts')"><div class="avatar" style="background:var(--c-primary-light); color:var(--c-primary);">🤝</div><div class="li-body"><div class="li-title">Contracts</div><div class="li-sub">Agreements and ongoing work</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/purchases/new')"><div class="avatar">📦</div><div class="li-body"><div class="li-title">Purchases</div><div class="li-sub">Buy stock from suppliers</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/suppliers')"><div class="avatar">🏢</div><div class="li-body"><div class="li-title">Suppliers</div><div class="li-sub">Manage material suppliers</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/employees')"><div class="avatar">👷</div><div class="li-body"><div class="li-title">Employees</div><div class="li-sub">Staff, salaries, and wages</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/reports')"><div class="avatar">📊</div><div class="li-body"><div class="li-title">Reports</div><div class="li-sub">Sales, profit & expense trends</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/expenses')"><div class="avatar">💸</div><div class="li-body"><div class="li-title">Expenses</div><div class="li-sub">Log and track shop expenses</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/settings')"><div class="avatar">⚙️</div><div class="li-body"><div class="li-title">Settings</div><div class="li-sub">Shop profile, license, backup</div></div></div>
    `);
  }

  // Every screen loads its module script(s) on first visit only (code
  // splitting) — index.html no longer includes js/modules/* eagerly except
  // router.js itself, which the shell needs immediately.
  function registerRoutes() {
    Router.register('/dashboard', { src: 'js/modules/dashboard.js', run: (p) => Dashboard.render(p) });
    Router.register('/customers', { src: ['js/modules/customers.js', 'js/modules/sites.js'], run: (p) => Customers.renderList(p) });
    Router.register('/customers/:id', { src: ['js/modules/customers.js', 'js/modules/sites.js'], run: (p) => Customers.renderDetail(p) });
    Router.register('/sites/:id', { src: ['js/modules/sites.js', 'js/modules/customers.js'], run: (p) => Sites.renderDetail(p) });
    Router.register('/products', { src: 'js/modules/products.js', run: (p) => Products.renderList(p) });
    Router.register('/billing/new', { src: 'js/modules/billing.js', run: (p) => Billing.renderNew(p) });
    Router.register('/bills/:id', { src: 'js/modules/bills.js', run: (p) => BillView.render(p) });
    Router.register('/quotations', { src: 'js/modules/quotations.js', run: (p) => Quotations.renderList(p) });
    Router.register('/quotations/new', { src: 'js/modules/quotations.js', run: (p) => Quotations.renderNew(p) });
    Router.register('/quotations/:id', { src: 'js/modules/quotations.js', run: (p) => Quotations.renderDetail(p) });
    Router.register('/contracts', { src: 'js/modules/contracts.js', run: (p) => Contracts.renderList(p) });
    Router.register('/purchases/new', { src: 'js/modules/purchases.js', run: (p) => Purchases.renderNew(p) });
    Router.register('/suppliers', { src: 'js/modules/suppliers.js', run: (p) => Suppliers.renderList(p) });
    Router.register('/suppliers/:id', { src: 'js/modules/suppliers.js', run: (p) => Suppliers.renderDetail(p) });
    Router.register('/employees', { src: 'js/modules/employees.js', run: (p) => Employees.renderList(p) });
    Router.register('/employees/:id', { src: 'js/modules/employees.js', run: (p) => Employees.renderDetail(p) });
    Router.register('/expenses', { src: 'js/modules/expenses.js', run: (p) => Expenses.renderList(p) });
    Router.register('/reports', { src: 'js/modules/reports.js', run: (p) => Reports.render(p) });
    Router.register('/settings', { src: ['js/modules/settings.js', 'js/modules/backup.js'], run: (p) => SettingsPage.render(p) });
  }

  async function checkLicenseGate() {
    const activated = await License.isActivated();
    if (activated) return true;
    renderLicenseScreen();
    return false;
  }

  function renderLicenseScreen() {
    const containerHtml = `
      <div class="license-wrapper" style="min-height:100vh; display:flex; align-items:center; justify-content:center; background: radial-gradient(circle at top left, var(--c-primary-dark), #120b24); padding:24px; position:relative; overflow:hidden;">
        <!-- Glowing background decorations -->
        <div style="position:absolute; width:300px; height:300px; background:var(--c-brass); filter:blur(140px); opacity:0.15; top:-50px; right:-50px; border-radius:50%; pointer-events:none;"></div>
        <div style="position:absolute; width:250px; height:250px; background:var(--c-primary); filter:blur(120px); opacity:0.25; bottom:-50px; left:-50px; border-radius:50%; pointer-events:none;"></div>
        
        <div class="card pop-in" id="license-card" style="max-width:400px; width:100%; text-align:center; padding:40px 32px; border-radius:24px; border:1px solid rgba(255,255,255,0.08); background:rgba(255, 255, 255, 0.03); backdrop-filter:blur(20px); box-shadow:0 20px 40px rgba(0,0,0,0.3); color:#fff; transition: all 0.3s ease;">
          <div id="license-card-content">
            <div style="font-size:56px; margin-bottom:16px; filter: drop-shadow(0 0 10px rgba(249,115,22,0.4)); animation: pulseDot 2s ease-in-out infinite;">🪨</div>
            <h2 style="font-size:24px; font-weight:800; background:linear-gradient(135deg, #fff, #a855f7); -webkit-background-clip:text; -webkit-text-fill-color:transparent; margin-bottom:8px;">MS StoneLine Activation</h2>
            <p style="font-size:13.5px; color:rgba(255,255,255,0.7); line-height:1.6; margin:0 0 24px;">Enter your license key to unlock the database and access the service tools.</p>
            <div style="position:relative; margin-bottom:20px;">
              <input id="lic-gate-input" type="password" class="mono" placeholder="MSL-••••-••••-••••-••••" style="width:100%; padding:14px 16px; border-radius:14px; border:1.5px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.25); text-align:center; font-size:15px; color:#fff; outline:none; transition:border-color 0.2s;" />
            </div>
            <button class="btn btn-brass btn-block" id="lic-gate-btn" style="padding:14px; font-size:15px; font-weight:700; border-radius:14px; box-shadow: 0 4px 12px rgba(249,115,22,0.3); transition: transform 0.2s, box-shadow 0.2s;">Activate App</button>
            <p class="text-faint" id="lic-gate-msg" style="font-size:13px; margin-top:16px; min-height:18px; color:rgba(255,255,255,0.5);"></p>
          </div>
        </div>
      </div>
    `;
    document.body.innerHTML = containerHtml;

    const gateBtn = document.getElementById('lic-gate-btn');
    const gateInput = document.getElementById('lic-gate-input');
    const gateMsg = document.getElementById('lic-gate-msg');
    const cardContent = document.getElementById('license-card-content');

    // Focus input styling
    gateInput.addEventListener('focus', () => {
      gateInput.style.borderColor = 'var(--c-brass)';
    });
    gateInput.addEventListener('blur', () => {
      gateInput.style.borderColor = 'rgba(255,255,255,0.15)';
    });

    async function handleActivation() {
      const key = gateInput.value.trim();
      if (!key) {
        gateMsg.textContent = 'Please enter a key.';
        gateMsg.style.color = '#FF8B8B';
        return;
      }
      gateMsg.textContent = 'Validating key...';
      gateMsg.style.color = 'rgba(255,255,255,0.6)';

      const result = await License.activate(key);
      if (!result.valid) {
        gateMsg.textContent = result.reason || 'Invalid key format';
        gateMsg.style.color = '#FF8B8B';
        return;
      }

      if (result.needExpiry) {
        // Transition to expiration date picker screen inside the card
        cardContent.style.opacity = '0';
        cardContent.style.transform = 'scale(0.95)';
        setTimeout(() => {
          cardContent.innerHTML = `
            <div style="font-size:56px; margin-bottom:16px; filter: drop-shadow(0 0 10px rgba(168,85,247,0.4));">📅</div>
            <h2 style="font-size:24px; font-weight:800; background:linear-gradient(135deg, #fff, #a855f7); -webkit-background-clip:text; -webkit-text-fill-color:transparent; margin-bottom:8px;">Set Expiry Date</h2>
            <p style="font-size:13.5px; color:rgba(255,255,255,0.7); line-height:1.6; margin:0 0 24px;">Please select the date when this license will expire. The app will lock after this date.</p>
            <div style="position:relative; margin-bottom:20px; text-align: left;">
              <label style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: rgba(255,255,255,0.5); letter-spacing: 0.05em; display:block; margin-bottom:6px; margin-left: 4px;">Choose Date</label>
              <input id="lic-expiry-input" type="date" class="form-control" style="width:100%; padding:14px 16px; border-radius:14px; border:1.5px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.25); text-align:center; font-size:15px; color:#fff; outline:none;" min="${new Date(Date.now() + 86400000).toISOString().split('T')[0]}" />
            </div>
            <div style="display:flex; gap:12px;">
              <button class="btn btn-outline btn-block" id="lic-expiry-back" style="border-radius:14px; color:#fff; border-color:rgba(255,255,255,0.2); padding:13px;">Back</button>
              <button class="btn btn-brass btn-block" id="lic-expiry-confirm" style="border-radius:14px; padding:13px;">Confirm</button>
            </div>
            <p class="text-faint" id="lic-gate-msg-2" style="font-size:13px; margin-top:16px; min-height:18px; color:rgba(255,255,255,0.5);"></p>
          `;
          cardContent.style.opacity = '1';
          cardContent.style.transform = 'scale(1)';

          document.getElementById('lic-expiry-back').addEventListener('click', () => {
            renderLicenseScreen();
          });

          document.getElementById('lic-expiry-confirm').addEventListener('click', async () => {
            const expiryVal = document.getElementById('lic-expiry-input').value;
            const subMsg = document.getElementById('lic-gate-msg-2');
            if (!expiryVal) {
              subMsg.textContent = 'Please choose a date.';
              subMsg.style.color = '#FF8B8B';
              return;
            }
            subMsg.textContent = 'Activating...';
            subMsg.style.color = 'rgba(255,255,255,0.6)';

            const finalRes = await License.activate(key, expiryVal);
            if (finalRes.valid) {
              subMsg.textContent = 'Activated! Loading app...';
              subMsg.style.color = '#88F7A7';
              setTimeout(() => init(true), 600);
            } else {
              subMsg.textContent = finalRes.reason || 'Failed to activate';
              subMsg.style.color = '#FF8B8B';
            }
          });
        }, 300);
      } else {
        // Direct activation (e.g. demo key)
        gateMsg.textContent = 'Demo Activated! Resetting & Loading...';
        gateMsg.style.color = '#88F7A7';
        setTimeout(() => init(true), 600);
      }
    }

    gateBtn.addEventListener('click', handleActivation);
    gateInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleActivation();
    });
  }

  async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try { await navigator.serviceWorker.register('./sw.js'); } catch (e) { console.warn('SW registration failed', e); }
    }
  }

  async function init(skipGate = false) {
    if (!skipGate) {
      const ok = await checkLicenseGate();
      if (!ok) return;
    }
    
    // Request persistent storage so browser doesn't evict DB on low space
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(granted => {
        if (granted) console.log('Persistent storage granted');
      }).catch(e => console.warn('Storage persist failed', e));
    }

    renderShell();
    registerRoutes();
    window.__settings = await Repo.getSettings();
    Router.init();
    registerServiceWorker();
  }

  return { init, openMoreSheet };
})();

window.App = App;

document.addEventListener('DOMContentLoaded', () => App.init());
