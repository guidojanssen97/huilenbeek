// Zestien huizen, elk net even anders, met een deur die open kan en ramen die aan en uit gaan.
import * as THREE from 'three';
import { Bouwer, VERF, maakRng, lerp, klem, gloedSprite, glad, terugveer } from './util.js';
import { hoogte } from './land.js';
import { PLEKKEN as LIGGING } from '../ligging.js';

const HOUT = '#4a3226', STEEN = '#8b857c';

// Elke plek krijgt een hoogte en kijkt naar het plein en een beetje naar de kijker.
export const PLEKKEN = LIGGING.map((p) => ({ ...p, y: hoogte(p.x, p.z), draai: Math.atan2(-p.x * 0.92, 7 - p.z) }));

function dakpannen(b, rng, { w, d, y, h, over = 0.35, kleur, dik = 0.13, rijen = 9 }) {
  // Twee schuine vlakken met rijen pannen; nok loopt van voor naar achter.
  const half = w / 2 + over, helling = Math.atan2(h, w / 2), lang = Math.hypot(half, (h * half) / (w / 2));
  const c = new THREE.Color(kleur), hsl = {}; c.getHSL(hsl);
  for (const kant of [-1, 1]) for (let r = 0; r < rijen; r++) {
    const t = (r + 0.5) / rijen, stukken = Math.round((d + over * 2) / 0.42), sl = (d + over * 2) / stukken;
    const cx = kant * half * (1 - t), cy = y + h - (h * (half * (1 - t))) / (w / 2);
    for (let s = 0; s < stukken; s++) {
      const z = -d / 2 - over + (s + 0.5) * sl, f = new THREE.Color().setHSL(hsl.h + (rng() - 0.5) * 0.025, hsl.s * (0.85 + rng() * 0.3), hsl.l * (0.82 + rng() * 0.36));
      b.doos(lang / rijen + 0.12, dik, sl * 0.95, f, { p: [cx, cy + 0.08, z], r: [0, 0, -kant * (helling - 0.09)], v: 0.03 });
    }
  }
  const n = Math.round((d + over * 2) / 0.5);
  for (let s = 0; s < n; s++) b.buis(0.17, 0.17, (d + over * 2) / n + 0.03, new THREE.Color(kleur).multiplyScalar(0.8 + rng() * 0.25), { p: [0, y + h + 0.12, -d / 2 - over + ((s + 0.5) * (d + over * 2)) / n], r: [Math.PI / 2, 0, 0], z: 6 });
}
function gevelplaat(b, punten, dik, z, kleur, o = {}) {
  const s = new THREE.Shape(punten.map((p) => new THREE.Vector2(p[0], p[1])));
  b.voeg(new THREE.ExtrudeGeometry(s, { depth: dik, bevelEnabled: false }), kleur, { p: [0, 0, z], ...o });
}
function bakstenen(b, rng, w, h0, h1, z, kleur, kans, binnen) {
  for (let y = h0; y < h1; y += 0.23) {
    const o = Math.round(y / 0.23) % 2 ? 0.22 : 0;
    for (let x = -w / 2 + 0.3 + o; x < w / 2 - 0.2; x += 0.46) if (rng() < kans && (!binnen || binnen(x, y))) b.doos(0.41, 0.17, 0.06, new THREE.Color(kleur).multiplyScalar(0.78 + rng() * 0.5), { p: [x, y, z], v: 0.03 });
  }
}

export function maakHuis(nr, kleur) {
  const rng = maakRng(100 + nr * 17), g = new THREE.Group(), b = new Bouwer(rng), ruit = new Bouwer(rng);
  const type = ['trap', 'vak', 'klok', 'vak', 'trap', 'riet', 'vak', 'klok', 'trap', 'vak', 'riet', 'trap', 'klok', 'vak', 'riet', 'trap'][nr % 16];
  const w = 4.0 + rng() * 0.8, d = 4.3 + rng() * 0.8, h = (type === 'riet' ? 2.3 : 3.1 + rng() * 0.8), dh = type === 'riet' ? 3.3 : 2.7 + rng() * 0.7;
  const grond = (x, y) => 0.62 + 0.4 * glad(-0.1, 1.3, y);
  const front = d / 2;
  const dak = ['#a8482f', '#8d3f35', '#4d5a6e', '#b2582f', '#5b4a55', '#7d3b32'][Math.floor(rng() * 6)];
  const baksteen = ['#a85540', '#96493a', '#b56a4a', '#8a4a44'][Math.floor(rng() * 4)];
  const pleister = ['#e8d5b0', '#dfc7a0', '#d9d3c2', '#e6c3a2', '#cfd3c0'][Math.floor(rng() * 5)];
  const klokkl = ['#7fa5a0', '#d9a05b', '#c57b6b', '#8d9cc0'][Math.floor(rng() * 4)];
  const muur = type === 'trap' ? baksteen : type === 'klok' ? klokkl : pleister;

  // sokkel van veldkeien
  for (let i = 0; i < 46; i++) {
    const t = rng() * 4, k = Math.floor(t), f = t - k, x = k === 0 ? lerp(-w / 2, w / 2, f) : k === 1 ? w / 2 : k === 2 ? lerp(w / 2, -w / 2, f) : -w / 2, z = k === 0 ? d / 2 : k === 1 ? lerp(d / 2, -d / 2, f) : k === 2 ? -d / 2 : lerp(-d / 2, d / 2, f);
    b.bol(0.2 + rng() * 0.13, STEEN, { p: [x, rng() * 0.32, z], s: [1.2, 0.8, 1.2], d: 1, vh: 0.4, r: [rng(), rng(), rng()] });
  }
  b.doos(w + 0.1, 0.8, d + 0.1, '#6e675e', { p: [0, -0.1, 0] });

  let top = h, luif = 0;
  if (type === 'vak') { // vakwerk met overstekende verdieping
    luif = 0.28; const h1 = h * 0.52;
    b.doos(w, h1, d, muur, { p: [0, h1 / 2 + 0.2, 0], n: [4, 3, 4], k: grond });
    b.doos(w + luif * 2, h - h1, d + luif * 2, muur, { p: [0, h1 + (h - h1) / 2 + 0.2, 0], n: [4, 3, 4], v: 0.04 });
    top = h + 0.2;
    const W = w / 2 + luif, D = d / 2 + luif;
    for (const [z, k] of [[D, 1], [-D, -1]]) {
      const zz = z + k * 0.03;
      [h1 + 0.28, top - 0.08].forEach((y) => b.balk([-W, y, zz], [W, y + (rng() - 0.5) * 0.05, zz], 0.2, HOUT));
      [-W, -W * 0.36, W * 0.36, W].forEach((x) => b.balk([x, h1 + 0.25, zz], [x + (rng() - 0.5) * 0.08, top, zz], 0.18, HOUT));
      b.balk([-W, h1 + 0.3, zz], [-W * 0.36, top - 0.1, zz], 0.15, HOUT); b.balk([W, h1 + 0.3, zz], [W * 0.36, top - 0.1, zz], 0.15, HOUT);
      gevelplaat(b, [[-W, top], [W, top], [0, top + dh]], 0.12, z - (k > 0 ? 0.12 : 0), muur);
      b.balk([-W * 0.5, top + dh * 0.5, zz], [W * 0.5, top + dh * 0.5, zz], 0.16, HOUT); b.balk([0, top, zz], [0, top + dh * 0.95, zz], 0.17, HOUT);
      b.balk([-W * 0.55, top, zz], [0, top + dh * 0.5, zz], 0.13, HOUT); b.balk([W * 0.55, top, zz], [0, top + dh * 0.5, zz], 0.13, HOUT);
    }
    for (const x of [-W - 0.03, W + 0.03]) { [h1 + 0.28, top - 0.08].forEach((y) => b.balk([x, y, -D], [x, y, D], 0.2, HOUT)); [-D, -D * 0.33, D * 0.33, D].forEach((z) => b.balk([x, h1 + 0.25, z], [x, top, z], 0.18, HOUT)); b.balk([x, h1 + 0.3, D], [x, top, D * 0.33], 0.14, HOUT); }
    [-w / 2, w / 2].forEach((x) => b.balk([x, 0.3, front + 0.02], [x, h1 + 0.2, front + 0.02], 0.2, HOUT));
    for (let i = 0; i < 5; i++) b.doos(0.2, 0.2, 0.5, HOUT, { p: [lerp(-w / 2 + 0.2, w / 2 - 0.2, i / 4), h1 + 0.1, front + 0.15] });
    bakstenen(b, rng, w, 0.5, h1, front + 0.01, '#a96a50', 0.16);
    dakpannen(b, rng, { w: w + luif * 2, d: d + luif * 2, y: top, h: dh, kleur: dak });
  } else {
    b.doos(w, h, d - 0.2, muur, { p: [0, h / 2 + 0.2, 0], n: [4, 4, 4], k: grond }); top = h + 0.2;
    if (type === 'riet') { // laag boerderijtje met dik rieten dak
      gevelplaat(b, [[-w / 2, top], [w / 2, top], [0, top + dh]], 0.15, front - 0.2, muur); gevelplaat(b, [[-w / 2, top], [w / 2, top], [0, top + dh]], 0.15, -front + 0.05, muur);
      [-w / 2, w / 2, -w * 0.18, w * 0.18].forEach((x) => b.balk([x, 0.3, front - 0.03], [x, top, front - 0.03], 0.19, HOUT)); b.balk([-w / 2, top, front - 0.02], [w / 2, top, front - 0.02], 0.22, HOUT); b.balk([0, top, front - 0.02], [0, top + dh, front - 0.02], 0.16, HOUT);
      const half = w / 2 + 0.55, L = d + 1.1;
      for (const k of [-1, 1]) for (let r = 0; r < 6; r++) for (let s = 0; s < 12; s++) {
        const t = (r + 0.5) / 6; const x = k * half * (1 - t), y = top + dh - (dh * half * (1 - t)) / (w / 2) + 0.16;
        b.doos(1.05, 0.42, L / 12 + 0.02, new THREE.Color('#a88b55').multiplyScalar(0.72 + rng() * 0.45), { p: [x, y + (rng() - 0.5) * 0.06, -L / 2 + ((s + 0.5) * L) / 12], r: [0, 0, -k * (Math.atan2(dh, w / 2) - 0.1)], v: 0.08 });
      }
      for (let s = 0; s < 10; s++) b.doos(0.75, 0.3, L / 10 + 0.02, '#7f6540', { p: [0, top + dh + 0.24, -L / 2 + ((s + 0.5) * L) / 10], v: 0.08, vh: 0.2 });
    } else {
      dakpannen(b, rng, { w, d: d - 0.5, y: top - 0.05, h: dh, over: 0.22, kleur: dak });
      gevelplaat(b, [[-w / 2, top], [w / 2, top], [0, top + dh]], 0.12, -front + 0.05, muur);
      const W = w / 2 + 0.12, P = [[-W, 0.2], [W, 0.2]], wit = '#e9dfc8';
      if (type === 'trap') { // trapgevel met witte dekstenen
        const n = 5, sb = (W - 0.42) / n, sh = (dh + 0.35) / n; let x = W, y = top + 0.05; P.push([W, y]);
        for (let i = 0; i < n; i++) { P.push([x, y + sh]); b.doos(sb + 0.14, 0.13, 0.5, wit, { p: [x - sb / 2 + 0.03, y + sh + 0.06, front - 0.02] }); b.doos(sb + 0.14, 0.13, 0.5, wit, { p: [-(x - sb / 2 + 0.03), y + sh + 0.06, front - 0.02] }); x -= sb; y += sh; P.push([x, y]); }
        P.push([x, y + 0.5]); b.doos(x * 2 + 0.2, 0.15, 0.52, wit, { p: [0, y + 0.55, front - 0.02] }); b.bol(0.16, wit, { p: [0, y + 0.78, front - 0.02] });
        for (const q of P.slice(2).reverse()) P.push([-q[0], q[1]]);
        gevelplaat(b, P, 0.4, front - 0.22, muur, { k: grond });
        bakstenen(b, rng, w + 0.2, 0.55, top, front + 0.19, baksteen, 0.5);
        bakstenen(b, rng, w, top, top + dh, front + 0.19, baksteen, 0.5, (x2, y2) => Math.abs(x2) < W - 0.35 - ((y2 - top) / dh) * (W - 0.4));
        [0.9, top - 0.15].forEach((yy) => b.doos(W * 2, 0.13, 0.08, wit, { p: [0, yy + 0.55 * (yy < 1 ? 2.1 : 0), front + 0.21] }));
      } else { // klokgevel met krullen
        const sh = new THREE.Shape(); sh.moveTo(-W, 0.2); sh.lineTo(W, 0.2); sh.lineTo(W, top);
        const kr = [[W, top + 0.55, W * 0.62, top + 0.7], [W * 0.42, top + 0.95, W * 0.42, top + dh * 0.72], [W * 0.4, top + dh + 0.35, 0, top + dh + 0.45]];
        kr.forEach((q) => sh.quadraticCurveTo(...q)); sh.quadraticCurveTo(-W * 0.4, top + dh + 0.35, -W * 0.42, top + dh * 0.72); sh.quadraticCurveTo(-W * 0.42, top + 0.95, -W * 0.62, top + 0.7); sh.quadraticCurveTo(-W, top + 0.55, -W, top);
        b.voeg(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 7 }), muur, { p: [0, 0, front - 0.22], k: grond, v: 0.03 });
        const pt = sh.getPoints(7).filter((q) => q.y >= top - 0.01);
        for (let i = 1; i < pt.length; i++) b.balk([pt[i - 1].x, pt[i - 1].y, front], [pt[i].x, pt[i].y, front], 0.17, wit, { dik2: 0.5 });
        b.doos(W * 2 + 0.15, 0.17, 0.12, wit, { p: [0, top, front + 0.2] }); b.bol(0.2, wit, { p: [0, top + dh + 0.6, front] });
        [-1, 1].forEach((k) => b.doos(0.24, top - 0.3, 0.1, wit, { p: [k * (W - 0.12), top / 2 + 0.3, front + 0.19] }));
      }
    }
  }
  // schoorsteen
  const sx = (rng() < 0.5 ? -1 : 1) * w * 0.24, sy = top + dh * 0.62;
  b.doos(0.62, dh * 0.9, 0.62, '#8d5a48', { p: [sx, sy + 0.25, -d * 0.2], n: [1, 4, 1], v: 0.1 }); b.doos(0.8, 0.14, 0.8, STEEN, { p: [sx, sy + 0.25 + dh * 0.45, -d * 0.2] });
  b.buis(0.14, 0.17, 0.35, '#a65b3f', { p: [sx, sy + 0.5 + dh * 0.45, -d * 0.2] });
  const rook = new THREE.Vector3(sx, sy + 0.8 + dh * 0.45, -d * 0.2);

  // voorgevel: deur, ramen, luiken, bloembak
  const vz = type === 'trap' || type === 'klok' ? front + 0.19 : type === 'riet' ? front - 0.05 : front + 0.01;
  const kant = nr % 2 ? 1 : -1, dx = kant * w * 0.22, dkl = new THREE.Color(kleur);
  const deurB = new Bouwer(rng);
  for (let i = 0; i < 5; i++) deurB.doos(0.2, 1.5 + 0.18 * Math.sin(((i + 0.5) / 5) * Math.PI), 0.1, dkl, { p: [0.1 + i * 0.2, 0.78 + 0.09 * Math.sin(((i + 0.5) / 5) * Math.PI), 0], v: 0.04, vh: 0.14 });
  [0.4, 1.2].forEach((y) => deurB.doos(0.95, 0.1, 0.05, '#2d2a2c', { p: [0.5, y, 0.06] })); deurB.bol(0.07, '#e2b04a', { p: [0.85, 0.8, 0.12], g: 0.3 });
  const deur = new THREE.Group(); deur.add(deurB.mesh()); deur.position.set(dx - 0.5, 0.22, vz + 0.06); g.add(deur);
  b.doos(1.0, 1.7, 0.06, '#1b1210', { p: [dx, 1.05, vz] });
  const lat = type === 'trap' || type === 'klok' ? '#e9dfc8' : HOUT;
  [-0.6, 0.6].forEach((o) => b.doos(0.17, 1.75, 0.2, lat, { p: [dx + o, 1.05, vz + 0.05] }));
  for (let i = 0; i < 7; i++) { const a = Math.PI * ((i + 0.5) / 7); b.doos(0.17, 0.32, 0.22, lat, { p: [dx + Math.cos(a) * 0.6, 1.92 + Math.sin(a) * 0.24, vz + 0.05], r: [0, 0, a - Math.PI / 2] }); }
  b.doos(1.5, 0.2, 0.7, STEEN, { p: [dx, 0.1, vz + 0.35] }); b.doos(1.9, 0.12, 0.5, STEEN, { p: [dx, 0.02, vz + 0.85] });
  // lantaarntje naast de deur
  const lx = dx + kant * 0.95 * (w * 0.5 - Math.abs(dx) < 1.05 ? -1 : 1), lz = vz + 0.32;
  b.balk([lx, 1.95, vz], [lx, 1.95, lz], 0.06, '#26232a'); b.voeg(new THREE.ConeGeometry(0.17, 0.16, 6), '#26232a', { p: [lx, 1.9, lz] }); b.doos(0.18, 0.05, 0.18, '#26232a', { p: [lx, 1.54, lz] });
  ruit.buis(0.1, 0.08, 0.26, '#ffc163', { p: [lx, 1.69, lz], z: 6, g: 2.4, v: 0 });

  const raam = (x, y, z, rw, rh, o = {}) => {
    const r = o.r || 0, m = new THREE.Matrix4().makeRotationY(r).setPosition(x, y, z);
    const zet = (dw, hh, dd, px, py, pz, kl, extra = {}) => (extra.b || b).voeg(new THREE.BoxGeometry(dw, hh, dd), kl, { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(px, py, pz)), v: 0.03, ...extra });
    // elk ruitje een eigen tint, onderin warmer
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) zet(rw / 2 - 0.03, rh / 3 - 0.03, 0.05, (i - 0.5) * (rw / 2), (j - 1) * (rh / 3), 0.03, ['#ff9a3c', '#ffb14f', '#ffc873'][j], { b: ruit, g: 1.15 + rng() * 0.55, v: 0 });
    zet(rw + 0.04, rh + 0.04, 0.05, 0, 0, 0, '#17110f');
    const wit = '#efe6d2';
    zet(rw + 0.2, 0.1, 0.14, 0, rh / 2 + 0.05, 0.04, wit); zet(rw + 0.32, 0.12, 0.26, 0, -rh / 2 - 0.05, 0.08, wit); zet(0.1, rh, 0.14, -rw / 2 - 0.05, 0, 0.04, wit); zet(0.1, rh, 0.14, rw / 2 + 0.05, 0, 0.04, wit);
    zet(0.05, rh, 0.08, 0, 0, 0.05, wit); [-1, 1].forEach((j) => zet(rw, 0.045, 0.08, 0, (j * rh) / 6, 0.05, wit));
    if (o.luik) [-1, 1].forEach((k) => { zet(rw * 0.5, rh + 0.1, 0.07, k * (rw * 0.77 + 0.09), 0, 0.09, dkl, { vh: 0.12 }); zet(rw * 0.42, 0.07, 0.04, k * (rw * 0.77 + 0.09), rh * 0.28, 0.14, wit); zet(rw * 0.42, 0.07, 0.04, k * (rw * 0.77 + 0.09), -rh * 0.28, 0.14, wit); });
    if (o.bak) { zet(rw + 0.3, 0.22, 0.28, 0, -rh / 2 - 0.22, 0.2, '#6b4733'); for (let i = 0; i < 9; i++) b.bol(0.09 + rng() * 0.05, ['#d9536a', '#f2c14e', '#6f9a48', '#f3ead9', '#6f9a48'][i % 5], { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(lerp(-rw / 2, rw / 2, i / 8), -rh / 2 - 0.06 + rng() * 0.08, 0.2 + (rng() - 0.5) * 0.12)), d: 0 }); }
  };
  const boven = type === 'vak' ? front + luif + 0.03 : vz;
  raam(-kant * w * 0.23, 1.35, vz + 0.02, 0.95, 0.95, { bak: true, luik: type === 'riet' });
  if (type !== 'riet') { const hoog = type === 'vak' ? h * 0.78 + 0.2 : h * 0.8; [-1, 1].forEach((k) => raam(k * w * 0.25, hoog, boven, 0.68, 0.85, { luik: true })); }
  raam(0, top + dh * (type === 'riet' ? 0.3 : 0.28), type === 'riet' ? front - 0.02 : boven, 0.55, 0.62);
  const zij = w / 2 + (type === 'vak' ? luif : 0) + 0.02;
  [-1, 1].forEach((k) => { raam(k * zij, type === 'riet' ? 1.4 : h * 0.76, d * 0.14, 0.7, 0.8, { r: (k * Math.PI) / 2, luik: rng() < 0.6 }); });

  // Rommel rond het huis: ton, houtstapel, klimop.
  if (rng() < 0.75) { const x = -kant * (w / 2 + 0.55), z = front - 0.4; b.buis(0.36, 0.33, 0.85, '#7c5636', { p: [x, 0.45, z], z: 10, hz: 3 }); [0.2, 0.7].forEach((y) => b.buis(0.385, 0.385, 0.07, '#3a3634', { p: [x, y, z], z: 10 })); }
  if (rng() < 0.6) for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2, q = i - [0, 4, 7][r]; b.buis(0.14, 0.14, 0.9, '#8a6342', { p: [kant * (w / 2 + 0.6), 0.15 + r * 0.25, -0.8 + q * 0.29 + r * 0.14], r: [0, 0, Math.PI / 2], z: 7, vh: 0.3 }); }
  if (type !== 'vak' && rng() < 0.7) for (let i = 0; i < 60; i++) { const t = rng(), y = t * top * 0.95 + 0.2, x = -kant * (w / 2 - rng() * (0.9 - t * 0.6)); b.bol(0.11 + rng() * 0.09, ['#5d7d3c', '#7a8f3f', '#a5532f'][Math.floor(rng() * 3)], { p: [x, y, vz + 0.05], d: 0, s: [1, 1, 0.5] }); }

  // Alles een beetje scheef en bol, zoals een getekend huisje.
  const scheef = (rng() - 0.5) * 0.085, draai = (rng() - 0.5) * 0.05, H = top + dh;
  const buig = (v, ox = 0, oy = 0, oz = 0) => {
    const x = v.x + ox, y = v.y + oy, z = v.z + oz, t = klem(y / H, 0, 1.3), bol = 1 + 0.075 * Math.sin(klem(t, 0, 1) * Math.PI * 0.9) + 0.05 * t;
    const a = draai * t, nx = x * bol, nz = z * (1 + (bol - 1) * 0.6);
    v.x = nx * Math.cos(a) - nz * Math.sin(a) + scheef * y * t * 1.4 - ox; v.z = nx * Math.sin(a) + nz * Math.cos(a) - oz;
    v.y = y - 0.16 * t * Math.cos((z / d) * Math.PI) * (t > 0.6 ? 1 : 0) - oy;
  };
  b.vervorm((v) => buig(v)); ruit.vervorm((v) => buig(v)); buig(rook);

  const huis = b.mesh(); g.add(huis);
  const rmat = VERF.clone(); rmat.onBeforeCompile = VERF.onBeforeCompile; // eigen lichtstand per huis
  const licht = { value: 0 }, aan = { value: 1 };
  rmat.onBeforeCompile = (s) => { VERF.onBeforeCompile(s); s.uniforms.uLicht = licht; s.uniforms.uAan = aan;
    s.fragmentShader = 'uniform float uAan;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(.03,.04,.08), diffuseColor.rgb, uAan);'); };
  rmat.customProgramCacheKey = () => 'verfruit';
  const ruiten = ruit.mesh(rmat, { schaduw: false }); g.add(ruiten);

  // Lichtplas op de grond en gloed bij het raam.
  const plas = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 6.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gloedSprite('#fff', 1).material.map, color: '#ff8c32', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  plas.position.set(0, 0.16, front + 1.9); g.add(plas);
  const gl = gloedSprite('#ffa040', 2.6); gl.position.set(lx, 1.7, lz + 0.15); g.add(gl);
  const gr = gloedSprite('#ff9030', 5.5); gr.position.set(-kant * w * 0.2, 1.6, vz + 0.6); g.add(gr);

  // klauwsporen, alleen te zien na een bezoek van de wolven
  const kb = new Bouwer(rng), klauw = (x, y, l) => { for (let i = 0; i < 4; i++) { const n = 5; for (let j = 0; j < n; j++) { const a = [x + i * 0.2 - j * 0.09, y - (j * l) / n - (i % 2) * 0.1], c = [x + i * 0.2 - (j + 1) * 0.09, y - ((j + 1) * l) / n - (i % 2) * 0.1]; kb.balk([a[0], a[1], vz + 0.12], [c[0], c[1], vz + 0.12], 0.075 * Math.sin(((j + 0.7) / (n + 0.4)) * Math.PI) + 0.015, '#1a0f0e', { dik2: 0.03 }); } } };
  klauw(-kant * w * 0.12, 2.55, 1.5); klauw(dx - 0.2 + kant * 0.75, 1.5, 0.95); kb.vervorm((v) => buig(v)); const klauwen = kb.mesh(VERF, { schaduw: false }); klauwen.visible = false; g.add(klauwen);

  const P = PLEKKEN[nr]; g.position.set(P.x, P.y - 0.1, P.z); g.rotation.y = P.draai;
  g.updateMatrixWorld(true);
  const voor = g.localToWorld(new THREE.Vector3(dx, 0, front + 1.7)), drempel = g.localToWorld(new THREE.Vector3(dx, 0, front + 0.3)), binnen = g.localToWorld(new THREE.Vector3(dx, 0, front - 1));
  let doel = 1, nu = 0, groei = 0, dd = 0, dn = 0, stuk = false;
  return {
    nr, groep: g, hoog: H, front, voor, drempel, binnen, deur,
    rook: () => g.localToWorld(rook.clone()),
    zetLicht(v, nuMeteen) { doel = v; if (nuMeteen) nu = v; }, get licht() { return nu; },
    zetDeur(open) { dd = open ? 1 : 0; },
    zetGroei(v) { groei = v; const k = Math.max(0.001, v); g.scale.set(k < 1 ? lerp(0.6, 1, terugveer(klem(k))) : 1, terugveer(klem(k)) || 0.001, k < 1 ? lerp(0.6, 1, terugveer(klem(k))) : 1); g.visible = v > 0.01; },
    get groei() { return groei; },
    // Kapotte deur en krassen na een bezoek van de wolven.
    breek(aan) { stuk = aan; klauwen.visible = aan; deur.rotation.z = aan ? 0.22 : 0; deur.position.y = aan ? 0.12 : 0.22; },
    tik(dt, t, nacht) {
      nu += (doel - nu) * Math.min(1, dt * 2.2); dn += ((stuk ? 0.55 : dd) - dn) * Math.min(1, dt * 7);
      const fl = 1 + 0.05 * Math.sin(t * 7 + nr * 3) + 0.03 * Math.sin(t * 17.3 + nr);
      aan.value = klem(nu * 1.6); licht.value = nu * fl * lerp(0.3, 1.5, nacht); deur.rotation.y = -dn * 1.9;
      plas.material.opacity = nu * 0.42 * nacht * fl; gl.material.opacity = nu * nacht * 0.75 * fl; gr.material.opacity = nu * nacht * 0.4 * fl;
    },
  };
}
