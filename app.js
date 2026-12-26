import { $, avatar, icon, load, save, dialog, toast } from './ui.js';
import { Room, parseCode, token } from './room.js';
let host = true,
  face = Number(load('avatar')) || 0,
  muted = load('mute') === '1',
  deaf = false,
  suppress = load('noise') !== '0';
let room,
  audioContext,
  attempt = 0,
  probe,
  testing = false,
  testEpoch = 0,
  testTimer,
  ticker;
const tiles = new Map();
const stop = (s) => s?.getTracks().forEach((t) => t.stop());
const micStream = () =>
  navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: suppress, autoGainControl: true },
    video: false,
  });
function context() {
  if (!audioContext || audioContext.state === 'closed') audioContext = new AudioContext();
  if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  return audioContext;
}
function meter(stream) {
  try {
    const ctx = context(),
      analyser = ctx.createAnalyser(),
      source = ctx.createMediaStreamSource(stream);
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    return {
      read() {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const x of data) sum += x * x;
        return Math.sqrt(sum / data.length);
      },
      close() {
        source.disconnect();
        analyser.disconnect();
      },
    };
  } catch {
    return null;
  }
}
function network() {
  $('network').classList.toggle('off', !navigator.onLine);
  $('network').lastElementChild.textContent = navigator.onLine ? 'Online' : 'Offline';
}
network();
window.addEventListener('online', network);
window.addEventListener('offline', network);
function error(msg = '') {
  $('error').hidden = !msg;
  $('error').textContent = msg;
  if (msg) $('error').scrollIntoView({ block: 'nearest' });
}
function reason(e) {
  if (e.name === 'NotAllowedError')
    return 'Izin mikrofon ditolak. Izinkan lewat pengaturan situs atau matikan mikrofon untuk masuk sebagai pendengar.';
  if (e.name === 'NotFoundError')
    return 'Mikrofon tidak ditemukan. Matikan mikrofon untuk masuk sebagai pendengar.';
  if (e.name === 'NotReadableError') return 'Mikrofon sedang dipakai atau tidak dapat diakses.';
  return 'Tidak dapat membuka mikrofon. Gunakan HTTPS di browser yang mendukung WebRTC.';
}
function mode(make) {
  host = make;
  $('create').setAttribute('aria-pressed', make);
  $('join').setAttribute('aria-pressed', !make);
  $('nameField').hidden = !make;
  $('codeField').hidden = make;
  $('roomName').required = make;
  $('code').required = !make;
  $('go').querySelector('span').textContent = make ? 'Buat room' : 'Gabung room';
  error();
}
$('create').onclick = () => mode(true);
$('join').onclick = () => mode(false);
function invitation() {
  if (room || !$('waiting').hidden) return;
  const code = parseCode(location.href);
  if (code) {
    $('code').value = code;
    mode(false);
  }
}
window.addEventListener('hashchange', invitation);
mode(true);
invitation();
$('nick').value = load('nick');
$('random').onclick = () => {
  const names = [
    'Santai Dulu',
    'Mabar Malam',
    'Ruang Rahasia',
    'Ngopi Bareng',
    'Markas Kucing',
    'Shift Malam',
    'Jam Kosong',
    'Push Rank',
    'Sore di Tokyo',
    'Klub Begadang',
  ].filter((x) => x !== $('roomName').value);
  $('roomName').value = names[Math.floor(Math.random() * names.length)];
};
function drawFace() {
  $('avatar').firstElementChild.innerHTML = avatar(face);
}
drawFace();
$('avatar').onclick = () => {
  dialog(
    'Pilih avatar',
    '<div class="choices">' +
      Array.from(
        { length: 6 },
        (_, i) => '<button aria-label="Avatar ' + (i + 1) + '">' + avatar(i) + '</button>',
      ).join('') +
      '</div>',
  );
  document.querySelectorAll('.choices button').forEach(
    (b, i) =>
      (b.onclick = () => {
        face = i;
        save('avatar', i);
        drawFace();
        $('modal').close();
      }),
  );
};
$('settings').onclick = () => {
  dialog(
    'Pengaturan',
    '<div class="pref">Redam bising<button id="noise" class="switch" role="switch" aria-label="Redam bising" aria-checked="' +
      suppress +
      '"></button></div><p>Pengaturan ini berlaku saat mikrofon dibuka lagi jika didukung perangkat.</p><div class="pref">Masuk dengan mic mati<button id="startMuted" class="switch" role="switch" aria-label="Masuk dengan mic mati" aria-checked="' +
      (load('mute') === '1') +
      '"></button></div><p>Nama, avatar, dan preferensi disimpan di browser ini. Chat hilang saat keluar.</p>',
  );
  $('noise').onclick = () => {
    suppress = !suppress;
    save('noise', +suppress);
    $('noise').setAttribute('aria-checked', suppress);
    endTest();
  };
  $('startMuted').onclick = () => {
    const next = load('mute') !== '1';
    save('mute', +next);
    $('startMuted').setAttribute('aria-checked', next);
    if (!room && $('waiting').hidden) {
      muted = next;
      updateMic();
    }
  };
};
function updateMic() {
  $('toggle').setAttribute('aria-checked', !muted);
  document.querySelector('.miclabel svg').outerHTML = icon(muted ? 'mute' : 'mic');
  if (muted) endTest();
}
$('toggle').onclick = () => {
  muted = !muted;
  save('mute', +muted);
  updateMic();
};
const bars = Array.from({ length: 38 }, () => $('meter').appendChild(document.createElement('b')));
function endTest() {
  testing = false;
  testEpoch++;
  clearTimeout(testTimer);
  clearInterval(probe?.timer);
  stop(probe?.stream);
  probe?.meter?.close();
  probe = null;
  $('test').textContent = 'Tes mic';
  bars.forEach((b) => b.classList.remove('lit'));
}
updateMic();
$('test').onclick = async () => {
  if (testing) return endTest();
  testing = true;
  const epoch = ++testEpoch;
  error();
  $('test').textContent = 'Batalkan';
  try {
    context();
    const stream = await micStream();
    if (epoch !== testEpoch) return stop(stream);
    $('test').textContent = 'Stop tes';
    const m = meter(stream);
    probe = {
      stream,
      meter: m,
      timer: setInterval(() => {
        const level = Math.min(1, Math.sqrt(m?.read() || 0) * 2.3);
        bars.forEach((b, i) => b.classList.toggle('lit', i < Math.round(level * bars.length)));
      }, 70),
    };
    testTimer = setTimeout(endTest, 12000);
  } catch (e) {
    if (epoch === testEpoch) {
      endTest();
      error(reason(e));
    }
  }
};
function busy(state, label = '') {
  $('waiting').hidden = !state;
  $('setup').hidden = state;
  $('progress').textContent = label;
}
function exit(msg = '') {
  attempt++;
  endTest();
  clearInterval(ticker);
  room?.close();
  room = null;
  for (const id of tiles.keys()) remove(id);
  audioContext?.close().catch(() => {});
  audioContext = null;
  $('messages').close();
  $('modal').close();
  $('history').replaceChildren();
  $('message').value = '';
  $('chat').classList.remove('unread');
  $('toast').hidden = true;
  $('play').hidden = true;
  $('live').hidden = true;
  $('lobby').hidden = false;
  $('notice').hidden = true;
  $('mic').disabled = $('camera').disabled = $('screen').disabled = false;
  muted = load('mute') === '1';
  deaf = false;
  updateMic();
  busy(false);
  document.title = 'Kaxel Voice — Lobi Suara';
  error(msg);
}
$('cancel').onclick = () => exit();
$('setup').onsubmit = async (e) => {
  e.preventDefault();
  if (room || !$('waiting').hidden) return;
  endTest();
  const name = $('nick').value.trim(),
    title = $('roomName').value.trim(),
    code = host ? token() : parseCode($('code').value);
  if (!name) return error('Isi nama tampilan dulu.');
  if (host && !title) return error('Nama room belum diisi.');
  if (!code) return error('Kode tidak valid. Tempel link undangan atau 12 karakter kode room.');
  if (!navigator.onLine) return error('Kamu sedang offline. Sambungkan internet dulu.');
  if (!isSecureContext || !window.Peer || !window.RTCPeerConnection || !window.AudioContext)
    return error('Gunakan HTTPS atau localhost di browser yang mendukung WebRTC.');
  error();
  save('nick', name);
  const epoch = ++attempt;
  busy(true, muted ? 'Menyiapkan audio…' : 'Menunggu izin mikrofon…');
  let audio;
  try {
    const ctx = context();
    audio = muted ? ctx.createMediaStreamDestination().stream : await micStream();
    if (epoch !== attempt) return stop(audio);
    audio.getAudioTracks()[0].enabled = !muted;
    if (!muted) monitorMic(audio);
    busy(true, host ? 'Membuat room…' : 'Menghubungkan ke host…');
    room = new Room({
      code,
      host,
      name: title,
      me: { name, avatar: face, muted },
      audio,
      ui: {
        enter,
        render,
        audio: attachAudio,
        video: attachVideo,
        chat: log,
        remove,
        fail: exit,
        signal,
      },
    });
    room.start();
  } catch (e) {
    stop(audio);
    if (epoch === attempt) exit(room ? 'Server signaling belum bisa dihubungi.' : reason(e));
  }
};
function signal(msg) {
  $('notice').textContent = msg;
  $('notice').hidden = !msg;
}
function enter() {
  busy(false);
  $('lobby').hidden = true;
  $('live').hidden = false;
  $('title').textContent = room.name;
  document.title = room.name + ' · Kaxel Voice';
  $('role').textContent = host ? 'Host' : 'Tamu';
  $('screen').hidden = !navigator.mediaDevices?.getDisplayMedia;
  $('camera').hidden = !navigator.mediaDevices?.getUserMedia;
  $('clock').textContent = '00:00';
  const started = Date.now();
  ticker = setInterval(() => {
    const secs = Math.floor((Date.now() - started) / 1000);
    $('clock').textContent = [Math.floor(secs / 60), secs % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
    for (const [id, t] of tiles) {
      const p = room.people.get(id);
      const level = p && !p.muted ? t.meter?.read() || 0 : 0;
      const speaking = level > 0.012;
      if (speaking) t.el.style.setProperty('--level', Math.min(1, Math.sqrt(level) * 2.4));
      if (speaking) t.last = Date.now();
      t.el.classList.toggle('speaking', !p?.muted && Date.now() - t.last < 350);
    }
  }, 120);
  window.scrollTo(0, 0);
}
function render() {
  $('count').textContent = room.people.size + '/6 peserta';
  for (const [id, p] of room.people) {
    const self = id === room.id;
    if (!tiles.has(id)) {
      const el = document.createElement('article');
      el.className = 'tile';
      el.innerHTML =
        avatar(p.avatar) +
        '<div class="voice" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></div><audio autoplay></audio><video autoplay muted playsinline hidden></video><div class="tag"><span></span></div>';
      $('tiles').append(el);
      const video = el.querySelector('video'),
        audio = el.querySelector('audio');
      video.muted = true;
      video.onclick = () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (video.requestFullscreen) video.requestFullscreen().catch(() => {});
        else video.webkitEnterFullscreen?.();
      };
      tiles.set(id, { el, video, audio, tag: el.querySelector('.tag'), last: 0 });
      if (self) attachAudio(id, room.audio);
    }
    const t = tiles.get(id);
    t.tag.innerHTML = icon(p.muted ? 'mute' : 'mic') + '<span></span>';
    t.tag.classList.toggle('off', p.muted);
    t.label = p.name + (self ? ' (Kamu)' : id === room.hostId ? ' · Host' : '');
    updateTag(t, self);
  }
  controls();
}
function updateTag(t, self) {
  t.tag.lastChild.textContent = t.label + (!self && !t.audio.srcObject ? ' · Menyambung…' : '');
}
function attachAudio(id, stream) {
  const t = tiles.get(id);
  if (!t) return;
  t.meter?.close();
  t.meter = stream ? meter(stream) : null;
  if (id === room.id) return;
  t.audio.srcObject = stream;
  t.audio.muted = deaf;
  updateTag(t, false);
  if (stream)
    t.audio.play().catch(() => {
      if (t.audio.srcObject === stream) $('play').hidden = false;
    });
}
function attachVideo(id, stream) {
  const t = tiles.get(id);
  if (!t || t.video.srcObject === stream) return;
  t.video.srcObject = stream;
  t.video.hidden = !stream;
  t.el.classList.toggle('video', !!stream);
  if (stream) t.video.play().catch(() => {});
}
function remove(id) {
  const t = tiles.get(id);
  if (!t) return;
  t.meter?.close();
  t.audio.srcObject = t.video.srcObject = null;
  t.el.remove();
  tiles.delete(id);
}
function play() {
  $('play').hidden = true;
  context();
  for (const { audio } of tiles.values()) {
    audio.muted = deaf;
    if (audio.srcObject && !deaf)
      audio.play().catch(() => {
        $('play').hidden = false;
      });
  }
}
$('play').onclick = play;
function controls() {
  const kind = room.people.get(room.id).video;
  for (const [id, off, a, b] of [
    ['mic', muted, 'mikrofon', 'mute'],
    ['sound', deaf, 'speaker', 'silent'],
  ]) {
    $(id).innerHTML = icon(off ? b : id === 'mic' ? 'mic' : 'volume');
    $(id).classList.toggle('off', off);
    $(id).setAttribute('aria-label', (off ? 'Aktifkan ' : 'Matikan ') + a);
    $(id).setAttribute('aria-pressed', off);
  }
  for (const id of ['camera', 'screen']) {
    $(id).classList.toggle('on', kind === id);
    $(id).setAttribute('aria-pressed', kind === id);
    $(id).setAttribute(
      'aria-label',
      id === 'screen'
        ? kind === id
          ? 'Hentikan berbagi'
          : 'Bagikan layar'
        : kind === id
          ? 'Matikan kamera'
          : 'Nyalakan kamera',
    );
  }
  for (const b of document.querySelectorAll('.dock button')) b.title = b.getAttribute('aria-label');
}
$('sound').onclick = () => {
  deaf = !deaf;
  play();
  controls();
};
function monitorMic(stream) {
  const track = stream.getAudioTracks()[0];
  track.onended = () => {
    if (room?.audio.getAudioTracks()[0] !== track) return;
    muted = true;
    room.state({ muted });
    toast('Mikrofon terputus. Ketuk mic untuk mencoba lagi.');
  };
}
$('mic').onclick = async () => {
  const active = room;
  let track = room.audio.getAudioTracks()[0];
  if (muted && (track.readyState === 'ended' || !track.onended)) {
    $('mic').disabled = true;
    try {
      const s = await micStream();
      if (active !== room) return stop(s);
      track = s.getAudioTracks()[0];
      track.enabled = false;
      monitorMic(s);
      await room.replaceAudio(track);
      if (active !== room) return;
      attachAudio(room.id, room.audio);
    } catch (e) {
      if (active === room) toast(reason(e));
      return;
    } finally {
      if (active === room) $('mic').disabled = false;
    }
  }
  muted = !muted;
  track.enabled = !muted;
  room.state({ muted });
};
async function video(kind) {
  const active = room;
  if (room.people.get(room.id).video === kind) return room.setVideo(null);
  $('screen').disabled = $('camera').disabled = true;
  try {
    const options = { video: { width: { ideal: 1280 }, frameRate: { ideal: 20 } }, audio: false };
    const stream = await (kind === 'camera'
      ? navigator.mediaDevices.getUserMedia(options)
      : navigator.mediaDevices.getDisplayMedia(options));
    if (active !== room) return stop(stream);
    stream.getVideoTracks()[0].onended = () => {
      if (room?.video === stream) room.setVideo(null);
    };
    room.setVideo(stream, kind);
  } catch {
    if (active === room)
      toast(
        kind === 'camera'
          ? 'Kamera tidak tersedia atau izin ditolak.'
          : 'Berbagi layar dibatalkan atau tidak didukung.',
      );
  } finally {
    if (active === room) $('screen').disabled = $('camera').disabled = false;
  }
}
$('screen').onclick = () => video('screen');
$('camera').onclick = () => video('camera');
$('invite').onclick = () => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = 'room=' + room.code;
  dialog(
    'Undang teman',
    '<label>Kode room<input id="copyCode" readonly></label><button class="outline" id="copyShort">Salin kode</button><p>Siapa pun dengan kode atau link ini bisa masuk selama host masih di room.</p><input readonly id="linkText" aria-label="Link undangan"><button class="primary" id="copy">Salin link undangan</button>',
  );
  $('copyCode').value = room.code.toUpperCase().match(/.{4}/g).join('-');
  $('linkText').value = url.href;
  for (const [id, field] of [
    ['copy', 'linkText'],
    ['copyShort', 'copyCode'],
  ])
    $(id).onclick = async (e) => {
      const input = $(field),
        button = e.currentTarget;
      try {
        await navigator.clipboard.writeText(input.value);
        button.textContent = 'Tersalin!';
      } catch {
        input.select();
        button.textContent = 'Tekan lama untuk menyalin';
      }
    };
};
function log(id, text) {
  if (!text) return;
  const row = document.createElement('p'),
    name = document.createElement('strong');
  name.textContent = id === room.id ? 'Kamu' : room.people.get(id)?.name || 'Tamu';
  row.append(name, document.createTextNode(text));
  const list = $('history');
  list.append(row);
  if (list.children.length > 150) list.firstChild.remove();
  list.scrollTop = list.scrollHeight;
  if (!$('messages').open) $('chat').classList.add('unread');
}
$('chat').onclick = () => {
  $('chat').classList.remove('unread');
  $('messages').showModal();
  $('history').scrollTop = $('history').scrollHeight;
};
$('send').onsubmit = (e) => {
  e.preventDefault();
  const text = $('message').value.trim();
  if (text) room.chat(text);
  $('message').value = '';
};
$('leave').onclick = () => {
  if (host && room.people.size > 1) {
    dialog(
      'Tutup room?',
      '<p>Kamu adalah host. Kalau kamu keluar, panggilan untuk semua peserta akan berakhir.</p><button class="primary" id="confirm">Tutup untuk semua</button>',
    );
    $('confirm').onclick = () => exit();
  } else exit();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && testing) endTest();
  if (!document.hidden && room?.ready) play();
});
window.addEventListener('pagehide', () => exit());
