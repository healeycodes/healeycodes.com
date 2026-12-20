import { TRANSCRIPTS } from "./transcripts.js";

export const CHARSET = "\n !'(),-.0123456789:?ABCDEFGHIJKLMNOPQRSTUVWXYZ+";
export const MAX_CHARS = 40; // the one input-cap constant; views must import this, never hard-code
export const TIMING = {
  prefillBase: 1.6,     // AGC s before the first prompt token
  prefillPerTok: 0.52,  // AGC s per prompt token (tokenize + key/value step)
  genPerTok: 3.4,       // AGC s per generated token
  uplinkPerChar: 0.028, // wall s per uplinked char (ground keying; not AGC compute)
  typePerChar: 0.075,   // wall s per attract keystroke
  rest: 2.4,            // wall s between attract exchanges
};

export function tokenize(text) {
  const out = [];
  const re = /( ?[A-Z0-9+]+|[^A-Z0-9+ ]| )/g;
  let m;
  while ((m = re.exec(text))) {
    let w = m[0];
    const lead = w.startsWith(" ") && w.length > 1 ? " " : "";
    const body = lead ? w.slice(1) : w;
    if (body.length > 5) {
      const cut = Math.ceil(body.length / 2);
      out.push(lead + body.slice(0, cut), body.slice(cut));
    } else out.push(w);
  }
  return out;
}

export function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function createEngine(opts = {}) {
  const q = new URLSearchParams(location.search);
  const fastFactor = +(q.get("fast") || opts.fastFactor || 10);
  const onboard = q.get("onboard") || opts.onboard || "attract";
  const openers = onboard === "attract" ? +(q.get("openers") ?? opts.openers ?? 0) : 0;
  const soft = openers > 0;
  const idleBack = onboard === "attract" && !soft ? (opts.idleBack ?? 40) : Infinity;
  const L = {};
  const emit = (n, d) => { const a = L[n]; if (a) for (const f of a) f(d); };
  const s = {
    mode: "attract", phase: "compose", input: "", history: [],
    tok: { kind: null, index: 0, count: 0, progress: 0 },
    uplink: { index: 0, count: 0 }, busy: false,
    speed: q.get("speed") || opts.speed || "fast", factor: 1,
    opening: openers > 0, agcSeconds: 0, tokensOut: 0, totalTokens: 0, refusedAt: 0, refusedCh: "", t: 0,
  };
  s.factor = s.speed === "fast" ? fastFactor : 1;
  if (onboard !== "attract") s.mode = "user";

  const attractList = TRANSCRIPTS.filter(x => x.attract);
  let played = 0, userWaiting = false; let attractIdx = 0, script = null, timer = 0.8, idle = 0, queuedEnter = false;
  let cur = null, promptToks = 0, tokDur = 0, tokElapsed = 0, lastReply = "", started = false, last = 0;

  function pickReply(text) {
    const exact = TRANSCRIPTS.find(x => x.user === text);
    if (exact && exact.agc !== lastReply) return exact;
    const hits = TRANSCRIPTS.filter(x => x.agc !== lastReply && (x.keys || []).some(k => text.includes(k)));
    if (hits.length) return hits[hash(text) % hits.length];
    const pool = TRANSCRIPTS.filter(x => x.agc !== lastReply);
    return pool[hash(text) % pool.length];
  }

  function submit(text, attract) {
    const rec = attract ? script : pickReply(text);
    lastReply = rec.agc;
    cur = { user: text, agc: "", tokens: [], done: false, aborted: false, seconds: 0, attract: !!attract,
            _toks: (rec.tokens || tokenize(rec.agc)).concat(["\n"]) };
    s.history.push(cur);
    if (s.history.length > 40) s.history.shift();
    if (!(attract && userWaiting)) s.input = ""; s.phase = "uplink"; s.uplink = { index: 0, count: text.length }; timer = 0;
    s.agcSeconds = 0; s.tokensOut = 0; if (!attract) queuedEnter = false;
    promptToks = tokenize(text).length + 2;
    emit("submit", { text, attract: !!attract });
  }

  function startTok(kind, index, count) {
    s.tok = { kind, index, count, progress: 0 };
    tokElapsed = 0;
    tokDur = kind === "prefill" ? (index === 0 ? TIMING.prefillBase : 0) + TIMING.prefillPerTok
                                : TIMING.genPerTok * (0.88 + 0.24 * ((hash(cur.user + index) % 100) / 100));
    emit("tokenstart", { kind, index });
  }

  function finishReply() {
    cur.done = true; cur.seconds = s.agcSeconds; s.busy = false;
    if (cur.attract) played++; s.opening = played < openers;
    s.tok = { kind: null, index: 0, count: 0, progress: 0 };
    emit("replydone", { seconds: cur.seconds, text: cur.agc });
    s.phase = "rest"; timer = soft ? 0.1 : TIMING.rest;
  }

  function step(dt) {
    s.t += dt;
    if (s.phase === "compose") {
      if (s.mode === "attract") {
        timer -= dt;
        if (!script) { script = attractList[attractIdx % attractList.length]; attractIdx++; }
        if (userWaiting) { submit(script.user, true); script = null; return; }
        if (soft) { if (timer <= 0) { s.input = ""; submit(script.user, true); script = null; } return; } // opener prompts appear whole, no typing
        while (timer <= 0 && s.phase === "compose") {
          if (s.input.length < script.user.length) {
            const ch = script.user[s.input.length];
            s.input += ch; emit("key", { ch, by: "attract" });
            timer += TIMING.typePerChar * (0.7 + 0.6 * ((hash(s.input) % 100) / 100));
            if (s.input.length === script.user.length) timer += 0.55;
          } else { submit(script.user, true); script = null; }
        }
      } else {
        idle += dt;
        if (idle > idleBack && !s.input) { s.mode = "attract"; timer = 0.5; script = null; emit("mode", { mode: "attract" }); }
      }
    } else if (s.phase === "uplink") {
      timer += dt;
      while (timer >= TIMING.uplinkPerChar && s.uplink.index < s.uplink.count) {
        timer -= TIMING.uplinkPerChar;
        emit("uplinkchar", { ch: cur.user[s.uplink.index], index: s.uplink.index, count: s.uplink.count });
        s.uplink.index++;
      }
      if (s.uplink.index >= s.uplink.count && timer > 0.15) { s.phase = "prefill"; s.busy = true; startTok("prefill", 0, promptToks); }
    } else if (s.phase === "prefill" || s.phase === "generate") {
      let adt = dt * s.factor;
      while (adt > 0 && s.busy) {
        const use = Math.min(adt, tokDur - tokElapsed);
        tokElapsed += use; adt -= use; s.agcSeconds += use;
        s.tok.progress = Math.min(1, tokElapsed / tokDur);
        if (tokElapsed < tokDur - 1e-9) break;
        const { kind, index, count } = s.tok;
        if (kind === "prefill") {
          emit("tokendone", { kind, index, text: "" });
          if (index + 1 < count) startTok("prefill", index + 1, count);
          else { s.phase = "generate"; startTok("generate", 0, cur._toks.length); }
        } else {
          const text = cur._toks[index];
          s.tokensOut++; s.totalTokens++;
          if (text !== "\n") { cur.agc += text; cur.tokens.push(text); for (const ch of text) emit("charout", { ch }); }
          emit("tokendone", { kind, index, text });
          if (index + 1 < count) startTok("generate", index + 1, count); else finishReply();
        }
      }
    } else if (s.phase === "rest") {
      timer -= dt;
      if (soft && !s.opening && s.mode === "attract") { userWaiting = false; s.mode = "user"; emit("mode", { mode: "user" }); }
      if (s.mode === "user" || timer <= 0 || userWaiting) {
        s.phase = "compose"; timer = soft ? 0.1 : 0.4; idle = 0;
        if (s.mode === "user" && queuedEnter && s.input.trim()) submit(s.input.trim(), false);
      }
    }
  }

  function interrupt() {
    idle = 0;
    if (s.mode === "user") return;
    if (soft) {
      if (userWaiting) return;
      if (s.opening) { userWaiting = true; if (s.phase === "compose") { s.input = ""; if (script) { submit(script.user, true); script = null; } } return; }
      if (s.phase === "compose") { s.mode = "user"; script = null; s.input = ""; emit("mode", { mode: "user" }); }
      else if (s.phase === "rest") { s.mode = "user"; emit("mode", { mode: "user" }); }
      else userWaiting = true; // let the running reply finish; rest hands over
      return;
    }
    s.mode = "user"; script = null;
    if (s.phase === "compose") s.input = "";
    else if (cur && !cur.done) { cur.done = true; cur.aborted = true; cur.seconds = s.agcSeconds; s.busy = false;
      s.tok = { kind: null, index: 0, count: 0, progress: 0 }; s.phase = "compose"; s.input = ""; emit("abort"); }
    else { s.phase = "compose"; s.input = ""; }
    emit("mode", { mode: "user" });
  }

  const api = {
    state: s, fastFactor, onboard,
    suggestions: TRANSCRIPTS.filter(x => x.suggest).map(x => x.user),
    ask(text) { interrupt(); if (s.phase === "compose") { s.input = ""; api.key(text); api.enter(); } },
    on(n, f) { (L[n] = L[n] || []).push(f); return api; },
    start() {
      if (started) return api; started = true; last = performance.now();
      const loop = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); emit("frame", s); requestAnimationFrame(loop); };
      requestAnimationFrame(loop); return api;
    },
    step, // for tests: advance manually
    interrupt,
    key(raw) {
      interrupt();
      for (let ch of String(raw)) {
        ch = ch.toUpperCase();
        if (ch === "\n" || !CHARSET.includes(ch)) { s.refusedAt = performance.now(); s.refusedCh = ch; emit("refuse", { ch, why: "charset" }); continue; }
        if (s.input.length >= MAX_CHARS) { s.refusedAt = performance.now(); s.refusedCh = ch; emit("refuse", { ch, why: "full" }); continue; }
        s.input += ch; emit("key", { ch, by: "user" });
      }
    },
    backspace() { interrupt(); if (s.input) { s.input = s.input.slice(0, -1); emit("backspace"); } },
    enter() {
      interrupt();
      if (!s.input.trim()) return;
      if (s.phase === "compose" && s.mode === "user") submit(s.input.trim(), false); else queuedEnter = true;
    },
    setSpeed(sp) { s.speed = sp; s.factor = sp === "fast" ? fastFactor : 1; emit("speed", { speed: sp, factor: s.factor }); },
    toggleSpeed() { api.setSpeed(s.speed === "fast" ? "real" : "fast"); },
  };
  return api;
}

export function attachKeyboard(eng, { tap = [document.body], focusOnTap = true } = {}) {
  const inp = document.createElement("input");
  inp.type = "text"; inp.autocapitalize = "characters"; inp.autocomplete = "off"; inp.spellcheck = false;
  inp.setAttribute("autocorrect", "off"); inp.setAttribute("enterkeyhint", "send"); inp.setAttribute("aria-label", "Type a message to the AGC");
  inp.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;background:transparent;color:transparent;caret-color:transparent;outline:none;z-index:-1";
  const SENT = "\u200b"; // sentinel so phone backspace produces an input event
  inp.value = SENT;
  document.body.appendChild(inp);
  inp.addEventListener("input", () => {
    const v = inp.value;
    if (!v.includes(SENT) && v.length === 0) eng.backspace();
    else { const typed = v.replace(SENT, ""); if (typed) eng.key(typed); }
    inp.value = SENT;
  });
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter") { eng.enter(); e.preventDefault(); return; }
    if (e.key === "ArrowUp" && eng.historyUp) { eng.historyUp(); e.preventDefault(); return; }
    if (e.key === "ArrowDown" && eng.historyDown) { eng.historyDown(); e.preventDefault(); return; }
    if (e.key === "Backspace") { if (document.activeElement !== inp) { eng.backspace(); } e.preventDefault(); if (document.activeElement === inp) eng.backspace(); return; }
    if (e.key.length === 1 && document.activeElement !== inp) { eng.key(e.key); e.preventDefault(); }
  });
  const focus = () => { inp.focus({ preventScroll: true }); };
  for (const el of tap) el.addEventListener("click", e => {
    if (e.target.closest && e.target.closest("[data-nokey]")) return;
    eng.interrupt(); if (focusOnTap) focus();
  });
  return { input: inp, focus };
}
