// Integration test only. Starts an isolated signaling fixture on loopback.
const { chromium } = require('playwright');
const { ExpressPeerServer } = require('peer');
const express = require('express');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-audio-'));
const tone = path.join(temp, 'tone.wav');
// 2 s of a plain diagnostic tone. Headless Chromium loops this as a fake mic.
const wav = Buffer.alloc(44 + 96000 * 2);
wav.write('RIFF');
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(48000, 24);
wav.writeUInt32LE(96000, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);
for (let i = 0; i < 96000; i++)
  wav.writeInt16LE(
    9000 *
      Math.sin((i * 2 * Math.PI * 460) / 48000) *
      (1 + 0.5 * Math.sin((i * 2 * Math.PI * 7) / 48000)),
    44 + i * 2,
  );
fs.writeFileSync(tone, wav);
process.on('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
const { once } = require('node:events');
new (require('node-turn'))({
  listeningIps: ['127.0.0.1'],
  relayIps: ['127.0.0.1'],
  authMech: 'long-term',
  credentials: {},
}).start();
const fixture = express();
const server = http.createServer(fixture);
const errors = [];
let browser;
async function main() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const url = 'http://127.0.0.1:' + port + '/kaxel-voice/';
  fixture.use('/signal', ExpressPeerServer(server, { path: '/' }));
  fixture.get('/kaxel-voice/config.js', (req, res) =>
    res
      .type('js')
      .send(
        'export const peerOptions={host:"127.0.0.1",port:' +
          port +
          ',secure:false,path:"/signal",config:{iceServers:[{urls:"stun:127.0.0.1:3478"}]}}',
      ),
  );
  fixture.use('/kaxel-voice', express.static(path.resolve(__dirname, '..')));
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [
      '--force-webrtc-ip-handling-policy=default_public_interface_only',
      '--allow-loopback-in-peer-connection',
      '--use-file-for-fake-audio-capture=' + tone,
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--auto-select-desktop-capture-source=Entire screen',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
  const pages = [];
  async function client(name, width = 390, link = url) {
    const page = await browser.newPage({ viewport: { width, height: 852 } });
    pages.push(page);
    page.setDefaultTimeout(18000);
    page.on('pageerror', (e) => {
      console.error(name, e);
      errors.push(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(name, m.text());
    });
    await page.addInitScript(() => {
      window.captures = [];
      const old = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (opts) => {
        const s = await old(opts);
        captures.push(...s.getTracks());
        return s;
      };
    });
    await page.goto(link);
    await page.waitForSelector('#avatar svg');
    await page.fill('#nick', name);
    return page;
  }
  try {
    const a = await client('Kaxel', 1366);
    const b = await client('Raka');
    for (const w of [320, 360, 390, 430, 740, 768, 1024, 1440]) {
      await b.setViewportSize({ width: w, height: 852 });
      assert(
        await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow width ' + w,
      );
    }
    await b.setViewportSize({ width: 390, height: 852 });
    console.log('PASS responsive widths 320–1440');
    await b.click('#avatar');
    await b.click('.choices button:nth-child(2)');
    await b.click('#join');
    await b.fill('#code', 'tak-valid');
    await b.click('#go');
    await b.waitForSelector('#error');
    await b.click('#create');
    await a.click('#settings');
    await a.click('#noise');
    await a.click('#close');
    await a.click('#test');
    await a.waitForSelector('#meter .lit');
    await a.click('#test');
    assert(await a.evaluate(() => captures[0].readyState === 'ended'));
    console.log('PASS mic test, track stop and invalid code');
    await a.click('#go');
    await a.waitForSelector('#live');
    await a.click('#invite');
    const link = await a.inputValue('#linkText'),
      code = await a.inputValue('#copyCode');
    assert(link.startsWith(url + '#room='));
    await a.click('#close');
    await b.click('#join');
    await b.fill('#code', code);
    await b.click('#go');
    await b.waitForSelector('#live');
    async function received(page, count) {
      await page.waitForFunction(
        (n) =>
          [...document.querySelectorAll('audio')].filter(
            (el) => el.srcObject && el.currentTime > 0 && !el.paused,
          ).length === n,
        count,
      );
    }
    await Promise.all([received(a, 1), received(b, 1)]);
    console.log('PASS create, code join, two-way WebRTC playback');
    async function energy(page, name) {
      return page.evaluate(async (n) => {
        const audio = [...document.querySelectorAll('audio')].find((el) =>
          el.parentElement.querySelector('.tag span').textContent.startsWith(n),
        );
        const ctx = new AudioContext(),
          an = ctx.createAnalyser();
        const source = ctx.createMediaStreamSource(audio.srcObject);
        source.connect(an);
        const data = new Float32Array(an.fftSize);
        let peak = 0;
        for (let i = 0; i < 55; i++) {
          await new Promise((resolve) => setTimeout(resolve, 25));
          an.getFloatTimeDomainData(data);
          for (const sample of data) peak = Math.max(peak, Math.abs(sample));
        }
        source.disconnect();
        await ctx.close();

        return peak;
      }, name);
    }
    const before = await energy(b, 'Kaxel');
    await a.click('#mic');
    await b.waitForSelector('.tag.off');
    await b.waitForTimeout(600);
    const during = await energy(b, 'Kaxel');
    await a.click('#mic');
    const after = await energy(b, 'Kaxel');
    console.log('Remote peaks', before, during, after);
    assert(before > 0.005 && during < 0.003 && after > 0.005);
    await b.click('#sound');
    assert(await b.evaluate(() => [...document.querySelectorAll('audio')].every((el) => el.muted)));
    await b.click('#sound');
    console.log('PASS mute, unmute and local output toggle');
    const c = await client('Alfi', 768, link);
    assert(await c.isVisible('#code'));
    await c.click('#toggle');
    await c.click('#go');
    await c.waitForSelector('#live');
    await Promise.all([a, b, c].map((p) => received(p, 2)));
    assert.equal(await c.evaluate(() => captures.length), 0);
    await c.click('#mic');
    assert((await energy(a, 'Alfi')) > 0.005);
    console.log('PASS link join, 3-way mesh, listen-only then enable mic');
    await b.click('#chat');
    await b.fill('#message', '<b>halo!</b>');
    await b.click('#send button');
    await c.waitForSelector('#chat.unread');
    assert.equal(await c.locator('#history b').count(), 0);
    assert((await c.textContent('#history')).includes('<b>halo!</b>'));
    await b.click('#closeChat');
    console.log('PASS chat relay and text escaping');
    for (const kind of ['camera', 'screen']) {
      await a.click('#' + kind);
      await b.waitForFunction(() =>
        [...document.querySelectorAll('video')].some((v) => v.videoWidth > 0 && !v.hidden),
      );
      await a.click('#' + kind);
      await b.waitForFunction(() => [...document.querySelectorAll('video')].every((v) => v.hidden));
      console.log('PASS remote video', kind);
    }
    const extra = [];
    for (const name of ['Ayu', 'Dini', 'Toni', 'Bima']) {
      const page = await client(name, 360, link);
      await page.click('#toggle');
      await page.click('#go');
      if (name === 'Bima') {
        await page.waitForSelector('#error');
        assert((await page.textContent('#error')).includes('penuh'));
      } else {
        await page.waitForSelector('#live');
        extra.push(page);
      }
    }
    await Promise.all([a, b, c, ...extra].map((p) => received(p, 5)));
    console.log('PASS all six clients receive five streams, seventh rejected');
    for (const p of extra) await p.click('#leave');
    await c.click('#leave');
    await a.waitForFunction(() => document.querySelectorAll('.tile').length === 2);
    await a.click('#leave');
    await a.click('#confirm');
    await b.waitForSelector('#error');
    for (const p of [a, b, c]) {
      await p.waitForSelector('#setup');
      assert(await p.evaluate(() => captures.every((t) => t.readyState === 'ended')));
    }
    console.log('PASS exit, room closure, media cleanup');
    await b.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Denied', 'NotAllowedError');
      };
    });
    await b.click('#create');
    await b.click('#go');
    await b.waitForFunction(() => document.getElementById('error').textContent.includes('ditolak'));
    await b.click('#toggle');
    await b.click('#join');
    await b.fill('#code', 'abcdefghjk23');
    await b.click('#go');
    await b.click('#cancel');
    assert(await b.isVisible('#setup'));
    console.log('PASS denied mic and cancellation');
    await a.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await a.waitForFunction(() => !!navigator.serviceWorker.controller);
    await a.context().setOffline(true);
    await a.reload();
    await a.waitForSelector('#network.off');
    assert(await a.isVisible('#setup'));
    await a.click('#go');
    await a.waitForSelector('#error');
    assert((await a.textContent('#error')).includes('offline'));
    console.log('PASS service worker and offline lobby under /kaxel-voice/');
    assert.deepEqual(errors, []);
  } catch (e) {
    for (const p of pages)
      console.error(
        await p
          .locator('body')
          .innerText()
          .catch(() => '-'),
      );
    throw e;
  }
}
main().then(
  () => finish(0),
  (e) => {
    console.error(e);
    finish(1);
  },
);
async function finish(status) {
  await browser?.close();
  server.close();
  process.exit(status);
}
