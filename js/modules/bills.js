// =========================================================
// MS StoneLine — Bill detail / Receipt
// =========================================================

const BillView = (() => {
  async function render(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Bill Receipt</h1>
        <button class="icon-btn" id="share-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg></button>
      </div>
      <div class="screen" id="bill-view"><div class="skel skel-card" style="height:300px;"></div></div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const [bill, items, settings] = await Promise.all([Repo.getBill(id), Repo.getBillItems(id), Repo.getSettings()]);
    if (!bill) { root.innerHTML = `<div class="screen empty-state"><h3>Bill not found</h3></div>`; return; }
    const customer = bill.customerId ? await Repo.getCustomer(bill.customerId) : null;
    const site = bill.siteId ? await Repo.getSite(bill.siteId) : null;

    const statusMap = { paid: 'badge-success', partial: 'badge-warning', credit: 'badge-danger' };

    GH.$('#bill-view').innerHTML = `
      <div class="receipt-preview" id="receipt-node" style="padding:24px; color:#1a1a1a; background:#fff; font-family:var(--f-mono);">
        <div style="text-align:center; margin-bottom:16px;">
          <div style="font-weight:900; font-size:18px; text-transform:uppercase; letter-spacing:0.05em; color:#000; margin-bottom:4px;">${GH.escapeHtml(settings.shopName || 'MS StoneLine')}</div>
          ${settings.address ? `<div style="font-size:11.5px; color:#555;">${GH.escapeHtml(settings.address)}</div>` : ''}
          ${settings.phone ? `<div style="font-size:11.5px; color:#555; margin-top:2px;">Tel: ${GH.escapeHtml(settings.phone)}</div>` : ''}
        </div>
        
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        
        <table style="width:100%; font-size:11.5px; border-collapse:collapse; color:#333; margin-bottom:12px;">
          <tr>
            <td style="padding:2px 0; color:#777;">Invoice No:</td>
            <td style="padding:2px 0; text-align:right; font-weight:700; color:#000;">#${bill.id}</td>
          </tr>
          <tr>
            <td style="padding:2px 0; color:#777;">Date & Time:</td>
            <td style="padding:2px 0; text-align:right; color:#000;">${Fmt.dateTime(bill.date)}</td>
          </tr>
          ${customer ? `
          <tr>
            <td style="padding:2px 0; color:#777;">Customer:</td>
            <td style="padding:2px 0; text-align:right; font-weight:700; color:#000;">${GH.escapeHtml(customer.name)}</td>
          </tr>
          ${customer.phone ? `
          <tr>
            <td style="padding:2px 0; color:#777;">Phone:</td>
            <td style="padding:2px 0; text-align:right; color:#000;">${GH.escapeHtml(customer.phone)}</td>
          </tr>` : ''}
          ` : ''}
          ${site ? `
          <tr>
            <td style="padding:2px 0; color:#777;">Site:</td>
            <td style="padding:2px 0; text-align:right; color:#000;">${GH.escapeHtml(site.address)}</td>
          </tr>` : ''}
        </table>
        
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        
        <table style="width:100%; font-size:12px; border-collapse:collapse; margin-bottom:12px;">
          <thead>
            <tr style="border-bottom:1px solid #000; font-weight:700;">
              <th style="text-align:left; padding-bottom:6px;">Item & Qty</th>
              <th style="text-align:right; padding-bottom:6px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(it => `
              <tr style="border-bottom:1px solid #f5f5f5;">
                <td style="padding:8px 0; line-height:1.4;">
                  <div style="font-weight:700; color:#000;">${GH.escapeHtml(it.name)}</div>
                  <div style="font-size:11px; color:#666;">${it.qty} <span style="font-size:9px;">${GH.escapeHtml(it.unit || 'pc')}</span> x ${Fmt.money(it.price)} <span style="font-size:9px;">/${GH.escapeHtml(it.unit || 'pc')}</span></div>
                  ${it.calcDetails ? `
                    <div style="margin-top:6px; margin-bottom:4px; padding:6px; background:#fffbf0; border:1px solid #ffd8a8; border-radius:6px; font-size:10px; color:#c77600;">
                      ${it.calcDetails.areas && it.calcDetails.areas.length ? `<div style="margin-bottom:2px;"><strong style="color:#d9480f">Areas:</strong> ${it.calcDetails.areas.map(a => `${GH.escapeHtml(a.label||'Area')} (${a.l}x${a.w})`).join(', ')}</div>` : ''}
                      ${it.calcDetails.deducts && it.calcDetails.deducts.length ? `<div style="margin-bottom:2px;"><strong style="color:#d9480f">Deductions:</strong> ${it.calcDetails.deducts.map(d => `${GH.escapeHtml(d.label||'Cut')} (${d.l}x${d.w})`).join(', ')}</div>` : ''}
                      ${it.calcDetails.waste ? `<div><strong style="color:#d9480f">Wastage:</strong> +${it.calcDetails.waste}%</div>` : ''}
                    </div>
                  ` : ''}
                </td>
                <td style="text-align:right; padding:8px 0; font-weight:700; vertical-align:middle; color:#000;">${Fmt.money(it.price * it.qty)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        
        <table style="width:100%; font-size:12px; border-collapse:collapse; margin-left:auto; max-width:240px; margin-bottom:12px;">
          <tr>
            <td style="padding:4px 0; color:#555;">Subtotal:</td>
            <td style="padding:4px 0; text-align:right; font-weight:700; color:#000;">${Fmt.money(bill.subtotal)}</td>
          </tr>
          ${bill.discount ? `
          <tr>
            <td style="padding:4px 0; color:#d9534f; font-weight:700;">Discount:</td>
            <td style="padding:4px 0; text-align:right; color:#d9534f; font-weight:700;">-${Fmt.money(bill.discount)}</td>
          </tr>` : ''}
          ${bill.tax ? `
          <tr>
            <td style="padding:4px 0; color:#555;">Tax:</td>
            <td style="padding:4px 0; text-align:right; color:#000;">${Fmt.money(bill.tax)}</td>
          </tr>` : ''}
          <tr style="border-top:1px solid #ccc;">
            <td style="padding:8px 0 4px; font-weight:900; font-size:14px; color:#000;">Total:</td>
            <td style="padding:8px 0 4px; text-align:right; font-weight:900; font-size:14px; color:#000;">${Fmt.money(bill.total)}</td>
          </tr>
          <tr>
            <td style="padding:4px 0; color:#555;">Paid Amount:</td>
            <td style="padding:4px 0; text-align:right; font-weight:700; color:#5cb85c;">${Fmt.money(bill.paid)}</td>
          </tr>
          ${bill.balance > 0 ? `
          <tr style="border-top:1px dashed #ffdcdb; background:#fff8f8;">
            <td style="padding:6px; color:#d9534f; font-weight:900;">Balance Due:</td>
            <td style="padding:6px; text-align:right; color:#d9534f; font-weight:900;">${Fmt.money(bill.balance)}</td>
          </tr>` : ''}
        </table>
        
        <div style="border-top:1px dashed #ccc; margin:12px 0;"></div>
        
        ${bill.notes ? `<div style="font-size:11px; color:#555; background:#fafafa; border:1px solid #eee; padding:8px; border-radius:6px; margin-bottom:12px; line-height:1.4;"><strong>Note:</strong> ${GH.escapeHtml(bill.notes)}</div>` : ''}
        <div style="text-align:center; font-size:11.5px; font-weight:700; color:#333; margin-top:12px; letter-spacing:0.02em;">${GH.escapeHtml(settings.receiptFooter || 'Thank you!')}</div>
        <div style="text-align:center; font-size:10px; color:#888; margin-top:8px; border-top:1px dashed #eee; padding-top:6px;">Software Developed By: D POS Technologies - 03286575000</div>
      </div>
      <div style="display:flex; justify-content:center; margin-top:10px;"><span class="badge ${statusMap[bill.status]}">${bill.status.toUpperCase()}</span></div>

      ${bill.balance > 0 ? `<button class="btn btn-primary btn-block" style="margin-top:16px;" onclick="BillView.recordPayment(${bill.id})">Record Payment</button>` : ''}
      <button class="btn btn-outline btn-block" style="margin-top:10px;" onclick="window.print()">Print Receipt (Thermal)</button>
      <button class="btn btn-outline btn-block" style="margin-top:10px;" onclick="BillView.downloadPdf(${bill.id})">Download PDF (Thermal)</button>
      <button class="btn btn-brass btn-block" style="margin-top:10px;" onclick="BillView.downloadA4Pdf(${bill.id})">Download Professional A4 PDF</button>
    `;

    GH.$('#share-btn').addEventListener('click', () => sharePdf(bill.id));
  }

  async function recordPayment(billId) {
    const bill = await Repo.getBill(billId);
    const body = UI.openSheet(`
      <div class="sheet-title">Record Payment<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <p class="text-soft" style="margin-top:-8px; font-size:13px;">Balance due: <b>${Fmt.money(bill.balance)}</b></p>
      <div class="field"><label>Amount</label><input id="pay-amt" type="number" placeholder="0.00" value="${bill.balance}" /></div>
      <div class="field"><label>Method</label><select id="pay-method2"><option value="cash">Cash</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="mobile_wallet">Mobile Wallet</option></select></div>
      <button class="btn btn-primary btn-block" id="save-payment">Save Payment</button>
    `);
    body.querySelector('#save-payment').addEventListener('click', async () => {
      const amt = GH.toNum(body.querySelector('#pay-amt').value, 0);
      if (amt <= 0) { UI.error('Enter a valid amount'); return; }
      await Repo.addPayment(billId, amt, body.querySelector('#pay-method2').value);
      UI.closeSheet();
      UI.success('Payment recorded');
      render({ id: billId });
    });
  }

  async function buildPdf(billId) {
    const node = GH.$('#receipt-node');
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff' });
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'px', format: [canvas.width / 2 + 40, canvas.height / 2 + 40] });
    pdf.addImage(imgData, 'PNG', 20, 20, canvas.width / 2, canvas.height / 2);
    return pdf;
  }

  async function downloadPdf(billId) {
    UI.loading('Generating PDF…');
    try {
      const pdf = await buildPdf(billId);
      pdf.save(`bill-${billId}-thermal.pdf`);
      UI.closeLoading();
    } catch (e) { UI.closeLoading(); UI.error('Could not generate PDF'); }
  }

  async function buildA4Pdf(billId) {
    const [bill, items, settings] = await Promise.all([Repo.getBill(billId), Repo.getBillItems(billId), Repo.getSettings()]);
    const customer = bill.customerId ? await Repo.getCustomer(bill.customerId) : null;
    const site = bill.siteId ? await Repo.getSite(bill.siteId) : null;
    
    const a4 = document.createElement('div');
    a4.style.position = 'absolute';
    a4.style.left = '-9999px';
    a4.style.top = '0';
    a4.style.width = '800px';
    a4.style.minHeight = '1131px';
    a4.style.background = '#ffffff';
    a4.style.padding = '40px 50px';
    a4.style.fontFamily = 'Arial, sans-serif';
    a4.style.color = '#333';
    
    a4.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #1E3A8A; padding-bottom:20px; margin-bottom:30px;">
        <div>
          <h1 style="color:#1E3A8A; margin:0; font-size:36px; font-weight:900; letter-spacing:1px;">${GH.escapeHtml(settings.shopName || 'MS StoneLine')}</h1>
          <p style="margin:5px 0 0; color:#555; font-size:14px;">${GH.escapeHtml(settings.address)}</p>
          <p style="margin:2px 0 0; color:#555; font-size:14px;">Phone: ${GH.escapeHtml(settings.phone)}</p>
        </div>
        <div style="text-align:right;">
          <h2 style="margin:0; color:#D4AF37; font-size:28px; text-transform:uppercase;">Invoice</h2>
          <p style="margin:5px 0 0; font-size:14px;"><strong>Invoice #:</strong> ${bill.id}</p>
          <p style="margin:2px 0 0; font-size:14px;"><strong>Date:</strong> ${Fmt.dateTime(bill.date)}</p>
          <p style="margin:2px 0 0; font-size:14px;"><strong>Status:</strong> <span style="text-transform:uppercase; color:${bill.status === 'paid' ? '#2F9E63' : '#D64545'}">${bill.status}</span></p>
        </div>
      </div>
      
      <div style="display:flex; justify-content:space-between; margin-bottom:40px;">
        <div style="width:45%; background:#F8FAFC; padding:15px; border-radius:8px; border:1px solid #E2E8F0;">
          <h3 style="margin:0 0 10px; font-size:16px; color:#1E3A8A;">Billed To:</h3>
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
          ${site.workType ? `<p style="margin:0 0 5px; font-size:14px;">${GH.escapeHtml(site.workType)}</p>` : ''}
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
          ${items.map(it => `
            <tr style="border-bottom:1px solid #E2E8F0;">
              <td style="padding:12px; font-size:14px; vertical-align:top;">
                <div style="font-weight:700;">${GH.escapeHtml(it.name)}</div>
                ${it.calcDetails ? `
                  <div style="margin-top:6px; padding:8px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:6px; font-size:12px; color:#475569;">
                    ${it.calcDetails.areas && it.calcDetails.areas.length ? `<div style="margin-bottom:3px;"><strong style="color:#1E3A8A;">Areas:</strong> ${it.calcDetails.areas.map(a => `${GH.escapeHtml(a.label||'Area')} (${a.l}x${a.w})`).join(', ')}</div>` : ''}
                    ${it.calcDetails.deducts && it.calcDetails.deducts.length ? `<div style="margin-bottom:3px;"><strong style="color:#1E3A8A;">Deductions:</strong> ${it.calcDetails.deducts.map(d => `${GH.escapeHtml(d.label||'Cut')} (${d.l}x${d.w})`).join(', ')}</div>` : ''}
                    ${it.calcDetails.waste ? `<div><strong style="color:#1E3A8A;">Wastage:</strong> +${it.calcDetails.waste}%</div>` : ''}
                  </div>
                ` : ''}
              </td>
              <td style="padding:12px; text-align:center; font-size:14px; vertical-align:top;">${it.qty} <span style="font-size:11px; color:#777;">${GH.escapeHtml(it.unit || 'pc')}</span></td>
              <td style="padding:12px; text-align:right; font-size:14px; vertical-align:top;">${Fmt.money(it.price)} <span style="font-size:11px; color:#777;">/${GH.escapeHtml(it.unit || 'pc')}</span></td>
              <td style="padding:12px; text-align:right; font-size:14px; font-weight:bold; vertical-align:top;">${Fmt.money(it.price * it.qty)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="display:flex; justify-content:flex-end;">
        <table style="width:350px; border-collapse:collapse;">
          <tr>
            <td style="padding:8px; font-size:14px; color:#555;">Subtotal:</td>
            <td style="padding:8px; text-align:right; font-size:14px; font-weight:bold;">${Fmt.money(bill.subtotal)}</td>
          </tr>
          ${bill.discount ? `
          <tr>
            <td style="padding:8px; font-size:14px; color:#D64545;">Discount:</td>
            <td style="padding:8px; text-align:right; font-size:14px; font-weight:bold; color:#D64545;">-${Fmt.money(bill.discount)}</td>
          </tr>` : ''}
          ${bill.tax ? `
          <tr>
            <td style="padding:8px; font-size:14px; color:#555;">Tax:</td>
            <td style="padding:8px; text-align:right; font-size:14px; font-weight:bold;">${Fmt.money(bill.tax)}</td>
          </tr>` : ''}
          <tr style="border-top:2px solid #1E3A8A; border-bottom:2px solid #1E3A8A; background:#F8FAFC;">
            <td style="padding:12px 8px; font-size:18px; font-weight:900; color:#1E3A8A;">Total:</td>
            <td style="padding:12px 8px; text-align:right; font-size:18px; font-weight:900; color:#1E3A8A;">${Fmt.money(bill.total)}</td>
          </tr>
          <tr>
            <td style="padding:8px; font-size:14px; color:#555;">Amount Paid:</td>
            <td style="padding:8px; text-align:right; font-size:14px; font-weight:bold; color:#2F9E63;">${Fmt.money(bill.paid)}</td>
          </tr>
          ${bill.balance > 0 ? `
          <tr>
            <td style="padding:8px; font-size:15px; font-weight:900; color:#D64545;">Balance Due:</td>
            <td style="padding:8px; text-align:right; font-size:15px; font-weight:900; color:#D64545;">${Fmt.money(bill.balance)}</td>
          </tr>` : ''}
        </table>
      </div>

      <div style="margin-top:50px; padding-top:20px; border-top:1px solid #E2E8F0; font-size:12px; color:#777; text-align:center;">
        ${bill.notes ? `<p style="margin:0 0 10px;"><strong>Note:</strong> ${GH.escapeHtml(bill.notes)}</p>` : ''}
        <p style="margin:0;">${GH.escapeHtml(settings.receiptFooter || 'Thank you for your business!')}</p>
        <p style="margin:5px 0 0;">Software Developed By: D POS Technologies - 03286575000</p>
      </div>
    `;
    
    document.body.appendChild(a4);
    const canvas = await html2canvas(a4, { scale: 2, backgroundColor: '#ffffff' });
    document.body.removeChild(a4);
    
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const { jsPDF } = window.jspdf;
    
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    return pdf;
  }

  async function downloadA4Pdf(billId) {
    UI.loading('Generating A4 PDF…');
    try {
      const pdf = await buildA4Pdf(billId);
      pdf.save(`bill-${billId}-A4.pdf`);
      UI.closeLoading();
    } catch (e) { UI.closeLoading(); UI.error('Could not generate PDF'); }
  }

  function sharePdf(billId) {
    const body = UI.openSheet(`
      <div class="sheet-title">Share Format<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <p class="text-faint" style="margin-top:-10px; margin-bottom:16px;">How would you like to share this receipt?</p>
      <button class="btn btn-outline btn-block" style="margin-bottom:12px; padding:14px; text-align:left; display:flex; justify-content:space-between; align-items:center;" onclick="UI.closeSheet(); BillView.executeShare(${billId}, 'thermal')">
        <div><div style="font-weight:800; color:var(--c-ink); font-size:15px;">Thermal Receipt</div><div style="font-size:12px; color:var(--c-ink-soft); margin-top:2px;">Small, tall format for phone screens</div></div>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button class="btn btn-brass btn-block" style="margin-bottom:12px; padding:14px; text-align:left; display:flex; justify-content:space-between; align-items:center;" onclick="UI.closeSheet(); BillView.executeShare(${billId}, 'a4')">
        <div><div style="font-weight:800; font-size:15px;">Professional A4 Invoice</div><div style="font-size:12px; opacity:0.8; margin-top:2px;">Full page format, premium design</div></div>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    `);
  }

  async function executeShare(billId, format) {
    UI.loading('Preparing invoice…');
    try {
      const pdf = format === 'a4' ? await buildA4Pdf(billId) : await buildPdf(billId);
      const blob = pdf.output('blob');
      const filename = format === 'a4' ? `invoice-${billId}-A4.pdf` : `receipt-${billId}.pdf`;
      const file = new File([blob], filename, { type: 'application/pdf' });
      UI.closeLoading();
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Invoice #${billId}` });
      } else {
        pdf.save(filename);
        UI.info('Sharing not supported here — file downloaded instead');
      }
    } catch (e) { UI.closeLoading(); UI.error('Could not share invoice'); }
  }

  return { render, recordPayment, downloadPdf, downloadA4Pdf, sharePdf, executeShare };
})();

window.BillView = BillView;
