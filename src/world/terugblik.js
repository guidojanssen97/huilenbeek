// De terugblik na afloop: alle nachten nog eens, van bovenaf, als een levende plattegrond.
// Nu het spel voorbij is, mag iedereen alles zien: wie waar liep en wie de wolven waren.
import * as THREE from 'three';
import { TOREN, HOF, PAD_X, hoogte } from './land.js';
import { lerp, gloedSprite } from './util.js';
import { verhaal, bezig, liep, groepjes, opsomming } from '../verhaal.js';

export const KAART = { p: [1, 62, 43], l: [1, 0, -2.6], f: 32 };
const GROOT = 1.65, WOLF = 1.85, STAP = 1.05, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOREN_PLEK = [27.6, -14.6], TOREN_PAD = [TOREN_PLEK, [22.6, -11.4], [17.4, -9], [10.2, -5.6]];

// ---------- sporen op de grond ----------
function tekening(poot) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff';
  const D = poot ? [[32, 42, 13, 11, 0], [12, 29, 6, 9, -0.4], [25, 15, 6, 10, -0.12], [40, 15, 6, 10, 0.12], [52, 29, 6, 9, 0.4]] : [[32, 24, 11, 16, 0], [32, 50, 9, 9, 0]];
  for (const [a, b, p, q, r] of D) { x.beginPath(); x.ellipse(a, b, p, q, r, 0, 7); x.fill(); }
  return new THREE.CanvasTexture(c);
}
// Een voorraad afdrukken die een voor een verschijnen en liggen blijven tot de nacht voorbij is.
class Sporen {
  constructor(poot, n, maat) {
    const g = new THREE.PlaneGeometry(maat, maat).rotateX(-Math.PI / 2);
    this.m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: tekening(poot), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }), n);
    this.m.frustumCulled = false; this.m.renderOrder = 2; this.n = n; this.o = new THREE.Object3D(); this.k = new THREE.Color(); this.m.setColorAt(0, this.k); this.wis();
  }
  zet(x, y, z, draai, kleur) { if (this.i >= this.n) return; const o = this.o; o.position.set(x, y, z); o.rotation.y = draai; o.updateMatrix(); this.m.setMatrixAt(this.i, o.matrix); this.m.setColorAt(this.i++, this.k.set(kleur)); this.m.count = this.i; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  wis() { this.i = this.m.count = 0; }
  weg() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.map.dispose(); this.m.material.dispose(); this.m.dispose(); }
}

const lengte = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

export const terugblik = {
  // ---------- wegen ----------
  naarPlein(plek) { return plek === 'toren' ? TOREN_PAD : this.w.pad(this.q(plek).huis); },
  // Van de ene deur naar de andere, over het plein en met een boog om het vuur.
  route(van, naar) {
    if (van === naar) return [this.naarPlein(van)[0]];
    const A = this.naarPlein(van), B = this.naarPlein(naar).slice().reverse(), a = A[A.length - 1], b = B[0], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 2) return [...A, ...B.slice(1)];
    let x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, r = Math.hypot(x, z); if (r < 0.5) { x = -(b[1] - a[1]); z = b[0] - a[0]; r = Math.hypot(x, z); }
    const k = Math.max(r, 5.4) / r; return [...A, [x * k, z * k], ...B];
  },
  // Een eigen plekje bij de deur van een ander, zodat gasten naast elkaar staan.
  gastplek(plek, i, ver = 0) {
    const zij = (Math.floor(i / 2) + 1) * (i % 2 ? -1 : 1) * 1.75; if (plek === 'toren') return [TOREN_PLEK[0] + (i ? zij * 0.8 : 0), TOREN_PLEK[1] + (i ? 0.8 : 0) + ver];
    const h = this.q(plek).huis, r = h.groep.rotation.y, d = 1 + ver + Math.floor(i / 2) * 0.5; return [h.voor.x + Math.cos(r) * zij + Math.sin(r) * d, h.voor.z - Math.sin(r) * zij + Math.cos(r) * d];
  },
  // Loop in een vaste tijd en laat afdrukken achter, zodat je na afloop de hele nacht kunt lezen.
  spoor(f, punten, duur, { poot, kleur, gang = 1 } = {}) {
    if (punten.length < 2 || lengte(punten) < 0.3) return Promise.resolve();
    const S = this.blik.sporen[poot ? 1 : 0], W = this.w, g = f.pop ? f.pop.g : f.g; let vx = punten[0][0], vz = punten[0][1], kant = 1;
    return W.loop(f, punten, lengte(punten) / duur, gang, (k, p) => { const dx = p.x - vx, dz = p.z - vz, d = Math.hypot(dx, dz); if (!kleur || d < (poot ? 1.75 : STAP)) return; kant = -kant; const a = Math.atan2(dx, dz), b = poot ? 0.3 : 0.2; S.zet(p.x + Math.cos(a) * b * kant, W.grond(p.x, p.z) + 0.1, p.z - Math.sin(a) * b * kant, a + Math.PI, kleur); vx = p.x; vz = p.z; });
  },

  // ---------- begin en einde ----------
  async blikStart(van = 0) {
    const s = this.scene(), W = this.w, R = this.st.terugblik || []; this.blikNr = van;
    if (!this.blik) {
      const sporen = [new Sporen(false, 1400, 0.8), new Sporen(true, 500, 1.05)]; sporen.forEach((q) => W.scene.add(q.m));
      // Een rode gloed onder elke wolf, zodat je de roedel van bovenaf meteen ziet.
      const gloed = W.wolven.map((w) => { const g = gloedSprite('#ff4a2a', 6, 0.95); g.position.y = 0.8; w.g.add(g); return g; });
      this.blik = { sporen, gloed, labels: new Map(), richt: new Set() };
    }
    for (let i = van; i < R.length && s.nu(); i++) { this.blikNr = i; await this.blikNacht(s, R[i], R.slice(0, i), i === R.length - 1); }
    this.ui.blikKlaar();
  },
  blikLabels() { return this.blik ? [...this.blik.labels.values()] : []; },
  // Alles opruimen en het dorp teruggeven zoals het na het potje was.
  blikWeg() {
    if (!this.blik) return; this.blik.sporen.forEach((q) => q.weg()); this.blik.gloed.forEach((g) => { g.removeFromParent(); g.material.dispose(); }); this.blik = null; const W = this.w; this.schoon(); W.terugZetten(); W.scherpte = 1; W.linde.visible = W.vogels.g.visible = true;
    W.zweefId = (W.zweefId || 0) + 1; this.st.spelers.forEach((p) => !p.leeft && this.st.fase.naam === 'einde' && W.zetWeg(p.id, true));
  },

  // ---------- één nacht ----------
  async blikNacht(s, r, eerder, laatste) {
    const W = this.w, B = this.blik, sp = this.st.spelers, naam = (id) => this.naam(id), ids = Object.keys(r.wie).filter((id) => this.q(id)), T = verhaal(r, sp), wolf = (id) => sp.find((p) => p.id === id)?.rol === 'wolf', beat = (k) => T.find((x) => x.k === k);
    // Een spreker, een zin: de namen om wie het gaat zijn groot, de rest treedt terug.
    const richt = (...l) => (B.richt = new Set(l.filter(Boolean))), lees = (t) => Math.max(2.8, 1.2 + t.length * 0.055);
    const doet = async (b, extra = 0) => { if (b) { if (b.van || b.wie) richt(b.van, ...[b.wie].flat(), b.k); this.ui.onder(b.tekst); await s.wacht(lees(b.tekst) + extra); } };
    const label = (id, o) => { const p = sp.find((q) => q.id === id); B.labels.set(id, { id, naam: p.naam, kleur: p.kleur, tekst: '', soort: wolf(id) ? 'wolf' : '', ...B.labels.get(id), ...o }); };
    const bij = (f, h = 3.5) => () => { const g = (f.pop ? f.pop.g : f.g).position; return V(g.x, g.y + h, g.z); }, dak = (id) => () => { const g = this.q(id).huis.groep.position; return V(g.x, g.y + this.q(id).huis.hoog * 0.62, g.z + 1.4); };
    const gast = {}, plaats = (plek, ver) => this.gastplek(plek, (gast[plek] = (gast[plek] ?? -1) + 1), ver);

    // Alles op zijn beginplek: iedereen die nog leeft, staat voor de deur.
    await s.knip(KAART, () => {
      this.schoon(); W.terugZetten(); B.labels.clear(); richt(); B.sporen.forEach((q) => q.wis()); W.scherpte = 0.22; W.drift = 0.12; W.linde.visible = W.vogels.g.visible = false; W.naarTijd('kaart', 0.02); W.zetLampen(0.8); W.vuurdoel = 0.55; this.ramen(0.9); W.zetKetting(null);
      const weg = sp.filter((p) => !r.wie[p.id]); weg.forEach((p) => W.zetWeg(p.id, true)); const n = {};
      for (const id of ids) { const q = this.q(id), h = r.wie[id].huis, i = (n[h] = (n[h] ?? -1) + 1), [x, z] = this.naarPlein(h)[0]; q.pop.g.visible = true; q.pop.g.scale.setScalar(GROOT); q.loop = 0; W.zetPop(q, x + (i ? 1.7 : 0), z + (i ? 0.4 : 0), 0.1); label(id, { pos: bij(q) }); }
      this.ui.blikNacht(r.ronde, this.blikNr); this.ui.onder('');
    });
    this.g.muziek('nacht'); await s.wacht(2.4); if (r.lief) richt(...r.lief);
    if (r.lief) for (const id of r.lief) { const g = this.q(id)?.pop.g.position; if (g) for (let i = 0; i < 9; i++) W.fx.licht({ x: g.x + (Math.random() - 0.5) * 1.6, y: g.y + 3, z: g.z, vy: 1.1, wieg: 0.8, kleur: '#ff8ab4', maat: 1, maat2: 0.6, vorm: 3, leven: 1.8, helder: 1.1 }); }
    await doet(beat('lied'));

    // Eerst wie thuisblijft: die gaat naar binnen en krijgt zijn naam op het dak.
    const thuis = {}, blijft = ids.filter((id) => !r.jagers.includes(id) && !r.mee.includes(id) && !liep(r.wie[id]));
    if (blijft.length) {
      richt(...blijft); this.ui.onder(blijft.length <= 4 ? `${opsomming(blijft.map(naam))} ${blijft.length === 1 ? 'bleef' : 'bleven'} thuis.` : `${blijft.length} mensen bleven thuis.`);
      for (const id of blijft) { const q = this.q(id), h = this.q(r.wie[id].huis).huis, v = q.pop.g.position; thuis[id] = r.wie[id].huis; label(id, { tekst: bezig(r, id, naam) }); h.zetDeur(true); W.loop(q, [[v.x, v.z], [h.binnen.x, h.binnen.z]], 2.6).then(() => { if (!s.nu()) return; q.pop.g.visible = false; h.zetDeur(false); label(id, { pos: dak(thuis[id]), binnen: true }); }); }
      await s.wacht(4);
    }
    // Een dichte deur of een wakende lantaarn blijft de hele nacht op de kaart staan.
    const merk = (k) => { if (B.labels.has(k)) return; const h = this.q(r[k]).huis.voor; B.labels.set(k, { id: k, merk: k === 'slot' ? 'op slot' : 'lantaarn', soort: k, pos: () => V(h.x, 1.2, h.z + 1.4) }); B.richt.add(k); if (k === 'licht') { this.g.speel('lantaarn'); this.gloed(s, h.x, h.z); } };
    // Daarna groepje voor groepje op pad, met een licht dat meeloopt.
    const G = groepjes(r, naam), vlot = G.length > 6 ? 0.82 : 1; if (!G.length && !blijft.length) await doet(beat('pad'));
    for (const { doel, gave, wie, tekst } of G) {
      richt(...wie, doel, r.slot === doel && 'slot'); this.ui.onder(tekst); this.g.speel('stappen'); const kop = this.q(wie[0]).pop.g.position; W.extra.color.set('#ffdca8'); W.extra.intensity = 0;
      const gaat = wie.map(async (id) => {
        const q = this.q(id), w = r.wie[id], eind = plaats(doel), heen = [[q.pop.g.position.x, q.pop.g.position.z], ...this.route(w.huis, doel).slice(1, -1), eind], duur = Math.max(3.2, Math.min(6.5, lengte(heen) / 6)) * vlot; label(id, { tekst: doel === 'toren' ? 'naar de toren' : `naar ${naam(doel)}` });
        await this.spoor(q, heen, duur, { kleur: q.kleur }); if (!s.nu()) return; label(id, { tekst: bezig(r, id, naam) }); if (gave) merk(gave);
        q.staat = doel; if (doel !== 'toren') { const g = this.q(doel).huis.groep.position; W.draai(q, Math.atan2(g.x - eind[0], g.z - eind[1])); }
        // Wie een deur afsluit of voor een dichte deur staat, gaat weer naar huis.
        if (w.stuk === 'dicht' || w.wat === 'slot') { if (w.wat === 'slot') { this.g.speel('goed'); W.fx.knal(eind[0], 2.4, eind[1], '#dfe8ff', 18, 3); } await W.wacht(1.5); if (!s.nu()) return; await this.spoor(q, heen.slice().reverse(), duur * 0.8); if (!s.nu()) return; q.staat = null; W.draai(q, 0.1); }
      });
      let loopt = true; s.tween(20, (k) => { if (loopt && this.blik) { W.extra.position.set(kop.x + 1, kop.y + 5, kop.z + 3); W.extra.intensity = 22 * Math.min(1, k * 30); } }, (x) => x);
      await s.klaar(Promise.race([Promise.all([...gaat, W.wacht(lees(tekst))]), W.wacht(18)])); loopt = false; await s.wacht(1.1);
    }
    W.extra.intensity = 0;
    // Geesten zweven van het kerkhof naar het huis waar ze gingen kijken.
    const hy = hoogte(HOF.x, HOF.z), spoken = Object.entries(r.geesten).filter(([id, h]) => this.q(id) && this.q(h)); spoken.forEach(([id, h], i) => { const q = this.q(id), D = this.q(h), e = D.huis.voor; if (q.geest) q.geest.userData.op = true; W.zweef(q.kleur, q.plek, [[HOF.x + (i % 4) * 1.4, hy + 1, HOF.z], [HOF.x + 7, hy + 5 + i % 3, HOF.z + 3], [lerp(HOF.x, e.x, 0.6), 8, lerp(HOF.z, e.z, 0.6) + 3], [e.x + 1.4, D.huis.groep.position.y + 4.4, e.z + 1.6]], 7, { groot: 1.5, fase: i }); const g = W.geesten[W.geesten.length - 1]; label(id, { tekst: `geest, naar ${naam(h)}`, soort: 'geest', pos: () => (W.geesten.includes(g) ? V(g.position.x, g.position.y + 2.8, g.position.z) : null) }); });
    if (spoken.length) { richt(...spoken.map(([id]) => id)); this.ui.onder(spoken.length === 1 ? `${naam(spoken[0][0])} ging als geest kijken bij ${naam(spoken[0][1])}.` : `${opsomming(spoken.map(([id]) => naam(id)))} gingen als geest kijken.`); this.g.speel('spook'); await s.wacht(7); }

    // De gaven.
    const slot = beat('slot'), licht = beat('licht'), ster = beat('ster');
    if (slot && !B.labels.has('slot')) { merk('slot'); await doet(slot); }
    if (licht) { const h = this.q(r.licht).huis.voor, al = B.labels.has('licht'); merk('licht'); W.extra.color.set('#ffb25a'); W.extra.position.set(h.x, 4.4, h.z + 1); s.tween(0.8, (k) => (W.extra.intensity = 30 * k)); if (!al) await doet(licht); }
    if (ster) { const p = B.labels.get(ster.wie)?.pos?.(), t = V(TOREN.x, hoogte(TOREN.x, TOREN.z) + 13, TOREN.z); W.toren.zetOpen(1); this.g.speel('sterren'); if (p) for (let i = 0; i < 46; i++) W.wacht(i * 0.025).then(() => { if (!s.nu()) return; const k = i / 45; W.fx.licht({ x: lerp(t.x, p.x, k), y: lerp(t.y, p.y - 1.5, k) + Math.sin(k * Math.PI) * 5, z: lerp(t.z, p.z, k), kleur: i % 3 ? '#a9c8ff' : '#fff0c8', maat: 0.9, maat2: 0.3, leven: 2.4 - k, helder: 1.8 }); }); }
    await doet(ster);

    // De jacht. Nu pas zie je wie er van gedaante verwisselt.
    const J = r.jagers.filter((id) => this.q(id)), roedel = J.map((id, i) => ({ id, w: W.wolven[i % W.wolven.length], q: this.q(id) })), jacht = beat('jacht');
    if (jacht) {
      this.g.muziek('wolven'); this.g.speel('huil');
      roedel.forEach(({ id, w, q }) => { const g = q.pop.g; w.g.position.copy(g.position); w.g.rotation.y = g.rotation.y; w.g.scale.setScalar(WOLF); w.g.visible = true; w.loop = 0; g.visible = false; this.rookwolk(g.position); label(id, { pos: bij(w, 4), tekst: 'op jacht' }); }); for (const id of r.mee) label(id, { tekst: 'gaat mee' });
      // Een warm licht loopt met de roedel mee, anders valt hun donkere vacht weg in de nacht.
      W.extra.color.set('#ffa888'); W.extra.intensity = 36; const kop = roedel[0].w.g.position; s.tween(60, () => { if (this.blik) W.extra.position.set(kop.x + 1, kop.y + 6, kop.z + 4.5); }, (x) => x);
      richt(...J, ...r.mee, r.wit); this.ui.onder(jacht.tekst); await s.wacht(lees(jacht.tekst));
      const eerst = r.spoor ? r.wit : r.doel, zij = (i) => (i - (J.length - 1) / 2) * 1.5, ren = (van, naar, duur, eind) => roedel.map(({ w, id }, i) => { const g = w.g.position, weg = this.route(van || r.wie[id].huis, naar).slice(1, -1).map(([x, z]) => [x + zij(i) * 0.5, z + zij(i) * 0.35]); return this.spoor(w, [[g.x, g.z], ...weg, eind(i)], duur + i * 0.18, { poot: true, kleur: '#f0573c', gang: 2 }); });
      const mee = (van, naar, duur, ver) => r.mee.filter((id) => this.q(id)).map((id, i) => { const q = this.q(id), g = q.pop.g.position; return this.spoor(q, [[g.x, g.z], ...this.route(van || r.wie[id].huis, naar).slice(1, -1), this.gastplek(naar, 5 + i, ver)], duur + 0.7, { kleur: q.kleur }); }), rand = (plek, ver) => (i) => { const [x, z] = this.gastplek(plek, 0, ver), [x1, z1] = this.gastplek(plek, 1, ver); return [(x + x1) / 2 + (x - x1) * zij(i) * 0.36, (z + z1) / 2 + (z - z1) * zij(i) * 0.36]; };
      this.g.speel('poten'); await s.klaar(Promise.all([...ren(null, eerst, 4.6, rand(eerst, 2.2)), ...mee(null, eerst, 4.6, 4)]));
      // Niemand thuis: even snuffelen, en dan het spoor achterna.
      if (r.spoor) { label(r.wit, { soort: 'prooi' }); this.ui.onder(jacht.spoor); B.labels.set('leeg', { id: 'leeg', merk: 'niet thuis', soort: 'merk', pos: dak(r.wit) }); richt(...J, ...r.mee, r.wit, 'leeg'); await s.wacht(lees(jacht.spoor)); B.labels.delete('leeg'); this.g.speel('poten'); await s.klaar(Promise.all([...ren(eerst, r.doel, 4.6, rand(r.doel, 2.9)), ...mee(eerst, r.doel, 4.6, 4.6)])); }
      const D = r.doel === 'toren' ? V(TOREN.x, 0, TOREN.z) : this.q(r.doel).huis.groep.position; roedel.forEach(({ w }) => W.draai(w, Math.atan2(D.x - w.g.position.x, D.z - w.g.position.z), 0.3)); await s.wacht(1);
    }
    const naarBuiten = (id) => { const q = this.q(id); if (!q || q.weg) return null; if (!q.pop.g.visible) { const h = this.q(thuis[id] || r.wie[id].huis).huis; q.pop.g.visible = true; W.zetPop(q, h.voor.x, h.voor.z, h.groep.rotation.y); label(id, { pos: bij(q), binnen: false }); } return q; };
    const vlucht = () => (r.vlucht || []).forEach((id) => { const q = this.q(id); if (!q || q.weg || !q.pop.g.visible || !liep(r.wie[id])) return; const g = q.pop.g.position, weg = this.route(q.staat || r.doel, r.wie[id].huis); label(id, { tekst: 'vlucht' }); this.spoor(q, [[g.x, g.z], ...weg.slice(1)], 4, { kleur: q.kleur }); });
    const sterf = async (id, tekst, kleur = '#ff5a48') => {
      const q = naarBuiten(id), w = roedel.find((x) => x.id === id); if (!q) return; const P = (w ? w.w.g : q.pop.g).position.clone(); q.loopId = (q.loopId || 0) + 1; q.loop = 0; if (w) { w.w.g.visible = false; w.dood = true; }
      W.fx.knal(P.x, P.y + 2, P.z, [kleur, '#ffd0a0'], 46, 6); if (!w) { W.gebaar(id, 'schrik'); await s.tween(0.7, (k) => q.pop.g.scale.set(GROOT, GROOT * lerp(1, 0.12, k * k), GROOT)); } q.huis.zetLicht(0);
      W.zetWeg(id); if (q.geest) q.geest.userData.op = true; label(id, { tekst, soort: 'dood', pos: () => V(P.x, P.y + 2.2, P.z) });
      W.zweef(q.kleur, q.plek, [[P.x, P.y + 1, P.z], [P.x, P.y + 5, P.z], [lerp(P.x, HOF.x, 0.5), 11, lerp(P.z, HOF.z, 0.5)], [HOF.x, hy + 1.4, HOF.z]], 4.2, { groot: 1.5 }).then(() => { if (q.geest) q.geest.userData.op = false; });
    };
    const flits = () => { W.schud = 0.5; s.tween(0.9, (k) => (W.scherm.bloed = Math.sin(k * Math.PI) * 0.7)); };

    // Hoe liep het af?
    let schoot = false; for (const b of T) {
      if (!s.nu()) return; if (!['stil', 'rust', 'extra'].includes(b.k)) richt(b.van, b.wie, ...(b.k === 'mis' ? [...J, r.wit, r.slot === r.doel && 'slot', r.licht === r.doel && 'licht'] : b.k === 'beet' ? J : [])); else richt();
      if (b.k === 'stil' || b.k === 'rust' || b.k === 'extra') await doet(b);
      if (b.k === 'mis') { this.ui.onder(b.tekst); if (r.licht === r.doel || r.slot === r.doel) { this.g.speel('goed'); const [x, z] = this.gastplek(r.doel, 0, 0.6); W.fx.knal(x, 2.4, z, r.slot === r.doel ? '#dfe8ff' : '#ffc56a', 40, 5); } this.terug(s, roedel, r); await doet(b, 0.4); }
      if (b.k === 'beet') { this.ui.onder(b.tekst); this.g.speel('zucht'); flits(); roedel.forEach(({ w }) => w.zetHuil(1)); vlucht(); await sterf(b.wie, r.dood?.find((d) => d.id === b.wie)?.oorzaak === 'wolf' || !r.dood ? 'gedood' : 'dood'); await doet(b); }
      if (b.k === 'red') { this.ui.onder(b.tekst); flits(); vlucht(); const q = naarBuiten(b.wie); if (q) { W.gebaar(b.wie, 'schrik', 1); label(b.wie, { tekst: 'gered', soort: 'gered' }); await s.wacht(0.9); this.g.speel('goed'); const g = q.pop.g.position; W.fx.knal(g.x, g.y + 2, g.z, ['#8dff9a', '#d8ffd0'], 60, 5); W.gebaar(b.wie, 'juich', 2); } await doet(b); }
      if (b.k === 'schot' && !schoot) {
        schoot = true; this.ui.onder(b.tekst); const v = this.q(b.van).huis.voor, w = roedel.find((x) => x.id === b.wie), d = (w ? w.w.g : naarBuiten(b.wie)?.pop.g)?.position; this.g.speel('schot'); if (d) await s.tween(0.35, (k) => { for (let j = 0; j < 3; j++) W.fx.licht({ x: lerp(v.x, d.x, k) + j * 0.05, y: 2.2, z: lerp(v.z, d.z, k), kleur: '#ffe6a0', maat: 0.8, maat2: 0.1, leven: 0.7, helder: 2 }); }, (x) => x);
        await sterf(b.wie, 'neergeschoten', '#ffd766'); if (r.raakt) this.terug(s, roedel, r); await doet(b);
      }
      if (b.k === 'gif') { this.ui.onder(b.tekst); this.g.speel('borrel'); const q = naarBuiten(b.wie); if (q) { const g = q.pop.g.position; for (let i = 0; i < 26; i++) W.fx.licht({ x: g.x + (Math.random() - 0.5) * 1.6, y: g.y + Math.random() * 3, z: g.z + (Math.random() - 0.5), vy: 1.2, kleur: '#b26aff', maat: 1, maat2: 0.2, leven: 1.5, helder: 1.6 }); await s.wacht(0.7); } await sterf(b.wie, 'vergiftigd', '#b26aff'); await doet(b); }
      if (b.k === 'liefde') { this.ui.onder(b.tekst); await sterf(b.wie, 'stierf mee', '#ff8ab4'); await doet(b); }
    }
    // Nog even alles bij elkaar: de sporen en namen blijven liggen, zodat je de hele nacht kunt nalopen.
    richt(); this.ui.onder(`Zo liep nacht ${r.ronde}.`); await s.wacht(5);

    // De dag erna: het dorp stuurt iemand de poort uit.
    const dag = beat('dag'); if (dag) {
      const l = ids.filter((id) => !this.q(id).weg).map((id) => this.q(id));
      await s.knip(KAART, () => { this.schoon(); W.drift = 0.12; B.labels.clear(); richt(); B.sporen.forEach((q) => q.wis()); W.naarTijd('dag', 0.02); W.vuurdoel = 0.3; this.ui.blikNacht(r.ronde, this.blikNr, true); this.ui.onder(''); l.forEach((q, i) => { const p = W.kringPlek(i, l.length); q.loopId = (q.loopId || 0) + 1; q.loop = 0; q.pop.g.visible = true; q.pop.g.scale.setScalar(1.45); W.zetPop(q, ...p); }); });
      this.g.muziek('dag'); this.ui.onder(dag.tekst);
      if (dag.wie) { const q = this.q(dag.wie), g = q.pop.g.position; label(dag.wie, { tekst: 'weggestuurd', soort: wolf(dag.wie) ? 'wolf' : 'dood', pos: bij(q) }); W.kijkNaar(dag.wie); await s.wacht(lees(dag.tekst)); this.g.speel('stappen'); await s.klaar(this.spoor(q, [[g.x, g.z], [PAD_X * 0.4 + (g.x < 0 ? -4.6 : 4.6), 3], [2.4, 11], [PAD_X, 19.5]], 4.6, { kleur: q.kleur })); await s.wacht(1.2); } else await doet(dag);
    }
    if (laatste) { this.ui.onder(''); await s.wacht(0.6); }
  },
  // De roedel druipt af naar huis.
  terug(s, roedel, r) { roedel.forEach(({ w, id, dood }) => { if (dood) return; const g = w.g.position, l = this.blik.labels.get(id); w.zetHuil(0); if (l) l.tekst = ''; this.w.wacht(0.7).then(() => s.nu() && this.spoor(w, [[g.x, g.z], ...this.route(r.doel, r.wie[id].huis).slice(1)], 4, { poot: true, gang: 2 })); }); },
  rookwolk(p) { for (let i = 0; i < 14; i++) { const a = i * 0.45; this.w.fx.rook({ x: p.x, y: p.y + 1.4, z: p.z, vx: Math.sin(a) * 2.6, vz: Math.cos(a) * 2.6, vy: 1, rem: 2, kleur: '#7a4a66', maat: 1.6, maat2: 3.6, leven: 1.1, a: 0.6, vorm: 1, draai: i }); } this.w.fx.knal(p.x, p.y + 2, p.z, '#ff7a5a', 20, 4); },
  // Een kring van lantaarnlicht rond het bewaakte huis.
  async gloed(s, x, z) { const W = this.w; while (s.nu()) { for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, r = 3.6 + Math.random() * 0.4; W.fx.licht({ x: x + Math.sin(a) * r, y: 0.6, z: z - 1.5 + Math.cos(a) * r, vy: 0.7, wieg: 0.4, kleur: '#ffc56a', maat: 0.7, maat2: 0.15, leven: 1.6, helder: 1.5 }); } await s.wacht(0.09); if (W.tijdNu !== 'kaart') return; } },
};
