import { peerOptions } from './config.js';
const limit = 6;
const idPattern = /^kv-(?:r|p)-[a-z0-9]{10,32}$/;
export function token(n = 12) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(
    crypto.getRandomValues(new Uint8Array(n)),
    (b) => alphabet[b % alphabet.length],
  ).join('');
}
export function parseCode(value) {
  let s = value.trim();
  if (/^https?:/i.test(s)) {
    try {
      const url = new URL(s);
      s = new URLSearchParams(url.hash.slice(1)).get('room') || url.searchParams.get('room') || '';
    } catch {
      return '';
    }
  }
  s = s.toLowerCase().replace(/[ -]/g, '');
  return /^[a-z0-9]{12}$/.test(s) ? s : '';
}
const clean = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
function profile(p) {
  return {
    name: clean(p.name, 24) || 'Tamu',
    avatar: Number.isInteger(p.avatar) && p.avatar >= 0 && p.avatar < 6 ? p.avatar : 0,
    muted: !!p.muted,
    video: ['camera', 'screen'].includes(p.video) ? p.video : '',
  };
}
function send(c, data) {
  if (c?.open) c.send(data);
}
// Host menangani daftar peserta dan chat. Audio dan video berjalan langsung antarpeserta.
export class Room {
  constructor({ code, host, name, me, audio, ui }) {
    this.host = host;
    this.code = code;
    this.hostId = 'kv-r-' + code;
    this.id = host ? this.hostId : 'kv-p-' + token(20);
    this.name = name;
    this.audio = audio;
    this.ui = ui;
    this.people = new Map([[this.id, profile(me)]]);
    this.links = new Map();
    this.audioCalls = new Map();
    this.outVideo = new Map();
    this.inVideo = new Map();
    this.pending = new Set();
    this.timers = new Set();
  }
  later(fn, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.closed) fn();
    }, ms);
    this.timers.add(timer);
  }
  start() {
    const p = (this.peer = new window.Peer(this.id, peerOptions));
    this.later(() => {
      if (!this.ready)
        this.fail('Koneksi terlalu lama. Cek internet, kode room, atau coba jaringan lain.');
    }, 20000);
    p.on('open', () => {
      if (this.closed) return;
      this.ui.signal('');
      if (this.opened) {
        if (this.ready) this.refresh();
        return;
      }
      this.opened = true;
      if (this.host) this.enter();
      else this.wire(p.connect(this.hostId, { reliable: true, serialization: 'json' }));
    });
    p.on('connection', (c) => {
      if (
        this.closed ||
        !this.host ||
        !/^kv-p-[a-z0-9]{20}$/.test(c.peer) ||
        this.links.has(c.peer) ||
        this.links.size >= limit + 3
      )
        return c.close();
      this.wire(c);
    });
    p.on('call', (c) => {
      if (this.closed || !idPattern.test(c.peer) || c.peer === this.id) return c.close();
      // Penawaran dapat mendahului pesan daftar peserta. Tunggu konfirmasi host.
      if (!this.canAnswer(c)) {
        if (this.pending.size >= 12) return c.close();
        this.pending.add(c);
        this.later(() => {
          if (this.pending.delete(c)) c.close();
        }, 5000);
      } else this.answer(c);
    });
    p.on('error', (e) => {
      if (this.closed) return;
      if (!this.ready) {
        this.fail(
          e.type === 'peer-unavailable'
            ? 'Room tidak ditemukan. Cek kode atau pastikan host masih di room.'
            : e.type === 'unavailable-id'
              ? 'Kode sudah dipakai. Buat room lagi.'
              : 'Gagal menghubungi server signaling. Cek internet dan coba lagi.',
        );
      } else if (e.type !== 'peer-unavailable')
        this.ui.signal('Signaling terganggu. Koneksi peserta baru mungkin gagal.');
    });
    p.on('disconnected', () => {
      if (!this.ready || this.closed) return;
      this.ui.signal('Signaling terputus. Mencoba menyambung kembali…');
      this.later(() => {
        if (!p.destroyed && p.disconnected)
          try {
            p.reconnect();
          } catch {}
      }, 2000);
    });
    p.on('close', () => {
      if (!this.closed) this.fail('Koneksi signaling berakhir. Masuk kembali ke room.');
    });
  }
  fail(message) {
    if (!this.closed) this.ui.fail(message);
  }
  wire(c) {
    const id = c.peer;
    this.links.set(id, c);
    this.later(() => {
      if (this.links.get(id) === c && !this.people.has(id)) c.close();
    }, 15000);
    const lost = () => {
      if (this.closed || this.links.get(id) !== c) return;
      this.links.delete(id);
      if (!this.host) return this.fail('Host keluar atau koneksi ke host terputus.');
      if (this.people.delete(id)) {
        this.remove(id);
        this.sync();
      }
    };
    c.on('close', lost);
    c.on('error', () => {
      lost();
      c.close();
    });
    c.on('open', () => {
      if (!this.host) send(c, { type: 'hello', ...this.people.get(this.id) });
    });
    c.on('data', (d) => {
      if (this.closed || !d || typeof d !== 'object' || this.links.get(id) !== c) return;
      if (!this.host) {
        if (d.type === 'full') return this.fail('Room penuh. Maksimal 6 peserta.');
        if (d.type === 'end') return this.fail('Host telah menutup room.');
        if (d.type === 'roster') this.receiveRoster(d);
        if (d.type === 'chat' && this.people.has(d.from)) this.ui.chat(d.from, clean(d.text, 500));
        return;
      }
      if (!this.people.has(id)) {
        if (d.type !== 'hello') return;
        if (this.people.size >= limit) {
          send(c, { type: 'full' });
          this.later(() => c.close(), 450);
          return;
        }
        this.people.set(id, profile(d));
        this.sync();
        return;
      }
      if (d.type === 'bye') {
        lost();
        c.close();
      }
      if (d.type === 'state') {
        const state = profile(d);
        Object.assign(this.people.get(id), { muted: state.muted, video: state.video });
        this.sync();
      }
      if (d.type === 'chat') this.relay(id, clean(d.text, 500));
    });
  }
  broadcast(d) {
    for (const [id, c] of this.links) if (this.people.has(id)) send(c, d);
  }
  relay(from, text) {
    if (!text) return;
    this.ui.chat(from, text);
    this.broadcast({ type: 'chat', from, text });
  }
  chat(text) {
    if (this.host) this.relay(this.id, text);
    else send(this.links.get(this.hostId), { type: 'chat', text });
  }
  sync() {
    this.broadcast({
      type: 'roster',
      name: this.name,
      people: Array.from(this.people, ([id, p]) => ({ id, ...p })),
    });
    this.refresh();
  }
  receiveRoster(d) {
    if (!Array.isArray(d.people) || d.people.length > limit || d.people[0]?.id !== this.hostId) return;
    const next = new Map();
    for (const p of d.people) {
      if (!p || typeof p.id !== 'string' || !idPattern.test(p.id) || next.has(p.id)) return;
      next.set(p.id, p.id === this.id ? this.people.get(this.id) : profile(p));
    }
    if (!next.has(this.id)) return;
    for (const id of this.people.keys()) if (!next.has(id)) this.remove(id);
    this.name = clean(d.name, 36) || 'Room';
    this.people = next;
    if (!this.ready) this.enter();
    else this.refresh();
  }
  enter() {
    this.ready = true;
    this.ui.enter();
    this.refresh();
  }
  state(update) {
    const me = this.people.get(this.id);
    Object.assign(me, update);
    if (this.host) this.sync();
    else {
      send(this.links.get(this.hostId), { type: 'state', muted: me.muted, video: me.video });
      this.refresh();
    }
  }
  refresh() {
    this.ui.render();
    for (const c of this.pending)
      if (this.canAnswer(c)) {
        this.pending.delete(c);
        this.answer(c);
      }
    // Hanya peserta yang masuk belakangan yang memanggil peserta sebelumnya.
    let before = true;
    for (const [id, p] of this.people) {
      if (id === this.id) {
        before = false;
        continue;
      }
      if (before) this.dial(id);
      if (!p.video) {
        this.drop(this.inVideo, id);
        this.ui.video(id, null);
      }
      if (this.video) this.shareTo(id);
    }
  }
  dial(id) {
    if (this.closed || !this.people.has(id) || this.audioCalls.has(id) || !this.peer.open) return;
    const c = this.peer.call(id, this.audio, { metadata: { kind: 'voice' } });
    if (c) this.watchAudio(c, true);
  }
  canAnswer(c) {
    if (!this.ready || !this.people.has(c.peer)) return false;
    // A video offer may arrive before its host-confirmed state.
    return c.metadata?.kind !== 'video' || !!this.people.get(c.peer).video;
  }
  answer(c) {
    const id = c.peer;
    if (c.metadata?.kind === 'video') {
      this.drop(this.inVideo, id);
      this.inVideo.set(id, c);
      c.on('stream', (s) => {
        if (this.inVideo.get(id) === c) this.ui.video(id, s);
      });
      const end = () => {
        if (this.inVideo.get(id) === c) {
          this.inVideo.delete(id);
          this.ui.video(id, null);
        }
      };
      c.on('close', end);
      c.on('error', end);
      c.answer();
      return;
    }
    const ids = [...this.people.keys()];
    if (c.metadata?.kind !== 'voice' || ids.indexOf(id) < ids.indexOf(this.id)) return c.close();
    this.drop(this.audioCalls, id);
    this.watchAudio(c, false);
    c.answer(this.audio);
  }
  watchAudio(c, caller) {
    const id = c.peer;
    this.audioCalls.set(id, c);
    const end = () => {
      if (this.closed || this.audioCalls.get(id) !== c) return;
      this.audioCalls.delete(id);
      this.ui.audio(id, null);
      c.close();
      if (caller) this.later(() => this.dial(id), 2500);
    };
    c.on('stream', (s) => {
      if (this.audioCalls.get(id) === c) this.ui.audio(id, s);
    });
    c.on('close', end);
    c.on('error', end);
    c.on('iceStateChanged', (s) => {
      if (s === 'failed' || s === 'closed') end();
    });
    this.later(() => {
      if (!c.open) end();
    }, 16000);
  }
  async replaceAudio(track) {
    const old = this.audio.getAudioTracks()[0];
    this.audio.removeTrack(old);
    this.audio.addTrack(track);
    old.stop();
    const jobs = [];
    for (const c of this.audioCalls.values()) {
      const sender = c.peerConnection?.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) jobs.push(sender.replaceTrack(track));
    }
    await Promise.all(jobs);
  }
  shareTo(id) {
    if (this.outVideo.has(id) || !this.peer.open) return;
    const c = this.peer.call(id, this.video, { metadata: { kind: 'video' } });
    if (!c) return;
    this.outVideo.set(id, c);
    const end = () => {
      if (this.outVideo.get(id) === c) this.outVideo.delete(id);
    };
    c.on('close', end);
    c.on('error', end);
  }
  setVideo(stream, kind = '') {
    for (const id of this.outVideo.keys()) this.drop(this.outVideo, id);
    this.video?.getTracks().forEach((t) => t.stop());
    this.video = stream;
    this.ui.video(this.id, stream);
    this.state({ video: kind });
  }
  drop(map, id) {
    const call = map.get(id);
    map.delete(id);
    call?.close();
  }
  remove(id) {
    for (const map of [this.audioCalls, this.outVideo, this.inVideo]) this.drop(map, id);
    this.ui.remove(id);
  }
  close() {
    this.closed = true;
    this.broadcast({ type: this.host ? 'end' : 'bye' });
    for (const t of this.timers) clearTimeout(t);
    for (const s of [this.audio, this.video]) s?.getTracks().forEach((t) => t.stop());
    this.peer?.destroy();
  }
}
