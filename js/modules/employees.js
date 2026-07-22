// =========================================================
// MS StoneLine — Employees & Wages Management
// =========================================================

const Employees = (() => {

  async function renderList() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/dashboard')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Labor / Staff</h1>
        <button class="icon-btn" onclick="Employees.openForm()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
      <div class="screen">
        <div class="search-bar"><input type="text" id="emp-search" placeholder="Search employees..." /></div>
        <div id="emp-list" class="stagger">
          <div class="skel skel-card"></div><div class="skel skel-card"></div>
        </div>
      </div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
    await populateList();

    GH.$('#emp-search').addEventListener('input', GH.debounce(async (e) => {
      await populateList(e.target.value.toLowerCase());
    }, 200));
  }

  async function populateList(query = '') {
    const listEl = GH.$('#emp-list');
    let emps = await Repo.listEmployees();
    if (query) {
      emps = emps.filter(e => e.name.toLowerCase().includes(query) || (e.role || '').toLowerCase().includes(query));
    }
    
    if (!emps.length) {
      listEl.innerHTML = `<div class="empty-state">
        <div class="empty-icon" style="font-size:32px;">👷</div>
        <h3>No employees found</h3>
        <p>Add your staff to manage salaries</p>
        <button class="btn btn-primary" onclick="Employees.openForm()">Add Employee</button>
      </div>`;
      return;
    }
    
    listEl.innerHTML = emps.map(e => `
      <div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/employees/${e.id}')">
        <div class="avatar">${GH.initials(e.name)}</div>
        <div class="li-body">
          <div class="li-title">${GH.escapeHtml(e.name)}</div>
          <div class="li-sub">${e.role || 'Staff'} • ${e.salaryType === 'fixed' ? 'Fixed Salary' : 'Daily Wage'}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800; font-size:14.5px; color:var(--c-primary);">${Fmt.money(e.baseSalary || 0)}</div>
        </div>
      </div>
    `).join('');
  }

  function openForm(employee = null) {
    const isEdit = !!employee;
    const body = UI.openSheet(`
      <div class="sheet-title">${isEdit ? 'Edit Employee' : 'New Employee'}<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="emp-form">
        <div class="field">
          <label>Name</label>
          <input required name="name" placeholder="John Doe" value="${isEdit ? GH.escapeHtml(employee.name) : ''}" />
        </div>
        <div class="field">
          <label>Role</label>
          <input name="role" placeholder="e.g. Cutter, Driver, Manager" value="${isEdit ? GH.escapeHtml(employee.role || '') : ''}" />
        </div>
        <div class="field-row">
          <div class="field">
            <label>Salary Type</label>
            <select name="salaryType">
              <option value="fixed" ${isEdit && employee.salaryType === 'fixed' ? 'selected' : ''}>Fixed Monthly Salary</option>
              <option value="daily" ${isEdit && employee.salaryType === 'daily' ? 'selected' : ''}>Daily Wage</option>
            </select>
          </div>
          <div class="field">
            <label>Amount (PKR)</label>
            <input required type="number" name="baseSalary" value="${isEdit ? (employee.baseSalary || '') : ''}" placeholder="0" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${isEdit ? 'Save Changes' : 'Add Employee'}</button>
      </form>
      ${isEdit ? `<button class="btn btn-outline btn-block text-danger" style="margin-top:12px; border-color:var(--c-danger);" id="del-emp-btn">Delete Employee</button>` : ''}
    `);

    body.querySelector('#emp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.baseSalary = GH.toNum(data.baseSalary, 0);
      
      if (isEdit) data.id = employee.id;
      
      UI.loading('Saving…');
      await Repo.saveEmployee(data);
      UI.closeLoading();
      UI.closeSheet();
      UI.toast('Employee saved');
      if (isEdit) renderDetail({ id: employee.id });
      else renderList();
    });

    if (isEdit) {
      body.querySelector('#del-emp-btn').addEventListener('click', async () => {
        if (await UI.confirm({ title: 'Delete Employee', text: 'Are you sure? This will remove all their ledger history as well.', danger: true })) {
          UI.loading('Deleting…');
          await Repo.deleteEmployee(employee.id);
          UI.closeLoading();
          UI.closeSheet();
          UI.success('Employee deleted');
          Router.navigate('/employees');
        }
      });
    }
  }

  async function renderDetail(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="Router.navigate('/employees')"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg></button>
        <h1>Labor Profile</h1>
        <button class="icon-btn" id="edit-emp-btn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
      </div>
      <div class="screen" id="emp-view"></div>
    `;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const emp = await Repo.getEmployee(id);
    if (!emp) { GH.$('#emp-view').innerHTML = `<div class="empty-state"><h3>Not found</h3></div>`; return; }

    GH.$('#edit-emp-btn').addEventListener('click', () => openForm(emp));

    const ledger = await Repo.getEmployeeLedger(emp.id);
    
    // Calculate balance. 
    // For fixed salary: you might add 'salary' every month manually or just track payments and advances. 
    // 'wage' = earned money (positive balance for employee). 
    // 'payment'/'advance' = money given to employee (reduces balance).
    let pendingBalance = 0;
    ledger.forEach(l => {
      if (l.type === 'wage' || l.type === 'salary') pendingBalance += l.amount;
      else if (l.type === 'payment' || l.type === 'advance') pendingBalance -= l.amount;
    });

    GH.$('#emp-view').innerHTML = `
      <div class="card" style="padding:20px; text-align:center; margin-bottom:20px; background:linear-gradient(135deg, var(--c-primary), var(--c-primary-dark)); color:#fff;">
        <div class="avatar" style="width:64px; height:64px; font-size:24px; margin:0 auto 12px; background:rgba(255,255,255,0.2); color:#fff;">${GH.initials(emp.name)}</div>
        <h2 style="font-weight:900; font-size:22px; margin-bottom:4px;">${GH.escapeHtml(emp.name)}</h2>
        <div style="font-size:13px; opacity:0.9;">${GH.escapeHtml(emp.role || 'Staff')} • ${emp.salaryType === 'fixed' ? 'Fixed Salary' : 'Daily Wage'}</div>
        <div style="margin-top:12px; font-weight:800; font-size:18px; color:var(--c-brass);">${Fmt.money(emp.baseSalary)} ${emp.salaryType === 'fixed' ? '/ mo' : '/ day'}</div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
        <div style="font-size:15px; font-weight:800; color:var(--c-ink);">Ledger Balance</div>
        <div style="font-size:20px; font-weight:900; color:${pendingBalance < 0 ? 'var(--c-danger)' : 'var(--c-primary)'};">
          ${pendingBalance < 0 ? 'Advanced: ' : 'Payable: '}${Fmt.money(Math.abs(pendingBalance))}
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:24px;">
        <button class="btn btn-primary" onclick="Employees.openLedgerForm(${emp.id}, 'payment')">Give Payment</button>
        <button class="btn btn-outline" onclick="Employees.openLedgerForm(${emp.id}, 'wage')">Add Earnings</button>
      </div>

      <div class="section-title"><span>Ledger History</span></div>
      ${ledger.length ? ledger.map(l => {
        const isAddition = (l.type === 'wage' || l.type === 'salary');
        const icon = l.type === 'advance' ? '💸' : l.type === 'payment' ? '💵' : '📈';
        const title = l.type.charAt(0).toUpperCase() + l.type.slice(1);
        return `
          <div class="list-item" style="margin-bottom:10px;">
            <div class="avatar" style="background:${isAddition ? 'rgba(34,197,94,0.1)' : 'rgba(249,115,22,0.1)'}; color:${isAddition ? '#22c55e' : '#f97316'};">${icon}</div>
            <div class="li-body">
              <div class="li-title">${title}</div>
              <div class="li-sub">${Fmt.date(l.date)}${l.siteId ? ' (Site Expense)' : ''}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800; font-size:14px; color:${isAddition ? 'var(--c-primary)' : 'var(--c-danger)'};">${isAddition ? '+' : '-'}${Fmt.money(l.amount)}</div>
              <button class="btn btn-sm btn-ghost text-danger" style="padding:2px; font-size:11px;" onclick="Employees.deleteLedgerEntry(${l.id}, ${emp.id})">Delete</button>
            </div>
          </div>
        `;
      }).join('') : '<div class="empty-state"><p>No ledger entries yet.</p></div>'}
    `;
  }

  async function openLedgerForm(employeeId, defaultType = 'payment') {
    const sites = await Repo.listAllSites();
    const body = UI.openSheet(`
      <div class="sheet-title">New Entry<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="ledger-form">
        <div class="field">
          <label>Type</label>
          <select name="type">
            <option value="payment" ${defaultType === 'payment' ? 'selected' : ''}>Salary Payment / Clear Dues (Reduces Payable)</option>
            <option value="advance" ${defaultType === 'advance' ? 'selected' : ''}>Advance Payment (Reduces Payable)</option>
            <option value="wage" ${defaultType === 'wage' ? 'selected' : ''}>Add Daily Wage (Increases Payable)</option>
            <option value="salary" ${defaultType === 'salary' ? 'selected' : ''}>Add Monthly Salary (Increases Payable)</option>
          </select>
        </div>
        <div class="field">
          <label>Link to Project / Site (Optional)</label>
          <select name="siteId">
            <option value="">-- No Site (General) --</option>
            ${sites.map(s => `<option value="${s.id}">${GH.escapeHtml(s.address)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Amount (PKR)</label>
          <input required type="number" name="amount" placeholder="0" />
        </div>
        <div class="field">
          <label>Date</label>
          <input required type="date" name="date" value="${new Date().toISOString().split('T')[0]}" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Entry</button>
      </form>
    `);

    body.querySelector('#ledger-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.amount = GH.toNum(data.amount, 0);
      data.employeeId = employeeId;
      data.siteId = data.siteId ? Number(data.siteId) : null;
      data.date = new Date(data.date).getTime();
      
      UI.loading('Saving…');
      await Repo.addLedgerEntry(data);
      if (data.siteId && (data.type === 'wage' || data.type === 'payment')) {
        // Automatically log this as a site expense to calculate true site profitability
        await Repo.saveExpense({
          category: 'Salaries',
          amount: data.amount,
          date: data.date,
          siteId: data.siteId,
          notes: 'Labor/Staff: ' + (await Repo.getEmployee(employeeId)).name
        });
      }
      UI.closeLoading();
      UI.closeSheet();
      UI.toast('Entry saved');
      renderDetail({ id: employeeId });
    });
  }

  async function deleteLedgerEntry(entryId, empId) {
    if (await UI.confirm({ title: 'Delete Entry', text: 'Are you sure you want to remove this ledger entry?', danger: true })) {
      await Repo.deleteLedgerEntry(entryId);
      UI.success('Entry deleted');
      renderDetail({ id: empId });
    }
  }

  return { renderList, renderDetail, openForm, openLedgerForm, deleteLedgerEntry };
})();

window.Employees = Employees;
