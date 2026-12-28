// Het landschap: heuvels, beek, gras, bomen en rotsen.
import { TOREN } from '../ligging.js';
import * as THREE from 'three';
import { Bouwer, VERF, verf, maakRng, ruis, fbm, glad, lerp, klem } from './util.js';

export const beekZ = (x) => 21 + 3.2 * Math.sin(x * 0.055 + 0.6) + 1.4 * Math.sin(x * 0.13);
export const PAD_X = 3.5; // hier steekt de weg de beek over
export { TOREN };
export const MOLEN = { x: -34, z: -19 }, KERK = { x: -7, z: -33 }, HUT = { x: 31, z: 13 }, HOF = { x: -27, z: 9 }, ROTS = { x: 15, z: -47 };

export function hoogte(x, z) {
  const r = Math.hypot(x, z);
  let h = 0;
  const achter = glad(14, -16, z);
  h += glad(19, 34, r) * 2.1 * achter;                       // tweede rij huizen ligt iets hoger
  h += glad(38, 80, r) * (1.5 + 6 * fbm(x * 0.028 + 5, z * 0.028)) * (0.25 + 0.75 * achter);
  h += glad(75, 130, r) * 7 * fbm(x * 0.016, z * 0.016 + 3) * achter;
  const bult = (c, s, a) => { const d = Math.hypot(x - c.x, z - c.z); return a * glad(s, s * 0.32, d); };
  h += bult(TOREN, 14, 3.6) + bult(MOLEN, 14, 3.4) + bult(KERK, 14, 1.1) + rots(x, z);
  h += (fbm(x * 0.12, z * 0.12) - 0.45) * 0.9 * glad(12, 26, r);
  const db = Math.abs(z - beekZ(x));
  h += glad(7, 3.2, db) * -0.35;
  h -= glad(4.1, 1.6, db) * 1.35;
  if (z > beekZ(x)) h += glad(6, 26, z - beekZ(x)) * 1.2;
  return h;
}
// Huilrots: een steile uitstekende rots met een glooiende achterkant.
function rots(x, z) {
  const dx = x - ROTS.x, dz = z - ROTS.z, a = Math.atan2(dx, dz), d = Math.hypot(dx * 0.85, dz) * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7));
  return 5.6 * glad(9.5, 3.2, d) + 1.6 * glad(16, 6, d) + 0.9 * glad(4.5, 1, Math.hypot(dx + 1, dz - 1));
}
const padAfstand = (x, z) => {
  // hoofdweg: plein, brug, poort; plus zijpaden
  const seg = (ax, az, bx, bz) => { const t = klem(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t)); };
  const kr = (Math.sin(z * 0.3) + Math.sin(x * 0.35)) * 0.5;
  return Math.min(
    seg(0, 6, PAD_X, 18) + kr * 0.2, seg(PAD_X, 18, PAD_X + 1, 30) + kr * 0.3, seg(PAD_X + 1, 30, 9, 60) + kr,
    seg(0, -8, KERK.x + 1, KERK.z + 7) + kr * 0.5, seg(9, -4, TOREN.x - 2, TOREN.z + 4) + kr * 0.6, seg(-9, -4, MOLEN.x + 2, MOLEN.z + 4) + kr * 0.6,
    seg(9, 5, HUT.x - 3, HUT.z) + kr * 0.6 + 0.5, seg(-9, 4, HOF.x + 5, HOF.z) + kr * 0.5 + 0.3,
    Math.abs(Math.hypot(x, z) - 19.5) + 0.35 + (z > 10 ? 9 : 0),
  );
};

// Fijne tekening op de grond: pollen, mos en gevallen blaadjes, zodat ook dichtbij alles leeft.
const BODEM = `
  { vec2 q = vPlek.xz; float ver = smoothstep(70., 12., length(cameraPosition - vPlek)), gr = smoothstep(.0, .05, diffuseColor.g - diffuseColor.r * .92);
  float a = bv(q * .55) * .6 + bv(q * 1.7 + 9.) * .4, b2 = bv(q * vec2(9., 4.5)) * .55 + bv(q * vec2(21., 10.) + 3.) * .45, k = bv(q * 4.2 + 31.);
  diffuseColor.rgb *= mix(1., mix(.78, 1.24, a), .9);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.62, .74, .62), vec3(1.35, 1.32, 1.02), b2), ver * gr);
  diffuseColor.rgb *= 1. + (k - .5) * .34 * ver * (1. - gr);
  vec2 c = floor(q * 1.9), f = fract(q * 1.9) - .5; float h = bh(c), an = h * 40.; vec2 o = (vec2(bh(c + 7.), bh(c + 13.)) - .5) * .5; f = mat2(cos(an), -sin(an), sin(an), cos(an)) * (f - o);
  float blad = smoothstep(.02, -.02, abs(f.x) * 1.9 + f.y * f.y * 6. - .11) * step(.74, h) * ver;
  diffuseColor.rgb = mix(diffuseColor.rgb, h > .92 ? vec3(.62, .2, .06) : h > .83 ? vec3(.74, .4, .07) : vec3(.42, .13, .05), blad * .85); }`;
const BODEMKOP = `
float bh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bv(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1, 0)), f.x), mix(bh(i + vec2(0, 1)), bh(i + vec2(1, 1)), f.x), f.y); }`;
export function maakGrond() {
  const maat = 300, n = 230, g = new THREE.PlaneGeometry(maat, maat, n, n); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, kl = new Float32Array(p.count * 3), c = new THREE.Color(), d = new THREE.Color();
  // Dicht bij het dorp fijner rooster.
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / (maat / 2), z = p.getZ(i) / (maat / 2);
    x = (0.38 * x + 0.62 * x * x * x) * 150; z = (0.38 * z + 0.62 * z * z * z) * 150;
    p.setXYZ(i, x, hoogte(x, z), z);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    c.set('#6f8a3c').lerp(d.set('#a08a3a'), glad(0.35, 0.7, fbm(x * 0.09, z * 0.09)));
    c.lerp(d.set('#4c6b34'), glad(0.45, 0.65, fbm(x * 0.05 + 40, z * 0.05)) * 0.8);
    c.lerp(d.set('#7f7a80'), glad(0.86, 0.68, nrm.getY(i)) * 0.95);
    const pd = padAfstand(x, z) + (ruis(x * 1.3, z * 1.3) - 0.5) * 0.7;
    c.lerp(d.set('#b08f62'), glad(1.5, 0.75, pd));
    const db = Math.abs(z - beekZ(x));
    c.lerp(d.set('#6b5a41'), glad(3.4, 2.3, db));
    c.multiplyScalar(0.88 + 0.24 * ruis(x * 0.9, z * 0.9));
    kl.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(kl, 3));
  g.setAttribute('gloed', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  const m = new THREE.Mesh(g, verf({ plek: BODEM, plekkop: BODEMKOP })); m.receiveShadow = true;
  return m;
}

// Kasseien: ringen van losse, iets scheve stenen rond het midden.
export function maakRots() {
  const rng = maakRng(19), b = new Bouwer(rng);
  for (let i = 0; i < 46; i++) {
    const a = rng() * 6.28, q = 2 + Math.pow(rng(), 0.6) * 7.5, x = ROTS.x + Math.sin(a) * q, z = ROTS.z + Math.cos(a) * q, r = 0.7 + rng() * 1.7;
    if (Math.hypot(x - ROTS.x - 0.8, z - ROTS.z - 2.4) < 3 + r * 0.8) continue;
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 0.72 + 0.6 * ruis(p.getX(j) * 1.4 + i * 3, p.getY(j) * 1.4 + p.getZ(j) * 1.1 + 7); p.setXYZ(j, p.getX(j) * k, p.getY(j) * k, p.getZ(j) * k); }
    b.voeg(g, ['#7f7f8c', '#8d8a90', '#71747f'][i % 3], { p: [x, hoogte(x, z) - r * 0.35, z], r: [rng(), rng() * 6, rng()], v: 0.08, vh: 0.2 });
  }
  // een vooruitstekende plaat waar de wolf op staat
  const top = hoogte(ROTS.x + 0.5, ROTS.z + 2) + 0.05; for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, z = i * 5.3; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), q = p.getZ(j), k = 0.86 + 0.3 * ruis(x * 1.7 + z, q * 1.7 + y * 1.3 + z); p.setXYZ(j, x * k, Math.min(0.62, y * k), q * k); }
    const [dx, dy, dz, r, h] = [[0.7, 0, 0, 2.3, 0.75], [2.3, -0.16, 0.3, 1.7, 0.9], [3.5, -0.4, 0.1, 1.15, 0.8], [-1.6, -0.25, 0.2, 1.9, 1], [0.2, -0.9, 0.9, 2.2, 1.3], [2.2, -1.2, 0.6, 1.8, 1.5], [-2.6, -1.1, 0.8, 1.7, 1.2], [0.9, -2.1, 1.4, 2.4, 1.4], [3.2, -2.3, 0.9, 1.7, 1.3]][i]; b.voeg(g, ['#8a8a98', '#7c7d8c', '#93909a'][i % 3], { p: [ROTS.x + dx, top + dy - 0.62 * h, ROTS.z + 2 + dz], s: [r, h, r * 0.85], r: [0, i * 0.9, 0], v: 0.05, k: (x, y) => 0.7 + 0.35 * klem((y - top + 1.6) / 1.6) }); }
  return b.mesh();
}
export function maakPlein() {
  const rng = maakRng(11), b = new Bouwer(rng);
  b.voeg(new THREE.CylinderGeometry(9.6, 9.9, 0.12, 48), '#5d5348', { p: [0, 0.03, 0] });
  const T = ['#a89880', '#978a78', '#b5a58a', '#8c8375', '#a18c74'];
  for (let r = 1.9; r < 9.5; r += 0.62) {
    const n = Math.floor((2 * Math.PI * r) / 0.82), o = rng();
    for (let i = 0; i < n; i++) {
      const a = ((i + o) / n) * Math.PI * 2, w = (2 * Math.PI * r) / n - 0.09;
      const bijz = Math.abs(r - 5.62) < 0.3 ? '#6f7f8f' : T[Math.floor(rng() * T.length)];
      b.voeg(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 6), bijz, { p: [Math.sin(a) * r, 0.1 + rng() * 0.035, Math.cos(a) * r], r: [(rng() - 0.5) * 0.08, a, (rng() - 0.5) * 0.08], s: [w / 0.76, 1, 0.74], v: 0.03, vh: 0.16 });
    }
  }
  const m = b.mesh(); m.castShadow = false; return m;
}

// ---------- beplanting ----------
const WIND = `
  #ifdef USE_INSTANCING
  float fz = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.3;
  #else
  float fz = position.x * 0.2;
  #endif
  float zw = sin(uTijd * 1.3 + fz) * 0.6 + sin(uTijd * 2.9 + fz * 2.7) * 0.25;
  float vlaag = smoothstep(0.45, 1.0, sin(uTijd * 0.55 - fz * 0.6)); zw += vlaag * (1.15 + 0.3 * sin(uTijd * 6.5 + fz * 8.0));
  transformed.x += zw * WINDKR * transformed.y * transformed.y;
  transformed.z += zw * 0.5 * WINDKR * transformed.y * transformed.y;`;
export const BLAD = verf({ wind: WIND.replaceAll('WINDKR', '0.0042') });
export const KRUIN = verf({ wind: WIND.replaceAll('WINDKR', '0.0042') + ' transformed.y += sin(uTijd * 5. + position.x * 9. + position.z * 7.) * .012;', mat: { side: THREE.DoubleSide }, platlicht: true });
const GRAS = verf({ wind: WIND.replaceAll('WINDKR', '0.22'), mat: { side: THREE.DoubleSide }, platlicht: true });

function sparGeo(rng, h = 7) {
  const b = new Bouwer(rng);
  b.buis(0.12, 0.26, h * 0.35, '#5b4130', { p: [0, h * 0.15, 0], z: 6 });
  const lagen = 6 + Math.floor(rng() * 2);
  for (let i = 0; i < lagen; i++) {
    const t = i / (lagen - 1), r = lerp(h * 0.27, h * 0.05, Math.pow(t, 0.85)), y = lerp(h * 0.2, h * 0.93, t), hh = lerp(h * 0.27, h * 0.16, t);
    const n = 11, g = new THREE.ConeGeometry(r, hh, n, 1, true), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) {
      const a = Math.atan2(p.getX(j), p.getZ(j)), k = 1 + 0.2 * Math.sin(a * 5.5 + i * 2) + 0.1 * Math.sin(a * 3 + i);
      p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); p.setY(j, p.getY(j) - 0.13 * h * 0.1 * Math.sin(a * 5.5 + i * 2 + 1));
    }
    b.voeg(g, i % 2 ? '#2f5a48' : '#38664e', { p: [0, y, 0], r: [(rng() - 0.5) * 0.07, rng() * 6, (rng() - 0.5) * 0.07], v: 0.1, k: (x, yy, z) => 0.62 + 0.5 * klem(Math.hypot(x, z) / (r + 0.01)) });
  }
  return b.geometrie();
}
function loofGeo(rng, h = 6, dicht = 7, fijn = 2, blad = 130) {
  const b = new Bouwer(rng), wolken = [];
  const top = h * 0.55;
  b.balk([0, -0.3, 0], [0.12, top * 0.6, 0.05], 0.62, '#5d4433', { rond: true, top: 0.2 });
  b.balk([0.1, top * 0.5, 0.05], [0.9, top * 1.15, 0.3], 0.28, '#5d4433', { rond: true, top: 0.08 });
  b.balk([0.1, top * 0.5, 0.05], [-0.8, top * 1.2, -0.2], 0.28, '#5d4433', { rond: true, top: 0.08 });
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + rng(); b.balk([0, 0.25, 0], [Math.sin(a) * 0.6, -0.15, Math.cos(a) * 0.6], 0.26, '#523b2c', { rond: true, top: 0.05 }); }
  const mid = [0, h * 0.72, 0];
  for (let i = 0; i < dicht; i++) {
    const a = (i / dicht) * 6.28 * 1.6, rr = i === 0 ? 0 : h * 0.2 * (0.6 + rng() * 0.6), r = h * (i === 0 ? 0.25 : 0.14 + rng() * 0.07);
    const g = new THREE.IcosahedronGeometry(r, fijn + (i === 0 ? 1 : 0)), p = g.attributes.position, z = rng() * 50;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), zz = p.getZ(j), k = 1 + (fbm(x * 2.0 / r + z, (y + zz * 1.3) * 2.0 / r + z, 2) - 0.37) * 0.7 + (ruis(x * 7 / r + z, (y * 1.1 + zz * 0.9) * 7 / r) - 0.5) * 0.2;
      p.setXYZ(j, x * k, y * k * 0.86, zz * k);
    }
    const cx = mid[0] + Math.sin(a) * rr, cy = mid[1] + (rng() - 0.35) * h * 0.18, cz = mid[2] + Math.cos(a) * rr;
    b.voeg(g, '#ffffff', { p: [cx, cy, cz], s: 0.93, v: 0.08, k: (x, y) => 0.34 + 0.5 * klem((y - h * 0.45) / (h * 0.5)) }); wolken.push([cx, cy, cz, r]);
  }
  // Een jas van losse blaadjes: elk blad krijgt de richting van de kruin, zodat het licht zacht over de boom valt.
  const kern = b.geometrie(), van = b.pos.length / 3, nm = [], n0 = new THREE.Vector3(), bl = [], u = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [cx, cy, cz, r] of wolken) for (let i = 0, n = Math.round(r * r * blad); i < n; i++) {
    const t = i * 2.39996, y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y); n0.set(Math.sin(t) * q, y, Math.cos(t) * q); const R = r * (0.88 + rng() * 0.3), P = [cx + n0.x * R, cy + n0.y * R * 0.88, cz + n0.z * R];
    if (wolken.some(([x, yy, z, s]) => Math.hypot(P[0] - x, (P[1] - yy) / 0.88, P[2] - z) < s * 0.8)) continue;
    u.crossVectors(up, n0).normalize(); w.crossVectors(n0, u); const d = rng() * 6.28, l = (0.17 + rng() * 0.12) * (h / 6.2) ** 0.4, br = l * 0.62, c = Math.cos(d), s = Math.sin(d), lift = (rng() - 0.25) * 0.8;
    const p2 = (x, z) => [P[0] + (u.x * c + w.x * s) * z + (w.x * c - u.x * s) * x + n0.x * z * lift, P[1] + (u.y * c + w.y * s) * z + (w.y * c - u.y * s) * x + n0.y * z * lift, P[2] + (u.z * c + w.z * s) * z + (w.z * c - u.z * s) * x + n0.z * z * lift];
    const licht = (0.62 + 0.5 * klem((P[1] - h * 0.45) / (h * 0.5))) * (0.82 + rng() * 0.42); bl.push([rng(), [p2(0, -l), p2(br, 0), p2(0, l), p2(0, -l), p2(0, l), p2(-br, 0)], licht, [n0.x * 0.85, n0.y * 0.85 + 0.25, n0.z * 0.85]]);
  }
  // Door elkaar, zodat een lichtere stand gewoon de helft van de blaadjes kan weglaten.
  bl.sort((p, q) => p[0] - q[0]); for (const [, vs, licht, nn] of bl) { const g1 = 0.9 + rng() * 0.14; for (const v of vs) { b.pos.push(...v); b.kl.push(licht, licht * g1, licht * 0.9); b.gl.push(0); nm.push(...nn); } }
  const uitk = b.geometrie(), N = uitk.attributes.normal; N.array.set(kern.attributes.normal.array, 0); N.array.set(nm, van * 3); uitk.userData.kern = van; return uitk;
}
function pluk(rng, geo, plekken, kleuren, mat, schaduw = true) {
  const m = new THREE.InstancedMesh(geo, mat, plekken.length), o = new THREE.Object3D(), c = new THREE.Color();
  plekken.forEach((p, i) => {
    o.position.set(p.x, p.y ?? hoogte(p.x, p.z) - 0.05, p.z); o.rotation.set((rng() - 0.5) * 0.08, rng() * 6.28, (rng() - 0.5) * 0.08);
    const s = p.s ?? 1; o.scale.set(s * (0.9 + rng() * 0.2), s * (0.88 + rng() * 0.3), s * (0.9 + rng() * 0.2)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    c.set(kleuren[Math.floor(rng() * kleuren.length)]).multiplyScalar(0.85 + rng() * 0.3); m.setColorAt(i, c);
  });
  m.castShadow = schaduw; m.receiveShadow = true; m.frustumCulled = false; return m;
}

export function maakNatuur(verboden) {
  const g = new THREE.Group(), rng = maakRng(77);
  const vrij = (x, z, ruim = 0) => {
    if (Math.hypot(x, z) < 12.5 + ruim * 0.3) return false;
    if (Math.abs(z - beekZ(x)) < 3.4 + ruim * 0.5) return false;
    if (padAfstand(x, z) < 1.7 + ruim * 0.5) return false;
    return !verboden.some((v) => Math.hypot(x - v.x, z - v.z) < v.r + ruim);
  };
  // Bos rondom, dichter naar achteren.
  const spar = [[], [], []], loof = [[], []];
  const buiten = (x, z) => (z > 8 && z < 54 && Math.abs(x) < 23) || (z > 24 && z < 54 && Math.abs(x) < 27 + (z - 24) * 0.2); // zichtlijn van de camera vrijhouden
  for (let i = 0; i < 5200; i++) {
    const a = rng() * 6.28, r = 25 + Math.pow(rng(), 0.75) * 95, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (z > 92 || buiten(x, z) || !vrij(x, z, 1.8)) continue;
    const dicht = glad(0.36, 0.55, fbm(x * 0.045 + 9, z * 0.045)) * 0.75 + glad(36, 56, r) * 0.55 + (z > 54 ? 0.6 : 0);
    if (rng() > dicht) continue;
    const alle = [...spar.flat(), ...loof.flat()];
    const min = r > 60 ? 2.3 : 2.0;
    if (alle.some((q) => Math.abs(q.x - x) < min && Math.hypot(q.x - x, q.z - z) < min)) continue;
    const naald = fbm(x * 0.05 + 80, z * 0.05 + 4) + (r - 45) * 0.006 > 0.46;
    const opMaan = z < ROTS.z - 5 && Math.abs(x - ROTS.x - (z - ROTS.z) * 0.25) < 9 ? 0.42 : 1; // vrij zicht op de maan achter de rots
    if (naald || opMaan < 1) spar[Math.floor(rng() * 3)].push({ x, z, s: (0.75 + rng() * 0.75) * opMaan });
    else loof[Math.floor(rng() * 2)].push({ x, z, s: 0.7 + rng() * 0.45 });
  }
  const HERFST = ['#d8742c', '#c9502b', '#e0a035', '#b83f2c', '#dd8b2f', '#a9552f', '#cf9a3c'];
  const GROEN = ['#ffffff', '#e4f3e6', '#d6e8f2', '#f3efd9'];
  spar.forEach((l, i) => l.length && g.add(pluk(rng, sparGeo(maakRng(3 + i), 7 + i), l, GROEN, BLAD)));
  loof.forEach((l, i) => l.length && g.add(pluk(rng, loofGeo(maakRng(13 + i), 6.2, 7 + i * 2, 1), l, HERFST, KRUIN)));

  // Gras, bloemen, paddenstoelen, stenen
  const spriet = new Bouwer(rng);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25, h = 0.34 + rng() * 0.3, t = new THREE.BufferGeometry();
    t.setAttribute('position', new THREE.Float32BufferAttribute([-0.045, 0, 0, 0.045, 0, 0, 0.1 * (rng() - 0.2), h, 0.12], 3));
    spriet.voeg(t, '#ffffff', { p: [Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12], r: [0, a, 0], k: (x, y) => 0.55 + y * 1.5 });
  }
  const gras = [];
  for (let i = 0; i < 60000 && gras.length < 17000; i++) {
    const a = rng() * 6.28, r = 10 + Math.pow(rng(), 0.8) * 46, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.hypot(x, z) > 10.4 && Math.abs(z - beekZ(x)) > 2.7 && padAfstand(x, z) > 1.25 && fbm(x * 0.3, z * 0.3, 2) > 0.3 && !verboden.some((v) => Math.hypot(x - v.x, z - v.z) < v.r * 0.62)) gras.push({ x, z, s: rng() < 0.75 ? 0.4 + rng() * 0.45 : 0.8 + rng() * 0.7 });
  }
  const gm = pluk(rng, spriet.geometrie(), gras, ['#8aa84a', '#a7a548', '#6f9446', '#b59f4c'], GRAS, false);
  gm.geometry.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; });
  g.add(gm);

  const riet = new Bouwer(rng);
  for (let i = 0; i < 7; i++) {
    const a = rng() * 6, h = 0.9 + rng() * 0.8, x = Math.sin(a) * 0.3, z = Math.cos(a) * 0.3;
    riet.balk([x, 0, z], [x * 1.6, h, z * 1.6], 0.035, '#8f9a4e'); if (i % 2) riet.balk([x * 1.6, h - 0.1, z * 1.6], [x * 1.68, h + 0.25, z * 1.68], 0.09, '#6b4429', { rond: true });
  }
  const rl = [];
  for (let i = 0; i < 260; i++) { const x = (rng() - 0.5) * 110, z = beekZ(x) + (rng() < 0.5 ? -1 : 1) * (2.1 + rng() * 0.7); if (Math.abs(x - PAD_X) > 3.2 && fbm(x * 0.2, z * 0.1, 2) > 0.36) rl.push({ x, z, s: 0.7 + rng() * 0.5 }); }
  g.add(pluk(rng, riet.geometrie(), rl, ['#ffffff', '#e8dfae'], GRAS, false));

  const st = new THREE.IcosahedronGeometry(0.5, 1), sp = st.attributes.position;
  for (let i = 0; i < sp.count; i++) { const k = 0.8 + 0.45 * ruis(sp.getX(i) * 3 + 9, sp.getY(i) * 3 + sp.getZ(i) * 2 + 9); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k * 0.7, sp.getZ(i) * k); }
  const sb = new Bouwer(rng); sb.voeg(st, '#ffffff', { v: 0.06, k: (x, y) => 0.75 + y * 0.6 });
  const sl = [];
  for (let i = 0; i < 420; i++) {
    if (i < 260) { const x = (rng() - 0.5) * 120, kant = rng() < 0.5 ? -1 : 1, z = beekZ(x) + kant * (1.3 + rng() * 1.5); if (Math.abs(x - PAD_X) > 2.6) sl.push({ x, z, s: 0.3 + rng() * 0.9 }); }
    else { const a = rng() * 6.28, r = 14 + rng() * 60, x = Math.sin(a) * r, z = Math.cos(a) * r; if (vrij(x, z, 0)) sl.push({ x, z, s: 0.3 + Math.pow(rng(), 3) * 2.2 }); }
  }
  g.add(pluk(rng, sb.geometrie(), sl, ['#8d8f95', '#7c7f88', '#9a948a', '#6f7a72'], VERF));

  const bl = new Bouwer(rng);
  for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.2, h = 0.25 + rng() * 0.2; bl.balk([x, 0, z], [x * 1.2, h, z * 1.2], 0.03, '#6d8a45'); for (let j = 0; j < 6; j++) { const c = j * 1.0472 + i; bl.voeg(new THREE.SphereGeometry(0.055, 6, 4), '#ffffff', { p: [x * 1.2 + Math.sin(c) * 0.065, h + 0.02, z * 1.2 + Math.cos(c) * 0.065], s: [0.72, 0.3, 1.15], r: [-0.35, c, 0], g: 0.1, v: 0.06 }); } bl.bol(0.036, '#f2b52e', { p: [x * 1.2, h + 0.03, z * 1.2], d: 1, g: 0.15 }); }
  const bp = [];
  for (let i = 0; i < 900 && bp.length < 260; i++) { const a = rng() * 6.28, r = 11 + rng() * 26, x = Math.sin(a) * r, z = Math.cos(a) * r; if (vrij(x, z, 0) && fbm(x * 0.25 + 30, z * 0.25, 2) > 0.44) bp.push({ x, z, s: 0.8 + rng() * 0.5 }); }
  g.add(pluk(rng, bl.geometrie(), bp, ['#f3e9ff', '#ffd36a', '#ff9d7a', '#d9a8ff', '#ffffff'], GRAS, false));

  const pb = new Bouwer(rng);
  [[0, 0, 1], [0.28, 0.1, 0.65], [-0.2, 0.2, 0.5]].forEach(([x, z, s]) => {
    pb.buis(0.05 * s, 0.075 * s, 0.3 * s, '#efe2c8', { p: [x, 0.15 * s, z] });
    pb.voeg(new THREE.SphereGeometry(0.2 * s, 8, 4, 0, 6.3, 0, 1.6), '#cf3f30', { p: [x, 0.27 * s, z] });
    for (let i = 0; i < 4; i++) pb.bol(0.035 * s, '#fff5e0', { p: [x + Math.sin(i * 1.6) * 0.12 * s, 0.4 * s, z + Math.cos(i * 1.6) * 0.12 * s], d: 0 });
  });
  const pl = [];
  for (let i = 0; i < 400 && pl.length < 60; i++) { const a = rng() * 6.28, r = 24 + rng() * 26, x = Math.sin(a) * r, z = Math.cos(a) * r; if (vrij(x, z, 0.3)) pl.push({ x, z, s: 0.8 + rng() * 0.8 }); }
  g.add(pluk(rng, pb.geometrie(), pl, ['#ffffff'], VERF));
  // minder blad en gras in de lichtere standen
  const kruinen = g.children.filter((m) => m.material === KRUIN);
  g.userData.dichtheid = (k) => { gm.count = Math.round(gras.length * [0.4, 0.7, 1][k]); kruinen.forEach((m) => { const q = m.geometry, n = q.attributes.position.count, van = q.userData.kern; q.setDrawRange(0, van + Math.round((n - van) / 6 * [0.45, 0.75, 1][k]) * 6); }); };
  return g;
}
// Losse grote boom voor het plein.
export function maakLinde() {
  const g = loofGeo(maakRng(5), 8.5, 14, 2, 200), p = g.attributes.color, c = new THREE.Color('#e39a34'), d = new THREE.Color('#d1622b'), q = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const wit = p.getX(i) > 0 && Math.abs(p.getX(i) - p.getZ(i)) < p.getX(i) * 0.14; if (!wit) continue;
    const t = klem(ruis(q.getX(i) * 0.7, q.getY(i) * 0.7 + q.getZ(i)) * 1.2), e = c.clone().lerp(d, t);
    p.setXYZ(i, p.getX(i) * e.r, p.getY(i) * e.g, p.getZ(i) * e.b);
  }
  const m = new THREE.Mesh(g, KRUIN); m.castShadow = m.receiveShadow = true; return m;
}
export { padAfstand, loofGeo, sparGeo };
