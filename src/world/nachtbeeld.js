// De nachtfilm op de telefoon: hetzelfde dorp als op de tv, staand in beeld, met een eigen camera per scène.
// Elke scène is een functie die iets klaarzet en een functie `(t, k)` teruggeeft die elk beeldje bijwerkt.
import { THREE, Wereld, hoogte, beekZ, PAD_X, HOF, ROTS, PLEKKEN } from './wereld.js';
import { maakSpook, kruisboog } from './figuren.js';
import { maakKamer } from './kamer.js';
import { Bouwer, VERF, gloedSprite, glad, klem, lerp, maakRng } from './util.js';
import { sleutel } from './figuren.js';

const zij0 = (x) => (x > 0 ? 1 : -1), FILM = 3.8, V = (...a) => new THREE.Vector3(...a), zacht = (k) => k * k * (3 - 2 * k), PLEK = PLEKKEN[0];

// Een lantaarn die aan de hand van een poppetje hangt.
function maakLicht() {
  const g = new THREE.Group(), b = new Bouwer(maakRng(3)); b.balk([0, 0, 0], [0, -0.16, 0], 0.025, '#2b2a33'); b.voeg(new THREE.ConeGeometry(0.16, 0.14, 6), '#2b2a33', { p: [0, -0.2, 0] }); b.buis(0.105, 0.085, 0.23, '#ffc163', { p: [0, -0.38, 0], z: 6, g: 2.4 }); b.buis(0.12, 0.12, 0.04, '#2b2a33', { p: [0, -0.52, 0], z: 6 });
  const gl = gloedSprite('#ffb04a', 2, 0.5); gl.position.y = -0.38; g.add(b.mesh(VERF, { schaduw: false }), gl); g.position.set(0.42, 1.12, 0.5); return g;
}
function maakSlot() {
  const g = new THREE.Group(), b = new Bouwer(maakRng(4)); b.doos(0.42, 0.36, 0.14, '#d9a94a', { g: 0.35 }); b.voeg(new THREE.TorusGeometry(0.15, 0.04, 8, 18, Math.PI), '#c9ced8', { p: [0, 0.18, 0], g: 0.2 }); b.buis(0.05, 0.05, 0.16, '#2b2a33', { p: [0, 0.02, 0.01], r: [Math.PI / 2, 0, 0] }); b.doos(1.5, 0.14, 0.1, '#5f6577', { p: [0, 0.02, -0.12], g: 0.05 });
  const gl = gloedSprite('#ffcf6a', 1.5, 0.45); gl.position.z = 0.2; g.add(b.mesh(VERF, { schaduw: false }), gl); g.visible = false; return Object.assign(g, { gl });
}

export class Nachtbeeld {
  constructor() {
    this.canvas = document.createElement('canvas'); const w = (this.w = new Wereld(this.canvas, { kwaliteit: 0 })); w.staand = true; w.drift = 0.35; w.scherm.dicht = 0; w.kerk.groep.visible = true;
    w.renderer.setPixelRatio(1); this.k = maakKamer(); this.dorp = w.scene; this.pas = w.comp.passes[0]; this.spoken = new Map(); this.lampen = [0, 1, 2].map(maakLicht); this.slot = maakSlot(); this.dorp.add(this.slot);
    const sb = new Bouwer(maakRng(5)); sleutel(sb, [0, -0.5, 0], 0.8, '#ffd27a', 0.7); this.sleutel = sb.mesh(VERF, { schaduw: false }); this.sleutel.visible = false; this.dorp.add(this.sleutel);
    const bb = new Bouwer(maakRng(6)); kruisboog(bb, [0.34, 0.98, 0.1], [-0.12, 1.12, 1.0]); this.boog = bb.mesh(VERF, { schaduw: false });
    this.gloed = gloedSprite('#ff9a3c', 3, 0.9); this.dorp.add(this.gloed); this.gloed.visible = false; this.maan = w.lucht.u.maan.value; this.breed = 0; this.traag = 0; this.schaal = 1; this.wijs = []; this.wieg = V(0, 0, 0);
  }
  // Nieuwe bewoners krijgen één voor één een huis, met steeds een adempauze ertussen.
  async zetSpelers(l) {
    const w = this.w, weg = [...w.poppen.keys()].filter((id) => !l.some((p) => p.id === id)), nieuw = () => l.find((p) => !w.poppen.has(p.id)); if (weg.length) { this.opruimen(); w.zetSpelers(l.filter((p) => w.poppen.has(p.id)), true); }
    for (let p; (p = nieuw()); ) { const n = [...l.filter((q) => w.poppen.has(q.id)), p]; w.zetSpelers(n, true); const q = w.poppen.get(p.id), h = q.huis; q.deur = h.groep.worldToLocal(h.voor.clone()); await new Promise((r) => setTimeout(r, 30)); }
    // De eerste film mag niet haperen: laat de videokaart zijn werk vast voorbereiden.
    if (!this.warm && l.length) { this.warm = true; for (const q of [this.dorp, this.k.s]) await w.renderer.compileAsync?.(q, w.cam).catch(() => {}); }
  }
  pop(id) { return this.w.poppen.get(id); }
  // Een pop die in een kamer stond, gaat terug naar het dorp. Elk huis weer op zijn eigen plek.
  opruimen() {
    const w = this.w; w.allesBinnen(); this.lampen.forEach((l) => l.removeFromParent()); this.boog.removeFromParent(); this.slot.visible = this.sleutel.visible = false; w.beeld.g.visible = false; w.extra.intensity = 0; w.schud = 0; w.tijdNu = 'nacht'; w.lucht.meng('nacht', 'nacht', 0); w.scherm.bloed = 0; w.kerk.groep.visible = w.toren.groep.visible = true;
    for (const q of w.poppen.values()) { w.scene.add(q.pop.g); q.pop.g.scale.setScalar(1); q.pop.g.rotation.set(0, 0, 0); q.pop.slaapt = false; q.pop.doe(null, w.t); const P = PLEKKEN[q.plek]; q.huis.groep.position.set(P.x, P.y - 0.1, P.z); q.huis.groep.rotation.y = P.draai; q.huis.groep.visible = true; q.huis.breek(false); q.huis.zetLicht(0.85, true); }
    for (const s of this.spoken.values()) s.g.visible = false; for (const f of w.wolven) { w.scene.add(f.g); f.g.visible = false; f.loop = 0; f.g.scale.setScalar(1.1); f.zetHuil(0); f.zetZit(0); }
    if (this.graf) { this.graf.removeFromParent(); this.graf = null; } if (this.kozijn) this.kozijn.visible = false; this.wijs = []; this.oogjes?.forEach((o) => (o.visible = false)); this.zs?.forEach((o) => (o.visible = false)); this.gloed.visible = false; this.binnen = false; this.maan.set(-0.25, 0.142, -1).normalize();
  }
  // Zet het huis van iemand op de mooiste plek van het dorp, met de maan erboven. Geeft de plek van de deur.
  zetHuis(id, licht) {
    const w = this.w, q = this.pop(id) || [...w.poppen.values()][0], een = [...w.poppen.values()].find((x) => x.plek === 0), G = q.huis.groep, P = PLEKKEN[q.plek]; if (een && een !== q) { een.huis.groep.position.set(P.x, P.y - 0.1, P.z); een.huis.groep.rotation.y = P.draai; }
    G.position.set(0, PLEK.y - 0.1, PLEK.z); G.rotation.y = 0; q.huis.zetLicht(licht * 0.55, true); const d = q.deur, x = d.x, z = PLEK.z + d.z; this.maan.set(zij0(x) * -0.05, 0.47, -1).normalize(); return { q, x, z, zij: x > 0 ? 1 : -1 };
  }
  // Warm licht in de deuropening zolang de deur openstaat.
  deur(q, x, z, open, warm = 1) { q.huis.zetDeur(open); this.gd = lerp(this.gd || 0, open ? warm : 0, 0.12); this.gloed.visible = true; this.gloed.position.set(x, PLEK.y + 1.1, z - 2.1); this.gloed.material.opacity = this.gd; }
  cam(p, l, f) { const c = this.w.camNu; c.p.set(...p); c.l.set(...l); c.f = f; }
  rijd(a, b, k, f) { const m = (x, y) => x.map((v, i) => lerp(v, y[i], k)); this.cam(m(a[0], b[0]), m(a[1], b[1]), lerp(f[0], f[1] ?? f[0], k)); }
  // Zet een pop op een punt van een pad, afhankelijk van de tijd. Loopt of staat hij, dan beweegt hij daarnaar.
  ga(q, c, k, om) { const u = klem(k), p = c.getPointAt(u), d = c.getTangentAt(klem(u, 0.001, 0.999)), g = (q.pop || q).g; g.visible = true; g.position.set(p.x, this.binnen ? 0 : this.w.grond(p.x, p.z), p.z); q.loop = k > 0 && k < 1 ? 1 : 0; g.rotation.y = Math.atan2(d.x, d.z) + (om || 0); }
  pad(...p) { return new THREE.CatmullRomCurve3(p.map(([x, z]) => V(x, 0, z)), false, 'centripetal'); }
  geef(q, i = 0) { q.pop.lijf.add(this.lampen[i]); q.pop.doe('wijs', this.w.t); }
  lampbij(q, sterk = 9) { const p = q.pop.g.position, a = q.pop.g.rotation.y, e = this.w.extra; e.color.set('#ffb25a'); e.position.set(p.x + Math.sin(a) * 1.3 - Math.cos(a) * -0.6, p.y + 1.1, p.z + Math.cos(a) * 1.3 - Math.sin(a) * 0.6); e.intensity = sterk; }
  spook(p) { let s = this.spoken.get(p.id); if (!s) { s = maakSpook(p.kleur, p.plek); this.dorp.add(s.g); this.spoken.set(p.id, s); } s.g.visible = true; (this.binnen ? this.k.s : this.dorp).add(s.g); return s; }
  naarBinnen(o) { this.binnen = true; this.k.zet(o); }

  begin(s, o) { this.opruimen(); this.s = s; this.o = o; this.mij = this.pop(o.ik.id); this.w.zetLampen(0.7); this.w.lampen = 0.7; this.w.vuurdoel = this.w.vuurkracht = 0.16; this.w.wind = 1; this.tik = this['b_' + s.beeld](s) || (() => {}); this.pas.scene = this.binnen ? this.k.s : this.dorp; if (!this.binnen) for (let i = 0; i < 12; i++) this.w.stap(0.08); }
  maat() {
    const c = this.canvas, b = c.clientWidth, h = c.clientHeight; if (!b || !h) return; const H = Math.min(1180, h * Math.min(2, devicePixelRatio || 1)) * this.schaal; if (this.breed === b && this.hoog === h && this.nuH === H) return; this.breed = b; this.hoog = h; this.nuH = H; this.w.maat(Math.round((b / h) * H), Math.round(H));
  }
  stap(dt, t, i, einde) {
    this.maat(); const w = this.w, u = w.nab.uniforms; this.na = einde ? (this.na || 0) + dt : 0; t += this.na; this.t = t; this.tik(t, klem(t / FILM));
    // Kan de telefoon het niet bijhouden, dan wordt het beeld iets grover in plaats van schokkerig.
    if (dt > 0.045) { if (++this.traag > 14 && this.schaal > 0.55) { this.schaal *= 0.82; this.traag = 0; } } else this.traag = Math.max(0, this.traag - 1);
    w.scherm.dicht = einde ? 0 : Math.max(i || t > 0.4 ? 1 - glad(0, 0.42, t) : 1 - glad(0, 0.35, t), i < 2 ? glad(FILM - 0.38, FILM, t) : 0);
    for (let r = dt; r > 0; r -= 0.05) w.stap(Math.min(r, 0.05)); if (this.binnen) { this.k.tik(dt, w.t); w.renderer.toneMappingExposure = 1.12; w.lucht.u && this.rand(); }
    u.scherp.value = this.scherpte ?? 0.3; w.teken();
  }
  rand() { this.w.scene.fog && (this.w.nab.uniforms.straal.value = 0); }
  // Waar de namen in beeld horen, in schermpunten.
  namen(t) { return this.wijs.filter((n) => t > n.t).map((n) => { const v = (n.g || this.pop(n.id).pop.g).getWorldPosition(V()); v.y += n.h; v.project(this.w.cam); return { id: n.id, a: glad(n.t, n.t + 0.4, t), x: (v.x * 0.5 + 0.5) * this.breed, y: (-v.y * 0.5 + 0.5) * this.hoog }; }); }

  // ---------- buiten ----------
  // Je deur gaat open, warm licht valt over de keien, en je loopt langs de camera de nacht in.
  b_vertrek(s) {
    const { q, x, z, zij } = this.zetHuis(s.huis, 1); this.maan.set(-zij * 0.23, 0.5, -1).normalize(); const c = this.pad([x, z - 2.6], [x, z], [x - zij * 0.1, z + 2.2], [x + zij * 0.2, z + 4.6], [x + zij * 1.7, z + 8.6]); 
    const ik = s.met ? this.mij : q, lief = s.met && this.pop(s.met), c2 = lief && this.pad([x, z - 2.6], [x, z], [x - zij * 1.1, z + 1.6], [x - zij * 1.15, z + 3.4], [x - zij * 0.9, z + 5.6]); if (s.lamp) this.geef(ik);
    return (t, k) => { this.deur(q, x, z, t > 0.45 && t < 2.6); this.ga(ik, c, (t - 0.6) / 3.9); ik.pop.g.visible = t > 0.6; if (lief) { this.ga(lief, c2, (t - 1.05) / 3.9); lief.pop.g.visible = t > 1.05; } if (s.lamp) this.lampbij(ik, 4); this.rijd([[x - zij * 1.2, 1.7, z + 8.6], [x + zij * 0.3, 2.7, z - 2]], [[x - zij * 1.7, 1.9, z + 11], [x + zij * 0.7, 3.1, z - 2]], zacht(k), [50]); };
  }
  // Van achteren gezien: mensen lopen naar een huis. De deur gaat open, of zit op slot.
  b_aankomst(s) {
    const { q, x, z, zij } = this.zetHuis(s.huis, s.donker ? 0.12 : 1), W = s.wie.slice(0, 3).map((id) => this.pop(id)).filter(Boolean), slot = s.slot;
    const P = W.map((g, i) => { if (i < 3) this.geef(g, i); const d = W.length > 1 ? (i - (W.length - 1) / 2) * 1.2 : 0; return this.pad([x + zij * (1.5 - i * 1.6) , z + 6.4 + i * 0.7], [x + zij * 0.8 + d, z + 3], [x + d * 0.6, z + 0.6], ...(slot ? [] : [[x, z - 2.6]])); }); if (slot) { this.slot.visible = true; this.slot.position.set(x, PLEK.y + 1.25, z - 1.35); }
    return (t, k) => {
      W.forEach((g, i) => { const u = (t - 0.1 - i * 0.45) / (slot ? 1.8 : 2.9); this.ga(g, P[i], u); if (!slot) g.pop.g.visible = u < 0.97; else if (u > 1) g.pop.g.rotation.y += Math.sin(t * 5) * 0.12; });
      if (W[0]) this.lampbij(W[0], W[0].pop.g.visible ? 5 : 0); if (!slot && W.length) this.deur(q, x, z, t > 1.5, s.donker ? 0.1 : 1); if (slot) { this.slot.rotation.z = t > 2 && t < 3.2 ? Math.sin(t * 38) * 0.09 : 0; this.slot.gl.material.opacity = 0.5 + 0.4 * glad(1.8, 2.2, t); if (t > 2.1) q.huis.deur.rotation.y = -0.03 * Math.abs(Math.sin(t * 19)); }
      this.rijd([[x - zij * 1.4, 2.1, z + 11.6], [x + zij * 0.3, 3, z - 2]], [[x - zij * 0.8, 1.9, z + (slot ? 6.8 : 8.6)], [x + zij * 0.1, slot ? 1.9 : 2.6, z - 2]], zacht(k), [50, 48]);
    };
  }
  // Je draait de sleutel om en een grendel van licht schuift voor de deur.
  b_slotdoen(s) {
    const { x, z, zij } = this.zetHuis(s.huis, 0.9), q = this.mij, c = this.pad([x + zij * 2.2, z + 5], [x + zij * 1.4, z + 1.6], [x + zij * 0.75, z + 0.2]); this.geef(q); this.slot.position.set(x, PLEK.y + 1.25, z - 1.35);
    return (t, k) => { this.ga(q, c, t / 1.5); if (t > 1.5) q.pop.g.rotation.y = Math.PI - zij * -0.5; this.lampbij(q, 2.5); const K = this.sleutel, d = glad(1.9, 2.5, t); K.visible = t > 1.2; K.position.set(x, PLEK.y + 1.65 + Math.sin(t * 3) * 0.04, z - 0.55 + (1 - glad(1.2, 1.8, t)) * 0.8); K.rotation.set(0, d * Math.PI * 2, 0); K.scale.setScalar(glad(1.2, 1.6, t) * (1 - glad(2.7, 3.1, t)) + 0.001); this.slot.visible = t > 2.3; this.slot.scale.setScalar(0.4 + 0.6 * glad(2.3, 2.6, t) + 0.25 * Math.sin(klem((t - 2.3) / 0.5) * Math.PI)); if (t > 2.35 && !this.vonk) { this.vonk = 1; this.w.fx.knal(x, PLEK.y + 1.3, z - 1, '#ffd27a', 16, 2.6); } if (t < 1) this.vonk = 0;
      this.rijd([[x - zij * 1.2, 1.9, z + 9], [x + zij * 0.3, 2.6, z - 2]], [[x - zij * 0.7, 1.8, z + 6.4], [x + zij * 0.25, 1.8, z - 2]], zacht(k), [50, 46]); };
  }
  // Je eigen deur rammelt, maar gaat niet open.
  b_opslot(s) {
    const { q, x, z, zij } = this.zetHuis(s.huis, 1); this.slot.visible = true; this.slot.position.set(x, PLEK.y + 1.25, z - 1.35);
    return (t, k) => { const r = (t > 0.8 && t < 1.7) || (t > 2.2 && t < 3); this.slot.rotation.z = r ? Math.sin(t * 40) * 0.1 : 0; this.slot.gl.material.opacity = 0.6 + 0.35 * Math.sin(t * 3); q.huis.deur.rotation.y = r ? -0.05 * Math.abs(Math.sin(t * 21)) : 0; if (r) this.w.schud = 0.025; this.rijd([[x - zij * 2, 1.7, z + 7], [x, 3, z - 2]], [[x - zij * 1, 1.6, z + 4.2], [x, 1.9, z - 2]], zacht(k), [50, 46]); };
  }
  // Over de brug weer naar huis, met de maan voor je.
  b_terug() {
    const w = this.w, q = this.mij, bz = beekZ(PAD_X), c = this.pad([PAD_X + 0.3, bz + 5], [PAD_X, bz], [PAD_X - 0.4, bz - 5]); this.geef(q); this.maan.set(-0.09, 0.27, -1).normalize();
    return (t, k) => { this.ga(q, c, (t + 0.3) / 4.8); this.lampbij(q, 7); const y = w.grond(PAD_X, bz); this.rijd([[PAD_X + 0.9, y + 1.7, bz + 8.6], [PAD_X - 0.3, y + 3.3, bz - 4]], [[PAD_X + 0.5, y + 1.8, bz + 6.6], [PAD_X - 0.5, y + 3.4, bz - 6]], k, [50]); };
  }
  // Je slaapt. De camera kijkt over de daken en je ziet je eigen raam langzaam uitgaan.
  b_maan(s) {
    const { q, x, z, zij } = this.zetHuis(s.huis || this.o.ik.id, 0.8), sp = s.geest && this.spook(this.o.ik); this.maan.set(zij * -0.1, 0.5, -1).normalize(); if (s.geest) q.huis.zetLicht(0.05, true);
    const pad = sp && new THREE.CatmullRomCurve3([V(x - 4, 3, z + 2), V(x - 1, 5.4, z), V(x + 1.6, 7.6, z - 1), V(x + 3, 10, z - 4)]);
    return (t, k) => { if (t > 1.3) q.huis.zetLicht(0.04); if (sp) { const p = pad.getPointAt(klem(k)); sp.g.position.copy(p); sp.g.rotation.y = 0.5 + Math.sin(t) * 0.3; sp.tik(t, 0); sp.zet(1, p.y, 1); } this.rijd([[x - zij * 1.8, 2.2, z + 10], [x, 3.4, z - 2]], [[x - zij * 1.2, 4.4, z + 11.4], [x, 7.2, z - 4]], zacht(k), [52]); };
  }
  // Door je eigen raam: buiten sluipt een wolf door het maanlicht. Boven zijn kop staan de namen waar hij op leek.
  b_raam(s) {
    const w = this.w, { x, z } = this.zetHuis(this.o.ik.id, 0.1), f = w.wolven[0], X = x - 5.6, c = this.pad([X - 5.5, z - 2], [X - 1.6, z + 0.8], [X + 2.6, z + 1.7], [X + 6.5, z + 1]); this.maan.set(-0.2, 0.36, -1).normalize(); this.kozijn ||= this.maakKozijn(); this.dorp.add(w.cam); w.cam.add(this.kozijn); for (const q of w.poppen.values()) q.huis.zetLicht(0.22, true); this.kozijn.visible = true; f.g.scale.setScalar(1.1);
    w.extra.color.set('#9db8ff'); w.extra.position.set(X + 1, PLEK.y + 5, z + 4); w.extra.intensity = 26; this.wijs = (s.wie || []).map((id, i) => ({ id, g: f.g, h: 2.6 + i * 0.62, t: 1.3 + i * 0.35 }));
    return (t, k) => { const u = klem(t < 1.5 ? (t / 1.5) * 0.55 : 0.55), p = c.getPointAt(u), d = c.getTangentAt(klem(u, 0.001, 0.999)), stil = glad(1.4, 1.8, t); f.g.visible = true; f.loop = t < 1.5 ? 1 : 0; f.g.position.set(p.x, w.grond(p.x, p.z), p.z); f.g.rotation.y = lerp(Math.atan2(d.x, d.z), 0.35, stil);
      this.rijd([[X + 1.2, 2.5, z + 10.6], [X + 0.1, 2.9, z - 4]], [[X + 0.9, 2.5, z + 9.8], [X + 0.1, 2.9, z - 4]], zacht(k), [50]); };
  }
  // Een donker raamkozijn vlak voor de camera, met een randje maanlicht.
  maakKozijn() {
    const g = new THREE.Group(), hout = new THREE.MeshBasicMaterial({ color: '#140f1c', fog: false }), rand = new THREE.MeshBasicMaterial({ color: '#4c5f8c', fog: false }), lat = (b, h, x, yy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), hout), r = new THREE.Mesh(new THREE.PlaneGeometry(b + 0.008, h + 0.008), rand); m.position.set(x, yy, -1); r.position.set(x, yy, -1.002); g.add(r, m); };
    lat(0.022, 1.2, 0, 0); lat(0.8, 0.022, 0, 0.13); for (const z of [-1, 1]) lat(0.12, 1.4, z * 0.262, 0); lat(0.8, 0.12, 0, 0.45); lat(0.8, 0.34, 0, -0.44); g.traverse((o) => (o.renderOrder = 5)); return g;
  }
  // De roedel rent de rots op en huilt naar een reusachtige maan.
  b_roedel(s) {
    const w = this.w, wl = w.wolven.slice(0, Math.min(s.n, 4)), rx = ROTS.x + 0.5, rz = ROTS.z + 2, ry = hoogte(rx, rz), E = [[0, 0, 1.2], [-1.6, 1.3, 0.95], [1.7, 1.4, 0.95], [0.2, 2.9, 0.85]]; this.maan.set(-0.075, 0.19, -1).normalize(); w.tijdNu = 'nacht'; w.lucht.meng('nacht', 'rood', 0.35);
    const P = wl.map((_, i) => this.pad([rx + 7 + i * 1.2, rz + 7 + i], [rx + 3 + E[i][0], rz + 3.4 + E[i][1]], [rx + E[i][0], rz + E[i][1]]));
    return (t, k) => { wl.forEach((f, i) => { const u = (t + 0.25 - i * 0.22) / 1.7, p = P[i].getPointAt(klem(u)), d = P[i].getTangentAt(klem(u, 0.001, 0.999)); f.g.visible = true; f.loop = u < 1 ? 2 : 0; f.g.scale.setScalar(E[i][2]); f.g.position.set(p.x, w.grond(p.x, p.z), p.z); f.g.rotation.y = lerp(Math.atan2(d.x, d.z), -1.1 + i * 0.25, glad(0.85, 1.15, u)); f.zetHuil(t > 2 + i * 0.25 ? 1 : 0); }); this.rijd([[rx + 1.6, ry + 0.8, rz + 19], [rx + 0.1, ry + 2.1, rz]], [[rx + 0.9, ry + 0.4, rz + 16.5], [rx - 0.1, ry + 2.2, rz]], zacht(k), [40, 36]); };
  }
  // De wolven staan voor een deur die niet opengaat: op slot, of er brandt een lantaarn.
  b_afgeweerd(s) {
    const { x, z, zij } = this.zetHuis(s.huis, s.hoe === 'licht' ? 1 : 0.25), w = this.w, wl = w.wolven.slice(0, Math.min(s.n, 3)), f0 = (f) => f.g.scale.setScalar(0.85), L = s.hoe === 'licht', lamp = this.lampen[0]; if (L) { this.dorp.add(lamp); lamp.position.set(x + zij * 1.05, PLEK.y + 2.6, z - 0.9); w.extra.color.set('#ffc46a'); w.extra.position.set(x + zij * 0.8, PLEK.y + 2.2, z + 0.4); w.extra.intensity = 4; } else { this.slot.visible = true; this.slot.position.set(x, PLEK.y + 1.25, z - 1.35); }
    const P = wl.map((_, i) => { const d = wl.length === 1 ? -zij * 1.3 : (i - (wl.length - 1) / 2) * (wl.length > 2 ? 1.7 : 2.8); f0(wl[i]); return this.pad([x + d * 1.4 - zij * 2, z + 6.5 + i * 0.6], [x + d, z + (L ? 2.6 : 1.9)]); });
    return (t, k) => { wl.forEach((f, i) => { const u = (t - i * 0.2) / 1.7, terug = L ? glad(2, 2.9, t) : 0, p = P[i].getPointAt(klem(u) * (1 - terug * 0.35)), d = P[i].getTangentAt(0.9); f.g.visible = true; f.loop = u < 1 || (terug > 0 && terug < 1) ? 1 : 0; f.g.position.set(p.x, w.grond(p.x, p.z), p.z); f.g.rotation.y = Math.atan2(d.x, d.z); }); if (!L) { const r = t > 1.8 && t < 3; this.slot.rotation.z = r ? Math.sin(t * 36) * 0.1 : 0; if (r) w.schud = 0.03; } else w.extra.intensity = 3.5 + 3.5 * glad(1.6, 2.3, t); this.rijd([[x - zij * 1.2, 3, z + 11.4], [x, 2.6, z - 2]], [[x - zij * 0.4, 3, z + 9.6], [x, 1.8, z - 2]], zacht(k), [50]); };
  }
  // Een geest komt los van zijn grafsteen.
  b_graf() {
    const w = this.w, h = w.hof, sp = this.spook(this.o.ik), G = V(h.plek[14][0], 0, h.plek[14][1] + 0.6); h.groep.updateMatrixWorld(true); const p = h.groep.localToWorld(G.clone()), a = h.groep.rotation.y; this.graf = this.steen(); this.graf.position.copy(G); h.groep.add(this.graf); const D = V(Math.sin(a), 0, Math.cos(a)), Z = V(D.z, 0, -D.x); this.maan.copy(D).multiplyScalar(-1).addScaledVector(Z, -0.16).setY(0.3).normalize(); w.extra.color.set('#8fb6ff');
    return (t, k) => { const o = glad(0.3, 1.9, t), y = p.y + lerp(-1.1, 0.9, o) + Math.sin(t * 2) * 0.08 + glad(2.6, 4, t) * 1.2; sp.g.position.set(p.x + D.x * 0.5, y, p.z + D.z * 0.5); sp.g.rotation.y = a + Math.sin(t * 1.3) * 0.2; sp.tik(t, 0); sp.zet(o, Math.max(p.y, y), 1); w.extra.position.set(p.x + D.x * 1.5, p.y + 1.6, p.z + D.z * 1.5); w.extra.intensity = o * 4; const A = (d, z, h2) => [p.x + D.x * d + Z.x * z, p.y + h2, p.z + D.z * d + Z.z * z]; this.rijd([A(5.6, 1.1, 1.3), A(-2, -0.1, 1.9)], [A(4.9, 0.5, 1.5), A(-2, 0, 2.2)], zacht(k), [58]); };
  }
  steen() { const g = this.o.ik, b = new Bouwer(maakRng(9)), s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.95); s.quadraticCurveTo(0.5, 1.5, 0, 1.5); s.quadraticCurveTo(-0.5, 1.5, -0.5, 0.95); b.voeg(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), '#9a9aa8', { r: [-0.07, 0, 0.05], v: 0.06 }); b.doos(0.5, 0.1, 0.06, g.kleur, { p: [0, 1.0, 0.24], g: 0.3 }); b.doos(0.1, 0.42, 0.06, g.kleur, { p: [0, 0.95, 0.24], g: 0.3 }); return b.mesh(); }
  // De geest zweeft over de daken naar een huis.
  b_zweef(s) {
    const { x, z, zij } = this.zetHuis(s.huis || [...this.w.poppen.keys()][0], s.huis ? 0.9 : 0.3), w = this.w, sp = this.spook(this.o.ik), weg = !s.huis, y = PLEK.y, c = new THREE.CatmullRomCurve3(weg ? [V(x - 2.6, 1.8, z + 3), V(x - 1, 2.2, z + 3), V(x + 0.6, 2.4, z + 2.4), V(x + 1.7, 3.2, z + 1)] : [V(x + zij * 4.4, y + 5.6, z + 4.5), V(x + zij * 1.8, y + 4.2, z + 3.6), V(x + zij * 0.4, y + 1.5, z + 1.8), V(x, y + 0.5, z - 2.8)]); w.extra.color.set('#8fb6ff');
    return (t, k) => { const u = klem((t + 0.1) / (weg ? 5 : 3.4)), p = c.getPointAt(u), d = c.getTangentAt(klem(u, 0.01, 0.99)); sp.g.visible = u < 1; sp.g.position.set(p.x, p.y + Math.sin(t * 2.4) * 0.12, p.z); sp.g.rotation.set(0.2, Math.atan2(d.x, d.z), Math.sin(t * 1.7) * 0.1); sp.tik(t, 0); sp.zet(1 - glad(0.86, 1, u), p.y, 1); w.extra.position.set(p.x, p.y + 1, p.z + 0.6); w.extra.intensity = 9 * (1 - glad(0.86, 1, u)); w.fx.licht({ x: p.x + (Math.random() - 0.5) * 0.6, y: p.y + 0.3 + Math.random(), z: p.z, vy: 0.1, wieg: 0.4, kleur: '#a9c8ff', maat: 0.22, maat2: 0.03, leven: 1.6, helder: 1.1 }); this.rijd([[x - zij * 1.8, 2.6, z + 9.8], [x, 4.2, z - 2]], [[x - zij * 0.9, 2.1, z + 7.6], [x, 2.7, z - 2]], zacht(k), [52, 48]); };
  }
  // Door de sterrenkijker: ver weg in het dorp loopt degene die je volgt een huis in, of het blijft er donker.
  b_kijker(s) {
    if (!s.wie || s.deed === 'toren') return this.b_sterren(s);
    if (s.deed === 'huis') { const f = this.b_aankomst({ huis: s.huis, wie: [s.wie], donker: false }), q = this.pop(s.wie), { x, z, zij } = this.zetHuis(s.huis, 1); this.wijs = [{ id: s.wie, g: q.pop.g, h: 2.5, t: 0.7 }]; return (t, k) => { f(t, k); this.rijd([[x - zij * 1.1, 2.4, z + 9.6], [x + zij * 0.2, 0.2, z - 2]], [[x - zij * 0.7, 2.1, z + 7.4], [x + zij * 0.1, 0.5, z - 2]], zacht(k), [50, 48]); this.wijs[0].t = t < 2.7 ? 0.7 : 99; this.tril(t); }; }
    // Thuis: het raam gaat uit. Wie verstopt zit, dooft het licht meteen en gluurt nog even om de deur.
    const { q: h, x, z, zij } = this.zetHuis(s.huis, 0.85), q = this.pop(s.wie), W = s.deed === 'wakker', c = this.pad([x, z - 2.6], [x, z - 0.4]); this.wijs = [{ id: s.wie, g: q.pop.g, h: 2.5, t: 0.9 }];
    return (t, k) => { this.wijs[0].t = t < 2.3 ? 0.5 : 99; const uit = W ? 1.5 : 2.1, u = klem(t / 0.8) * (1 - glad(uit - 0.5, uit + 0.2, t)); this.deur(h, x, z, t < uit, 1); this.ga(q, c, u); q.loop = 0; q.pop.g.rotation.y = W ? Math.sin(t * 4) * 0.7 : 0; q.pop.g.visible = u > 0.05; if (t > uit + 0.3) h.huis.zetLicht(W ? 0.03 : 0.3); this.rijd([[x - zij * 1.2, 2.4, z + 9], [x + zij * 0.2, 0.3, z - 2]], [[x - zij * 0.8, 2.2, z + 6.8], [x + zij * 0.1, 0.7, z - 2]], zacht(k), [50, 46]); this.tril(t); };
  }
  // Een kijker in de hand staat nooit helemaal stil.
  tril(t) { const c = this.w.camNu; c.l.x += Math.sin(t * 1.9) * 0.1; c.l.y += Math.sin(t * 2.7 + 1) * 0.07; }
  // De sterren vormen een oog en daarin verschijnt degene die je opzocht.
  b_sterren(s) {
    const w = this.w, B = w.beeld, p = this.o.speler(s.wie), sp = p && this.spook(p); B.g.visible = true; B.g.position.set(0, 52, -120); B.g.scale.setScalar(5); this.maan.set(0.6, 0.3, -1).normalize(); if (sp) this.wijs = [{ id: p.id, g: sp.g, h: 6.4, t: 1.7 }];
    return (t, k) => { B.zet(klem(t / 1.8) * 1.05); if (sp) { sp.g.position.set(0, 13, -21 + Math.sin(t) * 0.1); sp.g.rotation.y = Math.sin(t * 0.8) * 0.3; sp.tik(t, 0); sp.zet(glad(1.2, 2.2, t), 12.6, 2.2); sp.g.scale.setScalar(2.7); } this.rijd([[0, 3.2, 14], [0, 9, -20]], [[0, 3.4, 10], [0, 14.6, -20]], glad(0, 0.55, k), [56, 52]); };
  }

  // ---------- binnen ----------
  // Je kijkt een kamer in vanuit de deur. Wie er is, staat er echt, met naam.
  b_kijk(s) {
    const T = s.huis === 'toren', h = this.pop(s.huis), rood = s.wolven ? 1 : 0; this.naarBinnen({ kleur: T ? '#4a5fae' : h?.kleur, vuur: s.donker ? 0.06 : 1, lamp: s.geest ? 0.7 : s.wolven ? 0.55 : s.licht ? 1.5 : 0.8, toren: T, rood: rood * 0.6 });
    const L = s.bij.filter((id) => id !== this.o.ik.id || s.wolven).map((id) => this.pop(id)).filter(Boolean), n = L.length, w = this.w, rij = n > 3 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n], vol = n > 3;
    L.forEach((q, i) => { const r = i < rij[0] ? 0 : 1, m = rij[r], j = r ? i - rij[0] : i, g = q.pop.g, st = m > 3 ? 0.95 : m > 2 ? 1.12 : 1.3; this.k.s.add(g); g.visible = true; g.position.set((j - (m - 1) / 2) * st - (s.geest && n > 2 ? 0.4 : 0.1), 0, vol ? (r ? 0.8 : -1.5) : -0.5 - Math.abs(j - (m - 1) / 2) * 0.5); g.rotation.y = -g.position.x * 0.12; q.loop = 0; });
    this.wijs = L.map((q, i) => ({ id: q.id, h: vol && i >= rij[0] ? 0.62 : 2.35, t: 0.9 + i * (1.1 / Math.max(3, n)) }));
    const W = (s.wolven ? w.wolven.slice(0, s.wolven) : []).map((f, i, l) => { this.k.s.add(f.g); f.g.visible = true; f.g.scale.setScalar(0.62); return { f, x: l.length === 1 ? -1.05 : [-1.2, 1.15, 0.05][i], z: [2.9, 2.6, 4.3][i] }; });
    const sp = s.geest && this.spook(this.o.ik), ik = !s.geest && !s.wolven && this.mij; if (ik) { this.k.s.add(ik.pop.g); this.geef(ik); if (s.licht) this.lampen[0].scale.setScalar(1.35); else this.lampen[0].scale.setScalar(1); } const c = this.pad([1.2, 7], [0.95, 3.6]);
    return (t, k) => {
      if (ik) { this.ga(ik, c, t / 1.3); ik.pop.g.rotation.y = Math.PI + 0.25; const p = ik.pop.g.position; this.k.voor.position.set(p.x - 0.5, 1.5, p.z - 1); }
      if (sp) { sp.g.position.set(lerp(2.4, 1.05, glad(0, 1.4, t)), 0.05 + Math.sin(t * 2) * 0.1, 3.2); sp.g.rotation.y = Math.PI + 0.35; sp.tik(t, 0); sp.zet(0.85, 0.3, 1); this.k.voor.position.set(-0.6, 2, 3); }
      W.forEach(({ f, x, z }, i) => { const u = klem((t - i * 0.15) / 1.4); f.loop = u < 1 ? 1 : 0; f.g.position.set(x, 0, lerp(z + 3, z, zacht(u))); f.g.rotation.y = Math.PI + x * 0.45; });
      for (const q of L) { if (s.wolven && !q.bang && t > 1.1) { q.pop.doe('schrik', w.t); q.bang = 1; } if (t < 1) q.bang = 0; if (!s.wolven && !s.schrik) { if (t > 1.5 && !q.groet) { q.groet = 1; if (!s.geest && s.huis === q.id) q.pop.doe('zwaai', w.t); } if (t < 1) q.groet = 0; } q.pop.blik = Math.sin(w.t * 0.7 + q.plek) * 0.25; }
      // De wolven vallen binnen terwijl jij er bent: het licht gaat uit en je ziet alleen ogen.
      if (s.schrik && t > 2.3) { this.k.dim(0.18); this.k.lamp(0.3); w.schud = t < 3 ? 0.07 : 0; this.lampen[0].visible = false; for (const q of L) if (!q.bang) { q.bang = 1; q.pop.doe('schrik', w.t); } this.ogen(t); } else { this.lampen[0].visible = true; this.ogen(0); }
      const h2 = vol ? 0.9 : 0, v2 = vol ? 0.6 : 0; this.rijd([[-0.35, 2.5 + h2, 8.2 + v2], [0, 1.75 - v2 * 0.4, -1]], [[-0.15, 2.45 + h2, 6.9 + v2], [0, 1.6 - v2 * 0.4, -1]], zacht(k), [51]);
    };
  }
  ogen(t) { this.oogjes ||= [-1.5, -1.2, 0.3, 0.6].map((x, i) => { const s = gloedSprite('#ffb02e', 0.34, 1.8); s.position.set(x, i < 2 ? 2.75 : 2.45, -1.2); this.k.s.add(s); return s; }); this.oogjes.forEach((s, i) => { s.visible = t > 2.45 + (i > 1) * 0.3; }); }
  // Je ligt in bed. De deken gaat rustig op en neer en het haardvuur dooft.
  b_bed(s) { return this.slaap(s, 1); }
  b_droom(s) { return this.slaap(s, 0); }
  slaap(s, vuur) {
    const q = this.mij, h = this.pop(s.met) || q, b = this.k.bed; this.naarBinnen({ kleur: (this.pop(s.huis) || q).kleur, vuur: vuur ? 0.8 : 0.18, lamp: 0 }); const g = q.pop.g; this.k.s.add(g); g.visible = true; q.loop = 0; if (h !== q) { this.k.s.add(h.pop.g); h.pop.g.visible = true; }
    const lig = (p, dx) => { p.g.scale.setScalar(0.92); p.g.rotation.set(-Math.PI / 2 + 0.16, 0, 0); p.g.position.set(b.x + dx, 0.88, b.z + 1.32); p.blik = 0; p.slaapt = true; };
    const w = this.w; return (t, k) => { lig(q.pop, h !== q ? 0.3 : 0); if (h !== q) lig(h.pop, -0.34); if (vuur && t > 1.6) this.k.dim(0.2); if (s.onrust && t > 1.4) { this.k.dim(0.05); this.ogen(0); if (t < 2.6) w.schud = 0.035; } else this.ogen(0); w.fx; this.zzz(t); if (vuur) this.rijd([[-1.5, 2.7, 4.8], [1.15, 1.0, -2]], [[-0.7, 2.5, 3.0], [1.75, 0.85, -2]], zacht(k), [54, 52]); else this.rijd([[0.3, 2.9, 0.9], [2.2, 0.75, -2.7]], [[-0.1, 3.1, 1.9], [1.9, 1.1, -2.8]], zacht(k), [56]); };
  }
  zzz(t) {
    this.zs ||= [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '700 52px Lees, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#e6edff'; x.fillText('z', 32, 46); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); this.k.s.add(s); return s; });
    const b = this.k.bed; this.zs.forEach((s, i) => { const u = (t * 0.33 + i / 3) % 1; s.visible = t >= 0; s.position.set(b.x - 0.2 - u * 0.5 + Math.sin(u * 7) * 0.12, 1.45 + u * 1.5, b.z + 0.2); s.scale.setScalar(0.16 + u * 0.26); s.material.opacity = Math.sin(u * Math.PI) * 0.85; });
  }
  // Je blaast de kaars uit en duikt weg achter het bed. Later zie je van daaruit wie er binnenkomt.
  b_verstop(s) {
    const q = this.mij, lief = this.pop(s.met); this.naarBinnen({ kleur: (this.pop(s.huis) || q).kleur, vuur: 0.9, lamp: 0 }); this.k.s.add(q.pop.g); if (s.loer) q.pop.lijf.add(this.boog); if (lief) this.k.s.add(lief.pop.g); const c2 = this.pad([-0.4, -2], [0.6, -0.9], [1.5, -0.1], [2.3, 0.5]), c = this.pad([-1.2, -1.9], [-0.2, -0.2], [0.7, 0.55], [1.35, 0.6]);
    return (t, k) => { this.ga(q, c, (t - 0.5) / 1.6); this.k.lamp(0.45); this.k.dim(t > 0.6 ? 0.4 : 0.9); if (t > 2.1) { const d = glad(2.1, 2.5, t); q.pop.g.position.y = -0.55 * d + Math.max(0, Math.sin((t - 2.6) * 2.4)) * 0.25 * d; q.pop.g.rotation.y = -0.4; } if (lief) { this.ga(lief, c2, (t - 0.7) / 1.6); if (t > 2.3) { lief.pop.g.position.y = -0.55 * glad(2.3, 2.7, t); lief.pop.g.rotation.y = -0.3; } } this.rijd([[-1.2, 2.5, 7.2], [0, 1.6, -1]], [[-0.6, 2.1, 5.4], [0.5, 1.4, -1]], zacht(k), [50]); };
  }
  b_gluur(s) {
    const q = this.mij, L = s.bij.map((id) => this.pop(id)).filter(Boolean), n = L.length; this.naarBinnen({ kleur: (this.pop(s.huis) || q).kleur, vuur: 0.12, lamp: 0 }); this.k.s.add(q.pop.g); if (s.loer) q.pop.lijf.add(this.boog); q.pop.g.visible = true; L.forEach((p, i) => { this.k.s.add(p.pop.g); if (i < 3) this.geef(p, i); }); this.wijs = L.map((p, i) => ({ id: p.id, h: 2.35, t: 1 + i * 0.3 }));
    const doel = (i) => [(i - (n - 1) / 2) * (n > 3 ? 0.95 : 1.25) - 0.35, -0.6 - (i % 2) * 0.9], P = L.map((_, i) => this.pad([-3.2 - i * 0.3, 1.6], [-1.8, 0.6], doel(i)));
    return (t, k) => { L.forEach((p, i) => { const u = (t - i * 0.25) / 1.5; this.ga(p, P[i], u); if (u > 1) p.pop.g.rotation.y = 0.1 + Math.sin(t * 1.1 + i * 2) * 0.55; }); if (n) { this.k.lamp(0.8); this.k.voor.position.set(-0.3, 1.5, 0.9); } q.pop.g.position.set(1.0, -0.62 + Math.max(0, Math.sin(t * 1.7)) * 0.16, 3.5); q.pop.g.rotation.y = Math.PI + 0.3; q.loop = 0; this.rijd([[0.35, 1.75, 7.4], [-0.1, 1.6, -1]], [[0.2, 1.85, 6.7], [-0.1, 1.55, -1]], zacht(k), [51]); };
  }
  b_sterrenkamer(s) {
    const q = this.mij; this.naarBinnen({ kleur: '#4a5fae', vuur: 0.55, lamp: 0.25, toren: true }); this.k.s.add(q.pop.g); const c = this.pad([-1.4, 5.5], [-0.7, 1.4], [0.15, -0.55]);
    return (t, k) => { this.ga(q, c, (t + 0.2) / 2.1); if (t > 1.9) { q.pop.g.rotation.y = 2.8; q.pop.knik = 0.1; } this.rijd([[-0.8, 2.4, 6.6], [0, 1.8, -2]], [[-0.7, 1.9, 4.6], [0.4, 1.9, -2.4]], zacht(k), [52, 48]); };
  }
}
