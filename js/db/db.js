// =========================================================
// MS StoneLine — IndexedDB layer (Dexie)
// Single source of truth for all persisted data.
// =========================================================

const db = new Dexie('StoneLineDB');

db.version(1).stores({
  customers: '++id, name, phone, createdAt',
  sites: '++id, customerId, workType, createdAt',
  products: '++id, name, barcode, category, type, createdAt',
  bills: '++id, customerId, siteId, date, status, createdAt',
  billItems: '++id, billId, productId',
  payments: '++id, billId, customerId, date',
  expenses: '++id, category, date, createdAt',
  settings: 'id',
  meta: 'key'
});

db.version(2).stores({
  quotations: '++id, customerId, siteId, date, status, createdAt',
  quotationItems: '++id, quotationId, productId',
  suppliers: '++id, name, phone, createdAt'
});

db.version(3).stores({
  employees: '++id, name, role, salaryType, createdAt',
  employeeLedger: '++id, employeeId, date, type'
});

db.version(4).stores({
  purchases: '++id, supplierId, date',
  purchaseItems: '++id, purchaseId, productId',
  supplierLedger: '++id, supplierId, date, type'
});

// ---- Convenience repository objects -----------------------------------

const Repo = {
  // Employees ------------------------------------------------------------
  async listEmployees() { return db.employees.orderBy('name').toArray(); },
  async getEmployee(id) { return db.employees.get(Number(id)); },
  async saveEmployee(data) {
    if (data.id) { await db.employees.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.employees.add(data);
  },
  async deleteEmployee(id) {
    id = Number(id);
    await db.employeeLedger.where('employeeId').equals(id).delete();
    await db.employees.delete(id);
  },
  async getEmployeeLedger(empId) {
    return db.employeeLedger.where('employeeId').equals(Number(empId)).reverse().sortBy('date');
  },
  async addLedgerEntry(data) {
    data.date = data.date || Date.now();
    return db.employeeLedger.add(data);
  },
  async deleteLedgerEntry(id) {
    return db.employeeLedger.delete(Number(id));
  },

  // Suppliers ------------------------------------------------------------
  async listSuppliers() { return db.suppliers.orderBy('name').toArray(); },
  async getSupplier(id) { return db.suppliers.get(Number(id)); },
  async saveSupplier(data) {
    if (data.id) { await db.suppliers.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.suppliers.add(data);
  },
  async deleteSupplier(id) { 
    id = Number(id);
    await db.purchases.where('supplierId').equals(id).delete();
    await db.supplierLedger.where('supplierId').equals(id).delete();
    return db.suppliers.delete(id); 
  },
  async createPurchase(purchase, items) {
    return db.transaction('rw', db.purchases, db.purchaseItems, db.products, db.supplierLedger, async () => {
      purchase.createdAt = Date.now();
      const pId = await db.purchases.add(purchase);
      
      // Update stock
      for (const it of items) {
        it.purchaseId = pId;
        await db.purchaseItems.add(it);
        if (it.productId) {
          const prod = await db.products.get(Number(it.productId));
          if (prod && prod.type === 'material') {
            await db.products.update(prod.id, { stock: (prod.stock || 0) + (it.qty || 0) });
          }
        }
      }

      // Add to supplier ledger
      await db.supplierLedger.add({
        supplierId: purchase.supplierId,
        date: purchase.date,
        type: 'purchase',
        amount: purchase.total,
        refId: pId,
        description: `Purchase Bill #${pId}`
      });

      if (purchase.paid > 0) {
        await db.supplierLedger.add({
          supplierId: purchase.supplierId,
          date: purchase.date,
          type: 'payment',
          amount: purchase.paid,
          refId: pId,
          description: `Payment for Bill #${pId} (${purchase.paymentMethod || 'cash'})`
        });
      }

      return pId;
    });
  },
  async listPurchases({ from, to } = {}) {
    let coll = db.purchases.orderBy('date');
    let arr = await coll.toArray();
    if (from) arr = arr.filter(b => b.date >= from);
    if (to) arr = arr.filter(b => b.date <= to);
    return arr.reverse();
  },
  async getPurchase(id) { return db.purchases.get(Number(id)); },
  async getPurchaseItems(pId) { return db.purchaseItems.where('purchaseId').equals(Number(pId)).toArray(); },
  async getSupplierPurchases(supplierId) {
    return (await db.purchases.where('supplierId').equals(Number(supplierId)).toArray()).sort((a,b) => b.date - a.date);
  },
  async getSupplierLedger(supplierId) {
    return (await db.supplierLedger.where('supplierId').equals(Number(supplierId)).toArray()).sort((a,b) => a.date - b.date);
  },
  async addSupplierPayment(supplierId, amount, method, notes) {
    return db.supplierLedger.add({
      supplierId: Number(supplierId),
      date: Date.now(),
      type: 'payment',
      amount: amount,
      description: notes || `Payment (${method})`
    });
  },

  // Quotations ------------------------------------------------------------
  async createQuotation(q, items) {
    return db.transaction('rw', db.quotations, db.quotationItems, async () => {
      q.createdAt = Date.now();
      const qId = await db.quotations.add(q);
      for (const it of items) {
        it.quotationId = qId;
        await db.quotationItems.add(it);
      }
      return qId;
    });
  },
  async listQuotations({ from, to } = {}) {
    let coll = db.quotations.orderBy('date');
    let arr = await coll.toArray();
    if (from) arr = arr.filter(b => b.date >= from);
    if (to) arr = arr.filter(b => b.date <= to);
    return arr.reverse();
  },
  async getQuotation(id) { return db.quotations.get(Number(id)); },
  async getQuotationItems(qId) { return db.quotationItems.where('quotationId').equals(Number(qId)).toArray(); },
  async deleteQuotation(id) {
    id = Number(id);
    await db.quotationItems.where('quotationId').equals(id).delete();
    await db.quotations.delete(id);
  },

  // Customers ------------------------------------------------------------
  async listCustomers() {
    return db.customers.orderBy('name').toArray();
  },
  async getCustomer(id) {
    return db.customers.get(Number(id));
  },
  async saveCustomer(data) {
    if (data.id) {
      await db.customers.update(Number(data.id), data);
      return Number(data.id);
    }
    data.createdAt = Date.now();
    return db.customers.add(data);
  },
  async deleteCustomer(id) {
    id = Number(id);
    const siteIds = (await db.sites.where('customerId').equals(id).toArray()).map(s => s.id);
    await db.sites.where('customerId').equals(id).delete();
    await db.customers.delete(id);
    return siteIds;
  },
  async customerBalance(customerId) {
    const bills = await db.bills.where('customerId').equals(Number(customerId)).toArray();
    return bills.reduce((sum, b) => sum + (b.balance || 0), 0);
  },

  // Sites (customer project/site locations) --------------------------------
  async listSitesForCustomer(customerId) {
    return db.sites.where('customerId').equals(Number(customerId)).toArray();
  },
  async listAllSites() {
    return db.sites.toArray();
  },
  async getSite(id) { return db.sites.get(Number(id)); },
  async saveSite(data) {
    if (data.id) { await db.sites.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.sites.add(data);
  },
  async deleteSite(id) { return db.sites.delete(Number(id)); },

  // Products / Materials & Services -----------------------------------------
  async listProducts() { return db.products.orderBy('name').toArray(); },
  async getProduct(id) { return db.products.get(Number(id)); },
  async findProductByCode(code) {
    return db.products.where('barcode').equals(code).first();
  },
  async isBarcodeTaken(barcode, excludeId = null) {
    if (!barcode) return false;
    const match = await db.products.where('barcode').equals(barcode).first();
    if (!match) return false;
    if (excludeId && Number(match.id) === Number(excludeId)) return false;
    return true;
  },
  async saveProduct(data) {
    if (data.barcode) {
      const taken = await Repo.isBarcodeTaken(data.barcode, data.id || null);
      if (taken) {
        const err = new Error('This barcode is already used by another product.');
        err.code = 'DUPLICATE_BARCODE';
        throw err;
      }
    }
    if (data.id) { await db.products.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.products.add(data);
  },
  async deleteProduct(id) { return db.products.delete(Number(id)); },
  async lowStockProducts(threshold = null) {
    const products = await db.products.where('type').equals('material').toArray();
    return products
      .filter(p => p.trackStock && (p.stock ?? 0) <= (threshold ?? (p.lowStockThreshold ?? 5)))
      .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));
  },
  async adjustStock(productId, delta) {
    const p = await db.products.get(Number(productId));
    if (!p || !p.trackStock) return;
    const nextStock = Math.max(0, (p.stock || 0) + delta);
    await db.products.update(Number(productId), { stock: nextStock });
  },

  // Bills / Billing ------------------------------------------------------------
  async createBill(bill, items) {
    return db.transaction('rw', db.bills, db.billItems, db.payments, db.products, async () => {
      bill.createdAt = Date.now();
      const billId = await db.bills.add(bill);
      for (const it of items) {
        it.billId = billId;
        await db.billItems.add(it);
        if (it.productId) await Repo.adjustStock(it.productId, -(it.qty || 0));
      }
      if (bill.paidNow && bill.paidNow > 0) {
        await db.payments.add({
          billId, customerId: bill.customerId, amount: bill.paidNow,
          method: bill.paymentMethod || 'cash', date: bill.date
        });
      }
      return billId;
    });
  },
  async addPayment(billId, amount, method) {
    billId = Number(billId);
    return db.transaction('rw', db.bills, db.payments, async () => {
      const bill = await db.bills.get(billId);
      if (!bill) return;
      const newPaid = (bill.paid || 0) + amount;
      const newBalance = Math.max(0, bill.total - newPaid);
      await db.bills.update(billId, {
        paid: newPaid, balance: newBalance,
        status: newBalance <= 0 ? 'paid' : 'partial'
      });
      await db.payments.add({ billId, customerId: bill.customerId, amount, method, date: Date.now() });
    });
  },
  async getPaymentsForCustomer(customerId) {
    return db.payments.where('customerId').equals(Number(customerId)).toArray();
  },
  async listBills({ from, to } = {}) {
    let coll = db.bills.orderBy('date');
    let arr = await coll.toArray();
    if (from) arr = arr.filter(b => b.date >= from);
    if (to) arr = arr.filter(b => b.date <= to);
    return arr.reverse();
  },
  async getBill(id) { return db.bills.get(Number(id)); },
  async getBillItems(billId) { return db.billItems.where('billId').equals(Number(billId)).toArray(); },
  async recentBills(limit = 5) {
    const arr = await db.bills.orderBy('date').reverse().limit(limit).toArray();
    return arr;
  },

  // Expenses ------------------------------------------------------------
  async listExpenses({ from, to } = {}) {
    let arr = await db.expenses.orderBy('date').toArray();
    if (from) arr = arr.filter(e => e.date >= from);
    if (to) arr = arr.filter(e => e.date <= to);
    return arr.reverse();
  },
  async saveExpense(data) {
    if (data.id) { await db.expenses.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.expenses.add(data);
  },
  async deleteExpense(id) { return db.expenses.delete(Number(id)); },

  // Settings ------------------------------------------------------------
  async getSettings() {
    let s = await db.settings.get(1);
    if (!s) {
      s = {
        id: 1, shopName: 'MS StoneLine', logo: '', address: '', phone: '',
        receiptFooter: 'Thank you for your business!', currency: 'PKR',
        taxDefault: 0, licenseKey: '', licenseValid: false, licenseActivatedAt: null,
        contractTermsDefault: '1. 50% advance payment is required.\n2. Material breakage during labor is at client risk.\n3. Validity of this contract is 15 days.'
      };
      await db.settings.put(s);
    }
    return s;
  },
  async saveSettings(patch) {
    const cur = await Repo.getSettings();
    const next = { ...cur, ...patch, id: 1 };
    await db.settings.put(next);
    return next;
  },

  // Dashboard aggregates ------------------------------------------------------------
  async dashboardStats() {
    const startToday = dayjs().startOf('day').valueOf();
    const startMonth = dayjs().startOf('month').valueOf();
    const bills = await db.bills.toArray();
    const expenses = await db.expenses.toArray();

    const todaySales = bills.filter(b => b.date >= startToday).reduce((s, b) => s + b.total, 0);
    const monthBills = bills.filter(b => b.date >= startMonth);
    const monthSales = monthBills.reduce((s, b) => s + b.total, 0);
    const monthExpenses = expenses.filter(e => e.date >= startMonth).reduce((s, e) => s + e.amount, 0);
    
    const ledger = await db.employeeLedger.toArray();
    const monthLedger = ledger.filter(l => l.date >= startMonth && (l.type === 'payment' || l.type === 'advance'));
    const monthSalaries = monthLedger.reduce((s, l) => s + (l.amount || 0), 0);
    
    const outstanding = bills.reduce((s, b) => s + (b.balance || 0), 0);
    const customersCount = await db.customers.count();
    
    const profit = monthSales - monthExpenses - monthSalaries;
    const lowStock = await Repo.lowStockProducts(5);

    return { todaySales, monthSales, monthExpenses, monthSalaries, outstanding, customersCount, profit, lowStockCount: lowStock.length };
  },

  // Backup ------------------------------------------------------------
  async exportAll() {
    const [
      customers, sites, products, bills, billItems, payments, expenses, settings, 
      quotations, quotationItems, suppliers, employees, employeeLedger,
      purchases, purchaseItems, supplierLedger
    ] = await Promise.all([
      db.customers.toArray(), db.sites.toArray(), db.products.toArray(), db.bills.toArray(),
      db.billItems.toArray(), db.payments.toArray(), db.expenses.toArray(), db.settings.toArray(),
      db.quotations.toArray(), db.quotationItems.toArray(), db.suppliers.toArray(), db.employees.toArray(), db.employeeLedger.toArray(),
      db.purchases.toArray(), db.purchaseItems.toArray(), db.supplierLedger.toArray()
    ]);
    return {
      exportedAt: new Date().toISOString(),
      version: 4,
      data: { customers, sites, products, bills, billItems, payments, expenses, settings, quotations, quotationItems, suppliers, employees, employeeLedger, purchases, purchaseItems, supplierLedger }
    };
  },
  async importAll(payload) {
    const d = payload.data || payload;
    await db.transaction('rw', db.customers, db.sites, db.products, db.bills, db.billItems, db.payments, db.expenses, db.settings, db.quotations, db.quotationItems, db.suppliers, db.employees, db.employeeLedger, db.purchases, db.purchaseItems, db.supplierLedger, async () => {
      await Promise.all([
        db.customers.clear(), db.sites.clear(), db.products.clear(), db.bills.clear(),
        db.billItems.clear(), db.payments.clear(), db.expenses.clear(), db.settings.clear(),
        db.quotations.clear(), db.quotationItems.clear(), db.suppliers.clear(), db.employees.clear(), db.employeeLedger.clear(),
        db.purchases.clear(), db.purchaseItems.clear(), db.supplierLedger.clear()
      ]);
      if (d.customers) await db.customers.bulkAdd(d.customers);
      if (d.sites) await db.sites.bulkAdd(d.sites);
      if (d.products) await db.products.bulkAdd(d.products);
      if (d.bills) await db.bills.bulkAdd(d.bills);
      if (d.billItems) await db.billItems.bulkAdd(d.billItems);
      if (d.payments) await db.payments.bulkAdd(d.payments);
      if (d.expenses) await db.expenses.bulkAdd(d.expenses);
      if (d.settings) await db.settings.bulkAdd(d.settings);
      if (d.quotations) await db.quotations.bulkAdd(d.quotations);
      if (d.quotationItems) await db.quotationItems.bulkAdd(d.quotationItems);
      if (d.suppliers) await db.suppliers.bulkAdd(d.suppliers);
      if (d.employees) await db.employees.bulkAdd(d.employees);
      if (d.employeeLedger) await db.employeeLedger.bulkAdd(d.employeeLedger);
      if (d.purchases) await db.purchases.bulkAdd(d.purchases);
      if (d.purchaseItems) await db.purchaseItems.bulkAdd(d.purchaseItems);
      if (d.supplierLedger) await db.supplierLedger.bulkAdd(d.supplierLedger);
    });
  },
  async resetAllData() {
    await db.transaction('rw', db.customers, db.sites, db.products, db.bills, db.billItems, db.payments, db.expenses, db.settings, db.quotations, db.quotationItems, db.suppliers, db.employees, db.employeeLedger, db.purchases, db.purchaseItems, db.supplierLedger, async () => {
      await Promise.all([
        db.customers.clear(), db.sites.clear(), db.products.clear(), db.bills.clear(),
        db.billItems.clear(), db.payments.clear(), db.expenses.clear(), db.settings.clear(),
        db.quotations.clear(), db.quotationItems.clear(), db.suppliers.clear(), db.employees.clear(), db.employeeLedger.clear(),
        db.purchases.clear(), db.purchaseItems.clear(), db.supplierLedger.clear()
      ]);
    });
  }
};

window.db = db;
window.Repo = Repo;
