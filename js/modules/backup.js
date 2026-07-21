// =========================================================
// MS StoneLine — Backup & Restore
// =========================================================

const Backup = (() => {
  async function exportData() {
    UI.loading('Preparing backup…');
    try {
      const payload = await Repo.exportAll();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `msstoneline-backup-${dayjs().format('YYYY-MM-DD-HHmm')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      UI.closeLoading();
      UI.success('Backup exported');
    } catch (e) {
      UI.closeLoading();
      UI.error('Export failed');
    }
  }

  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const ok = await UI.confirm({
      title: 'Restore from backup?',
      text: 'This replaces ALL current data with the contents of the selected file. This cannot be undone.',
      danger: true, confirmText: 'Restore'
    });
    if (!ok) { e.target.value = ''; return; }
    UI.loading('Restoring data…');
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      await Repo.importAll(payload);
      UI.closeLoading();
      UI.success('Data restored');
      Router.navigate('/dashboard');
    } catch (err) {
      UI.closeLoading();
      UI.error('Invalid backup file');
    }
    e.target.value = '';
  }

  return { exportData, importData };
})();

window.Backup = Backup;
