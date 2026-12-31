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
    if (!r.ok) throw Error('Chưa có cấu hình Firebase. Hãy tạo ứng dụng web trong dự án Firebase.');
    return r.json();
  })().catch(e => { _cfg = null; throw e });
}

/* Gọi thẳng Firestore qua REST để trang điện thoại nhẹ, mở nhanh khi mạng yếu */
class Denied extends Error {}
async function call(path, body, onRetry, query = '') {
  for (let i = 0; ; i++) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const c = await firebaseConfig(), host = LOCAL ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com';
      const r = await fetch(`${host}/v1/projects/${c.projectId}/databases/(default)/documents${path}?key=${c.apiKey}${query}`,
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

const toHub = d => ({ id: d.name.split('/').pop(), ...fields(d.fields) });
const Api = {
  async config() { const d = await call('/event/config'); return d && fields(d.fields) },
  async hub(id, onRetry) { const d = await call('/hubs/' + id, null, onRetry); return d && toHub(d) },
  async hubs(onRetry) { const d = await call('/hubs', null, onRetry, '&pageSize=300'); return ((d && d.documents) || []).map(toHub).sort((a, b) => a.n - b.n) },
  async update(id, data, stamp, onRetry) {
    const c = await firebaseConfig();
    await call(':commit', { writes: [{
      update: { name: `projects/${c.projectId}/databases/(default)/documents/hubs/${id}`, fields: data },
      updateMask: { fieldPaths: Object.keys(data) },
      updateTransforms: [{ fieldPath: stamp, setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists: true }
    }] }, onRetry);
  },
  /* Bật cờ check-in của một Hub. "by" là mã riêng của máy: gửi lại từ cùng máy vẫn được coi là thành công. */
  async checkin(id, by, onRetry) {
    let denied = false;
    try { await this.update(id, { checkin: { booleanValue: true }, by: { stringValue: by } }, 't1', onRetry) }
    catch (e) { if (!(e instanceof Denied)) throw e; denied = true }
    const h = await this.hub(id, onRetry);
    if (h && h.checkin && h.by === by) return h;
    const e = Error(!h ? 'Tên này không còn trong danh sách. Hãy chọn lại.' : h.checkin ? `${h.name} đã được check-in trên máy khác. Hãy kiểm tra lại tên hoặc hỏi ban tổ chức.` : 'Chưa check-in được. Hãy bấm lại.');
    if (denied && h && !h.checkin) { const c = await this.config().catch(() => null); if (c && c.open === false) e.message = 'Check-in đang đóng. Hãy hỏi ban tổ chức nhé.' }
    e.reload = true; throw e;
  },
  /* Lựa chọn đầu tiên được giữ */
  async choose(id, by, k, onRetry) {
    try { await this.update(id, { k: { integerValue: String(k) } }, 't2', onRetry) }
    catch (e) { if (!(e instanceof Denied)) throw e }
    const h = await this.hub(id, onRetry);
    if (!h || !h.checkin || h.by !== by) { const e = Error('Lượt check-in này đã được đặt lại. Hãy chọn lại tên.'); e.gone = e.reload = true; throw e }
    if (!h.k) throw Error('Chưa lưu được lựa chọn. Hãy bấm lại.');
    return h;
  }
};
