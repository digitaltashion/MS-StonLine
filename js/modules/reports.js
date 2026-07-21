// =========================================================
// MS StoneLine — Reports
// =========================================================

const Reports = (() => {
  let chartInstance = null;
  let range = 'week';

  async function render() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Reports</h1></div>
      <div class="screen">
        <div class="chip-row" id="range-chips">
          <div class="chip active" data-r="week">This Week</div>
          <div class="chip" data-r="month">This Month</div>
          <div class="chip" data-r="quarter">Last 90 Days</div>
          <div class="chip" data-r="all">All Time</div>
        </div>
        <div class="stat-grid" id="report-stats" style="margin-bottom:16px;">
          <div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
        <div class="card" style="margin-bottom:16px;"><canvas id="sales-chart" height="180"></canvas></div>
        <div class="section-title"><span>Expenses by category</span></div>
        <div class="card" style="margin-bottom:16px;"><canvas id="exp-chart" height="180"></canvas></div>
        <div class="section-title"><span>Top customers</span></div>
        <div id="top-customers"></div>
        <div class="section-title"><span>Top billed sites</span></div>
        <div id="top-sites"></div>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    GH.$('#range-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      GH.$all('.chip', GH.$('#range-chips')).forEach(c => c.classList.remove('active'));
      chip.classList.add('active'); range = chip.dataset.r; load();
    });
    load();
  }

  function rangeBounds() {
    const now = dayjs();
    if (range === 'week') return [now.startOf('week').valueOf(), now.endOf('day').valueOf()];
    if (range === 'month') return [now.startOf('month').valueOf(), now.endOf('day').valueOf()];
    if (range === 'quarter') return [now.subtract(90, 'day').valueOf(), now.endOf('day').valueOf()];
    return [0, now.endOf('day').valueOf()];
  }

  async function load() {
    const [from, to] = rangeBounds();
    const [bills, expenses, customers, sites] = await Promise.all([
      Repo.listBills({ from, to }), Repo.listExpenses({ from, to }), Repo.listCustomers(), Repo.listAllSites()
    ]);

    const salesTotal = bills.reduce((s, b) => s + b.total, 0);
    const expTotal = expenses.reduce((s, e) => s + e.amount, 0);
    const profit = salesTotal - expTotal;
    const outstanding = bills.reduce((s, b) => s + (b.balance || 0), 0);

    GH.$('#report-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Sales</div><div class="stat-value">${Fmt.money(salesTotal)}</div></div>
      <div class="stat-card"><div class="stat-label">Expenses</div><div class="stat-value">${Fmt.money(expTotal)}</div></div>
      <div class="stat-card"><div class="stat-label">Profit</div><div class="stat-value ${profit >= 0 ? 'text-success' : 'text-danger'}">${Fmt.money(profit)}</div></div>
      <div class="stat-card"><div class="stat-label">Outstanding</div><div class="stat-value text-brass">${Fmt.money(outstanding)}</div></div>
    `;

    drawSalesChart(bills, from, to);
    drawExpenseChart(expenses);
    drawTopCustomers(bills, customers);
    drawTopSites(bills, sites);
  }

  function drawTopSites(bills, sites) {
    const bySite = {};
    bills.forEach(b => { if (b.siteId) bySite[b.siteId] = (bySite[b.siteId] || 0) + 1; });
    const top = Object.entries(bySite).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const el = GH.$('#top-sites');
    if (!top.length) { el.innerHTML = `<div class="empty-state" style="padding:20px 8px;"><p>No site billing logged in this period.</p></div>`; return; }
    el.innerHTML = top.map(([sid, count]) => {
      const s = sites.find(ss => ss.id === Number(sid));
      return `<div class="list-item card-tap" onclick="Router.navigate('/sites/${sid}')">
        <div class="avatar">🏗️</div>
        <div class="li-body"><div class="li-title">${s ? GH.escapeHtml(s.address) : 'Unknown site'}</div><div class="li-sub">${s ? GH.escapeHtml(s.workType || '') : ''}</div></div>
        <div class="li-trail"><span class="badge badge-neutral">${count} bill${count > 1 ? 's' : ''}</span></div>
      </div>`;
    }).join('');
  }

  function drawSalesChart(bills, from, to) {
    const days = [];
    let cursor = dayjs(from).startOf('day');
    const end = dayjs(to).startOf('day');
    while (cursor.isBefore(end) || cursor.isSame(end)) { days.push(cursor.format('YYYY-MM-DD')); cursor = cursor.add(1, 'day'); if (days.length > 90) break; }
    const totals = days.map(d => bills.filter(b => dayjs(b.date).format('YYYY-MM-DD') === d).reduce((s, b) => s + b.total, 0));

    if (chartInstance) chartInstance.destroy();
    const ctx = GH.$('#sales-chart').getContext('2d');
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: days.map(d => dayjs(d).format('D MMM')),
        datasets: [{
          label: 'Sales', data: totals, borderColor: '#12615A', backgroundColor: 'rgba(18,97,90,0.12)',
          fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: '#EEF0EE' } } },
        responsive: true, maintainAspectRatio: true
      }
    });
  }

  let expChart = null;
  function drawExpenseChart(expenses) {
    const byCat = {};
    expenses.forEach(e => byCat[e.category] = (byCat[e.category] || 0) + e.amount);
    const labels = Object.keys(byCat);
    const data = Object.values(byCat);
    if (expChart) expChart.destroy();
    const ctx = GH.$('#exp-chart').getContext('2d');
    if (!labels.length) {
      GH.$('#exp-chart').parentElement.innerHTML = `<div class="empty-state" style="padding:20px 8px;"><p>No expenses in this period.</p></div>`;
      return;
    }
    expChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: ['#12615A','#F2A93B','#2F9E63','#D64545','#8A928F','#0B4A45','#C97F1E'] }] },
      options: { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
    });
  }

  function drawTopCustomers(bills, customers) {
    const byCustomer = {};
    bills.forEach(b => { if (b.customerId) byCustomer[b.customerId] = (byCustomer[b.customerId] || 0) + b.total; });
    const top = Object.entries(byCustomer).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const el = GH.$('#top-customers');
    if (!top.length) { el.innerHTML = `<div class="empty-state" style="padding:20px 8px;"><p>No customer sales in this period.</p></div>`; return; }
    el.innerHTML = top.map(([cid, total]) => {
      const c = customers.find(cc => cc.id === Number(cid));
      return `<div class="list-item card-tap" onclick="Router.navigate('/customers/${cid}')">
        <div class="avatar">${c ? GH.initials(c.name) : '?'}</div>
        <div class="li-body"><div class="li-title">${c ? GH.escapeHtml(c.name) : 'Unknown'}</div></div>
        <div class="li-trail"><div class="li-amount">${Fmt.money(total)}</div></div>
      </div>`;
    }).join('');
  }

  return { render };
})();

window.Reports = Reports;
