{
const $ = i => document.getElementById(i), isTest = h => String(h.by || '').startsWith('test'), stampNow = () => firebase.firestore.FieldValue.serverTimestamp();
const BLANK = { checkin: false, k: 0, by: '', t1: null, t2: null };
let db, hubs = [], cfg = {}, simOn = false, filled = false;
const time = t => t && t.toDate ? t.toDate().toLocaleTimeString('vi-VN') : '';
const act = (msg, f) => async e => { if (e && e.preventDefault) e.preventDefault(); $(msg).textContent = 'Đang lưu…'; try { $(msg).textContent = await f() || '' } catch (x) { $(msg).textContent = x.code === 'permission-denied' ? 'Tài khoản này không có quyền.' : 'Chưa làm được: ' + x.message } };
const btn = (label, f, sure) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label;
  b.onclick = async () => { if (sure && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa'; setTimeout(() => { delete b.dataset.sure; b.textContent = label }, 4000); return } b.disabled = true; await act('aMsg', f)(); b.disabled = false }; return b };

function draw() {
  const n = f => hubs.filter(f).length;
  $('sum').replaceChildren(...[['Cần check-in', hubs.length], ['Đã check-in', n(h => h.checkin)], ['Chưa check-in', n(h => !h.checkin)], ['Chọn 100%', n(h => h.k === 100)], ['Chọn 120%', n(h => h.k === 120)]].map(([l, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(b, l); return d }));
  $('open').textContent = cfg.open === false ? 'Mở check-in' : 'Đóng check-in';
  $('tb').replaceChildren(...hubs.map(h => {
    const r = document.createElement('tr'), ref = db.doc('hubs/' + h.id), cell = (...x) => { const c = document.createElement('td'); c.append(...x); r.append(c) };
    const u = document.createElement('small'); u.textContent = h.unit || ''; cell(h.name, u);
    cell(h.checkin ? 'Rồi' + (isTest(h) ? ' (thử)' : '') : 'Chưa'); cell(h.k ? h.k + '%' : ''); cell(time(h.t1));
    const b = [];
    if (!h.checkin) b.push(btn('Check-in hộ', async () => { await ref.update({ checkin: true, by: 'quantri', t1: stampNow() }); return `Đã check-in cho ${h.name}.` }), btn('Xóa', async () => { await ref.delete(); return `Đã xóa ${h.name}.` }, true));
    else { if (!h.k) for (const k of [100, 120]) b.push(btn(`Chọn ${k}%`, async () => { await ref.update({ k, t2: stampNow() }); return `${h.name} chọn ${k}%.` })); b.push(btn('Đặt lại', async () => { await ref.update(BLANK); return `${h.name} trở về chưa check-in.` }, true)) }
    cell(...b); return r;
  }));
}
const toText = l => l.map(h => h.name + (h.unit ? '\t' + h.unit : '')).join('\n');
staff((d, u, gate) => {
  db = d;
  const offs = [
    db.collection('hubs').onSnapshot(s => { hubs = s.docs.map(x => ({ id: x.id, ...x.data({ serverTimestamps: 'estimate' }) })).sort((a, b) => a.n - b.n); if (!filled && hubs.length) { filled = true; $('gl').value = toText(hubs) } draw() }, () => {}),
    db.doc('event/config').onSnapshot(s => { cfg = s.data() || {}; draw() }, () => {})
  ];
  /* Thử quyền bằng một lần ghi thật */
  db.doc('event/config').set({ checked: stampNow() }, { merge: true }).then(() => { $('app').hidden = false; gate.ok() }, () => { $('app').hidden = true; gate.denied() });
  return () => { offs.forEach(f => f()); $('app').hidden = true };
}, 'trang quản trị');
$('out').onclick = () => firebase.auth().signOut();
async function batch(list, f) { for (let i = 0; i < list.length; i += 400) { const b = db.batch(); list.slice(i, i + 400).forEach(x => f(b, x)); await b.commit() } return list.length }

/* ---------- danh sách khách ---------- */
function parse(t) {
  const out = [];
  for (const line of t.replace(/^\ufeff/, '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    let c = (sep === '\t' ? line.split('\t') : (line.match(new RegExp(`("([^"]|"")*"|[^${sep}]*)(${sep}|$)`, 'g')) || []).map(x => x.replace(new RegExp(sep + '$'), ''))).map(x => clean(x.trim().replace(/^"|"$/g, '').replace(/""/g, '"')));
    if (/^\d+$/.test(c[0]) || norm(c[0]) === 'stt') c = c.slice(1);
    if (!c[0] || (!out.length && ['ho ten', 'ho va ten', 'ten', 'name', 'hub', 'ten hub'].includes(norm(c[0])))) continue;
    out.push({ name: c[0], unit: c[1] || '' });
  }
  return out;
}
/* Tạo sẵn mỗi tên một dòng với cờ chưa check-in; tên cũ giữ nguyên trạng thái */
$('gSave').onclick = act('gMsg', async () => {
  const l = parse($('gl').value); if (!l.length) return 'Danh sách đang trống. Muốn xóa hết, dùng mục "Đặt lại và xóa".';
  const old = new Map(); for (const h of hubs) { const k = norm(h.name); old.set(k, [...(old.get(k) || []), h]) }
  let added = 0; const ops = l.map((g, n) => { const h = (old.get(norm(g.name)) || []).shift(); if (h) return b => b.update(db.doc('hubs/' + h.id), { name: g.name, unit: g.unit, n }); added++; const id = newId(); return b => b.set(db.doc('hubs/' + id), { name: g.name, unit: g.unit, n, ...BLANK }) });
  const rest = [...old.values()].flat(), kept = rest.filter(h => h.checkin);
  for (const h of rest) if (!h.checkin) ops.push(b => b.delete(db.doc('hubs/' + h.id)));
  await batch(ops, (b, f) => f(b));
  return `Đã lưu ${l.length} tên, thêm mới ${added}, bỏ ${rest.length - kept.length}.` + (kept.length ? ` Giữ lại ${kept.length} tên đã check-in dù không còn trong danh sách: ${kept.map(h => h.name).join(', ')}.` : '');
});
$('gFile').onclick = () => $('gf').click();
$('gf').onchange = async () => { const f = $('gf').files[0]; if (f) { $('gl').value = toText(parse(await f.text())); $('gMsg').textContent = 'Đã đọc file. Xem lại rồi bấm "Lưu danh sách".' } $('gf').value = '' };
$('open').onclick = act('gMsg', async () => { const o = cfg.open === false; await db.doc('event/config').set({ open: o }, { merge: true }); return o ? 'Đã mở check-in.' : 'Đã đóng check-in. Ai đã check-in vẫn chọn được.' });

$('csv').onclick = () => {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' }, full = t => t && t.toDate ? t.toDate().toLocaleString('vi-VN') : '';
  const rows = [['STT', 'Tên', 'Nhóm', 'Check-in', 'Quyết tâm', 'Giờ check-in', 'Giờ chọn'], ...hubs.map((h, i) => [i + 1, h.name, h.unit, h.checkin ? (isTest(h) ? 'Lượt thử' : 'Rồi') : 'Chưa', h.k ? h.k + '%' : '', full(h.t1), full(h.t2)])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'ket-qua-quyet-tam-2027.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const clear = f => batch(hubs.filter(f), (b, h) => b.update(db.doc('hubs/' + h.id), BLANK));
$('wipeT').onclick = act('sMsg', async () => { simOn = false; await pause(1500); return `Đã xóa ${await clear(isTest)} lượt thử.` });
const typed = f => act('wMsg', async () => { if (norm($('cf').value) !== 'xoa') return 'Hãy gõ XOA vào ô bên cạnh trước.'; simOn = false; const m = await f(); $('cf').value = ''; return m });
$('reset').onclick = typed(async () => `Đã đặt lại ${await clear(h => h.checkin)} lượt check-in.`);
$('wipe').onclick = typed(async () => { const n = await batch(hubs.slice(), (b, h) => b.delete(db.doc('hubs/' + h.id))); $('gl').value = ''; return `Đã xóa ${n} tên và mọi kết quả.` });

/* ---------- chạy thử qua đúng đường gửi của điện thoại ---------- */
for (const b of [$('sim'), $('sim2')]) b.onclick = async () => {
  const todo = hubs.filter(h => !h.checkin), N = todo.length; if (simOn) return;
  if (!N) { $('sMsg').textContent = 'Không còn tên nào chưa check-in.'; return }
  simOn = true; $('sim').disabled = $('sim2').disabled = true; let ok = 0, bad = 0; const jobs = [];
  const say = () => { $('sMsg').textContent = `Đã xong ${ok}/${N} lượt` + (bad ? `, ${bad} lượt lỗi` : '') + (ok + bad === N ? '.' : '…') }; say();
  for (const h of todo) { if (!simOn) break;
    const by = newId('test');
    jobs.push((async () => { try { await Api.checkin(h.id, by); await pause(2500 + Math.random() * 5000); if (simOn) await Api.choose(h.id, by, Math.random() < .5 ? 100 : 120); ok++ } catch (e) { bad++ } say() })());
    if (+b.dataset.gap) await pause(+b.dataset.gap);
  }
  await Promise.all(jobs); simOn = false; $('sim').disabled = $('sim2').disabled = false;
};

/* Kiểm tra trên chính dự án Firebase thật, kể cả các quy tắc bảo mật */
$('check').onclick = async () => {
  const out = $('chk'), id = newId('test'), a = newId('test'), z = newId('test'); out.replaceChildren(); $('check').disabled = true; $('sMsg').textContent = cfg.open === false ? 'Check-in đang đóng nên vài mục sẽ báo lỗi. Hãy mở lại rồi kiểm tra.' : '';
  let fail = 0; const seen = async f => { for (let i = 0; i < 20; i++) { if (f(hubs.find(h => h.id === id))) return true; await pause(100) } return false };
  const t = async (label, f) => { const li = document.createElement('li'); out.append(li); li.textContent = 'Đang kiểm tra: ' + label; let ok = false, why = ''; try { ok = await f() } catch (e) { why = ' (' + e.message + ')' } if (!ok) fail++; li.textContent = (ok ? 'Đạt: ' : 'LỖI: ') + label + (ok ? '' : why); li.style.color = ok ? '#8dffe0' : '#ffb0b0' };
  const refused = async f => { try { await f(); return false } catch (e) { return e instanceof Denied } }, c = await firebaseConfig();
  const raw = (path, f, exists) => call(':commit', { writes: [{ update: { name: `projects/${c.projectId}/databases/(default)/documents/${path}`, fields: f }, updateMask: { fieldPaths: Object.keys(f) }, ...(exists === undefined ? {} : { currentDocument: { exists } }) }] });
  await t('Quản trị tạo được tên có sẵn', async () => { await db.doc('hubs/' + id).set({ name: 'Kiểm tra hệ thống', unit: '', n: 9999, ...BLANK }); return true });
  await t('Khách đọc được danh sách', async () => (await Api.hubs()).some(h => h.id === id && !h.checkin));
  await t('Khách bật được cờ check-in', async () => (await Api.checkin(id, a)).checkin === true);
  await t('Dữ liệu mới về trong 2 giây', () => seen(h => h && h.checkin));
  await t('Gửi lại từ cùng máy không lỗi', async () => (await Api.checkin(id, a)).by === a);
  await t('Máy khác không lấy được tên đã check-in', async () => { try { await Api.checkin(id, z); return false } catch (e) { return (await Api.hub(id)).by === a } });
  await t('Chọn được 120%', async () => (await Api.choose(id, a, 120)).k === 120);
  await t('Không đổi được lựa chọn', async () => (await Api.choose(id, a, 100)).k === 120);
  await t('Người lạ không sửa được tên', () => refused(() => raw('hubs/' + id, { name: { stringValue: 'x' } }, true)));
  await t('Người lạ không thêm được tên', () => refused(() => raw('hubs/' + newId('test'), { name: { stringValue: 'x' } }, false)));
  await t('Người lạ không sửa được cài đặt', () => refused(() => raw('event/hack', { a: { integerValue: '1' } })));
  await t('Quản trị xóa được', async () => { await db.doc('hubs/' + id).delete(); return !await Api.hub(id) });
  $('sMsg').textContent = fail ? `${fail} mục bị lỗi. Chụp màn hình này để kiểm tra.` : 'Mọi mục đều đạt.'; $('check').disabled = false;
};
}
