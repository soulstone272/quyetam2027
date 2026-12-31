/* Đăng nhập Google cho trang LED và trang quản trị */
async function staff(onReady, what) {
  const $ = i => document.getElementById(i), say = s => { $('loginMsg').textContent = s || '' };
  try {
    firebase.initializeApp(await firebaseConfig());
    const auth = firebase.auth(), db = firebase.firestore();
    if (LOCAL) { auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true }); db.useEmulator('127.0.0.1', 8080) }
    let off = null;
    $('loginBtn').onclick = async () => {
      say('');
      if (auth.currentUser) await auth.signOut();
      const g = new firebase.auth.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
      auth.signInWithPopup(g).catch(e => say(e.code === 'auth/popup-blocked' ? 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi bấm lại.' : e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? '' : e.code === 'auth/operation-not-allowed' ? 'Chưa bật đăng nhập Google trong Firebase (mục Authentication).' : 'Chưa đăng nhập được (' + (e.code || e.message) + ').'));
    };
    auth.onAuthStateChanged(async u => {
      if (off) { off(); off = null }
      if (!u) { $('login').hidden = false; return }
      say('Đang kiểm tra quyền…');
      off = onReady(db, u, {
        ok() { $('login').hidden = true; say('') },
        denied() { $('login').hidden = false; say(`Tài khoản ${u.email} chưa được cấp quyền mở ${what}. Thêm email này vào firestore.rules rồi cập nhật lại, hoặc chọn tài khoản khác.`) }
      });
    });
  } catch (e) { say(e.message) }
}
