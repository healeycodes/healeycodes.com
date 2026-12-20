import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const EL = "#86cfa4", EL_OFF = "#222b25", EL_WIN = "#121614";
const COND = '"IBM Plex Sans Condensed","IBM Plex Sans",sans-serif';

export function canvasTexture(THREE, w, h, draw, aniso = 8) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  t.userData.ctx = ctx; return t;
}

let _noise = null;
export function noiseTexture(THREE) {
  if (_noise) return _noise;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d"); const img = ctx.createImageData(256, 256);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 256 * 256; i++) { const v = 150 + rnd() * 70; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  _noise = new THREE.CanvasTexture(c); _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping; _noise.repeat.set(3, 3);
  return _noise;
}

function rbox(THREE, w, h, d, r, mat, seg = 3) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), mat);
  m.castShadow = m.receiveShadow = true; return m;
}
export { rbox as roundedBox };
function at(o, x, y, z) { o.position.set(x, y, z); return o; }
function instanced(THREE, geo, mat, mats) {
  const im = new THREE.InstancedMesh(geo, mat, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; return im;
}
const M4 = (THREE, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

function decal(THREE, w, h, tex, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: opts.rough ?? 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true; return m;
}

export function buildAGC(THREE, opts = {}) {
  const g = new THREE.Group(); g.name = "AGC";
  const nz = noiseTexture(THREE);
  const caseM = new THREE.MeshStandardMaterial({ color: opts.color || "#9c8e60", metalness: 0.45, roughness: 0.58, roughnessMap: nz, bumpMap: nz, bumpScale: 0.02 });
  const case2 = caseM.clone(); case2.color = new THREE.Color("#867a51");
  const boltM = new THREE.MeshStandardMaterial({ color: "#8d8a7c", metalness: 0.8, roughness: 0.38 });
  const ropeM = new THREE.MeshStandardMaterial({ color: "#a9aaa5", metalness: 0.7, roughness: 0.42, roughnessMap: nz });
  const darkM = new THREE.MeshStandardMaterial({ color: "#3b3a34", metalness: 0.5, roughness: 0.55 });
  const W = 24, H = 6, D = 12.5;
  g.add(at(rbox(THREE, W - 1.2, 2.9, D, 0.22, case2), -0.6, 1.45, 0));
  g.add(at(rbox(THREE, W - 0.8, 0.32, D + 0.5, 0.1, caseM), -0.4, 3.0, 0));
  g.add(at(rbox(THREE, W - 1.2, 2.3, D, 0.22, caseM), -0.6, 4.3, 0));
  g.add(at(rbox(THREE, W - 2.2, 0.32, D - 1.0, 0.12, caseM), -0.6, 5.55, 0));
  const ribG = new RoundedBoxGeometry(0.34, 0.34, D - 1.8, 2, 0.08);
  const ribs = [];
  for (let i = 0; i < 9; i++) ribs.push(M4(THREE, -0.6 - (W - 3.6) / 2 + i * (W - 3.6) / 8, 5.86, 0));
  g.add(instanced(THREE, ribG, caseM, ribs));
  g.add(at(rbox(THREE, W - 3.2, 0.3, 0.34, 0.08, caseM), -0.6, 5.86, 0));
  const boltG = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 6);
  const bolts = [];
  const cx0 = -0.6 - (W - 2.6) / 2, cx1 = -0.6 + (W - 2.6) / 2, cz = (D - 1.4) / 2;
  for (let i = 0; i <= 14; i++) { const x = cx0 + (cx1 - cx0) * i / 14; bolts.push(M4(THREE, x, 5.76, cz), M4(THREE, x, 5.76, -cz)); }
  for (let i = 1; i < 7; i++) { const z = -cz + 2 * cz * i / 7; bolts.push(M4(THREE, cx0, 5.76, z), M4(THREE, cx1, 5.76, z)); }
  for (let i = 0; i <= 16; i++) { const x = -0.6 - (W - 1.4) / 2 + (W - 1.4) * i / 16; bolts.push(M4(THREE, x, 3.2, D / 2 + 0.1), M4(THREE, x, 3.2, -D / 2 - 0.1)); }
  g.add(instanced(THREE, boltG, boltM, bolts));
  const endX = -0.6 + (W - 1.2) / 2;
  g.add(at(rbox(THREE, 0.5, 5.2, D - 0.4, 0.1, case2), endX + 0.1, 2.9, 0));
  const handleG = new THREE.TorusGeometry(0.42, 0.07, 6, 16, Math.PI);
  const screwG = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10);
  for (let i = 0; i < 6; i++) {
    const z = -D / 2 + 1.25 + i * ((D - 2.5) / 5);
    g.add(at(rbox(THREE, 1.1, 4.4, 1.55, 0.12, ropeM), endX + 0.75, 2.9, z));
    const h = new THREE.Mesh(handleG, boltM); h.rotation.set(0, Math.PI / 2, -Math.PI / 2); h.castShadow = true;
    g.add(at(h, endX + 1.3, 2.9, z));
    for (const y of [4.75, 1.05]) { const scr = new THREE.Mesh(screwG, boltM); scr.rotation.z = Math.PI / 2; g.add(at(scr, endX + 1.32, y, z)); }
  }
  const ports = {};
  const conn = (x, y, r, name) => {
    g.add(at(rbox(THREE, r * 2.6, r * 2.6, 0.2, 0.1, caseM), x, y, D / 2 + 0.1));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.9, 28), darkM); ring.rotation.x = Math.PI / 2; ring.castShadow = true;
    g.add(at(ring, x, y, D / 2 + 0.6));
    const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.35, 28, 1), boltM); ring2.rotation.x = Math.PI / 2;
    g.add(at(ring2, x, y, D / 2 + 0.75));
    const cb = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => M4(THREE, x + a * r * 1.05, y + b * r * 1.05, D / 2 + 0.25, Math.PI / 2));
    g.add(instanced(THREE, screwG, boltM, cb));
    ports[name] = new THREE.Vector3(x, y, D / 2 + 1.05);
  };
  const dsky = opts.dsky !== false;
  conn(-7.5, 1.6, 0.75, "up"); conn(-4.6, 1.6, 0.75, "down"); if (dsky) conn(5.5, 1.6, 0.6, "dsky");
  for (const [x, t] of opts.stencils === false ? [] : [[-7.5, "J1  UPLINK"], [-4.6, "J2  DOWNLINK"], ...(dsky ? [[5.5, "J3  DSKY"]] : [])]) {
    const tx = canvasTexture(THREE, 256, 48, (c, w, h) => { c.fillStyle = "#efe9d6"; c.font = `600 30px ${COND}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t.split("").join(String.fromCharCode(8202)), w / 2, h / 2 + 1); }, 4);
    g.add(at(decal(THREE, 2.6, 0.49, tx, { rough: 0.6 }), x, 4.15, D / 2 + 0.01));
  }
  const plate = canvasTexture(THREE, 512, 160, (c, w, h) => {
    c.fillStyle = "#c9c3ad"; c.fillRect(0, 0, w, h); c.strokeStyle = "#5f5a49"; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#2b2920"; c.font = `600 34px ${COND}`; c.textAlign = "center";
    c.fillText("COMPUTER, GUIDANCE", w / 2, 58); c.font = `500 24px ${COND}`;
    c.fillText("BLOCK II    P/N 2003100-031", w / 2, 98); c.fillText("RAYTHEON CO.  MIT/IL", w / 2, 132);
  });
  g.add(at(decal(THREE, 3.6, 1.12, plate, { rough: 0.5 }), 0.4, 1.6, D / 2 + 0.01));
  if (opts.label) {
    const lw = opts.labelWidth || 19, lh = opts.labelHeight || 1.25;
    const tx = canvasTexture(THREE, 2048, Math.round(2048 * lh / lw), (c, w, h) => {
      const t = opts.label.split("").join(String.fromCharCode(8202, 8202));
      let fs = h * 0.78; c.font = `600 ${fs}px ${COND}`; const mw = c.measureText(t).width;
      if (mw > w * 0.97) { fs *= w * 0.97 / mw; c.font = `600 ${fs}px ${COND}`; }
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = opts.labelColor || "#f1ecdb"; c.fillText(t, w / 2, h / 2 + fs * 0.04);
      c.globalCompositeOperation = "destination-out"; // worn paint
      let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${(0.15 + rnd() * 0.5).toFixed(2)})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
    }, 8);
    g.add(at(decal(THREE, lw, lh, tx, { rough: 0.6 }), opts.labelX ?? -0.6, opts.labelY ?? 4.32, D / 2 + 0.01));
  }
  g.userData.ports = ports; g.userData.size = { w: W + 1, h: H, d: D };
  return g;
}

function seg7(c, x, y, w, h, ch, on, off) {
  const S = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg", "+": "", "-": "g", " ": "" };
  const t = Math.max(3, w * 0.15), sl = 0.1;
  const pts = { a: [0, 0, 1, 0], b: [1, 0, 1, 0.5], c: [1, 0.5, 1, 1], d: [0, 1, 1, 1], e: [0, 0.5, 0, 1], f: [0, 0, 0, 0.5], g: [0, 0.5, 1, 0.5] };
  const lit = S[ch] ?? "";
  const X = (u, v) => x + u * w + (1 - v) * h * sl, Y = v => y + v * h;
  c.lineCap = "butt"; c.lineWidth = t;
  for (const k of "abcdefg") {
    const [u0, v0, u1, v1] = pts[k], pad = t * 0.7;
    c.strokeStyle = lit.includes(k) ? on : off; c.beginPath();
    if (v0 === v1) { c.moveTo(X(u0, v0) + pad, Y(v0)); c.lineTo(X(u1, v1) - pad, Y(v1)); }
    else { const a = v0 + pad / h, b = v1 - pad / h; c.moveTo(X(u0, a), Y(a)); c.lineTo(X(u1, b), Y(b)); }
    c.stroke();
  }
  if (ch === "+") { c.strokeStyle = on; c.beginPath(); c.moveTo(X(0.1, 0.5), Y(0.5)); c.lineTo(X(0.9, 0.5), Y(0.5)); c.moveTo(X(0.5, 0.22), Y(0.22)); c.lineTo(X(0.5, 0.78), Y(0.78)); c.stroke(); }
}

function drawEL(c, w, h, v) {
  c.fillStyle = EL_WIN; c.fillRect(0, 0, w, h);
  const patch = (x, y, pw, ph, txt, lit) => {
    c.fillStyle = lit ? EL : EL_OFF; c.fillRect(x, y, pw, ph);
    c.fillStyle = lit ? "#132119" : "#141a15"; c.font = `600 28px ${COND}`; c.textAlign = "center"; c.textBaseline = "middle";
    const ls = txt.split("\n"); ls.forEach((l, i) => c.fillText(l, x + pw / 2, y + ph / 2 + (i - (ls.length - 1) / 2) * 30));
  };
  const digits = (str, xr, y, dw, dh, gap) => { for (let i = str.length - 1, x = xr - dw; i >= 0; i--, x -= dw + gap) seg7(c, x, y, dw, dh, str[i], EL, EL_OFF); };
  patch(26, 22, 150, 88, "COMP\nACTY", v.comp);
  patch(320, 22, 160, 36, "PROG", true); digits(v.prog, 470, 66, 44, 62, 18);
  patch(26, 146, 150, 36, "VERB", true); digits(v.verb, 166, 190, 44, 62, 18);
  patch(320, 146, 160, 36, "NOUN", true); digits(v.noun, 470, 190, 44, 62, 18);
  c.fillStyle = EL;
  [270, 364, 458].forEach(y => c.fillRect(40, y, 440, 5));
  [v.r1, v.r2, v.r3].forEach((r, i) => { const y = 284 + i * 94; digits(r.slice(1), 478, y, 50, 66, 16); seg7(c, 36, y, 44, 66, r[0], EL, EL_OFF); });
}

const LAMPS = [["UPLINK\nACTY", "TEMP"], ["NO ATT", "GIMBAL\nLOCK"], ["STBY", "PROG"], ["KEY REL", "RESTART"], ["OPR ERR", "TRACKER"], ["", "ALT"], ["", "VEL"]];
function drawLamps(c, w, h, lit, emissiveOnly) {
  c.fillStyle = emissiveOnly ? "#000" : "#2a2c2d"; c.fillRect(0, 0, w, h);
  const lw = 224, lh = 66, gx = 22, gy = (h - 7 * lh) / 8;
  for (let r = 0; r < 7; r++) for (let col = 0; col < 2; col++) {
    const x = gx + col * (lw + gx), y = gy + r * (lh + gy), on = lit.has(LAMPS[r][col] || "-"), amber = col === 1;
    if (emissiveOnly) { if (!on) continue; c.fillStyle = amber ? "#e6a83a" : "#f3efe0"; c.fillRect(x, y, lw, lh); c.fillStyle = "#000"; }
    else { c.fillStyle = amber ? (on ? "#f0b84a" : "#a89a7c") : (on ? "#f6f3e6" : "#b5b2a8"); c.fillRect(x, y, lw, lh); c.fillStyle = "#1b1a17"; }
    c.font = `600 25px ${COND}`; c.textAlign = "center"; c.textBaseline = "middle";
    const ls = (LAMPS[r][col] || "").split("\n"); ls.forEach((l, i) => c.fillText(l, x + lw / 2, y + lh / 2 + (i - (ls.length - 1) / 2) * 26));
  }
}

export function buildDSKY(THREE, opts = {}) {
  const g = new THREE.Group(); g.name = "DSKY";
  const nz = noiseTexture(THREE);
  const greyM = new THREE.MeshStandardMaterial({ color: "#8b8e8f", metalness: 0.55, roughness: 0.5, roughnessMap: nz, bumpMap: nz, bumpScale: 0.01 });
  const faceM = new THREE.MeshStandardMaterial({ color: "#7d8183", metalness: 0.5, roughness: 0.55, roughnessMap: nz });
  const darkM = new THREE.MeshStandardMaterial({ color: "#2b2d2e", metalness: 0.3, roughness: 0.6 });
  const screwM = new THREE.MeshStandardMaterial({ color: "#b3b3ae", metalness: 0.85, roughness: 0.35 });
  const keyM = new THREE.MeshStandardMaterial({ color: "#27292b", metalness: 0.1, roughness: 0.55 });
  const W = 8, H = 8, D = 6;
  const body = new THREE.Group(); g.add(body);
  body.add(at(rbox(THREE, W, H, D, 0.22, greyM), 0, H / 2, 0));
  body.add(at(rbox(THREE, W - 0.2, H - 0.2, 0.3, 0.1, faceM), 0, H / 2, D / 2 + 0.1));
  const sc = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => M4(THREE, a * (W / 2 - 0.4), H / 2 + b * (H / 2 - 0.4), D / 2 + 0.28, Math.PI / 2));
  body.add(instanced(THREE, new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14), screwM, sc));
  const zf = D / 2 + 0.25;
  const lampTex = canvasTexture(THREE, 512, 560, (c, w, h) => drawLamps(c, w, h, new Set(), false));
  const lampEm = canvasTexture(THREE, 512, 560, (c, w, h) => drawLamps(c, w, h, new Set(), true));
  const lampMat = new THREE.MeshStandardMaterial({ map: lampTex, emissive: 0xffffff, emissiveMap: lampEm, emissiveIntensity: 0.9, roughness: 0.45 });
  body.add(at(new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.6), lampMat), -1.95, 5.85, zf + 0.01));
  const elTex = canvasTexture(THREE, 512, 560, (c, w, h) => drawEL(c, w, h, { comp: false, prog: "77", verb: "16", noun: "77", r1: "+00000", r2: "+00000", r3: "+00000" }));
  const elMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: elTex, emissiveIntensity: opts.elIntensity ?? 0.95, roughness: 1 });
  body.add(at(new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.6), elMat), 1.95, 5.85, zf + 0.01));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.7), new THREE.MeshPhysicalMaterial({ color: 0x0a0d0b, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, clearcoat: 1 }));
  body.add(at(glass, 1.95, 5.85, zf + 0.1));
  for (const x of [-1.95, 1.95])
    for (const [bw, bh, dx, dy] of [[3.6, 0.16, 0, 1.88], [3.6, 0.16, 0, -1.88], [0.16, 3.9, -1.75, 0], [0.16, 3.9, 1.75, 0]])
      body.add(at(rbox(THREE, bw, bh, 0.16, 0.04, darkM, 2), x + dx, 5.85 + dy, zf + 0.07));
  const legend = (txt) => canvasTexture(THREE, 128, 128, (c, w, h) => {
    c.fillStyle = "#ecebe4"; c.textAlign = "center"; c.textBaseline = "middle";
    const ls = txt.split("\n"), big = txt.length <= 1;
    c.font = big ? `500 64px ${COND}` : `600 ${txt.length > 4 ? 30 : 34}px ${COND}`;
    ls.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (ls.length - 1) / 2) * 34 + (big ? 3 : 0)));
  }, 4);
  const keyG = new RoundedBoxGeometry(0.84, 0.84, 0.36, 2, 0.08);
  const keys = [], kx = i => -3 + i, ky = r => 3.0 - r * 1.0, add = (t, x, y) => keys.push([t, x, y]);
  add("VERB", kx(0), 2.5); add("NOUN", kx(0), 1.5);
  ["+", "-", "0"].forEach((t, r) => add(t, kx(1), ky(r)));
  [["7", "8", "9"], ["4", "5", "6"], ["1", "2", "3"]].forEach((row, r) => row.forEach((t, i) => add(t, kx(2 + i), ky(r))));
  ["CLR", "PRO", "KEY\nREL"].forEach((t, r) => add(t, kx(5), ky(r)));
  add("ENTR", kx(6), 2.5); add("RSET", kx(6), 1.5);
  body.add(at(rbox(THREE, 7.4, 3.5, 0.12, 0.05, darkM, 2), 0, 2.0, zf - 0.05));
  const legendGeo = new THREE.PlaneGeometry(0.74, 0.74);
  for (const [txt, x, y] of keys) {
    const k = new THREE.Mesh(keyG, keyM); k.castShadow = true; body.add(at(k, x, y, zf + 0.12));
    const lm = new THREE.MeshStandardMaterial({ map: legend(txt), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    body.add(at(new THREE.Mesh(legendGeo, lm), x, y, zf + 0.305));
  }
  if (opts.stand) { // tilted back on a bench-test wedge foot
    body.rotation.x = -0.3; body.position.set(0, 0.5, 0.9);
    g.add(at(rbox(THREE, W - 0.6, 0.5, D + 1.4, 0.12, darkM), 0, 0.25, -0.3));
    const wedge = rbox(THREE, W - 1.0, 2.6, 1.0, 0.1, darkM); wedge.rotation.x = -0.3; g.add(at(wedge, 0, 1.5, -2.6));
  }
  g.userData.port = new THREE.Vector3(0, 2.5, opts.stand ? -3.4 : -D / 2);
  g.userData.body = body;
  let lastKey = "", lastLamp = "", flick = true, flickT = 0, pos0 = 0;
  const pad5 = n => "+" + String(Math.max(0, Math.floor(n)) % 100000).padStart(5, "0");
  g.update = (s) => {
    const now = performance.now();
    if (s.busy) { if (now > flickT) { flick = Math.random() < 0.72; flickT = now + 40 + Math.random() * 90; } } else flick = false;
    let pos;
    if (s.tok && s.tok.kind === "prefill") { pos = s.tok.index; pos0 = s.tok.count; }
    else if (s.tok && s.tok.kind === "generate") pos = pos0 + s.tok.index;
    else pos = pos0 + (s.tokensOut || 0);
    const tid = s.tokensOut ? (Math.imul(s.tokensOut * 7919 + pos, 2246822519) >>> 0) % 384 : 0;
    const v = { comp: s.busy && flick, prog: "77", verb: "16", noun: "77", r1: pad5(pos), r2: pad5(tid), r3: pad5(s.tokensOut || 0) };
    const key = JSON.stringify(v);
    if (key !== lastKey) { lastKey = key; drawEL(elTex.userData.ctx, 512, 560, v); elTex.needsUpdate = true; }
    const lit = new Set(); if (s.phase === "uplink") lit.add("UPLINK\nACTY");
    const lk = [...lit].join();
    if (lk !== lastLamp) { lastLamp = lk; drawLamps(lampTex.userData.ctx, 512, 560, lit, false); drawLamps(lampEm.userData.ctx, 512, 560, lit, true); lampTex.needsUpdate = lampEm.needsUpdate = true; }
  };
  return g;
}

export function makeCable(THREE, points, radius = 0.18, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const geo = new THREE.TubeGeometry(curve, opts.segments || Math.max(24, Math.round(curve.getLength() * 2.2)), radius, 10, false);
  const m = new THREE.Mesh(geo, opts.material || new THREE.MeshStandardMaterial({ color: opts.color || "#2b2b2a", roughness: 0.62, metalness: 0.05 }));
  m.castShadow = true; m.receiveShadow = true; m.userData.curve = curve; return m;
}
