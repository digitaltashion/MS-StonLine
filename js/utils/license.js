// =========================================================
// MS StoneLine — Static offline license validation
// No network calls. A license key is a formatted string:
//   MSL-XXXX-XXXX-XXXX-CCCC
// where CCCC is a checksum block derived from the first
// three blocks using a simple keyed rolling hash. This lets
// the app validate keys completely offline while still
// rejecting keys that weren't generated for this product.
// =========================================================

const License = (() => {
  const SECRET = 'MSSTONELINE-2026-OFFLINE-SALT';

  function cleanKey(key) {
    return (key || '').toUpperCase().replace(/[^A-Z0-9-@.]/g, '').trim();
  }

  function rollingChecksum(str) {
    let hash = 0;
    const seed = SECRET + str;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    let h = hash;
    for (let i = 0; i < 4; i++) {
      out += chars[h % chars.length];
      h = Math.floor(h / chars.length);
    }
    return out;
  }

  function isValidFormat(key) {
    return /^MSL-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key);
  }

  function validate(rawKey) {
    const key = cleanKey(rawKey);
    if (key === 'DEMO@DPOS') {
      return { valid: true, key: 'demo@dpos', type: 'demo' };
    }
    if (!isValidFormat(key)) return { valid: false, reason: 'Key format looks incorrect.' };
    const parts = key.split('-');
    const body = parts.slice(1, 4).join('-');
    const expectedChecksum = rollingChecksum(body);
    const givenChecksum = parts[4];
    if (expectedChecksum !== givenChecksum) {
      return { valid: false, reason: 'This key was not issued for MS StoneLine.' };
    }
    return { valid: true, key, type: 'full' };
  }

  function generateDemoKey(seedText = 'DEMO') {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    function block(input) {
      let h = 0;
      for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) >>> 0;
      let out = '';
      for (let i = 0; i < 4; i++) { out += chars[h % chars.length]; h = Math.floor(h / chars.length); }
      return out;
    }
    const b1 = block(seedText + '1');
    const b2 = block(seedText + '2');
    const b3 = block(seedText + '3');
    const body = `${b1}-${b2}-${b3}`;
    const checksum = rollingChecksum(body);
    return `MSL-${body}-${checksum}`;
  }

  async function activate(rawKey, expiryDate = null) {
    const cleaned = cleanKey(rawKey);
    if (cleaned === 'DEMO@DPOS') {
      const limitVal = localStorage.getItem('msl_demo_activation_count') || '0';
      const count = parseInt(limitVal, 10);
      if (count >= 3) {
        return { valid: false, reason: 'Demo key limit reached (Max 3 times in this browser).' };
      }
      localStorage.setItem('msl_demo_activation_count', (count + 1).toString());
      const nextSettings = await Repo.saveSettings({
        licenseKey: 'demo@dpos',
        licenseValid: true,
        licenseActivatedAt: Date.now(),
        licenseType: 'demo',
        licenseExpiry: Date.now() + 24 * 60 * 60 * 1000
      });
      window.__settings = nextSettings;
      return { valid: true, key: 'demo@dpos', type: 'demo' };
    }

    const result = validate(rawKey);
    if (!result.valid) return result;

    if (!expiryDate) {
      return { valid: true, needExpiry: true, key: result.key };
    }

    const expiryTime = new Date(expiryDate).getTime();
    if (isNaN(expiryTime) || expiryTime <= Date.now()) {
      return { valid: false, reason: 'Expiry date must be in the future.' };
    }

    const nextSettings = await Repo.saveSettings({
      licenseKey: result.key,
      licenseValid: true,
      licenseActivatedAt: Date.now(),
      licenseType: 'full',
      licenseExpiry: expiryTime
    });
    window.__settings = nextSettings;
    return result;
  }

  async function checkValidity() {
    const s = await Repo.getSettings();
    if (!s.licenseValid) return { valid: false };
    if (s.licenseExpiry && Date.now() >= s.licenseExpiry) {
      if (s.licenseType === 'demo') {
        await Repo.resetAllData();
      }
      const nextSettings = await Repo.saveSettings({
        licenseKey: '',
        licenseValid: false,
        licenseActivatedAt: null,
        licenseType: '',
        licenseExpiry: null
      });
      window.__settings = nextSettings;
      return { valid: false, reason: s.licenseType === 'demo' ? 'Demo license expired. Database has been reset.' : 'License expired.' };
    }
    return { valid: true };
  }

  async function isActivated() {
    const status = await checkValidity();
    return status.valid;
  }

  return { validate, activate, isActivated, checkValidity, generateDemoKey, cleanKey };
})();

window.License = License;
