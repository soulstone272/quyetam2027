/* Phần dùng chung: chuẩn hóa tên, cấu hình Firebase, gửi dữ liệu check-in */
const norm = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const clean = s => [...String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 40).join('').trim();
const pause = t => new Promise(r => setTimeout(r, t));
const newId = (prefix = '') => { const b = crypto.getRandomValues(new Uint8Array(20 - prefix.length)); return prefix + Array.from(b, v => 'abcdefghijklmnopqrstuvwxyz234567'[v & 31]).join('') };
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

/* Khách trong danh sách mà chưa check-in. Trùng tên thì mỗi lượt check-in chỉ trừ một người. */
function missingGuests(people, guests) {
  const m = new Map();
  for (const p of people) { const n = norm(p.name); m.set(n, (m.get(n) || 0) + 1) }
  return guests.filter(q => { const n = norm(q.name), c = m.get(n) || 0; if (c) { m.set(n, c - 1); return false } return true });
}

let _cfg;
function firebaseConfig() {
  return _cfg = _cfg || (async () => {
    if (CFG.firebase && CFG.firebase.apiKey) return CFG.firebase;
    const r = await fetch('/__/firebase/init.json', { cache: 'no-store' });
    if (!r.ok) throw Error('Chưa điền cấu hình Firebase trong file config.js.');
    return r.json();
  })().catch(e => { _cfg = null; throw e });
}

/* Gọi thẳng Firestore qua REST để trang điện thoại nhẹ, mở nhanh khi mạng yếu */
class Denied extends Error {}
async function call(path, body, onRetry) {
  for (let i = 0; ; i++) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const c = await firebaseConfig(), host = LOCAL ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com';
      const r = await fetch(`${host}/v1/projects/${c.projectId}/databases/(default)/documents${path}?key=${c.apiKey}`,
        { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: stop.signal, cache: 'no-store' });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
      if (r.status === 409 || r.status === 403 || r.status === 400) throw new Denied(String(r.status));
      throw Error('HTTP ' + r.status);
    } catch (e) {
      if (e instanceof Denied) throw e;
      if (i >= 7) throw Error('Mạng đang yếu nên chưa gửi được. Hãy kiểm tra Wi-Fi hoặc 4G rồi bấm lại.');
      if (onRetry) onRetry(i + 2);
      await pause(Math.min(6000, 500 * 2 ** i) * (.6 + Math.random() * .8));
    } finally { clearTimeout(timer) }
  }
}
const plain = v => 'integerValue' in v ? +v.integerValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'mapValue' in v ? fields(v.mapValue.fields) : 'booleanValue' in v ? v.booleanValue : v.stringValue ?? v.timestampValue ?? null;
const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, plain(v)]));

const Api = {
  async event(name) { const d = await call('/event/' + name); return d && fields(d.fields) },
  async person(id, onRetry) { const d = await call('/people/' + id, null, onRetry); return d && { id, ...fields(d.fields) } },
  async write(id, data, stamp, exists, onRetry) {
    const c = await firebaseConfig();
    await call(':commit', { writes: [{
      update: { name: `projects/${c.projectId}/databases/(default)/documents/people/${id}`, fields: data },
      ...(exists ? { updateMask: { fieldPaths: Object.keys(data) } } : {}),
      updateTransforms: [{ fieldPath: stamp, setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists }
    }] }, onRetry);
  },
  /* Gửi lại cùng id không tạo thêm người */
  async checkin(id, name, unit, onRetry) {
    name = clean(name); unit = clean(unit);
    if (!name) throw Error('Bạn chưa nhập họ tên.');
    try { await this.write(id, { name: { stringValue: name }, unit: { stringValue: unit }, k: { integerValue: '0' } }, 't1', false, onRetry) }
    catch (e) {
      if (!(e instanceof Denied)) throw e;
      const old = await this.person(id, onRetry); if (old) return old;
      const cfg = await this.event('config').catch(() => null);
      throw Error(cfg && cfg.open === false ? 'Check-in đang đóng. Hãy hỏi ban tổ chức nhé.' : 'Chưa check-in được. Hãy tải lại trang và thử lại.');
    }
    return { id, name, unit, k: 0 };
  },
  /* Lựa chọn đầu tiên được giữ */
  async choose(id, k, onRetry) {
    try { await this.write(id, { k: { integerValue: String(k) } }, 't2', true, onRetry) }
    catch (e) { if (!(e instanceof Denied)) throw e }
    const now = await this.person(id, onRetry);
    if (!now) { const e = Error('Không tìm thấy lượt check-in. Hãy nhập lại tên.'); e.gone = true; throw e }
    if (!now.k) throw Error('Chưa lưu được lựa chọn. Hãy bấm lại.');
    return now;
  }
};
