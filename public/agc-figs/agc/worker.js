"use strict";
var AGC_PER_SECOND = 85333;              // (1024000 + 6) / 12, as agc_engine.h
var REAL_RATE = 1024000 / 12;            // exactly 1 MCT per 11.71875 us
var MCT_PER_TOKEN = 1200000;             // measured: ~1.19-1.23M MCT per generated token (~14 s AGC)
var FAST_RATE = 128 * REAL_RATE;        // x128 real time (~10.9M MCT/s, ~9 tokens/s)
var SLICE_MS = 10, POST_MS = 16, MAX_CHUNK = 2000000;   // MAX_CHUNK: ~20-50 ms of work on a phone
function maxLag() { return mode === "fast" ? 0.25 : 2; }   // seconds of owed work kept

var up0 = 0, sendBuf = 0, X = null, mem = null, layers = 0, vars = {};
var mode = "fast", paused = false, running = false, credit = 0, lastT = 0, speedEst = 5000; // MCT per ms
var pend = "", lastPost = 0, turnWall = 0, fastCycles = 0, fastWall = 0, upd = null;
var chan = typeof MessageChannel !== "undefined" ? new MessageChannel() : null, scheduled = false;
if (chan) chan.port1.onmessage = function () { scheduled = false; tick(); };

function now() { return (self.performance && performance.now) ? performance.now() : Date.now(); }
function status(s, extra) { var m = { type: "status", status: s }; for (var k in extra) m[k] = extra[k]; postMessage(m); }

function fetchBuf(url) {
  return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ": HTTP " + r.status); return r.arrayBuffer(); });
}
function imports() {
  var out = "";
  function fd_write(fd, iov, n, nw) {
    var dv = new DataView(mem.buffer), tot = 0;
    for (var i = 0; i < n; i++) {
      var p = dv.getUint32(iov + 8 * i, true), l = dv.getUint32(iov + 8 * i + 4, true);
      for (var j = 0; j < l; j++) out += String.fromCharCode(mem[p + j]);
      tot += l;
    }
    dv.setUint32(nw, tot, true);
    var k; while ((k = out.indexOf("\n")) >= 0) { console.log("[yaAGC] " + out.slice(0, k)); out = out.slice(k + 1); }
    return 0;
  }
  return { wasi_snapshot_preview1: {
    fd_write: fd_write, fd_read: function (fd, iov, n, nr) { new DataView(mem.buffer).setUint32(nr, 0, true); return 0; },
    fd_close: function () { return 0; }, fd_seek: function () { return 70; } } };
}
function instantiate(url) {
  if (WebAssembly.instantiateStreaming) {
    return WebAssembly.instantiateStreaming(fetch(url), imports()).catch(function () {   // wrong MIME etc.
      return fetchBuf(url).then(function (b) { return WebAssembly.instantiate(b, imports()); });
    });
  }
  return fetchBuf(url).then(function (b) { return WebAssembly.instantiate(b, imports()); });
}

function boot(init) {
  if (typeof WebAssembly !== "object") { status("error", { error: "This browser has no WebAssembly." }); return; }
  status("loading");
  var base = self.location.href.replace(/[^/]*$/, "");
  function text(u) { return fetch(base + u).then(function (r) { return r.ok ? r.text() : ""; }).catch(function () { return ""; }); }
  Promise.all([init.wasm ? WebAssembly.instantiate(init.wasm, imports()) : instantiate(base + "agc.wasm"),
               init.rope ? init.rope : fetchBuf(base + "rope.bin"),
               init.map != null ? init.map : text("rope.map"), init.sha != null ? init.sha : text("rope.sha256")])
  .then(function (r) {
    status("booting");
    var inst = r[0].instance || r[0]; X = inst.exports; mem = new Uint8Array(X.memory.buffer);
    if (X._initialize) X._initialize();
    var rope = new Uint8Array(r[1]); var p = X.agc_rope_buf(rope.length); mem = new Uint8Array(X.memory.buffer); mem.set(rope, p);
    r[2].split("\n").forEach(function (l) {
      var f = l.trim().split(/\s+/);
      if (f[0] === "seg") X.agc_map_seg(parseInt(f[1], 8), parseInt(f[2], 8), parseInt(f[3], 8), +f[4]);
      else if (f[0] === "var") vars[f[1]] = parseInt(f[2], 8);
      else if (f[0] === "layers") layers = +f[1];
    });
    if (X.agc_boot()) throw new Error("agc_engine_init failed");
    status("ready", { info: { ropeSha: r[3].trim(), layers: layers, fastRate: FAST_RATE, realRate: REAL_RATE } });
  }).catch(function (e) { status("error", { error: "Could not start the AGC emulator (" + (e && e.message || e) + ")." }); });
}

function peek(n) { return vars[n] != null ? X.agc_peek(vars[n]) : 0; }
function post(done) {
  var dsky = []; for (var i = 1; i <= 11; i++) dsky.push(X.agc_dsky(i));
  var mix = {}; for (var c = 0; c < 16; c++) { var v = X.agc_stage_cycles(c); if (v) mix[c] = v; }
  X.agc_stage_reset();
  postMessage({ type: "batch", chars: pend, cycles: X.agc_cycles(), done: !!done,
    sendCycle: X.agc_turn_send_cycle(), firstCycle: X.agc_turn_first_cycle(), eotCycle: X.agc_turn_eot_cycle(),
    compActy: !!X.agc_comp_acty(), stage: X.agc_stage(), mix: mix, layers: layers,
    needHead: peek("NEEDHEAD"), ngen: peek("NGEN"), pos: peek("POS"),
    upWords: X.agc_up_words(), upTurn: X.agc_up_words() - up0, downWords: X.agc_down_words(), uplinkPending: X.agc_uplink_pending(),
    dsky: dsky, alarm: X.agc_alarm(), mode: mode,
    fastCycles: fastCycles, fastWallMs: fastWall, wallMs: turnWall });
  pend = ""; lastPost = now();
}
function drain() {
  var n = X.agc_out_len(); if (!n) return;
  var p = X.agc_out_ptr(), m = new Uint8Array(X.memory.buffer, p, n), s = "";
  for (var i = 0; i < n; i++) s += String.fromCharCode(m[i]);
  pend += s; X.agc_out_clear();
}

function schedule(delay) {
  if (scheduled) return; scheduled = true;
  if (!delay && chan) chan.port2.postMessage(0);
  else setTimeout(function () { scheduled = false; tick(); }, delay || 0);
}
function tick() {
  if (!running || paused) return;
  var t0 = now(), rate = mode === "fast" ? FAST_RATE : REAL_RATE;
  var dt = Math.min(t0 - lastT, maxLag() * 1000); lastT = t0;  // longer gap: the worker itself was frozen
  turnWall += dt; if (mode === "fast") fastWall += dt;
  credit = Math.min(credit + dt * rate / 1000, rate * maxLag());
  var deadline = t0 + SLICE_MS;
  while (credit >= 1) {
    var want = Math.floor(Math.min(credit, MAX_CHUNK, Math.max(1000, speedEst * 2)));
    var s0 = now(), ran = X.agc_run(want), s1 = now();
    credit -= ran; if (mode === "fast") fastCycles += ran;
    if (ran >= 1000 && s1 - s0 >= 0.5) speedEst = Math.min(MAX_CHUNK, 0.8 * speedEst + 0.2 * ran / (s1 - s0));
    if (X.agc_turn_done()) break;
    if (s1 >= deadline) break;
  }
  drain();
  var done = !!X.agc_turn_done();
  if (done) { running = false; credit = 0; post(true); return; }
  if (now() - lastPost >= POST_MS) post(false);
  if (credit >= 1000) schedule(0); else schedule(Math.max(4, Math.min(16, (1000 - credit) / rate * 1000)));
}

onmessage = function (e) {
  var m = e.data || {};
  if (m.type === "init") { if (!booted) { booted = true; boot(m); } }
  else if (m.type === "speed") {
    if (running && !paused) { tickAccount(); }
    mode = m.mode === "real" ? "real" : "fast"; credit = 0;
    if (m.fastRate > 0) FAST_RATE = m.fastRate;   // test hook / tuning
  } else if (m.type === "pause") { if (!paused && running) tickAccount(); paused = true; }
  else if (m.type === "resume") { if (paused) { paused = false; lastT = now(); if (running) schedule(0); } }
  else if (m.type === "bench") {   // raw speed: one prompt, run synchronously in big chunks (bench.html)
    var bt = "HI", bn = bt.length; if (!sendBuf) sendBuf = X.malloc(256);
    for (var bi = 0; bi < bn; bi++) mem[sendBuf + bi] = bt.charCodeAt(bi);
    X.agc_send(sendBuf, bn); var b0 = now(), bc = 0, calls = 0;
    while (!X.agc_turn_done() && now() - b0 < (m.ms || 4000)) { bc += X.agc_run(m.chunk || 2000000); calls++; }
    var bw = now() - b0, r = [], rt = now(); for (var k = 0; k < 2000; k++) { var q = now(); if (q !== rt) r.push(q - rt); rt = q; }
    postMessage({ type: "bench", cycles: bc, ms: bw, calls: calls, done: !!X.agc_turn_done(), x: bc / AGC_PER_SECOND / (bw / 1000), timerRes: r.length ? Math.min.apply(null, r) : null });
  }
  else if (m.type === "send") {
    if (!X || running) return;
    var t = String(m.text || ""), n = Math.min(t.length, 256);
    if (!sendBuf) sendBuf = X.malloc(256);
    for (var i = 0; i < n; i++) mem[sendBuf + i] = t.charCodeAt(i) & 255;
    if (X.agc_send(sendBuf, n) < 0) return;
    up0 = X.agc_up_words(); running = true; credit = 0; turnWall = 0; fastCycles = 0; fastWall = 0; pend = ""; X.agc_stage_reset();
    lastT = now(); post(false); if (!paused) schedule(0);
  }
};
function tickAccount() { var t = now(), dt = Math.min(t - lastT, maxLag() * 1000); lastT = t; turnWall += dt; if (mode === "fast") fastWall += dt; }
var booted = false;
