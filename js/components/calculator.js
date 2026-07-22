// =========================================================
// MS StoneLine — Measurement & Area Calculator Modal
// =========================================================

const CalculatorModal = (() => {
  function open(onApply) {
    let addRows = [{ label: 'Area 1', length: '', width: '' }];
    let subRows = [];
    let wastagePct = 0;

    function renderContent() {
      let grossArea = 0;
      addRows.forEach(r => {
        const l = GH.toNum(r.length, 0);
        const w = GH.toNum(r.width, 0);
        grossArea += (l * w);
      });

      let netDeductions = 0;
      subRows.forEach(r => {
        const l = GH.toNum(r.length, 0);
        const w = GH.toNum(r.width, 0);
        netDeductions += (l * w);
      });

      const baseNet = Math.max(0, grossArea - netDeductions);
      const wastageSqft = baseNet * (wastagePct / 100);
      const finalTotal = Math.round((baseNet + wastageSqft) * 100) / 100;

      const html = `
        <div class="sheet-title" style="margin-bottom:12px;">
          <span>📐 Measurement Calculator</span>
          <button class="icon-btn" onclick="UI.closeSheet()">✕</button>
        </div>

        <div style="max-height:60vh; overflow-y:auto; padding-right:4px;">
          <!-- ADDITIONS -->
          <div style="font-weight:800; font-size:13px; color:var(--c-primary); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <span>➕ AREAS TO ADD (L × W)</span>
            <button type="button" class="btn btn-sm btn-ghost" id="calc-add-row-btn" style="padding:2px 8px; font-size:11px;">+ Add Area</button>
          </div>
          
          <div id="calc-add-rows-container">
            ${addRows.map((r, idx) => `
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; align-items:center; background:#f9fafb; padding:8px; border-radius:8px; border:1px solid var(--c-line);">
                <input type="text" placeholder="e.g. Washroom Floor" value="${GH.escapeHtml(r.label)}" data-type="add" data-idx="${idx}" data-field="label" style="flex:1; min-width:100px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                <div style="display:flex; gap:4px; align-items:center;">
                  <input type="number" placeholder="H (ft)" value="${r.length}" data-type="add" data-idx="${idx}" data-field="length" style="width:60px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                  <span style="font-size:12px; opacity:0.6;">×</span>
                  <input type="number" placeholder="W (ft)" value="${r.width}" data-type="add" data-idx="${idx}" data-field="width" style="width:60px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                  ${addRows.length > 1 ? `<button type="button" class="btn btn-sm btn-ghost text-danger" data-remove-add="${idx}" style="padding:4px 8px;">✕</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="divider" style="margin:12px 0;"></div>

          <!-- DEDUCTIONS -->
          <div style="font-weight:800; font-size:13px; color:var(--c-danger); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <span>➖ DEDUCTIONS (Doors / Windows)</span>
            <button type="button" class="btn btn-sm btn-ghost" id="calc-sub-row-btn" style="padding:2px 8px; font-size:11px;">+ Add Deduction</button>
          </div>

          <div id="calc-sub-rows-container">
            ${subRows.map((r, idx) => `
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; align-items:center; background:#fff5f5; padding:8px; border-radius:8px; border:1px solid #fed7d7;">
                <input type="text" placeholder="e.g. Door Cut" value="${GH.escapeHtml(r.label)}" data-type="sub" data-idx="${idx}" data-field="label" style="flex:1; min-width:100px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                <div style="display:flex; gap:4px; align-items:center;">
                  <input type="number" placeholder="H (ft)" value="${r.length}" data-type="sub" data-idx="${idx}" data-field="length" style="width:60px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                  <span style="font-size:12px; opacity:0.6;">×</span>
                  <input type="number" placeholder="W (ft)" value="${r.width}" data-type="sub" data-idx="${idx}" data-field="width" style="width:60px; font-size:12px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
                  <button type="button" class="btn btn-sm btn-ghost text-danger" data-remove-sub="${idx}" style="padding:4px 8px;">✕</button>
                </div>
              </div>
            `).join('')}
            ${!subRows.length ? `<div style="font-size:11px; color:var(--c-ink-soft); font-style:italic; margin-bottom:8px;">No deductions added (e.g., doors/windows)</div>` : ''}
          </div>

          <div class="divider" style="margin:12px 0;"></div>

          <!-- WASTAGE -->
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span style="font-size:13px; font-weight:700;">Wastage / Cutting Allowance (%)</span>
            <input type="number" id="calc-wastage-input" value="${wastagePct}" placeholder="0" style="width:75px; text-align:right; font-size:13px; padding:6px 8px; border:1px solid var(--c-line); border-radius:8px;" />
          </div>

          <!-- SUMMARY CARD -->
          <div class="card" style="padding:12px; background:var(--c-surface-2); border-radius:12px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
              <span>Gross Area:</span>
              <span id="calc-gross-ui" style="font-weight:700;">${grossArea.toFixed(2)} sqft</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px; color:var(--c-danger);">
              <span>Total Deductions:</span>
              <span id="calc-deducts-ui" style="font-weight:700;">-${netDeductions.toFixed(2)} sqft</span>
            </div>
            ${wastagePct > 0 ? `
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px; color:var(--c-warning);">
                <span>Wastage (${wastagePct}%):</span>
                <span id="calc-waste-ui" style="font-weight:700;">+${wastageSqft.toFixed(2)} sqft</span>
              </div>
            ` : ''}
            <div class="divider" style="margin:6px 0;"></div>
            <div style="display:flex; justify-content:space-between; font-size:15px; font-weight:900; color:var(--c-primary);">
              <span>Final Total Net Quantity:</span>
              <span id="calc-final-ui">${finalTotal} sqft</span>
            </div>
          </div>

          <label style="display:flex; align-items:center; gap:8px; margin-bottom:14px; font-size:13px; font-weight:700; cursor:pointer; padding:4px 8px; background:#f0f9ff; border-radius:8px; color:#0369a1; border:1px solid #bae6fd;">
            <input type="checkbox" id="calc-append-check" checked style="width:16px; height:16px; accent-color:var(--c-primary);" />
            Print calculations on Bill / Quotation
          </label>
        </div>

        <button class="btn btn-primary btn-block" id="calc-apply-btn" style="padding:12px; font-weight:800;">Use Total: ${finalTotal} sqft</button>
      `;

      return { html, finalTotal };
    }

    const container = UI.openSheet('');
    
    function updateUI() {
      const { html, finalTotal } = renderContent();
      container.innerHTML = html;
      bindEvents(finalTotal);
    }

    function bindEvents(finalTotal) {
      // Inputs change handlers
      container.querySelectorAll('input[data-type]').forEach(inp => {
        inp.addEventListener('input', (e) => {
          const type = e.target.dataset.type;
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          const val = e.target.value;

          if (type === 'add') addRows[idx][field] = val;
          else if (type === 'sub') subRows[idx][field] = val;
          
          // Re-render calculations dynamically without losing focus
          const grossArea = addRows.reduce((sum, r) => sum + (GH.toNum(r.length,0) * GH.toNum(r.width,0)), 0);
          const netDeductions = subRows.reduce((sum, r) => sum + (GH.toNum(r.length,0) * GH.toNum(r.width,0)), 0);
          const baseNet = Math.max(0, grossArea - netDeductions);
          const wastageSqft = baseNet * (wastagePct / 100);
          const ft = Math.round((baseNet + wastageSqft) * 100) / 100;
          
          const applyBtn = container.querySelector('#calc-apply-btn');
          if (applyBtn) applyBtn.textContent = `Use Total: ${ft} sqft`;
          
          const grossUi = container.querySelector('#calc-gross-ui');
          if (grossUi) grossUi.textContent = `${grossArea.toFixed(2)} sqft`;
          
          const deductsUi = container.querySelector('#calc-deducts-ui');
          if (deductsUi) deductsUi.textContent = `-${netDeductions.toFixed(2)} sqft`;
          
          const wasteUi = container.querySelector('#calc-waste-ui');
          if (wasteUi) wasteUi.textContent = `+${wastageSqft.toFixed(2)} sqft`;
          
          const finalUi = container.querySelector('#calc-final-ui');
          if (finalUi) finalUi.textContent = `${ft} sqft`;
        });
      });

      const wastageInp = container.querySelector('#calc-wastage-input');
      if (wastageInp) {
        wastageInp.addEventListener('input', (e) => {
          wastagePct = GH.toNum(e.target.value, 0);
          updateUI();
        });
      }

      // Add row buttons
      const addRowBtn = container.querySelector('#calc-add-row-btn');
      if (addRowBtn) addRowBtn.addEventListener('click', () => {
        let prevL = '', prevW = '';
        if (addRows.length > 0) {
          prevL = addRows[addRows.length - 1].length;
          prevW = addRows[addRows.length - 1].width;
        }
        addRows.push({ label: `Area ${addRows.length + 1}`, length: prevL, width: prevW });
        updateUI();
      });

      const subRowBtn = container.querySelector('#calc-sub-row-btn');
      if (subRowBtn) subRowBtn.addEventListener('click', () => {
        let prevL = '', prevW = '';
        if (subRows.length > 0) {
          prevL = subRows[subRows.length - 1].length;
          prevW = subRows[subRows.length - 1].width;
        }
        subRows.push({ label: `Door/Cut ${subRows.length + 1}`, length: prevL, width: prevW });
        updateUI();
      });

      // Remove row buttons
      container.querySelectorAll('[data-remove-add]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = Number(e.currentTarget.dataset.removeAdd);
          addRows.splice(idx, 1);
          updateUI();
        });
      });

      container.querySelectorAll('[data-remove-sub]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const idx = Number(e.currentTarget.dataset.removeSub);
          subRows.splice(idx, 1);
          updateUI();
        });
      });

      // Apply button
      const applyBtn = container.querySelector('#calc-apply-btn');
      if (applyBtn) applyBtn.addEventListener('click', () => {
        let calcDetails = null;
        
        const grossArea = addRows.reduce((sum, r) => sum + (GH.toNum(r.length,0) * GH.toNum(r.width,0)), 0);
        const netDeductions = subRows.reduce((sum, r) => sum + (GH.toNum(r.length,0) * GH.toNum(r.width,0)), 0);
        const baseNet = Math.max(0, grossArea - netDeductions);
        const wastageSqft = baseNet * (wastagePct / 100);
        const currentFinalTotal = Math.round((baseNet + wastageSqft) * 100) / 100;
        
        if (container.querySelector('#calc-append-check')?.checked) {
          calcDetails = {
            areas: addRows.filter(r => r.length && r.width).map(r => ({ label: r.label, l: r.length, w: r.width })),
            deducts: subRows.filter(r => r.length && r.width).map(r => ({ label: r.label, l: r.length, w: r.width })),
            waste: wastagePct
          };
        }
        UI.closeSheet();
        if (typeof onApply === 'function') {
          onApply(currentFinalTotal, calcDetails);
        }
      });
    }

    updateUI();
  }

  return { open };
})();

window.CalculatorModal = CalculatorModal;
