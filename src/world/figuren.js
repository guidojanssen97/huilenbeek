// Poppetjes en wolven.
import * as THREE from 'three';
import { Bouwer, VERF, verf, maakRng, sd, sdfGeo, lerp, klem, gloedSprite, fbm, glad } from './util.js';

const HUID = ['#f0c49c', '#d99e72', '#8f5a3c', '#f5d2b0', '#b87a50', '#6b4230'], HAAR = ['#3b2a22', '#7a4a28', '#c98f45', '#1f1d22', '#a8a29a', '#8f3f22'];
const lathe = (pt, n = 14) => new THREE.LatheGeometry(pt.map((q) => new THREE.Vector2(...q)), n);

// Poppetje als houten pion: mantel, hoofd, hoedje. `soort` bepaalt attributen (voor de rolkaarten en figuranten).
export function maakPop(kleur, nr = 0, o = {}) {
  const rng = maakRng(900 + nr * 31), g = new THREE.Group(), lijf = new THREE.Group(); g.add(lijf);
  const b = new Bouwer(rng), kl = new THREE.Color(kleur), huid = o.huid || HUID[nr % 6], haar = o.haar || HAAR[(nr * 5 + 1) % 6], donker = kl.clone().multiplyScalar(0.55);
  // mantel met plooien
  const m = lathe([[0.001, 0.02], [0.5, 0.02], [0.53, 0.1], [0.47, 0.42], [0.36, 0.86], [0.25, 1.18], [0.17, 1.32], [0.001, 1.34]], 42), PL = 9, plooi = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i), k = 1 + 0.055 * Math.sin(a * PL) * klem(1 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } return g; };
  // In de plooien valt schaduw, op de ruggen licht: zo lijkt het stof.
  b.voeg(plooi(m), kl, { v: 0.015, k: (x, y, z) => (0.6 + 0.44 * glad(0, 0.9, y)) * (1 + 0.2 * Math.sin(Math.atan2(x, z) * PL) * klem(1.05 - y)) });
  // geborduurde zoom die de plooien volgt, met kleine ruitjes erboven, en twee schoentjes
  const rand = new THREE.Color(o.zoom || '#f1e4c4'); b.voeg(plooi(lathe([[0.5, 0.03], [0.555, 0.045], [0.56, 0.13], [0.53, 0.155]], 42)), rand, { v: 0.02 }); b.voeg(plooi(lathe([[0.527, 0.2], [0.535, 0.215], [0.527, 0.232]], 42)), rand, { v: 0.02 });
  for (let i = 0; i < PL * 2; i++) { const a = ((i + 0.5) / (PL * 2)) * 6.2832, r = 0.512 * (1 + 0.055 * Math.sin(a * PL) * 0.7); b.voeg(new THREE.OctahedronGeometry(0.034, 0), rand, { p: [Math.sin(a) * r, 0.3, Math.cos(a) * r], r: [-0.13, a, 0], s: [1, 1.25, 0.45], v: 0 }); }
  for (const k of [-1, 1]) b.voeg(new THREE.SphereGeometry(0.12, 10, 7), '#4a3026', { p: [k * 0.17, 0.05, 0.5], s: [1, 0.62, 1.35], v: 0.03 });
  // schoudermanteltje
  b.voeg(lathe([[0.4, 0.86], [0.42, 0.9], [0.32, 1.14], [0.18, 1.33], [0.001, 1.34]], 32), donker, { v: 0.02, k: (x, y) => 0.85 + 0.35 * glad(0.86, 1.25, y) }); b.voeg(new THREE.TorusGeometry(0.412, 0.02, 6, 32), rand, { p: [0, 0.885, 0], r: [Math.PI / 2, 0, 0], v: 0.02 }); b.voeg(new THREE.TorusGeometry(0.2, 0.05, 7, 20), kl, { p: [0, 1.29, 0], r: [Math.PI / 2, 0, 0], v: 0.03 });
  b.voeg(new THREE.SphereGeometry(0.052, 12, 9), '#f0c25a', { p: [0, 1.08, 0.36], g: 0.25, v: 0 }); for (const y of [0.76, 0.6, 0.44]) b.voeg(new THREE.SphereGeometry(0.03, 9, 7), '#f0c25a', { p: [0, y, 0.535 - y * 0.16], g: 0.12, v: 0 });
  // mouwen en handen
  // Losse armen kunnen zwaaien en juichen; armen die iets vasthouden zitten vast aan het lijf.
  const armen = o.armen ? null : [-1, 1].map((k) => { const a = new THREE.Group(), q = new Bouwer(rng), h = [k * 0.13, -0.39, 0.19]; q.balk([0, 0, 0], h, 0.21, kl, { rond: true, top: 0.12, z: 8 }); q.balk([h[0] * 0.8, h[1] * 0.8, h[2] * 0.8], [h[0] * 0.93, h[1] * 0.93, h[2] * 0.93], 0.265, rand, { rond: true, top: 0.128, z: 12 }); q.bol(0.09, huid, { p: h, d: 2 }); a.add(q.mesh(VERF, { zacht: true })); a.position.set(k * 0.27, 1.05, 0.05); lijf.add(a); return a; });
  if (o.armen) for (const k of [-1, 1]) { const h = o.armen[k < 0 ? 0 : 1]; b.balk([k * 0.27, 1.05, 0.05], h, 0.21, kl, { rond: true, top: 0.12, z: 8 }); b.balk([lerp(k * 0.27, h[0], 0.78), lerp(1.05, h[1], 0.78), lerp(0.05, h[2], 0.78)], [lerp(k * 0.27, h[0], 0.92), lerp(1.05, h[1], 0.92), lerp(0.05, h[2], 0.92)], 0.265, rand, { rond: true, top: 0.128, z: 12 }); b.bol(0.09, huid, { p: h, d: 2 }); }
  // Vanaf hier bouwen we het hoofd, dat los kan draaien.
  const romp = { pos: b.pos, kl: b.kl, gl: b.gl }; b.pos = []; b.kl = []; b.gl = [];
  // hoofd
  b.voeg(new THREE.SphereGeometry(0.33, 28, 20), huid, { p: [0, 1.6, 0], s: [1, 1.02, 0.96], v: 0.004, k: (x, y) => 0.9 + 0.14 * glad(1.35, 1.75, y) }); if (!o.kap && !o.schim) for (const k of [-1, 1]) b.voeg(new THREE.SphereGeometry(0.07, 10, 8), huid, { p: [k * 0.325, 1.585, -0.02], s: [0.6, 1.1, 0.9], v: 0 });
  b.voeg(new THREE.SphereGeometry(0.052, 12, 9), new THREE.Color(huid).lerp(new THREE.Color('#d8604c'), 0.18), { p: [0, 1.57, 0.33] });
  for (const k of [-1, 1]) { b.voeg(new THREE.SphereGeometry(0.048, 14, 10), '#201a1c', { p: [k * 0.118, 1.64, 0.293], s: [1, 1.3, 0.6], v: 0 }); b.voeg(new THREE.SphereGeometry(0.0165, 8, 6), '#ffffff', { p: [k * 0.118 + 0.014, 1.668, 0.321], v: 0, g: 0.5 }); b.voeg(new THREE.SphereGeometry(0.008, 6, 5), '#ffffff', { p: [k * 0.118 - 0.013, 1.618, 0.323], v: 0, g: 0.3 }); if (!o.schim) b.voeg(new THREE.SphereGeometry(0.062, 14, 9), new THREE.Color(huid).lerp(new THREE.Color('#e8604e'), 0.55), { p: [k * 0.195, 1.535, 0.252], s: [1, 0.7, 0.4], v: 0 }); b.balk([k * 0.07, 1.725, 0.3], [k * 0.165, 1.73 + (o.boos ? 0.03 : -0.005), 0.28], 0.026, haar); }
  if (!o.schim) b.voeg(new THREE.TorusGeometry(0.066, 0.013, 6, 14, Math.PI), '#7a3328', { p: [0, 1.5, 0.3], r: [0.1, 0, Math.PI] });
  // haar
  const hs = nr % 4;
  if (!o.kap) {
    b.voeg(new THREE.SphereGeometry(0.355, 24, 16, 0, 6.2832, 0, 1.45), haar, { p: [0, 1.63, -0.035], v: 0.04, r: [-0.28, 0, 0] });
    if (hs === 1) { b.bol(0.16, haar, { p: [0, 1.93, -0.18] }); }
    if (hs === 2) { [-1, 1].forEach((k) => { for (let i = 0; i < 4; i++) b.bol(0.1 - i * 0.012, haar, { d: 2, p: [k * (0.31 + i * 0.02), 1.5 - i * 0.13, 0.06] }); }); }
    if (hs === 3) { b.voeg(new THREE.SphereGeometry(0.24, 18, 14), haar, { p: [0, 1.42, 0.16], s: [1, 0.85, 0.75], v: 0.05 }); b.voeg(new THREE.TorusGeometry(0.06, 0.018, 4, 8), '#a04a3a', { p: [0, 1.5, 0.335] }); }
  }
  // hoed
  const hoed = o.hoed || ['punt', 'pet', 'stro', 'muts', 'hoog', 'kap', 'baret', 'geen'][(nr * 3) % 8];
  if (hoed === 'punt') { const q = new Bouwer(rng); q.buis(0.54, 0.56, 0.045, donker, { p: [0, 1.82, 0], z: 32 }); q.voeg(new THREE.TorusGeometry(0.55, 0.026, 6, 32), kl, { p: [0, 1.82, 0], r: [Math.PI / 2, 0, 0] }); q.voeg(new THREE.ConeGeometry(0.34, 0.85, 24, 7), donker, { p: [0, 2.24, 0], v: 0.02, k: (x, y) => 0.85 + 0.4 * glad(1.8, 2.5, y) }); q.doos(0.11, 0.1, 0.03, '#f0c25a', { p: [0, 1.88, 0.37], g: 0.2, v: 0 }); q.voeg(new THREE.TorusGeometry(0.33, 0.045, 6, 28), kl, { p: [0, 1.87, 0], r: [Math.PI / 2, 0, 0] }); q.vervorm((v) => { const t = klem((v.y - 1.85) / 0.8); v.x += t * t * 0.25; v.z -= t * 0.1; }); if (o.sterren) for (let i = 0; i < 7; i++) q.bol(0.035, '#ffe9a0', { p: [Math.sin(i * 1.7) * (0.27 - i * 0.025), 1.98 + i * 0.075, Math.cos(i * 1.7) * (0.27 - i * 0.025)], g: 1, d: 0 }); b.pos.push(...q.pos); b.kl.push(...q.kl); b.gl.push(...q.gl); }
  if (hoed === 'pet') { b.voeg(new THREE.SphereGeometry(0.39, 24, 12, 0, 6.2832, 0, 1.4), donker, { p: [0, 1.73, -0.03], s: [1, 0.7, 1] }); b.buis(0.3, 0.32, 0.04, donker, { p: [0, 1.77, 0.24], z: 12, s: [1, 1, 0.75] }); }
  if (hoed === 'stro') { b.buis(0.58, 0.62, 0.05, '#dcb765', { p: [0, 1.82, 0], z: 32, v: 0.06 }); for (const [r, y] of [[0.6, 1.82], [0.49, 1.85], [0.41, 1.85]]) b.voeg(new THREE.TorusGeometry(r, 0.018, 5, 32), '#c79c48', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], v: 0.08 }); b.voeg(new THREE.SphereGeometry(0.33, 24, 10, 0, 6.2832, 0, 1.57), '#e3c175', { p: [0, 1.83, 0], v: 0.05 }); b.voeg(new THREE.TorusGeometry(0.33, 0.04, 6, 28), kl, { p: [0, 1.88, 0], r: [Math.PI / 2, 0, 0] }); }
  if (hoed === 'muts') { b.voeg(new THREE.SphereGeometry(0.375, 32, 14, 0, 6.2832, 0, 1.5), kl, { p: [0, 1.7, -0.02], s: [1, 1.1, 1], v: 0.01, k: (x, y, z) => 1 + 0.13 * Math.sin(Math.atan2(x, z) * 16) }); b.voeg(new THREE.TorusGeometry(0.35, 0.07, 9, 30), '#f1e4c4', { p: [0, 1.74, 0], r: [Math.PI / 2, 0, 0], v: 0.07 }); b.bol(0.12, '#f1e4c4', { p: [0, 2.16, 0], d: 2, v: 0.1 }); }
  if (hoed === 'hoog') { b.buis(0.5, 0.5, 0.045, '#2b262e', { p: [0, 1.84, 0], z: 32 }); b.voeg(new THREE.TorusGeometry(0.5, 0.025, 6, 32), '#3f3844', { p: [0, 1.84, 0], r: [Math.PI / 2, 0, 0] }); b.buis(0.34, 0.31, 0.5, '#2b262e', { p: [0, 2.08, 0], z: 28, v: 0.02 }); b.buis(0.332, 0.327, 0.1, kl, { p: [0, 1.915, 0], z: 28, v: 0.01 }); b.doos(0.1, 0.09, 0.03, '#f0c25a', { p: [0, 1.915, 0.335], g: 0.2, v: 0 }); }
  if (hoed === 'kap') { b.voeg(new THREE.SphereGeometry(0.43, 30, 18, 0, 6.2832, 0.93, Math.PI - 0.93), donker, { p: [0, 1.62, -0.04], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.05], v: 0.02 }); b.buis(0.3, 0.36, 0.22, donker, { p: [0, 1.27, -0.02], z: 26, v: 0.02 }); b.voeg(new THREE.ConeGeometry(0.2, 0.4, 8), donker, { p: [0, 1.92, -0.32], r: [-1.1, 0, 0], v: 0.02 }); }
  if (hoed === 'kap') { const R = 0.43; for (let i = 0; i < 28; i++) { const P = (t) => { const a = t * Math.PI * 2; return [Math.sin(a) * 0.345, 1.62 + Math.cos(a) * 0.37, 0.215 + Math.cos(a * 2) * -0.02]; }; b.balk(P(i / 28), P((i + 1) / 28), 0.085, kl, { rond: true, z: 8, v: 0.02 }); } }
  if (hoed === 'baret') { b.voeg(new THREE.SphereGeometry(0.42, 28, 14), kl, { p: [0.07, 1.86, -0.02], s: [1.05, 0.38, 1], r: [0, 0, -0.18], v: 0.015 }); b.voeg(new THREE.TorusGeometry(0.33, 0.035, 6, 28), donker, { p: [0.01, 1.77, -0.01], r: [Math.PI / 2, 0.1, 0], v: 0.02 });
    // een echte veer, die naar achteren krult
    if (o.veer !== false) { const vp = (t) => [0.3 + t * 0.26 - t * t * 0.02, 1.88 + t * 0.62 - t * t * 0.2, 0.16 - t * 0.3 - t * t * 0.28]; for (let i = 0; i < 9; i++) { const t = i / 9, p1 = vp(t), p2 = vp((i + 1) / 9), br = Math.sin((t + 0.12) * 2.75) * 0.1; b.balk(p1, p2, 0.022, '#fff7e6', { rond: true }); b.voeg(new THREE.SphereGeometry(1, 8, 6), '#f7efdc', { p: vp(t + 0.06), s: [br * 0.28, 0.055, br], r: [0.75 + t, 0.4, -0.4], vh: 0.12, v: 0.02 }); } } }
  // narrenkap: drie zachte punten die omkrullen, elk met een belletje
  if (hoed === 'nar') {
    for (const k of [-1, 0, 1]) {
      const c = k ? (k < 0 ? '#8d5fd0' : '#e2b83c') : '#cf4a4a', K = new THREE.CatmullRomCurve3((k ? [[k * 0.08, 1.8, 0], [k * 0.34, 2.12, 0], [k * 0.6, 2.16, 0], [k * 0.78, 1.9, 0]] : [[0, 1.85, 0], [0, 2.18, -0.06], [0, 2.26, -0.32], [0, 2.0, -0.55]]).map((p) => new THREE.Vector3(...p))), N = 11;
      for (let i = 0; i < N; i++) { const p = K.getPoint(i / N).toArray(), d = 0.38 * (1 - i / N) + 0.1; b.balk(p, K.getPoint((i + 1) / N).toArray(), d, c, { rond: true, top: d / 2 - 0.013, z: 18, v: 0.01 }); b.voeg(new THREE.SphereGeometry(d / 2, 16, 10), c, { p, v: 0.01 }); }
      b.bol(0.085, '#ffd766', { p: K.getPoint(1).toArray(), g: 0.35, d: 2 });
    }
    b.voeg(new THREE.SphereGeometry(0.37, 24, 12, 0, 6.2832, 0, 1.4), '#8d5fd0', { p: [0, 1.67, -0.02], v: 0.02 }); b.voeg(new THREE.TorusGeometry(0.355, 0.05, 7, 28), '#ffd766', { p: [0, 1.75, 0], r: [Math.PI / 2, 0, 0] });
  }
  const hb = new Bouwer(rng), hoofd = new THREE.Group(), NEK = 1.36; Object.assign(hb, { pos: b.pos, kl: b.kl, gl: b.gl }); Object.assign(b, romp); hb.vervorm((v) => { v.y -= NEK; });
  if (o.extra) o.extra(b, rng);
  const mat = o.eigenMat ? verf({ mat: { transparent: true } }) : VERF;
  lijf.add(b.mesh(mat, { zacht: true })); hoofd.add(hb.mesh(mat, { zacht: true })); hoofd.position.y = NEK; lijf.add(hoofd);
  const lb = new Bouwer(rng); for (const k of [-1, 1]) lb.voeg(new THREE.SphereGeometry(0.056, 8, 6), new THREE.Color(huid).multiplyScalar(0.9), { p: [k * 0.115, 1.64 - NEK, 0.297], s: [1, 1.2, 0.8], v: 0 }); const leden = lb.mesh(VERF, { schaduw: false }); leden.visible = false; if (!o.schim) hoofd.add(leden);
  // De ketting van de burgemeester: gouden schakels over de schouders, met een grote penning.
  const kb = new Bouwer(rng), S = 15, schakel = (i) => { const a = (i / S) * Math.PI * 2, v = Math.max(0, Math.cos(a)); return [Math.sin(a) * (0.37 - v * 0.03), 1.13 - v * v * 0.2, Math.cos(a) * 0.35 + v * 0.05]; };
  for (let i = 0; i < S; i++) { kb.balk(schakel(i), schakel(i + 1), 0.045, '#c98f2a', { rond: true, g: 0.2 }); kb.bol(0.058, '#ffd766', { p: schakel(i), g: 0.35 }); }
  kb.buis(0.17, 0.17, 0.05, '#ffcf52', { p: [0, 0.79, 0.46], r: [Math.PI / 2 - 0.12, 0, 0], z: 16, g: 0.45 }); kb.buis(0.105, 0.105, 0.07, '#b3262e', { p: [0, 0.79, 0.465], r: [Math.PI / 2 - 0.12, 0, 0], z: 12, g: 0.25 });
  const keten = kb.mesh(VERF); keten.visible = false; lijf.add(keten);
  const st = { g, lijf, hoofd, keten, mat, fase: rng() * 6, x: 0, z: 0, blik: 0, knik: 0, gebaar: null, gt: 0, vorig: 0 }, nu = { b: 0, k: 0, kz: 0, l: 0, r: 0, lx: 0, rx: 0, buig: 0 };
  st.doe = (wat, t) => { st.gebaar = wat; st.gt = t; };
  // Hopje in de loop, wiebel in rust.
  st.tik = (t, loop) => {
    const dt = Math.min(0.1, Math.max(0, t - st.vorig)), f = st.fase, w = st.gebaar, u = t - st.gt; st.vorig = t; st.land = false;
    let hop = 0, sx = 1, sy = 1, rz = 0, b = st.blik, kn = st.knik, kz = 0, l = 0, r = 0, lx = 0, rx = 0, buig = 0;
    if (loop) { // hopje: inzakken bij de landing, uitrekken in de lucht, hoofd en armen iets later
      const p = t * 8.5 + f, h = Math.pow(Math.abs(Math.sin(p)), 0.85), neer = Math.pow(1 - h, 3); hop = h * 0.34; sy = 0.98 + h * 0.08 - neer * 0.1; sx = 1.01 - h * 0.05 + neer * 0.07; rz = Math.sin(p) * 0.12; buig = 0.08;
      kn += Math.cos(p * 2 - 0.8) * 0.07; kz = -Math.sin(p - 0.5) * 0.09; lx = Math.sin(p) * 0.6; rx = -lx; l = r = 0.12 + h * 0.16; st.land = st.hv > 0.18 && h <= 0.18; st.hv = h;
    } else { const s = Math.sin(t * 1.9 + f); sx = 1 - s * 0.012; sy = 1 + s * 0.018; rz = Math.sin(t * 0.9 + f) * 0.03; kn += Math.sin(t * 1.9 + f - 0.6) * 0.02; l = r = 0.04 + s * 0.03; }
    if (w === 'praat') { const e = Math.min(1, u * 4); kn += Math.sin(t * 9 + f) * 0.07 * e; kz += Math.sin(t * 3.1 + f) * 0.09 * e; hop += Math.max(0, Math.sin(t * 6 + f)) * 0.05 * e; lx = (-0.55 + Math.sin(t * 4.3 + f) * 0.45) * e; rx = (-0.55 + Math.sin(t * 5.1 + f + 2) * 0.5) * e; l = r = 0.35 * e; }
    if (w === 'juich') { const p = Math.abs(Math.sin(t * 5.2 + f)); hop = p * 0.55; sy = 0.92 + p * 0.14; sx = 1.05 - p * 0.08; l = 2.35 + Math.sin(t * 10.4 + f) * 0.3; r = 2.35 - Math.sin(t * 10.4 + f) * 0.3; kn = -0.22; }
    if (w === 'droef') { kn = 0.2 + Math.sin(t * 1.4 + f) * 0.04; buig += 0.1; sy *= 0.97; l = r = 0; if (loop) { hop *= 0.4; lx *= 0.4; rx *= 0.4; } }
    if (w === 'schrik') { const e = Math.exp(-u * 2.6), p = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) : 0; hop = p * 0.5; sy = 1 + p * 0.12 - (u >= 0.42 ? e * 0.12 : 0); sx = 2 - sy; l = r = 1.7 * Math.min(1, e * 2); kn = -0.2 * e; }
    if (w === 'zwaai') { r = 2.5 + Math.sin(t * 9) * 0.35; kz = 0.1; kn = 0.05; }
    if (w === 'wijs') { rx = -1.35; r = 0.15; buig = 0.07; }
    if (w === 'knik') kn += Math.max(0, Math.sin(u * 7)) * 0.3;
    // Veren naar het doel, zodat niets schokt.
    const v = (n, d, s) => (nu[n] += (d - nu[n]) * (1 - Math.exp(-dt * s)));
    lijf.position.y = hop; lijf.scale.set(sx, sy, sx); lijf.rotation.z = rz; lijf.rotation.x = v('buig', buig, 6);
    hoofd.rotation.set(v('k', kn, 14), v('b', b, 5), v('kz', kz, 12));
    if (armen) { armen[0].rotation.set(v('lx', lx, 13), 0, -v('l', l, 13)); armen[1].rotation.set(v('rx', rx, 13), 0, v('r', r, 13)); }
    const kn2 = (t * 0.29 + f * 1.7) % 1; leden.visible = st.slaapt || kn2 < 0.035 || (kn2 > 0.07 && kn2 < 0.095 && f > 3) || (w === 'droef' && (t * 0.5 + f) % 1 < 0.2);
  };
  return st;
}

// Nachtelijke figuranten zonder spelerskleur.
export const maakWachter = () => maakPop('#5b4a3a', 5, { hoed: 'kap', kap: true, zoom: '#c79a4a', armen: [[-0.4, 0.66, 0.24], [0.42, 1.0, 0.52]], extra(b) {
  b.balk([0.42, 0.1, 0.52], [0.42, 2.1, 0.52], 0.06, '#6b4a30', { rond: true }); b.balk([0.42, 2.05, 0.52], [0.42, 2.12, 0.95], 0.05, '#2b2a33'); b.voeg(new THREE.ConeGeometry(0.17, 0.16, 6), '#2b2a33', { p: [0.42, 1.98, 0.95] }); b.buis(0.11, 0.08, 0.26, '#ffc163', { p: [0.42, 1.78, 0.95], z: 6, g: 2.6 }); b.buis(0.12, 0.12, 0.04, '#2b2a33', { p: [0.42, 1.63, 0.95], z: 6 });
} });
// Naamloze wandelaars met een diepe kap en een lantaarntje: zo kan iedereen het zijn.
export function maakSchim(nr, licht = true) {
  const kl = ['#3d4a80', '#5a3f6e', '#3f5f66', '#6a4a4a', '#4c4a78'][nr % 5];
  const f = maakPop(kl, 5 + nr * 6, { hoed: 'kap', kap: true, schim: true, huid: '#12152b', haar: '#12152b', zoom: '#8a7f9c', armen: licht ? [[-0.36, 0.7, 0.26], [0.46, 0.92, 0.42]] : [[-0.2, 0.86, 0.42], [0.2, 0.86, 0.42]], extra(b) {
    if (!licht) return;
    b.balk([0.46, 0.94, 0.42], [0.46, 0.78, 0.46], 0.03, '#2b2a33'); b.voeg(new THREE.ConeGeometry(0.15, 0.13, 6), '#2b2a33', { p: [0.46, 0.76, 0.46] }); b.buis(0.1, 0.08, 0.22, '#ffc163', { p: [0.46, 0.59, 0.46], z: 6, g: 2.6 }); b.buis(0.11, 0.11, 0.04, '#2b2a33', { p: [0.46, 0.46, 0.46], z: 6 });
  } });
  if (licht) { const gl = gloedSprite('#ffb04a', 2.1, 0.55); gl.position.set(0.46, 0.6, 0.55); f.lijf.add(gl); } f.g.scale.setScalar(1 + (nr % 3) * 0.06); return f;
}
// De slotenmaker: een ijzeren ring met sleutels aan de riem en een grote sleutel in de hand.
export const sleutel = (b, [x, y, z], h, kl = '#d9a94a', g = 0.08) => { b.balk([x, y, z], [x, y + h, z], h * 0.075, kl, { rond: true, z: 8, g }); b.voeg(new THREE.TorusGeometry(h * 0.17, h * 0.045, 8, 20), kl, { p: [x, y + h * 1.15, z], g }); for (const k of [0.04, 0.17]) b.doos(h * 0.2, h * 0.07, h * 0.07, kl, { p: [x + h * 0.1, y + h * k, z], g }); };
export const ring = (b, [x, y, z]) => { b.voeg(new THREE.TorusGeometry(0.13, 0.018, 6, 20), '#c9ced8', { p: [x, y, z], r: [0.2, 0.3, 0] }); [-0.08, 0, 0.08].forEach((d, i) => { b.balk([x + d, y - 0.11, z + 0.02], [x + d * 1.6, y - 0.36 + i * 0.03, z + 0.05], 0.03, ['#c9ced8', '#e8c471', '#b08a5a'][i], { rond: true }); b.doos(0.07, 0.035, 0.02, ['#c9ced8', '#e8c471', '#b08a5a'][i], { p: [x + d * 1.6 + 0.03, y - 0.34 + i * 0.03, z + 0.05] }); }); };
export const maakSlotenmaker = () => maakPop('#4d5f7c', 1, { hoed: 'pet', zoom: '#c9ced8', haar: '#8d8a88', armen: [[-0.46, 0.95, 0.42], [0.42, 1.12, 0.46]], extra(b) { ring(b, [-0.46, 0.8, 0.5]); sleutel(b, [0.42, 0.86, 0.52], 0.85); } });
// Een kruisboog van de kolf `a` naar de punt `c`, met een pijl erop. `rol` kantelt hem om zijn eigen lengte.
export const kruisboog = (b, a, c, rol = 0) => {
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), D = C.clone().sub(A), Z = new THREE.Vector3(0, 1, 0).cross(D).normalize().applyAxisAngle(D.clone().normalize(), rol), H = D.clone().cross(Z).normalize(), op = (k, z = 0, h = 0) => A.clone().addScaledVector(D, k).addScaledVector(Z, z).addScaledVector(H, h).toArray();
  b.balk(op(0), op(0.95), 0.1, '#6e4527', { rond: true, z: 8 }); b.balk(op(0), op(0.22), 0.16, '#59361f', { rond: true, z: 8 }); b.balk(op(0.42, 0, -0.02), op(0.4, 0, -0.16), 0.04, '#c9ced8', { rond: true });
  for (const k of [-1, 1]) { b.balk(op(0.88), op(0.82, k * 0.26), 0.075, '#8a5a30', { rond: true }); b.balk(op(0.82, k * 0.26), op(0.68, k * 0.42), 0.055, '#8a5a30', { rond: true }); b.balk(op(0.68, k * 0.42), op(0.45, 0, 0.05), 0.018, '#f0e4c4', { rond: true }); }
  b.balk(op(0.45, 0, 0.07), op(1.12, 0, 0.07), 0.03, '#e6cf9a', { rond: true, g: 0.15 }); b.balk(op(1.12, 0, 0.07), op(1.24, 0, 0.07), 0.075, '#dfe6f2', { rond: true, top: 0.005, g: 0.35 }); for (const k of [-1, 1]) b.balk(op(0.46, k * 0.02, 0.07), op(0.55, k * 0.05, 0.12), 0.03, '#d8483a', { rond: true });
};
export const maakStroper = () => maakPop('#4f6338', 2, { hoed: 'kap', kap: true, zoom: '#a58a55', armen: [[-0.2, 0.98, 0.5], [0.26, 0.96, 0.42]], extra: (b) => kruisboog(b, [0.3, 1.0, 0.2], [-0.22, 1.16, 1.0], 0.7) });
export const vedel = (b, p = [-0.12, 1.12, 0.42]) => {
  const [x, y, z] = p; b.voeg(new THREE.SphereGeometry(0.17, 10, 7), '#a5502a', { p: [x, y, z], s: [1, 1.15, 0.4] }); b.voeg(new THREE.SphereGeometry(0.13, 10, 7), '#b55c30', { p: [x - 0.12, y + 0.17, z], s: [1, 1.1, 0.4] }); b.balk([x - 0.18, y + 0.25, z + 0.03], [x - 0.42, y + 0.6, z + 0.03], 0.055, '#2e1d18'); b.bol(0.05, '#2e1d18', { p: [x - 0.44, y + 0.62, z + 0.03] }); b.balk([x - 0.45, y - 0.1, z + 0.12], [x + 0.55, y + 0.22, z + 0.12], 0.025, '#e6d7b0');
};
export const maakSpeelman = () => maakPop('#7d5a86', 6, { hoed: 'baret', zoom: '#e8b7c9', armen: [[-0.5, 1.55, 0.44], [0.4, 1.32, 0.55]], extra: (b) => vedel(b) });
// De nar: een kraag met punten en belletjes, en een wolvenvel dat van de schouders hangt.
export const narrenpak = (b) => {
  b.voeg(new THREE.TorusGeometry(0.3, 0.07, 6, 24), '#e2b83c', { p: [0, 1.28, 0.02], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 8; i++) { const a = i * 0.785, r = 0.36, p = [Math.sin(a) * r, 1.12, Math.cos(a) * r]; b.voeg(new THREE.ConeGeometry(0.12, 0.3, 4), i % 2 ? '#8d5fd0' : '#e2b83c', { p, r: [Math.PI, 0, 0] }); b.bol(0.045, '#ffd766', { p: [p[0] * 1.02, 0.95, p[2] * 1.02], g: 0.35 }); }
};
export const maakNar = () => maakPop('#c94a4a', 0, { hoed: 'nar', huid: '#f5d2b0', zoom: '#ffd766', extra: narrenpak });
export const maakKruidenvrouw = () => maakPop('#4f7a56', 4, { hoed: 'punt', zoom: '#a5f07a', haar: '#a8a29a', armen: [[-0.35, 1.0, 0.55], [0.25, 1.05, 0.6]], extra(b) { b.balk([-0.05, 1.5, 0.66], [0.05, 0.2, 1.05], 0.05, '#6b4a30', { rond: true }); } });

// ---------- wolf ----------
let wolfDelen;
function wolfGeo() {
  if (wolfDelen) return wolfDelen;
  const lijfF = (x, y, z) => {
    let d = sd.staaf(x, y, z, [0, 1.22, 0.5], [0, 1.16, -0.65], 0.46, 0.31);
    d = sd.samen(d, sd.ei(x, y, z, [0, 1.13, 0.52], [0.4, 0.52, 0.42]), 0.15);
    d = sd.samen(d, sd.staaf(x, y, z, [0, 1.42, 0.7], [0, 1.78, 1.08], 0.37, 0.27), 0.18);
    d = sd.samen(d, sd.ei(x, y, z, [0, 1.18, -0.68], [0.33, 0.36, 0.36]), 0.12);
    for (const k of [-1, 1]) { d = sd.samen(d, sd.staaf(x, y, z, [k * 0.25, 1.05, 0.55], [k * 0.25, 0.75, 0.5], 0.2, 0.15), 0.1); d = sd.samen(d, sd.staaf(x, y, z, [k * 0.21, 1.05, -0.7], [k * 0.22, 0.75, -0.72], 0.24, 0.16), 0.1); }
    // vacht: grove plukken langs nek en rug
    return d - 0.03 * (fbm(x * 5 + 3, z * 4 + y * 5, 2) - 0.35);
  };
  const kopF = (x, y, z) => {
    let d = sd.ei(x, y, z, [0, 0.03, 0.02], [0.27, 0.25, 0.3]);
    d = sd.samen(d, sd.staaf(x, y, z, [0, 0.0, 0.2], [0, -0.075, 0.72], 0.135, 0.07), 0.09);
    for (const k of [-1, 1]) { d = sd.samen(d, sd.staaf(x, y, z, [k * 0.17, 0.2, -0.06], [k * 0.25, 0.68, -0.13], 0.125, 0.015), 0.05); d = sd.samen(d, sd.staaf(x, y, z, [k * 0.2, -0.05, -0.02], [k * 0.33, -0.2, -0.2], 0.15, 0.03), 0.07); }
    d = sd.samen(d, sd.staaf(x, y, z, [k0(x) * 0.1, 0.13, 0.22], [k0(x) * 0.19, 0.17, 0.14], 0.05), 0.04);
    return d;
  };
  const k0 = (x) => (x < 0 ? -1 : 1);
  const kaakF = (x, y, z) => sd.staaf(x, y, z, [0, 0, 0], [0, 0.035, 0.4], 0.085, 0.045);
  const staartF = (x, y, z) => { let d = sd.staaf(x, y, z, [0, 0, 0], [0, -0.22, -0.4], 0.1, 0.2); d = sd.samen(d, sd.staaf(x, y, z, [0, -0.22, -0.4], [0, -0.4, -0.95], 0.2, 0.03), 0.1); return d - 0.02 * (fbm(x * 6, z * 5 + y * 4, 2) - 0.35); };
  const kleurG = (geo, k) => { const b = new Bouwer(maakRng(4)); b.voeg(geo, '#ffffff', { v: 0.1 }); const c = new THREE.Color(); for (let i = 0; i < b.pos.length; i += 3) { k(c, b.pos[i], b.pos[i + 1], b.pos[i + 2]); b.kl[i] *= c.r; b.kl[i + 1] *= c.g; b.kl[i + 2] *= c.b; } return b; };
  // Lagen losse plukken vacht over het gladde lijf: donker bij de wortel, licht aan de punt, en allemaal met de wind mee.
  const vacht = (b, { n, l = 0.26, br = 0.055, naar, waar = () => 1, seed = 3 }) => {
    const rng = maakRng(seed), g = b.geometrie(true), N = g.attributes.normal, vk = b.pos.length / 9, vd = b.pos.length / 3, nm = [], c = [0, 0, 0], no = new THREE.Vector3(), r = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const f = Math.floor(rng() * vk) * 9; for (let j = 0; j < 3; j++) c[j] = (b.pos[f + j] + b.pos[f + 3 + j] + b.pos[f + 6 + j]) / 3; const m = waar(...c); if (!m) continue; no.fromBufferAttribute(N, f / 3); r.set(...naar(...c)); r.x += (rng() - 0.5) * 0.5; r.y += (rng() - 0.5) * 0.4; r.addScaledVector(no, -r.dot(no)); if (r.lengthSq() < 0.01) continue; r.normalize(); s.crossVectors(r, no).normalize(); const L1 = l * m * (0.7 + rng() * 0.6), w = br * m * (0.7 + rng() * 0.6), op = L1 * (0.2 + rng() * 0.18), k = 0.72 + rng() * 0.42;
      const A = [0, 1, 2].map((j) => c[j] - s.getComponent(j) * w - no.getComponent(j) * 0.012), B = [0, 1, 2].map((j) => c[j] + s.getComponent(j) * w - no.getComponent(j) * 0.012), T = [0, 1, 2].map((j) => c[j] + r.getComponent(j) * L1 + no.getComponent(j) * op), M = [0, 1, 2].map((j) => c[j] + r.getComponent(j) * L1 * 0.4 + no.getComponent(j) * (op * 0.4 + w * 0.6));
      for (const [P, q] of [[A, 0.7], [M, 1], [T, 1.45], [M, 1], [B, 0.7], [T, 1.45]]) { b.pos.push(...P); b.kl.push(b.kl[f] * k * q, b.kl[f + 1] * k * q, b.kl[f + 2] * k * q); b.gl.push(0); nm.push(no.x + r.x * 0.25, no.y + r.y * 0.25, no.z + r.z * 0.25); }
    }
    const u = b.geometrie(); u.attributes.normal.array.set(N.array, 0); u.attributes.normal.array.set(nm, vd * 3); return u;
  };
  const D = new THREE.Color('#565c7c'), L = new THREE.Color('#c9c2cf'), Z = new THREE.Color('#2b2d3d');
  const lijf = kleurG(sdfGeo(lijfF, [-0.75, 0.3, -1.25], [0.75, 2.35, 1.6], 0.075), (c, x, y, z) => c.copy(D).lerp(L, glad(1.15, 0.8, y) * 0.8 + glad(0.7, 1.05, z) * glad(1.55, 1.2, y) * 0.8).lerp(Z, glad(1.45, 1.7, y) * 0.55)), lijfG = vacht(lijf, { n: 2600, naar: (x, y, z) => (z > 0.75 ? [x * 0.8, -1, -0.35] : [0, -0.35 - Math.abs(x), -1]), waar: (x, y, z) => (y < 0.8 ? 0.45 : z > 0.5 && y > 1.1 ? 1.3 : y > 1.35 ? 1.1 : 0.8) });
  const kopB = kleurG(sdfGeo(kopF, [-0.5, -0.4, -0.45], [0.5, 0.65, 0.85], 0.055), (c, x, y, z) => c.copy(D).lerp(L, glad(0.0, -0.12, y) * 0.9).lerp(Z, glad(0.2, 0.42, y) * 0.8 + glad(0.45, 0.7, z) * 0.3)); const kopV = vacht(kopB, { n: 900, l: 0.17, br: 0.035, seed: 5, naar: (x, y, z) => [x * 2.2, y > 0.1 ? 0.5 : -0.5, -1], waar: (x, y, z) => (z > 0.3 || y > 0.32 ? 0 : y < 0.05 && Math.abs(x) > 0.12 ? 1.5 : 0.75) }), kopN = kopV.attributes.normal.array.slice(), kopE = kopB.pos.length / 3; for (const k of [-1, 1]) { kopB.voeg(new THREE.ConeGeometry(0.075, 0.36, 4), '#8a6470', { p: [k * 0.215, 0.42, -0.035], r: [0.12, 0, -k * 0.14], s: [1, 1, 0.35], v: 0.04 }); kopB.balk([k * 0.05, 0.12, 0.31], [k * 0.21, 0.19, 0.22], 0.055, '#2b2d3d', { rond: true, z: 7 }); }
  kopB.voeg(new THREE.SphereGeometry(0.068, 12, 9), '#121118', { p: [0, -0.035, 0.78], s: [1.1, 0.85, 0.8], v: 0 }); [-1, 1].forEach((k) => { kopB.voeg(new THREE.SphereGeometry(0.052, 12, 8), '#ffc02e', { p: [k * 0.125, 0.085, 0.275], s: [1.15, 0.68, 0.6], r: [0, 0, k * 0.38], g: 2.2, v: 0 }); kopB.voeg(new THREE.SphereGeometry(0.02, 8, 6), '#1a0f08', { p: [k * 0.128, 0.085, 0.302], s: [0.6, 1.5, 0.5], v: 0 }); kopB.voeg(new THREE.ConeGeometry(0.02, 0.09, 4), '#f6efe0', { p: [k * 0.06, -0.19, 0.6], r: [Math.PI, 0, 0] }); });
  const kaak = kleurG(sdfGeo(kaakF, [-0.2, -0.2, -0.2], [0.2, 0.2, 0.55], 0.05), (c) => c.copy(D).lerp(L, 0.35).multiplyScalar(0.8));
  const staart = kleurG(sdfGeo(staartF, [-0.4, -0.7, -1.2], [0.4, 0.3, 0.3], 0.07), (c, x, y, z) => c.copy(D).lerp(Z, glad(-0.6, -0.95, z))), staartG = vacht(staart, { n: 700, l: 0.24, br: 0.045, seed: 9, naar: () => [0, -0.4, -1] }); const kopG = kopB.geometrie(); kopG.attributes.normal.array.set(kopN, 0);
  const pb = new Bouwer(maakRng(6)); pb.balk([0, 0.12, 0], [0, -0.2, 0.03], 0.42, '#565a70', { rond: true, top: 0.15, z: 9 }); pb.balk([0, -0.12, 0.02], [0, -0.44, 0], 0.3, '#565a70', { rond: true, top: 0.095, z: 9 }); pb.bol(0.1, '#565a70', { p: [0, -0.43, 0], d: 1 });
  const po = new Bouwer(maakRng(7)); po.balk([0, 0.02, 0], [0, -0.4, 0], 0.19, '#6a6d80', { rond: true, top: 0.075, z: 9 }); po.bol(0.115, '#7b7c8e', { p: [0, -0.42, 0.05], s: [1, 0.6, 1.45], d: 1 }); [-1, 0, 1].forEach((k) => po.voeg(new THREE.ConeGeometry(0.02, 0.08, 4), '#e8e0d0', { p: [k * 0.06, -0.44, 0.22], r: [1.7, 0, 0] }));
  return (wolfDelen = { lijf: lijfG, kop: kopG, kaak: kaak.geometrie(true), staart: staartG, boven: pb.geometrie(true), onder: po.geometrie(true) });
}
export function maakWolf(schaal = 1.15) {
  const d = wolfGeo(), g = new THREE.Group(), romp = new THREE.Group(), nek = new THREE.Group(), kaak = new THREE.Group(), staart = new THREE.Group();
  const M = (geo) => { const m = new THREE.Mesh(geo, VERF); m.castShadow = true; m.receiveShadow = true; return m; };
  romp.add(M(d.lijf)); nek.add(M(d.kop)); nek.position.set(0, 1.9, 1.18); kaak.add(M(d.kaak)); kaak.position.set(0, -0.135, 0.17); nek.add(kaak); staart.add(M(d.staart)); staart.position.set(0, 1.32, -0.92); romp.add(nek, staart); g.add(romp);
  const oog = new THREE.Group(); for (const k of [-1, 1]) { const s = gloedSprite('#ffa820', 0.42, 0.6); s.position.set(k * 0.13, 0.085, 0.36); oog.add(s); } nek.add(oog);
  const poten = [[-0.25, 0.62, 0], [0.25, 0.62, 0.5], [-0.22, -0.72, 0.5], [0.22, -0.72, 0]].map(([x, z, f]) => { const a = new THREE.Group(), o = new THREE.Group(); a.add(M(d.boven)); o.add(M(d.onder)); o.position.y = -0.42; a.add(o); a.position.set(x, 0.9, z); romp.add(a); return { a, o, f, voor: z > 0 }; });
  g.scale.setScalar(schaal);
  let huil = 0, hd = 0, zit = 0, zd = 0;
  return {
    g, nek, oog, zetHuil: (v) => (hd = v), zetZit: (v) => (zd = v),
    tik(dt, t, gang) { // gang: 0 stil, 1 sluipen, 2 rennen
      huil += (hd - huil) * Math.min(1, dt * 2.5); zit += (zd - zit) * Math.min(1, dt * 3);
      const w = gang === 2 ? 13 : 5.5, A = gang === 2 ? 0.85 : gang === 1 ? 0.42 : 0;
      for (const p of poten) { const f = t * w + (gang === 2 ? (p.voor ? 0 : 2.4) + p.f * 0.8 : p.f * 6.283); p.a.rotation.x = Math.sin(f) * A + (p.voor ? 0 : -zit * 1.15); p.o.rotation.x = Math.max(0, Math.cos(f)) * A * 1.1 + (p.voor ? 0 : zit * 1.5); }
      romp.position.y = gang === 2 ? Math.abs(Math.sin(t * w * 0.5)) * 0.22 : gang === 1 ? Math.sin(t * w * 2) * 0.03 : Math.sin(t * 2) * 0.012;
      romp.rotation.x = (gang === 2 ? Math.sin(t * w) * 0.09 : 0) - zit * 0.38; romp.position.y -= zit * 0.12;
      nek.rotation.x = lerp(gang === 1 ? 0.25 + Math.sin(t * 2.2) * 0.07 : Math.sin(t * 1.3) * 0.05, -0.95, huil) + zit * 0.35 * (1 - huil); nek.rotation.y = (1 - huil) * Math.sin(t * 0.8) * (gang === 2 ? 0.05 : 0.22); kaak.rotation.x = huil * 0.5 + 0.06;
      staart.rotation.x = gang === 2 ? 0.75 : 0.1 + Math.sin(t * 1.7) * 0.06; staart.rotation.y = Math.sin(t * 2.4) * 0.2;
    },
  };
}

// Het verhoogje waarop het dorp zijn burgemeester kiest: ronde treden, een rode loper en twee vaandels.
export function maakPodium() {
  const g = new THREE.Group(), b = new Bouwer(maakRng(77)), doek = [];
  b.buis(2.05, 2.15, 0.26, '#7a5236', { p: [0, 0.13, 0], z: 24, v: 0.06 }); b.buis(1.5, 1.6, 0.3, '#94653f', { p: [0, 0.4, 0], z: 24, v: 0.06 }); for (const [r, y] of [[2.08, 0.26], [1.53, 0.55]]) b.voeg(new THREE.TorusGeometry(r, 0.05, 5, 32), '#e0b04a', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], g: 0.12 });
  b.buis(1.12, 1.12, 0.03, '#b3262e', { p: [0, 0.565, 0], z: 24, v: 0.03 }); b.doos(0.95, 0.03, 0.62, '#b3262e', { p: [0, 0.565, 1.24] }); b.doos(0.95, 0.31, 0.03, '#a02028', { p: [0, 0.41, 1.6] }); b.doos(0.95, 0.03, 0.55, '#b3262e', { p: [0, 0.275, 1.86] }); b.doos(0.95, 0.27, 0.03, '#a02028', { p: [0, 0.13, 2.15] });
  for (const k of [-1, 1]) { b.balk([k * 1.95, 0.1, -0.5], [k * 1.95, 3.2, -0.5], 0.09, '#5b3d29', { rond: true }); b.bol(0.14, '#ffd766', { p: [k * 1.95, 3.3, -0.5], d: 2, g: 0.5 }); b.balk([k * 1.95 - 0.36, 2.95, -0.42], [k * 1.95 + 0.36, 2.95, -0.42], 0.06, '#e0b04a', { rond: true });
    const v = new Bouwer(maakRng(78)); v.voeg(new THREE.PlaneGeometry(0.86, 2, 4, 10), '#a3222b', { v: 0.03 }); v.voeg(new THREE.CircleGeometry(0.27, 20), '#ffd766', { p: [0, 0.3, 0.02], g: 0.35, v: 0 }); v.voeg(new THREE.CircleGeometry(0.21, 20), '#a3222b', { p: [0.1, 0.36, 0.03], v: 0 }); for (const x of [-0.4, 0.4]) v.doos(0.045, 2, 0.02, '#e0b04a', { p: [x, 0, 0.01], g: 0.15 }); v.voeg(new THREE.ConeGeometry(0.43, 0.42, 2), '#a3222b', { p: [0, -1.2, 0], r: [Math.PI, 0, 0], s: [1, 1, 0.03] }); const m = v.mesh(), a = new THREE.Group(); m.position.y = -1; a.add(m); a.scale.setScalar(0.72); a.position.set(k * 1.95, 2.94, -0.36); g.add(a); doek.push(a); }
  g.add(b.mesh()); g.visible = false; return { g, tik(t) { doek.forEach((d, i) => { d.rotation.x = Math.sin(t * 1.3 + i) * 0.05 - 0.02; d.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.025; }); } };
}
// Een bewoner als doorschijnende geest: zelfde hoed en kleur, met een lichtrand en zonder voeten.
export function maakSpook(kleur, nr) {
  const f = maakPop(kleur, nr), u = { k: { value: new THREE.Color('#a9c8ff') }, a: { value: 1 }, voet: { value: 0 }, maat: { value: 1 } }, oud = new Map();
  const M = new THREE.ShaderMaterial({ transparent: true, uniforms: u, vertexColors: true,
    vertexShader: 'varying vec3 n,v,c; varying float y; void main(){ n=normalMatrix*normal; vec4 w=modelMatrix*vec4(position,1.); vec4 q=viewMatrix*w; v=-q.xyz; y=w.y; c=color; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'uniform vec3 k; uniform float a,voet,maat; varying vec3 n,v,c; varying float y; void main(){ float r=pow(1.-abs(dot(normalize(n),normalize(v))),1.7), h=smoothstep(.15,1.15,(y-voet)/maat); vec3 l=mix(c,k*.55,.38)*(.55+.3*normalize(n).y)+k*r*.95; gl_FragColor=vec4(l,(.5+r*.45)*h*a); if(gl_FragColor.a<.01) discard; }' });
  f.g.traverse((m) => { if (m.isMesh) { if (m.geometry.attributes.color) m.material = M; else oud.set(m, 0); m.castShadow = m.receiveShadow = false; } if (m.isSprite) m.visible = false; }); const gl = gloedSprite('#8fb6ff', 4.2, 0.5); gl.position.y = 1.2; f.g.add(gl);
  return { ...f, zet(a, voet, maat) { u.a.value = a; u.voet.value = voet; u.maat.value = maat; gl.material.opacity = 0.32 * a; } };
}
// Raaf die een geest stuurt: groot genoeg om op een dak te herkennen. `open` = 1 vliegt, 0 zit.
export function maakRaaf(schaal = 1.9, nr = 0) {
  const g = new THREE.Group(), lijf = new THREE.Group(), kop = new THREE.Group(), b = new Bouwer(maakRng(40 + nr)), h = new Bouwer(maakRng(50 + nr)), Z = '#2c3458', Z2 = '#465594', Z3 = '#1f2540', bol = (w, kl, p, m) => w.voeg(new THREE.SphereGeometry(1, 11, 8), kl, { p, s: m, v: 0.06 });
  bol(b, Z, [0, 0, 0], [0.21, 0.22, 0.4]); bol(b, Z2, [0, -0.05, 0.17], [0.17, 0.18, 0.22]); for (let i = -2; i <= 2; i++) b.doos(0.1, 0.03, 0.46, i % 2 ? Z2 : Z3, { p: [i * 0.06, 0.02, -0.52 + Math.abs(i) * 0.05], r: [0.1, i * 0.12, 0] });
  for (let i = 0; i < 5; i++) b.voeg(new THREE.ConeGeometry(0.05, 0.17, 4), Z3, { p: [(i - 2) * 0.06, -0.02 - (i % 2) * 0.05, 0.33], r: [2.7, 0, (i - 2) * 0.15] });
  bol(h, Z, [0, 0.06, 0.05], [0.16, 0.16, 0.18]); h.voeg(new THREE.ConeGeometry(0.06, 0.26, 6), '#4a4654', { p: [0, 0.04, 0.31], r: [1.68, 0, 0], v: 0.03 }); [-1, 1].forEach((k) => { h.bol(0.026, '#ffe08a', { p: [k * 0.115, 0.1, 0.14], g: 0.7 }); h.voeg(new THREE.ConeGeometry(0.04, 0.13, 4), Z2, { p: [k * 0.05, 0.2, -0.05], r: [-0.9, 0, 0] }); });
  const poot = new Bouwer(maakRng(60)); [-1, 1].forEach((k) => { poot.balk([k * 0.08, -0.17, 0.02], [k * 0.08, -0.4, 0.06], 0.035, '#5b5560'); poot.doos(0.07, 0.03, 0.17, '#5b5560', { p: [k * 0.08, -0.4, 0.11] }); }); const poten = poot.mesh();
  kop.add(h.mesh()); kop.position.set(0, 0.2, 0.3); lijf.add(b.mesh(), kop); g.add(lijf, poten);
  const vl = [-1, 1].map((k) => { const a = new THREE.Group(), w = new Bouwer(maakRng(9)); for (let i = 0; i < 9; i++) w.doos(0.17, 0.03, 0.56 - i * 0.025, i < 5 ? Z2 : Z3, { p: [k * (0.08 + i * 0.13), 0, -0.1 - i * 0.035], r: [0, k * i * 0.08, 0], vh: 0.15 }); a.add(w.mesh()); a.position.set(k * 0.12, 0.08, 0.1); lijf.add(a); return a; });
  g.scale.setScalar(schaal); let open = 1;
  return { g, nr, zet(v) { open = v; }, tik(t) {
    const sl = Math.sin(t * 13 + nr) * 0.75, o = open, kras = Math.max(0, Math.sin(t * 0.55 + nr * 2.3) - 0.93) * 14;
    vl.forEach((v, i) => { const k = i ? 1 : -1; v.rotation.z = k * (o * sl - (1 - o) * 1.25); v.rotation.y = k * (1 - o) * 1.1; v.scale.x = 0.42 + 0.58 * o; });
    lijf.rotation.x = -(1 - o) * 0.5 + Math.sin(t * 1.4 + nr) * 0.03 * (1 - o); poten.visible = o < 0.6; kop.rotation.set((1 - o) * 0.45 + kras * 0.25, (1 - o) * Math.round(Math.sin(t * 0.7 + nr * 1.7) * 2) * 0.35 + Math.sin(t * 5 + nr) * 0.03, 0);
  } };
}

export function maakGraf(kleur, nr) {
  const rng = maakRng(700 + nr), g = new THREE.Group(), b = new Bouwer(rng);
  const s = new THREE.Shape(); s.moveTo(-0.36, 0); s.lineTo(0.36, 0); s.lineTo(0.36, 0.7); s.quadraticCurveTo(0.36, 1.1, 0, 1.1); s.quadraticCurveTo(-0.36, 1.1, -0.36, 0.7);
  b.voeg(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), '#9a9a9f', { r: [-0.07, 0, (rng() - 0.5) * 0.12], v: 0.07 });
  b.doos(0.4, 0.09, 0.05, kleur, { p: [0, 0.72, 0.19], r: [-0.07, 0, 0], g: 0.25 }); b.doos(0.09, 0.32, 0.05, kleur, { p: [0, 0.68, 0.19], r: [-0.07, 0, 0], g: 0.25 });
  b.voeg(new THREE.SphereGeometry(0.5, 10, 5, 0, 6.3, 0, 1.57), '#5a4a38', { p: [0, 0, 0.75], s: [0.85, 0.35, 1.35] });
  b.buis(0.06, 0.07, 0.2, '#f1e7cf', { p: [0.42, 0.1, 0.35] }); b.voeg(new THREE.ConeGeometry(0.035, 0.12, 5), '#ffb03a', { p: [0.42, 0.27, 0.35], g: 3 });
  g.add(b.mesh()); const gl = gloedSprite('#ff9a3c', 1.6, 0.9); gl.position.set(0.42, 0.3, 0.4); g.add(gl); return g;
}
