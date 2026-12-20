import { CHARSET, MAX_CHARS, attachKeyboard, fmtClock } from "../hero/shared/engine.js";
export { CHARSET, MAX_CHARS, attachKeyboard, fmtClock };

import { OPENER_PROMPTS, OPENER_SETS, OPENER_PAIRS } from "./openers.js";
export const EXAMPLES = 2;   // 2 or 3
export function pickOpeners(n = EXAMPLES, rand = Math.random) {
  const L = n === 3 ? OPENER_SETS : OPENER_PAIRS; return L[Math.floor(rand() * L.length)].map(i => OPENER_PROMPTS[i]);
}
export const FAST_X = 128, ATTRACT_X = 256, FLAT_X = 20000;   // FLAT_X: "flat out" for the pre-loaded example (any device is slower)
const INSTANT_MAX_MS = 6000;   // a pre-loaded example still running after this is shown live instead   // FAST cap for the reader's turns; the openers run at x256
export const AGC_PER_SECOND = 85333;          // agc_engine.h: (1024000 + 6) / 12 MCT per second
const HERE = new URL(".", import.meta.url).href;
export const preloadLinks = [
  { rel: "preload", href: HERE + "agc.wasm", as: "fetch", crossorigin: "anonymous" },
  { rel: "preload", href: HERE + "rope.bin", as: "fetch", crossorigin: "anonymous" },
  { rel: "preload", href: HERE + "rope.map", as: "fetch", crossorigin: "anonymous" },
  { rel: "prefetch", href: HERE + "worker.js" },
];

export function sanitize(text) {               // exactly ground.py: printable ASCII, upper-cased
  let s = ""; for (const c of String(text)) { const k = c.charCodeAt(0); if (k >= 32 && k < 127) s += c; }
  return s.toUpperCase().slice(0, MAX_CHARS);
}

function decodeDsky(rows) {
  const SEG = { 0: " ", 21: "0", 3: "1", 25: "2", 27: "3", 15: "4", 30: "5", 28: "6", 19: "7", 29: "8", 31: "9" };
  const d = {}, sg = {};
  rows.forEach((v, i) => { if (!v) return; const r = (v >> 11) & 15; sg[r] = (v >> 10) & 1; d[r] = [SEG[(v >> 5) & 31] ?? "?", SEG[v & 31] ?? "?"]; });
  const g = (r, i) => (d[r] || [" ", " "])[i];
  const reg = (rd, p, m) => (sg[p] ? "+" : sg[m] ? "-" : " ") + rd.map(([r, i]) => g(r, i)).join("");
  return { prog: g(11, 0) + g(11, 1), verb: g(10, 0) + g(10, 1), noun: g(9, 0) + g(9, 1),
    r1: reg([[8, 1], [7, 0], [7, 1], [6, 0], [6, 1]], 7, 6), r2: reg([[5, 0], [5, 1], [4, 0], [4, 1], [3, 0]], 5, 4),
    r3: reg([[3, 1], [2, 0], [2, 1], [1, 0], [1, 1]], 2, 1) };
}

export function createLiveEngine(opts = {}) {
  const base = opts.base || HERE;
  const openers = (opts.openers || pickOpeners(opts.examples || EXAMPLES)).map(sanitize);
  const gap = opts.openerGap ?? 0.35, alpha = opts.xAlpha ?? 0.4;
  const instant = Math.min(opts.instant ?? 0, openers.length);
  const fastRate = +(opts.fastRate || new URLSearchParams(location.search).get("agcrate") || 0);   // MCT/s cap override (tests)
  const L = {};
  const emit = (n, d) => { const a = L[n]; if (a) for (const f of a) { try { f(d); } catch (e) { console.error(e); } } };
  const s = {
    status: "loading", error: "", mode: openers.length ? "attract" : "user", phase: "compose", input: "", queued: false,
    history: [], busy: false, tok: { kind: null, index: 0, count: 0, progress: 0 }, uplink: { index: 0, count: 0 },
    speed: opts.speed === "real" ? "real" : "fast", factor: null, x: null, agcSeconds: 0, tokensOut: 0, totalTokens: 0,
    opening: openers.length > 0, lamps: { uplink: false, compActy: false, downlink: false, prompt: false, reply: false, layer: 0, pick: false },
    dsky: decodeDsky([]), pos: 0, ngen: 0, cycles: 0, alarm: 0, layers: 0, refusedAt: 0, refusedCh: "", t: 0,
  };
  const sent = []; let hIdx = -1, hDraft = ""; let instTimer = 0;   // shell-style history: every line sent (openers too)
  let w = null, cur = null, inFlight = false, nextOpener = 0, restUntil = 0, started = false, last = 0;
  let lastDown = 0, downAt = -1e9, lastUp = 0, tokText = "", lastNgen = 0, hiddenPaused = false, sawChar = false;
  const setStatus = (st, err) => { s.status = st; if (err) s.error = err; emit("status", { status: st, error: s.error }); };
  const fail = msg => { setStatus("error", msg); inFlight = false; s.busy = false; };

  try {
    if (typeof WebAssembly !== "object" || typeof Worker !== "function") throw new Error("This browser can't run the AGC emulator (no WebAssembly or Web Workers).");
    w = new Worker(base + "worker.js");
    w.onmessage = e => onMsg(e.data);
    w.onerror = e => { e.preventDefault?.(); fail(s.status === "ready" ? "The AGC emulator stopped unexpectedly." : "Could not load the AGC emulator."); };
    const pre = opts.prefetch || [];
    const get = (u, t, i) => pre[i] || fetch(base + u).then(r => { if (!r.ok) throw new Error(u + " HTTP " + r.status); return t ? r.text() : r.arrayBuffer(); });
    Promise.all([get("agc.wasm", 0, 0), get("rope.bin", 0, 1), get("rope.map", 1, 2).catch(() => ""), get("rope.sha256", 1, 3).catch(() => "")])
      .then(([wasm, rope, map, sha]) => { w.postMessage({ type: "init", wasm, rope, map, sha }, [wasm, rope]); w.postMessage({ type: "speed", mode: s.speed, fastRate }); })
      .catch(() => { w.postMessage({ type: "init" }); w.postMessage({ type: "speed", mode: s.speed, fastRate }); });   // worker retries itself
  } catch (e) { fail(e.message || String(e)); }

  function onMsg(m) {
    if (m.type === "status") {
      if (m.status === "ready") { s.layers = m.info?.layers || 0; setStatus("ready"); pump(); }
      else if (m.status === "error") fail(m.error);
      else setStatus(m.status);
      return;
    }
    if (m.type !== "batch" || !cur) return;
    s.cycles = m.cycles; s.alarm = m.alarm; s.pos = m.pos; s.ngen = m.ngen; s.layers = m.layers;
    s.agcSeconds = Math.max(0, (m.done ? m.eotCycle : m.cycles) - m.sendCycle) / AGC_PER_SECOND;
    s.dsky = decodeDsky(m.dsky);
    if (cur.instant) {   // pre-loaded opener: collect the reply silently
      for (const ch of m.chars) {
        const k = ch.charCodeAt(0); if (k < 32 || k >= 127) continue;            // printable only (drops the newline)
        if (!sawChar) { sawChar = true; if (ch === " ") continue; }             // the model's single leading space
        cur.agc += ch;
      }
      if (m.done) finish(m);
      return;
    }
    while (lastUp < m.upTurn && lastUp < cur.user.length) {
      emit("uplinkchar", { ch: cur.user[lastUp], index: lastUp, count: cur.user.length }); lastUp++; s.uplink.index = lastUp;
    }
    for (const ch of m.chars) {
      const k = ch.charCodeAt(0);
      if (!(k === 10 || k === 13 || (k >= 32 && k < 127))) continue;     // as ground.py
      if (!sawChar) { sawChar = true; if (ch === " ") continue; }        // the model's single leading space
      if (k === 10 || k === 13) continue;                               // end-of-reply newline token
      cur.agc += ch; tokText += ch; downAt = performance.now(); emit("charout", { ch });
    }
    const kind = sawChar || m.needHead ? "generate" : "prefill";
    let dom = 0, best = 0; for (const k in m.mix) if (m.mix[k] > best) { best = m.mix[k]; dom = +k; }
    if (!best) dom = m.compActy ? m.stage : 0;
    const Ln = m.layers || 4, layer = dom >= 1 && dom <= 8 ? dom : 0;
    s.busy = m.compActy;
    const ng = sawChar ? m.ngen : 0;
    if (kind === "generate" && ng > lastNgen) {
      for (let i = lastNgen; i < ng; i++) { emit("tokendone", { kind, index: i, text: i === ng - 1 ? tokText : "" }); s.totalTokens++; }
      tokText = ""; lastNgen = ng; emit("tokenstart", { kind, index: ng });
    }
    if (s.tok.kind !== kind && m.uplinkPending === 0) emit("tokenstart", { kind, index: kind === "prefill" ? m.pos : ng });
    s.tokensOut = ng; cur.tokens = ng;
    s.tok = { kind: m.uplinkPending ? null : kind, index: kind === "prefill" ? m.pos : ng, count: 0,
              progress: !m.compActy ? 0 : dom === 14 ? 0 : dom === 15 ? 1 : layer / (Ln + 1) };
    s.phase = m.uplinkPending ? "uplink" : kind;
    s.lamps = { uplink: m.uplinkPending > 0, compActy: m.compActy, downlink: false, layer: m.compActy || best ? layer : 0,
                prompt: m.compActy && kind === "prefill", reply: m.compActy && kind === "generate", pick: dom === 15 };
    if (m.done) finish(m);
  }

  function finish(m) {
    cur.done = true; cur.seconds = (m.eotCycle - m.sendCycle) / AGC_PER_SECOND; cur.tokens = m.ngen;
    cur.mct = { send: m.sendCycle, first: m.firstCycle, eot: m.eotCycle };   // AGC cycle counter (parity checks)
    if (tokText || lastNgen < m.ngen) emit("tokendone", { kind: "generate", index: m.ngen, text: tokText });
    s.agcSeconds = cur.seconds; s.busy = false; s.tok = { kind: null, index: 0, count: 0, progress: 0 };
    s.lamps = { ...s.lamps, uplink: false, compActy: false, prompt: false, reply: false, layer: 0, pick: false };
    if (m.fastWallMs > 200 && !cur.instant) {     // x: AGC seconds per unpaused wall second, FAST portions only
      let xi = (m.fastCycles / AGC_PER_SECOND) / (m.fastWallMs / 1000);
      s.xRaw = xi; if (cur.attract) xi = Math.min(xi, FAST_X);   // openers run at x256; show what the reader's turns will get
      s.x = s.x == null ? xi : s.x + alpha * (xi - s.x);
      if (s.speed === "fast") s.factor = s.x; emit("x", { x: s.x });
    }
    inFlight = false; if (cur.attract) nextOpener++;
    s.opening = nextOpener < openers.length;
    if (!cur.instant) emit("replydone", { seconds: cur.seconds, text: cur.agc, tokens: cur.tokens });
    s.phase = "rest"; restUntil = performance.now() + (s.opening && !cur.instant ? gap * 1000 : 0);
    syncPause(); pump();
  }

  function submit(text, attract) {
    const inst = attract && nextOpener < instant;
    cur = { user: text, agc: "", done: false, aborted: false, seconds: 0, tokens: 0, attract, instant: inst };
    s.history.push(cur); if (s.history.length > 40) s.history.shift();
    s.agcSeconds = 0; s.tokensOut = 0; s.uplink = { index: 0, count: text.length }; s.phase = "uplink";
    lastUp = 0; tokText = ""; lastNgen = 0; sawChar = false; inFlight = true;
    sent.push(text); hIdx = -1;
    if (inst) w.postMessage({ type: "speed", mode: "fast", fastRate: FLAT_X * AGC_PER_SECOND });   // flat out
    if (inst) { clearTimeout(instTimer); instTimer = setTimeout(() => { if (cur && cur.instant && !cur.done) { cur.instant = false;   // too slow to hide: show it live
      w.postMessage({ type: "speed", mode: s.speed, fastRate: ATTRACT_X * AGC_PER_SECOND }); emit("submit", { text: cur.user, attract: true }); } }, opts.instantMaxMs ?? INSTANT_MAX_MS); }
    else if (!fastRate) w.postMessage({ type: "speed", mode: s.speed,
      fastRate: (!attract ? FAST_X : nextOpener < openers.length - 1 ? FLAT_X : ATTRACT_X) * AGC_PER_SECOND });
    else w.postMessage({ type: "speed", mode: s.speed, fastRate });
    w.postMessage({ type: "send", text });
    if (!inst) emit("submit", { text, attract });
    syncPause();
  }

  function pump() {
    if (s.status !== "ready" || inFlight) return;
    if (performance.now() < restUntil) { setTimeout(pump, restUntil - performance.now() + 5); return; }
    if (s.opening && opts.autoOpen !== false) { submit(openers[nextOpener], true); return; }
    if (s.mode !== "user") { s.mode = "user"; emit("mode", { mode: "user" }); }
    s.phase = "compose";
    if (s.queued && s.input.trim()) { const t = s.input.trim(); s.input = ""; s.queued = false; submit(t, false); }
  }

  function syncPause() {
    if (!w) return;
    const want = typeof document !== "undefined" && document.hidden && s.speed === "fast" && inFlight;
    if (want !== hiddenPaused) { hiddenPaused = want; w.postMessage({ type: want ? "pause" : "resume" }); }
  }
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", syncPause);

  function interrupt() { /* typing never aborts the AGC: input goes to the line, Enter queues */ }

  const api = {
    state: s, onboard: "attract", suggestions: [],
    get fastFactor() { return s.x == null ? null : Math.round(s.x); },
    on(n, f) { (L[n] = L[n] || []).push(f); return api; },
    start() {
      if (started) return api; started = true; last = performance.now();
      const loop = now => {
        s.t += Math.min(0.1, (now - last) / 1000); last = now;
        s.lamps.downlink = now - downAt < (s.speed === "fast" ? 60 : 120);
        emit("frame", s); requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop); return api;
    },
    interrupt,
    key(raw) {
      for (let ch of String(raw)) {
        ch = ch.toUpperCase();
        if (ch === "\n" || !CHARSET.includes(ch)) { s.refusedAt = performance.now(); s.refusedCh = ch; emit("refuse", { ch, why: "charset" }); continue; }
        if (s.input.length >= MAX_CHARS) { s.refusedAt = performance.now(); s.refusedCh = ch; emit("refuse", { ch, why: "full" }); continue; }
        s.input += ch; emit("key", { ch, by: "user" });
      }
    },
    backspace() { if (s.input) { s.input = s.input.slice(0, -1); emit("backspace"); } },
    historyUp() {
      if (!sent.length || hIdx === 0) return;
      if (hIdx < 0) { hDraft = s.input; hIdx = sent.length; }
      hIdx--; s.input = sent[hIdx]; emit("key", { ch: "", by: "history" });
    },
    historyDown() {
      if (hIdx < 0) return;
      hIdx++; if (hIdx >= sent.length) { hIdx = -1; s.input = hDraft; } else s.input = sent[hIdx];
      emit("key", { ch: "", by: "history" });
    },
    enter() {
      if (!s.input.trim()) return;
      hIdx = -1; s.queued = true; pump();
    },
    ask(text) { s.input = sanitize(text); api.enter(); },
    setSpeed(sp) {
      s.speed = sp === "real" ? "real" : "fast"; s.factor = s.speed === "fast" ? s.x : 1;
      if (!(cur && cur.instant && inFlight)) w?.postMessage({ type: "speed", mode: s.speed }); syncPause();   // pre-loaded openers stay flat out
      emit("speed", { speed: s.speed, factor: s.factor });
    },
    toggleSpeed() { api.setSpeed(s.speed === "fast" ? "real" : "fast"); },
    destroy() { w?.terminate(); w = null; },
  };
  return api;
}
