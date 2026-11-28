const root = document.documentElement;
const main = document.querySelector('main');
const feedback = document.querySelector('#feedback');
const environment = document.querySelector('#fixture-state');
const profile = { name: '', sports: ['Cầu lông', 'Chạy bộ'], city: 'TP. Hồ Chí Minh' };
const fixtures = [
  { id: 'long', sport: 'Cầu lông', title: 'Đánh đôi sau giờ làm', time: 'Thứ Tư · 19:00–21:00', place: 'Nhà thi đấu Phú Thọ', facts: 'TB–TB+ · 70.000 đ/người · Còn 2 chỗ', reasons: 'Môn bạn chọn · Đúng tối Thứ Tư' },
  { id: 'chay', sport: 'Chạy bộ', title: 'Chạy nhẹ một vòng Gia Định', time: 'Chủ Nhật · 06:30', place: 'Cổng Hoàng Minh Giám', facts: 'Nhịp 6:45–7:15/km · Miễn phí · Còn 4 chỗ', reasons: 'Môn bạn chọn · Khu vực thường chơi' },
  { id: 'tennis', sport: 'Tennis', title: 'Rally cuối tuần', time: 'Chủ Nhật · 16:30', place: 'Cụm sân Phú Thọ', facts: 'NTRP 3.0–3.5 · 100.000 đ/người · Còn 1 chỗ', reasons: '' },
];
const palettes = { emerald: 'SportMap Emerald', forest: 'Forest Trail', ocean: 'Ocean Surf', ivory: 'Warm Ivory', mint: 'Glass Mint' };
let step = 1;
let mode = 'personalized';
let preferences = { palette: 'emerald', theme: 'light', mascot: 'visible', motion: 'system' };
let current = '';

const actions = (...buttons) => `<div class="actions">${buttons.join('')}</div>`;
const button = (label, action, primary = false) => `<button type="button" data-do="${action}"${primary ? ' class="primary"' : ''}>${label}</button>`;
const companion = state => `<img class="companion" data-state="${state}" width="48" height="48" loading="lazy" alt="" src="../../../apps/web/public/v6/companion.webp">`;
const card = game => `<article class="${game.id === 'long' ? 'highlight' : ''}"><p class="eyebrow">${game.sport}</p><h2><a href="#${game.id}">${game.title}</a></h2><p>${game.time}<br>${game.place}</p><p>${game.facts}</p>${mode === 'personalized' && game.reasons ? `<details><summary>${game.reasons}</summary><p>Gợi ý dựa trên sở thích đã chọn và thông tin buổi chơi mẫu.</p></details>` : ''}</article>`;

function discover() {
  const state = environment.value;
  return `<h1>Khám phá</h1><div class="controls"><input class="search" type="search" aria-label="Tìm kèo, sân hoặc khu vực" placeholder="Tìm kèo, sân hoặc khu vực" id="search"><button type="button" data-do="area">${state === 'empty' ? 'Điện Biên' : 'TP. Hồ Chí Minh'}</button></div>
    <div class="controls"><button type="button" data-do="personalized" aria-pressed="${mode === 'personalized'}">Dành cho bạn</button><button type="button" data-do="all" aria-pressed="${mode === 'all'}">Tất cả</button><label><select id="sport" aria-label="Môn"><option value="">Tất cả môn</option>${fixtures.map(g => `<option>${g.sport}</option>`).join('')}</select></label></div>
    <div class="layout"><section aria-label="Kết quả"><h2>${mode === 'personalized' ? 'Phù hợp với bạn' : 'Kèo sắp tới'}</h2><div id="results"></div></section><aside><article><h2>Buổi tiếp theo của bạn</h2><p>Nhóm cầu lông · Thứ Sáu, 18:30</p><a href="#activity">Xem Hoạt động</a></article>${actions(button('Góp ý', 'feedback'), button('Thử thiết lập hồ sơ', 'onboarding'))}</aside></div>`;
}

function showResults() {
  const results = document.querySelector('#results');
  if (!results) return;
  const search = document.querySelector('#search').value.trim().toLocaleLowerCase('vi');
  const sport = document.querySelector('#sport').value;
  const filtered = fixtures.filter(game => (!sport || sport === game.sport) && `${game.title} ${game.place}`.toLocaleLowerCase('vi').includes(search) && (mode === 'all' || search || sport || profile.sports.includes(game.sport)));
  if (environment.value === 'error') {
    results.innerHTML = `<article role="alert"><h2>Chưa tải được kèo</h2><p>Thử lại để tải danh sách trong khu vực này.</p>${button('Thử lại', 'retry', true)}</article>`;
  } else if (environment.value === 'empty' || !filtered.length) {
    results.innerHTML = `<article>${companion('idle')}<h2>Chưa có kèo phù hợp</h2><p>Thử đổi khu vực hoặc xem thêm môn.</p>${actions(button('Đổi khu vực', 'area'), button('Xem tất cả', 'all'))}</article>`;
  } else results.innerHTML = filtered.map(card).join('');
}

function onboarding() {
  const sports = ['Bóng đá', 'Cầu lông', 'Pickleball', 'Tennis', 'Bóng rổ', 'Bi-a', 'Chạy bộ', 'Đạp xe', 'Bơi'];
  const cities = ['TP. Hồ Chí Minh', 'Hà Nội', 'Điện Biên'];
  const headings = ['Bạn muốn chơi gì?', 'Bạn thường chơi ở đâu?', 'Bạn thường rảnh khi nào?'];
  return `<div class="panel">${companion(step === 1 ? 'hello' : 'idle')}<p class="eyebrow">Bước ${step} / 3</p><h1>${headings[step - 1]}</h1><form id="onboarding-form">
    ${step === 1 ? `<label>Tên hiển thị<input required maxlength="32" id="nickname"></label><fieldset><legend>Chọn 1–5 môn thường chơi</legend>${sports.map(sport => `<label><input name="sports" type="checkbox" value="${sport}" ${profile.sports.includes(sport) ? 'checked' : ''}>${sport}</label>`).join('')}</fieldset>` : step === 2 ? `<label>Tỉnh, thành phố<select id="city" required>${cities.map(city => `<option${city === profile.city ? ' selected' : ''}>${city}</option>`).join('')}</select></label><p>Chọn nơi bạn muốn chơi. Khu vực cấp tỉnh dùng được cho gợi ý.</p>` : '<label>Khung giờ<select><option>Chưa chọn</option><option>Tối trong tuần</option><option>Sáng cuối tuần</option></select></label><p>Trình độ và lịch riêng từng môn có thể thêm sau.</p>'}
    <p id="profile-error" role="alert" hidden>Chọn từ 1 đến 5 môn.</p><div class="actions">${step > 1 ? button('Quay lại', 'back') : ''}<button class="primary">${step === 3 ? 'Khám phá kèo phù hợp' : 'Tiếp tục'}</button>${button(step === 3 ? 'Bỏ qua bước này' : 'Khám phá trước', 'skip')}</div></form></div>`;
}

function settings() {
  return `<h1>Cài đặt</h1><div class="layout"><section class="panel"><h2>Giao diện</h2><form id="appearance"><label>Phong cách màu<select name="palette">${Object.entries(palettes).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></label><label>Chế độ sáng tối<select name="theme"><option value="light">Sáng</option><option value="dark">Tối</option><option value="system">Theo thiết bị</option></select></label><label>Chuyển động<select name="motion"><option value="system">Theo thiết bị</option><option value="reduced">Giảm</option><option value="off">Tắt trang trí</option></select></label><label><input name="mascot" type="checkbox" value="hidden">Ẩn linh vật</label><div class="actions"><button class="primary">Lưu giao diện mẫu</button>${button('Hoàn tác', 'undo')}</div></form></section><aside><article class="highlight">${companion('hello')}<h2>Xem trước</h2><p>Đổi màu rồi mở Khám phá, Bạn chơi hoặc Hoạt động.</p>${button('Góp ý', 'feedback')}</article></aside></div>`;
}

function render(focus = false) {
  current = location.hash.slice(1) || 'explore';
  const game = fixtures.find(item => item.id === current);
  const views = {
    explore: discover,
    onboarding,
    settings,
    players: () => '<h1>Bạn chơi</h1><div class="layout"><section><article><p class="eyebrow">Cầu lông · TP. Hồ Chí Minh</p><h2>An Nhiên</h2><p>Trình TB tự khai · Thường rảnh tối Thứ Tư</p><details><summary>Vì sao được gợi ý?</summary><p>Cùng môn bạn chọn. Khung giờ trong hồ sơ có giao nhau.</p></details></article></section></div>',
    activity: () => `<h1>Hoạt động</h1><div class="layout"><section><article class="highlight"><p class="status">Cần xác nhận đổi giờ</p><h2>Nhóm cầu lông tối Thứ Sáu</h2><p>Giờ mới 18:30 · Nhà thi đấu Phú Thọ</p><details><summary>Xem thay đổi</summary><p>Chủ buổi chuyển giờ từ 19:00 lên 18:30.</p></details>${button('Xác nhận giờ mới (mẫu)', 'confirm', true)}<p id="confirmed" role="status" hidden>Đã xác nhận trên prototype.</p></article></section></div>`,
    inbox: () => '<h1>Hộp thư</h1><article><h2>Buổi chơi đổi giờ</h2><p>Nhóm cầu lông tối Thứ Sáu bắt đầu lúc 18:30.</p><a href="#activity">Xem thay đổi</a></article>',
  };
  main.innerHTML = game ? `<a href="#explore">Về Khám phá</a><h1>${game.title}</h1>${card(game)}<article><h2>Điều kiện tham gia</h2><p>Chủ buổi duyệt yêu cầu trước khi xác nhận chỗ.</p><details><summary>Thông tin buổi chơi</summary><p>Đến điểm tập trung 10 phút trước giờ.</p></details></article>${button('Xin suất (mẫu)', 'request', true)}<p role="status" id="requested" hidden>Đã thử luồng xin suất.</p>` : (views[current] ?? discover)();
  if (current === 'onboarding' && step === 1) document.querySelector('#nickname').value = profile.name;
  if (current === 'settings') restoreAppearance();
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  showResults();
  if (focus) main.focus();
}

function restoreAppearance() {
  Object.assign(root.dataset, preferences);
  const form = document.querySelector('#appearance');
  if (!form) return;
  for (const key of ['palette', 'theme', 'motion']) form.elements[key].value = preferences[key];
  form.elements.mascot.checked = preferences.mascot === 'hidden';
}

document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.go) location.hash = target.dataset.go;
  if (Object.hasOwn(target.dataset, 'close')) feedback.close();
  switch (target.dataset.do) {
    case 'area': environment.value = environment.value === 'ready' ? 'empty' : 'ready'; render(true); break;
    case 'retry': environment.value = 'ready'; render(true); break;
    case 'personalized': case 'all': mode = target.dataset.do; render(); document.querySelector(`[data-do="${mode}"]`)?.focus(); break;
    case 'feedback': document.querySelector('#feedback-context').textContent = current; feedback.showModal(); break;
    case 'onboarding': location.hash = 'onboarding'; break;
    case 'back': step -= 1; render(true); break;
    case 'skip': location.hash = 'explore'; break;
    case 'undo': restoreAppearance(); break;
    case 'confirm': document.querySelector('#confirmed').hidden = false; target.disabled = true; break;
    case 'request': document.querySelector('#requested').hidden = false; target.disabled = true; break;
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'search' || event.target.id === 'sport') showResults();
  if (event.target.form?.id === 'appearance') {
    const form = event.target.form;
    const values = Object.fromEntries(new FormData(form));
    Object.assign(root.dataset, { mascot: 'visible', ...values });
  }
});
document.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'onboarding-form') {
    if (step === 1) {
      const values = new FormData(event.target).getAll('sports');
      if (values.length < 1 || values.length > 5) { document.querySelector('#profile-error').hidden = false; return; }
      profile.name = document.querySelector('#nickname').value;
      profile.sports = values;
    }
    if (step === 2) profile.city = document.querySelector('#city').value;
    if (step === 3) { location.hash = 'explore'; return; }
    step += 1;
    render(true);
  }
  if (event.target.id === 'appearance') preferences = { mascot: 'visible', ...Object.fromEntries(new FormData(event.target)) };
  if (event.target.id === 'feedback-form') {
    const thanks = document.querySelector('#thanks');
    thanks.innerHTML = `${companion('thanks')}Đã thử gửi trên prototype. ${button('Đóng', 'end-feedback')}`;
    thanks.querySelector('button').addEventListener('click', () => feedback.close());
    thanks.hidden = false;
    event.target.reset();
  }
});
environment.addEventListener('change', () => render());
window.addEventListener('hashchange', () => render(true));
render();
