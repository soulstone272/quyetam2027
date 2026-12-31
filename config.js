/* ====== CHỮ, MÀU VÀ LOGO: chỉ cần sửa file này ====== */
window.CFG = {
  text: {
    title: 'QUYẾT TÂM 2027',
    label100: 'CAM KẾT', label120: 'BỨT PHÁ',
    who: 'người', // từ dùng để đếm trên LED
    phonePick: 'Chọn khối, rồi chọn tên hoặc đơn vị của bạn.',
    scan: 'QUÉT MÃ ĐỂ CHECK-IN',
    under100: '100% cam kết', under120: '120% bứt phá',
    end1: 'CHUNG MỘT QUYẾT TÂM', end2: 'BỨT PHÁ',
    phoneTitle: 'Quyết tâm 2027',
    phoneAsk: 'Quyết tâm năm 2027 của bạn là gì?',
    btn100: 'Cam kết, đã nói là làm', btn120: 'Bứt phá, không giới hạn',
    phoneDone: 'Nhìn lên màn hình lớn để thấy tên bạn nhé!'
  },
  // Màu theo thứ tự đỏ, xanh lá, xanh dương (0 đến 255); "light" là màu chữ phụ
  color: {
    c100: [47, 160, 255], light100: '#a9e0ff',
    c120: [178, 84, 255], light120: '#ecc4ff',
    done: [40, 225, 180], lightDone: '#8dffe0',
    left: [255, 150, 60], lightLeft: '#ffc48a'
  },
  // Chép ảnh logo (PNG nền trong) vào thư mục public rồi ghi tên file, ví dụ 'logo.png'
  logo: '',
  // Số ô trống trên LED khi chưa nhập danh sách
  total: 60,
  // Cấu hình Firebase (không phải bí mật)
  firebase: {
    apiKey: 'AIzaSyBBk2HN8kxig_FoxwYaUranUWXttk790sU',
    authDomain: 'cam-ket-2027.firebaseapp.com',
    projectId: 'cam-ket-2027',
    appId: '1:425699748851:web:b197037b1ac6efd00f0086'
  },
  // Để trống: mã QR dùng chính địa chỉ của trang này
  checkinUrl: ''
};
