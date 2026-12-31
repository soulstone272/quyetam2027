{
const $ = i => document.getElementById(i), isTest = p => p.id.startsWith('test');
let db, people = [], guests = [], cfg = {}, simOn = false;
const time = t => t && t.toDate ? t.toDate().toLocaleTimeString('vi-VN') : '';
const act = (msg, f) => async e => { if (e && e.preventDefault) e.preventDefault(); $(msg).textContent = 'Đang lưu…'; try { $(msg).textContent = await f() || '' } catch (x) { $(msg).textContent = x.code === 'permission-denied' ? 'Tài khoản này không có quyền.' : 'Chưa làm được: ' + x.message } };

function draw() {
  const left = guests.length ? missingGuests(people, guests).length : Math.max(0, (cfg.total || CFG.total) - people.length), n = k => people.filter(p => p.k === k).length;
  $('sum').replaceChildren(...[['Cần check-in', people.length + left], ['Đã check-in', people.length], ['Chưa check-in', left], ['Chọn 100%', n(100)], ['Chọn 120%', n(120)]].map(([l, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(b, l); return d }));
  $('open').textContent = cfg.open === false ? 'Mở check-in' : 'Đóng check-in';
  $('tb').replaceChildren(...people.slice().reverse().map(p => {
    const r = document.createElement('tr'); for (const v of [p.name + (isTest(p) ? ' (thử)' : ''), p.unit, p.k ? p.k + '%' : 'Chưa chọn', time(p.t1)]) { const c = document.createElement('td'); c.textContent = v; r.append(c) }
    const c = document.createElement('td'), b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Xóa';
    b.onclick = async () => { if (b.dataset.sure) { b.disabled = true; try { await db.doc('people/' + p.id).delete() } catch (e) { b.disabled = false; $('aMsg').textContent = 'Chưa xóa được ' + p.name } } else { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Xóa' }, 4000) } };
    c.append(b); r.append(c); return r;
  }));
}

staff((d, u, gate) => {
  db = d; let seenG = false;
  const offs = [
    /* Quyền quản trị được thử bằng một lần ghi thật: tài khoản LED sẽ bị từ chối */
    db.collection('people').onSnapshot(s => { people = s.docs.map(x => ({ id: x.id, ...x.data({ serverTimestamps: 'estimate' }) })).sort((a, b) => (a.t1 && a.t1.toMillis ? a.t1.toMillis() : 0) - (b.t1 && b.t1.toMillis ? b.t1.toMillis() : 0)); draw() }, () => {}),
    db.doc('event/config').onSnapshot(s => { cfg = s.data() || {}; if (document.activeElement !== $('tot')) $('tot').value = cfg.total || CFG.total; draw() }, () => {}),
    db.doc('event/guests').onSnapshot(s => { guests = (s.data() || {}).list || []; if (!seenG) { seenG = true; $('gl').value = guests.map(g => g.name + '\t' + (g.unit || '')).join('\n') } draw() }, () => {})
  ];
  db.doc('event/config').set({ checked: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).then(() => { $('app').hidden = false; gate.ok() }, () => { $('app').hidden = true; gate.denied() });
  return () => { offs.forEach(f => f()); $('app').hidden = true };
}, 'trang quản trị');
$('out').onclick = () => firebase.auth().signOut();

/* ---------- danh sách khách ---------- */
function parse(t) {
  const out = [];
  for (const line of t.replace(/^\ufeff/, '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    let c = (sep === '\t' ? line.split('\t') : (line.match(new RegExp(`("([^"]|"")*"|[^${sep}]*)(${sep}|$)`, 'g')) || []).map(x => x.replace(new RegExp(sep + '$'), ''))).map(x => clean(x.trim().replace(/^"|"$/g, '').replace(/""/g, '"')));
    if (/^\d+$/.test(c[0]) || norm(c[0]) === 'stt') c = c.slice(1);
    if (!c[0] || (!out.length && ['ho ten', 'ho va ten', 'ten', 'name'].includes(norm(c[0])))) continue;
    out.push({ name: c[0], unit: c[1] || '' });
  }
  return out;
}
$('gSave').onclick = act('gMsg', async () => { const l = parse($('gl').value); await db.doc('event/guests').set({ list: l }); return l.length ? `Đã lưu ${l.length} khách.` : 'Đã bỏ danh sách. LED sẽ dùng tổng số người.' });
$('gFile').onclick = () => $('gf').click();
$('gf').onchange = async () => { const f = $('gf').files[0]; if (f) { $('gl').value = parse(await f.text()).map(g => g.name + '\t' + g.unit).join('\n'); $('gMsg').textContent = 'Đã đọc file. Xem lại rồi bấm "Lưu danh sách".' } $('gf').value = '' };
$('tSave').onclick = act('tMsg', async () => { const n = Math.round(+$('tot').value); if (!(n > 0 && n <= 2000)) return 'Hãy nhập số từ 1 đến 2000.'; await db.doc('event/config').set({ total: n }, { merge: true }); return 'Đã lưu.' });
$('open').onclick = act('tMsg', async () => { const o = cfg.open === false; await db.doc('event/config').set({ open: o }, { merge: true }); return o ? 'Đã mở check-in.' : 'Đã đóng check-in. Người đã check-in vẫn chọn được.' });
$('add').onsubmit = act('aMsg', async () => { const n = clean($('an').value); if (!n) return 'Hãy nhập họ tên.'; const id = newId(), k = +$('ak').value; await Api.checkin(id, n, $('au').value); if (k) await Api.choose(id, k); $('an').value = $('au').value = ''; $('ak').value = '0'; return `Đã check-in cho ${n}.` });

/* ---------- xuất, xóa ---------- */
$('csv').onclick = () => {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' }, full = t => t && t.toDate ? t.toDate().toLocaleString('vi-VN') : '';
  const rows = [['STT', 'Họ tên', 'Đơn vị', 'Trạng thái', 'Quyết tâm', 'Giờ check-in', 'Giờ chọn'], ...people.map(p => [p.name, p.unit, isTest(p) ? 'Dữ liệu thử' : 'Đã check-in', p.k ? p.k + '%' : '', full(p.t1), full(p.t2)]).concat(missingGuests(people, guests).map(g => [g.name, g.unit, 'Chưa check-in', '', '', ''])).map((r, i) => [i + 1, ...r])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'ket-qua-quyet-tam-2027.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
async function remove(f) { const s = await db.collection('people').get(), l = s.docs.filter(f); for (let i = 0; i < l.length; i += 400) { const b = db.batch(); l.slice(i, i + 400).forEach(x => b.delete(x.ref)); await b.commit() } return l.length }
$('wipeT').onclick = act('sMsg', async () => { simOn = false; await pause(1500); return `Đã xóa ${await remove(x => x.id.startsWith('test'))} khách thử.` });
$('wipe').onclick = act('wMsg', async () => { if (norm($('cf').value) !== 'xoa') return 'Hãy gõ XOA vào ô bên cạnh trước.'; simOn = false; const n = await remove(() => true); await db.doc('event/guests').delete(); $('gl').value = ''; $('cf').value = ''; return `Đã xóa ${n} người và danh sách khách.` });

/* ---------- chạy thử ---------- */
const sample = i => ({ name: `${['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'][i * 7 % 10]} ${['Minh', 'Thu', 'Quang', 'Ngọc', 'Hải', 'Thanh', 'Đức', 'Phương', 'Tuấn', 'Khánh'][(i * 3 + (i / 10 | 0)) % 10]} ${['Anh', 'Hà', 'Long', 'Linh', 'Nam', 'Trang', 'Sơn', 'Mai', 'Dũng', 'Yến', 'Phúc', 'Lan'][i * 5 % 12]}`, unit: 'Khách thử' });
for (const b of [$('sim'), $('sim2')]) b.onclick = async () => {
  if (simOn) return; simOn = true; $('sim').disabled = $('sim2').disabled = true;
  const pool = missingGuests(people, guests), gap = +b.dataset.gap, jobs = []; let ok = 0, bad = 0;
  const say = () => { $('sMsg').textContent = `Đã gửi xong ${ok}/60 khách` + (bad ? `, ${bad} lượt lỗi` : '') + (ok + bad === 60 ? '.' : '…') };
  say();
  for (let i = 0; i < 60 && simOn; i++) {
    const g = pool[i] || sample(i), id = newId('test');
    jobs.push((async () => { try { await Api.checkin(id, g.name, g.unit); await pause(2500 + Math.random() * 5000); if (simOn) await Api.choose(id, Math.random() < .5 ? 100 : 120); ok++ } catch (e) { bad++ } say() })());
    if (gap) await pause(gap);
  }
  await Promise.all(jobs); simOn = false; $('sim').disabled = $('sim2').disabled = false;
};

/* Kiểm tra trên chính dự án Firebase thật, kể cả các quy tắc bảo mật */
$('check').onclick = async () => {
  const out = $('chk'), id = newId('test'); out.replaceChildren(); $('check').disabled = true; $('sMsg').textContent = '';
  let fail = 0;
  const t = async (label, f) => { const li = document.createElement('li'); out.append(li); li.textContent = 'Đang kiểm tra: ' + label; let ok = false, why = ''; try { ok = await f() } catch (e) { why = ' (' + e.message + ')' } if (!ok) fail++; li.textContent = (ok ? 'Đạt: ' : 'LỖI: ') + label + (ok ? '' : why); li.style.color = ok ? '#8dffe0' : '#ffb0b0' };
  const refused = async f => { try { await f(); return false } catch (e) { return e instanceof Denied } };
  const S = v => ({ stringValue: v }), I = v => ({ integerValue: String(v) });
  if (cfg.open === false) $('sMsg').textContent = 'Check-in đang đóng, nên bước check-in sẽ báo lỗi. Hãy mở lại rồi kiểm tra.';
  await t('Khách check-in được', async () => (await Api.checkin(id, 'Khách kiểm tra', 'Thử')).id === id && !!await Api.person(id));
  await t('LED nhận dữ liệu trong 2 giây', async () => { for (let i = 0; i < 20; i++) { if (people.some(p => p.id === id)) return true; await pause(100) } return false });
  await t('Gửi lại không tạo thêm người', async () => { await Api.checkin(id, 'Tên khác', ''); return (await Api.person(id)).name === 'Khách kiểm tra' && people.filter(p => p.id === id).length === 1 });
  await t('Chọn được 120%', async () => (await Api.choose(id, 120)).k === 120);
  await t('Không đổi được lựa chọn', async () => (await Api.choose(id, 100)).k === 120);
  await t('Tên quá 40 ký tự bị từ chối', () => refused(() => Api.write(newId('test'), { name: S('a'.repeat(41)), unit: S(''), k: I(0) }, 't1', false)));
  await t('Người lạ không xem được danh sách check-in', () => refused(() => call('/people')));
  await t('Người lạ không sửa được cấu hình', () => refused(async () => { const c = await firebaseConfig(); await call(':commit', { writes: [{ update: { name: `projects/${c.projectId}/databases/(default)/documents/event/hack`, fields: { a: I(1) } } }] }) }));
  await t('Quản trị xóa được', async () => { await db.doc('people/' + id).delete(); return !await Api.person(id) });
  $('sMsg').textContent = fail ? `${fail} mục bị lỗi. Kiểm tra lại các bước cài đặt.` : 'Mọi mục đều đạt.'; $('check').disabled = false;
};
}
