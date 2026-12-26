export const $ = (id) => document.getElementById(id);
const paths = {
  logo: 'M2 10v4m5-9v14m5-17v20m5-16v12m5-8v4',
  user: 'M19 21v-2a5 5 0 0 0-5-5h-4a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  settings:
    'M9 3l1-1h4l1 3 2 1 3-.4 2 3.6-2 2v2l2 2-2 3.6-3-.4-2 1-1 3h-4l-1-3-2-1-3 .4-2-3.6 2-2v-2l-2-2 2-3.6 3 .4L9 5z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  edit: 'M14 5l5 5m-16 11 5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16z',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0M12 18v4',
  mute: 'M2 2l20 20M9 5a3 3 0 0 1 6 0v5m-6-1v2a3 3 0 0 0 4 2.8M5 11a7 7 0 0 0 11 5.8M19 11l-.5 2M12 18v4',
  plus: 'M12 4v16M4 12h16',
  enter: 'M14 3h5q2 0 2 2v14q0 2-2 2h-5M3 12h12m-5-5 5 5-5 5',
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  silent: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  shuffle: 'M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-3M14 9q2-3 5-3h2m-3-3 3 3-3 3',
  link: 'M10 14l4-4m-3-3 3-3a4.95 4.95 0 0 1 7 7l-3 3m-5 3-3 3a4.95 4.95 0 0 1-7-7l3-3',
  headset:
    'M3 15v-3a9 9 0 1 1 18 0v4 M3 13h3q2 0 2 2v4q0 2-2 2H5q-2 0-2-2zM21 13h-3q-2 0-2 2v4q0 2 2 2h1q2 0 2-2z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  shield: 'M12 2Q8 5 4 5v6q0 7 8 11 8-4 8-11V5q-4 0-8-3zM9 12l2 2 4-4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .3-1 2M12 17h.01',
  x: 'M6 6l12 12m0-12L6 18',
  camera: 'M2 7q0-2 2-2h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2z M15 10l7-4v12l-7-4',
  screen: 'M4 3h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V5q0-2 2-2M12 7v7m-3-4 3-3 3 3M12 17v4m-4 0h8',
  chat: 'M21 12a9 9 0 0 1-13 8l-6 2 2-6a9 9 0 1 1 17-4z',
  leave: 'M2 14Q1 12 3 10q9-6 18 0 2 2 1 4l-2 2-5-2v-3q-3-1-6 0v3l-5 2z',
  send: 'M3 3l19 9-19 9 3-9zM6 12h16',
  invite: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 8v6m-3-3h6',
};
export const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === 'logo' ? 3.3 : 1.9}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-i]').forEach((i) => (i.outerHTML = icon(i.dataset.i)));
const palettes = [
  ['#aca0fc', '#222039', '#484469', '#6dfcd2'],
  ['#86e6d4', '#fbefdb', '#af795a', '#262238'],
  ['#ffc480', '#433349', '#925167', '#ffda6b'],
  ['#ff9aba', '#f6e3ef', '#ab7498', '#341927'],
  ['#8cbaf9', '#30354e', '#516885', '#aff4ff'],
  ['#c9eb89', '#e0773d', '#ffbc5e', '#282231'],
];
export function avatar(n) {
  const [bg, fur, light, eyes] = palettes[n] || palettes[0];
  return `<svg viewBox="0 0 32 32" aria-hidden="true" shape-rendering="crispEdges" style="background:${bg}">
 <path fill="#171725" d="M3 17h2v-4h1V6h2V5h2v1h2v2h2v1h5V8h2V6h2V5h2v2h1v7h1v3h2v7h-2v2h-3v2h-1v5H9v-5H7v-2H5v-2H3z"/>
 <path fill="${fur}" d="M7 8h3v1h2v2h8V9h2V8h2v8h2v7h-2v2h-3v2H11v-2H8v-2H6v-7h1zM11 27h10v6H11z"/>
 <path fill="${light}" d="M8 9h2v2h2v2H8zm15 0h-2v2h-2v2h4zM11 25h10v2H11zm0 4h3v3h-3z"/>
 <path fill="${eyes}" d="M11 17h2v4h-2zm8 0h2v4h-2zm-4 4h2v1h-2zm-1 1h1v1h-1zm3 0h1v1h-1z"/>
 <path fill="#fa93aa" d="M8 21h2v1H8zm14 0h2v1h-2z"/>
 <path fill="#7261e1" d="M3 17h4v7H3zm22 0h4v7h-4z"/>
 <path fill="#78ffde" d="M3 18h2v5H3zm24 0h2v5h-2z"/>
 <path fill="white" d="M4 9H3v2H1v1h2v2h1v-2h2v-1H4zm25-5h-1v1h-1v1h1v1h1V6h1V5h-1z"/></svg>`;
}
export const load = (key, fallback = '') => {
  try {
    return localStorage.getItem('kv-' + key) ?? fallback;
  } catch {
    return fallback;
  }
};
export function save(key, value) {
  try {
    localStorage.setItem('kv-' + key, value);
  } catch {}
}
export function dialog(title, html) {
  $('heading').textContent = title;
  $('content').innerHTML = html;
  $('modal').showModal();
}
$('close').onclick = () => $('modal').close();
$('closeChat').onclick = () => $('messages').close();
for (const el of document.querySelectorAll('dialog'))
  el.onclick = (e) => {
    if (e.target !== el) return;
    const bounds = el.getBoundingClientRect();
    if (
      e.clientX < bounds.left ||
      e.clientX > bounds.right ||
      e.clientY < bounds.top ||
      e.clientY > bounds.bottom
    )
      el.close();
  };
let timeout;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($('toast').hidden = true), 3500);
}
let install;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  install = e;
});
window.addEventListener('appinstalled', () => {
  $('install').hidden = true;
  install = null;
});
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('install').hidden = true;
$('install').onclick = async () => {
  if (install) {
    const event = install;
    install = null;
    try {
      await event.prompt();
      return;
    } catch {}
  }
  dialog(
    'Pasang Kaxel Voice',
    '<p><strong>Android atau desktop</strong><br>Buka menu Chrome atau Edge, pilih Pasang aplikasi atau Tambahkan ke layar utama.</p><p><strong>iPhone dan iPad</strong><br>Buka di Safari, ketuk Bagikan, lalu Tambahkan ke Layar Utama.</p><p>Jika opsi belum muncul, buka situs lewat HTTPS di browser utama.</p>',
  );
};
$('help').onclick = () =>
  dialog(
    'Bantuan',
    '<p><strong>Mulai panggilan</strong><br>Isi nama, tes mikrofon, lalu buat room dan kirim link dari menu Undang. Jaga kode untuk teman yang diundang. Siapa pun dengan kode bisa masuk.</p><p><strong>Masuk dari undangan</strong><br>Buka link atau pilih Gabung room dan tempel kode. Matikan mikrofon sebelum masuk kalau hanya ingin mendengarkan.</p><p><strong>Suara tidak terdengar?</strong><br>Periksa izin mikrofon, speaker, dan koneksi internet. Jika masih gagal, coba jaringan lain. Room menampung hingga 6 orang dan berakhir saat host keluar.</p>',
  );
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => toast('Cache offline belum tersedia.'));
