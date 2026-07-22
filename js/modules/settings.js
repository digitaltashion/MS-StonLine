// =========================================================
// MS StoneLine — Settings
// =========================================================

const SettingsPage = (() => {
  async function render() {
    if (window.__licenseTimer) {
      clearInterval(window.__licenseTimer);
      window.__licenseTimer = null;
    }

    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Settings</h1>
      </div>
      <div class="screen" id="settings-content"><div class="skel skel-card"></div><div class="skel skel-card"></div></div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const s = await Repo.getSettings();
    window.__settings = s;

    GH.$('#settings-content').innerHTML = `
      <div class="section-title"><span>Shop Profile</span></div>
      <form id="shop-form" class="card">
        <div class="field"><label>Shop name</label><input name="shopName" value="${GH.escapeHtml(s.shopName || '')}" /></div>
        <div class="field"><label>Address</label><input name="address" value="${GH.escapeHtml(s.address || '')}" /></div>
        <div class="field"><label>Phone</label><input name="phone" value="${GH.escapeHtml(s.phone || '')}" /></div>
        <div class="field"><label>Website</label><input name="website" placeholder="www.msstoneline.com" value="${GH.escapeHtml(s.website || '')}" /></div>
        <div class="field"><label>Receipt footer</label><textarea name="receiptFooter">${GH.escapeHtml(s.receiptFooter || '')}</textarea></div>
        <div class="field-row">
          <div class="field"><label>Currency</label>
            <select name="currency">
              ${['PKR','USD','EUR','GBP','INR','AED','SAR'].map(c => `<option ${s.currency === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Default tax %</label><input name="taxDefault" type="number" value="${s.taxDefault || 0}" /></div>
        </div>
        
        <div class="divider" style="margin:16px 0;"></div>
        <div class="section-title" style="margin-bottom:12px; font-size:14px;"><span>Contract Defaults</span></div>
        <div class="field"><label>Terms &amp; Conditions (Contract Agreement)</label><textarea name="contractTermsDefault" style="min-height:80px;">${GH.escapeHtml(s.contractTermsDefault || '')}</textarea></div>
        
        <button type="submit" class="btn btn-primary btn-block">Save Settings</button>
      </form>

      <div class="section-title"><span>License</span></div>
      <div class="card">
        ${s.licenseValid
          ? `<div class="toast-lic" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
               <span class="badge badge-success" style="background:var(--c-success-bg); color:var(--c-success); border:1px solid rgba(47,158,99,0.2); padding: 4px 8px; border-radius: 6px;">Active</span>
               <span id="lic-timer" class="badge" style="background:var(--c-warning-bg); color:var(--c-brass); font-family:var(--f-mono); font-size:12px; font-weight:700; border:1px solid rgba(249,115,22,0.2); padding: 4px 8px; border-radius: 6px;">Calculating...</span>
             </div>
             <div style="font-size:13px; display:flex; flex-direction:column; gap:4px; margin-top:10px;">
               <div class="text-soft">License Type: <strong style="color:var(--c-ink);">${s.licenseType === 'demo' ? '24hr Demo Trial' : 'Full License'}</strong></div>
               <div class="text-soft">Expires On: <strong style="color:var(--c-ink);">${Fmt.dateTime ? Fmt.dateTime(s.licenseExpiry) : Fmt.date(s.licenseExpiry)}</strong></div>
               <div class="mono text-faint" style="margin-top:6px; font-size:12px;">MSL-••••-••••-••••-${s.licenseKey ? GH.escapeHtml(s.licenseKey.split('-').pop()) : ''}</div>
             </div>`
          : `<p class="text-soft" style="margin:0 0 10px; font-size:13px;">Enter your license key to unlock the app.</p>
             <div class="field"><input id="lic-input" type="password" placeholder="MSL-••••-••••-••••-••••" class="mono" /></div>
             
             <!-- Expiry selector hidden by default -->
             <div id="lic-settings-expiry-container" style="display:none; margin-bottom:12px;">
               <label style="font-size:11px; text-transform:uppercase; font-weight:700; color:var(--c-ink-soft); display:block; margin-bottom:6px; margin-left: 2px;">Choose Expiration Date</label>
               <input id="lic-settings-expiry-input" type="date" class="form-control" style="width:100%; padding:10px 12px; border-radius:8px; border:1.5px solid var(--c-line); font-size:14px;" min="${new Date(Date.now() + 86400000).toISOString().split('T')[0]}" />
             </div>
             
             <button class="btn btn-brass btn-block" id="activate-btn">Activate License</button>`}
      </div>

      <div class="section-title"><span>Product Codes</span></div>
      <div class="card">
        <p class="text-soft" style="margin:0 0 10px; font-size:13px;">Generate and print barcodes or QR codes for all products in stock.</p>
        <button class="btn btn-primary btn-block" id="print-codes-btn">Print Product Barcodes/QRs</button>
      </div>

      <div class="section-title"><span>Backup &amp; Restore</span></div>
      <div class="card" style="display:flex; flex-direction:column; gap:10px;">
        <button class="btn btn-outline btn-block" id="export-btn">Export Data (JSON)</button>
        <label class="btn btn-outline btn-block" style="text-align:center; cursor:pointer;">
          Import Data (JSON)
          <input type="file" id="import-file" accept="application/json" style="display:none;" />
        </label>
      </div>

      <div class="section-title"><span>About</span></div>
      <div class="card text-soft" style="font-size:12.5px;">
        MS StoneLine — offline-first marble & tile business manager. All data is stored locally on this device only.
      </div>
    `;

    GH.$('#shop-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.taxDefault = GH.toNum(data.taxDefault, 0);
      await Repo.saveSettings(data);
      window.__settings = await Repo.getSettings();
      UI.success('Settings saved');
    });

    if (s.licenseValid) {
      function updateTimer() {
        const timerEl = GH.$('#lic-timer');
        if (!timerEl) return;
        const left = s.licenseExpiry - Date.now();
        if (left <= 0) {
          timerEl.textContent = 'Expired';
          if (window.__licenseTimer) clearInterval(window.__licenseTimer);
          Router.resolve();
          return;
        }
        const days = Math.floor(left / (24 * 3600 * 1000));
        const hours = Math.floor((left % (24 * 3600 * 1000)) / (3600 * 1000));
        const mins = Math.floor((left % (3600 * 1000)) / (60 * 1000));
        const secs = Math.floor((left % (60 * 1000)) / 1000);
        
        let txt = '';
        if (days > 0) txt += `${days}d `;
        if (hours > 0 || days > 0) txt += `${hours}h `;
        txt += `${mins}m ${secs}s`;
        timerEl.textContent = txt;
      }
      updateTimer();
      window.__licenseTimer = setInterval(updateTimer, 1000);
    } else {
      const actBtn = GH.$('#activate-btn');
      if (actBtn) actBtn.addEventListener('click', async () => {
        const key = GH.$('#lic-input').value.trim();
        const expiryContainer = GH.$('#lic-settings-expiry-container');
        const expiryInput = GH.$('#lic-settings-expiry-input');
        
        let expiryVal = null;
        if (expiryContainer && expiryContainer.style.display !== 'none') {
          expiryVal = expiryInput.value;
          if (!expiryVal) {
            UI.error('Please choose an expiration date.');
            return;
          }
        }
        
        const result = await License.activate(key, expiryVal);
        if (!result.valid) {
          UI.error(result.reason || 'Invalid key');
          return;
        }
        
        if (result.needExpiry) {
          expiryContainer.style.display = 'block';
          actBtn.textContent = 'Confirm & Activate';
          UI.success('Key valid. Choose expiry date to continue.');
        } else {
          UI.success('License activated successfully');
          render();
        }
      });
    }

    const printCodesBtn = GH.$('#print-codes-btn');
    if (printCodesBtn) {
      printCodesBtn.addEventListener('click', () => {
        const body = UI.openSheet(`
          <div class="sheet-title">Print Product Codes<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
          <p class="text-soft" style="margin-top:-8px; font-size:13px; margin-bottom:18px;">Select which code type you want to print for all your products.</p>
          <div style="display:flex; flex-direction:column; gap:12px;">
            <button class="btn btn-primary btn-block" id="opt-barcode-btn" style="padding:14px;">Print Barcodes</button>
            <button class="btn btn-brass btn-block" id="opt-qrcode-btn" style="padding:14px; color:#fff;">Print QR Codes</button>
          </div>
        `);
        
        body.querySelector('#opt-barcode-btn').addEventListener('click', () => {
          UI.closeSheet();
          printAllProductCodes('barcode');
        });
        
        body.querySelector('#opt-qrcode-btn').addEventListener('click', () => {
          UI.closeSheet();
          printAllProductCodes('qrcode');
        });
      });
    }

    GH.$('#export-btn').addEventListener('click', Backup.exportData);
    GH.$('#import-file').addEventListener('change', Backup.importData);
  }

  async function printAllProductCodes(type) {
    const products = await Repo.listProducts();
    if (!products.length) {
      UI.error('No products found in database.');
      return;
    }
    
    let printSection = document.getElementById('print-section');
    if (!printSection) {
      printSection = document.createElement('div');
      printSection.id = 'print-section';
      document.body.appendChild(printSection);
    }
    
    printSection.innerHTML = `
      <div style="padding: 20px; background: #fff; color: #000; min-height: 100vh;">
        <h2 style="text-align: center; font-family: sans-serif; margin-bottom: 20px; font-size: 18px; color: #000;">Product ${type === 'barcode' ? 'Barcodes' : 'QR Codes'}</h2>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 20px; font-family: sans-serif;">
          ${products.map((p, idx) => `
            <div style="border: 1px solid #ccc; padding: 12px; border-radius: 8px; text-align: center; page-break-inside: avoid; display: flex; flex-direction: column; align-items: center; justify-content: space-between; min-height: 140px; background: #fff; color: #000;">
              <div style="font-size: 11px; font-weight: bold; margin-bottom: 6px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; width: 100%; height: 28px; line-height: 1.3; color: #000;">${GH.escapeHtml(p.name)}</div>
              
              <div style="margin: 8px 0; display: flex; justify-content: center; align-items: center;">
                ${type === 'barcode' 
                  ? `<svg id="print-bc-${idx}" style="max-width: 100%;"></svg>` 
                  : `<div id="print-qr-${idx}"></div>`}
              </div>
              
              <div style="font-size: 10px; color: #555; margin-top: 4px; font-family: monospace; color: #000;">${GH.escapeHtml(p.barcode || 'N/A')}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    
    products.forEach((p, idx) => {
      const codeVal = p.barcode || 'N/A';
      if (type === 'barcode') {
        try {
          JsBarcode(`#print-bc-${idx}`, codeVal, {
            width: 1.2,
            height: 40,
            fontSize: 10,
            margin: 2
          });
        } catch (e) {
          console.warn('Barcode print fail for ' + codeVal, e);
        }
      } else {
        try {
          new QRCode(document.getElementById(`print-qr-${idx}`), {
            text: codeVal,
            width: 80,
            height: 80
          });
        } catch (e) {
          console.warn('QR print fail for ' + codeVal, e);
        }
      }
    });
    
    setTimeout(() => {
      window.print();
      printSection.remove();
    }, 500);
  }

  return { render };
})();

window.SettingsPage = SettingsPage;
