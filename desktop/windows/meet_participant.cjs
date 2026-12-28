'use strict';
// Dedicated, ephemeral Meet machine client. No user browser profile or device permissions.
const {chromium} = require('playwright');
const {createInterface} = require('node:readline');
const {setTimeout: delay} = require('node:timers/promises');
const url = 'https://webrtc.ananta.de/machine';
const lines = createInterface({input: process.stdin});
let browser, page, lastAuth = Date.now(), renewal, frame, stopping = false;
function report(state, fields = {}) {
  process.stdout.write(JSON.stringify({state, ...fields}) + '\n');
}
async function stop() {
  if (stopping) return;
  stopping = true;
  frame = null;
  setTimeout(() => process.exit(1), 3000).unref();
  try { await page?.evaluate(() => window.anantaMachine.leave()); } catch {}
  await browser?.close();
  process.exit();
}
lines.on('close', stop);
process.on('SIGTERM', stop);
setInterval(() => { if (Date.now() - lastAuth > 30000) stop(); }, 500);
lines.on('line', line => {
  const cmd = JSON.parse(line);
  if (cmd.op === 'start') publish(cmd).catch(error => {
    report('failed', {reason: String(error.message).match(/\bmeet_[a-z_]{2,64}\b/)?.[0] || 'connection'});
    stop();
  });
  if (cmd.op === 'authorized') lastAuth = Date.now();
  if (cmd.op === 'renew') renewal = cmd.grant;
  if (cmd.op === 'frame') frame = {jpeg: cmd.jpeg, at: Date.now()};
  if (cmd.op === 'clear') frame = null;
});

async function publish({room, grant, session, clip, screen}) {
  browser = await chromium.launch({headless:true, args:['--autoplay-policy=no-user-gesture-required']});
  page = await browser.newPage({permissions:[]});
  await page.addInitScript(() => {
    const peers = new Set();
    window.RTCPeerConnection = class extends window.RTCPeerConnection {
      constructor(...args) { super(...args); peers.add(this); }
      close() { peers.delete(this); super.close(); }
    };
    window.videoStats = async () => {
      let sent = 0, acknowledged = false;
      for (const pc of peers) (await pc.getStats()).forEach(s => {
        if (s.kind !== 'video') return;
        if (s.type === 'outbound-rtp') sent += s.bytesSent || 0;
        if (s.type === 'remote-inbound-rtp') acknowledged = true;
      });
      return {sent, acknowledged};
    };
  });
  await page.goto(url, {waitUntil:'domcontentloaded', timeout:15000});
  await page.waitForFunction(() => !!window.anantaMachine, null, {timeout:8000});
  if (page.url() !== url) throw Error('origin');
  await page.evaluate(([r,g]) => window.anantaMachine.join(r,g), [room,grant]);
  let retries = 0;
  while (!stopping && page.url() === url) {
    if (renewal) {
      const token = renewal;
      renewal = null;
      await page.evaluate(g => window.anantaMachine.renew(g), token);
    }
    const status = await page.evaluate(() => {
      const m = window.anantaMachine;
      return {joined:m.status().joined, peers:m.status().peers, avatar:m.avatar.status().state};
    });
    if (!status.joined) throw Error('meet_disconnected');
    if (status.peers < 2) {
      // The room has no receiver for encrypted media yet. Keep the lease, not an old frame.
      frame = null;
      if (status.avatar !== 'closed') await page.evaluate(() => {
        window.anantaMachine.screen?.close();
        window.anantaMachine.avatar.close();
      });
      report('joined', {peers:status.peers, frames:0, sharing:false, screen});
      retries = 0;
      await delay(500);
      continue;
    }
    if (['closed','failed'].includes(status.avatar)) {
      try {
        await page.evaluate(([id,c]) => window.anantaMachine.avatar.open('avatar:'+id,'persona-video-v1',c), [session,clip]);
      } catch (error) {
        if (++retries > 6) throw error;
        await delay(800);
        continue;
      }
    }
    const jpeg = screen && frame && Date.now()-frame.at < 1600 ? frame.jpeg : null;
    const info = await page.evaluate(async ([id,jpeg]) => {
      const m = window.anantaMachine, a = m.avatar.status(), s = m.screen;
      m.avatar.pulse(a.generation);
      let sharing = false;
      if (jpeg) {
        try {
          if (!s.status().open) s.open('screen:'+id);
          const {generation,sequence} = s.status();
          await s.push(generation,sequence+1,jpeg);
          sharing = true;
        } catch { s.close(); }
      } else if (s?.status().open) s.close();
      return {peers:m.status().peers, frames:a.frames, sharing, ...await window.videoStats()};
    }, [session,jpeg]);
    retries = 0;
    report('joined', {...info, screen});
    await delay(450);
  }
  await stop();
}
