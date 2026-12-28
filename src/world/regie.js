// De regie: maakt van elke fase van het spel een scène in het dorp.
// Nachtscènes tonen alleen vaste plekken en naamloze figuren, nooit het huis van
// een speler. Zo ziet niemand op tv wie welke rol heeft.
import * as THREE from 'three';
import { Wereld, SHOTS, hoogte, beekZ, PAD_X, TOREN, HUT, ROTS, KERK, MOLEN, HOF, PODIUM_Z } from './wereld.js';
import { lerp, klem, uit } from './util.js';
import { ROLES } from '../roles.js';
import { waar } from '../notities.js';
import { nachtscenes } from './nachtscenes.js';
import { terugblik } from './terugblik.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const POORT_Z = beekZ(PAD_X) + 8.5;
const lijst = (n) => (n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]);
// Of er gejaagd is, hoort iedereen. Hoeveel wolven dat deden niet: dan zou een alibi te veel zeggen.
const sporen = (aan) => (aan ? 'Vannacht is er gejaagd.' : 'Er was geen wolf op straat.');
let poot;
function pootbeeld() {
  if (poot) return poot; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff';
  for (const [a, b, p, q, r] of [[32, 42, 13, 11, 0], [12, 29, 6, 9, -0.4], [25, 15, 6, 10, -0.12], [40, 15, 6, 10, 0.12], [52, 29, 6, 9, 0.4]]) { x.beginPath(); x.ellipse(a, b, p, q, r, 0, 7); x.fill(); }
  poot = new THREE.CanvasTexture(c); return poot;
}

export class Regie {
  constructor(w, ui, geluid) { this.w = w; this.ui = ui; this.g = geluid; this.n = 0; this.faseId = null; this.st = null; this.zaad = Math.random(); }

  // Een scène stopt vanzelf zodra er een nieuwe begint.
  scene() {
    const id = ++this.n, nu = () => id === this.n, W = this.w, S = (p) => new Promise((r) => p.then((x) => nu() && r(x)));
    return { nu, wacht: (t) => S(W.wacht(t)), tween: (d, f, e) => S(W.tween(d, (k) => nu() && f(k), e)), klaar: (p) => S(p), shot: (...a) => S(W.shot(...a)),
      async knip(shot, na) { await S(W.zwart(true, 0.32)); na?.(); W.shot(shot, 0); S(W.zwart(false, 0.45)); } };
  }
  q(id) { return this.w.poppen.get(id); }
  naam(id) { return this.st.spelers.find((p) => p.id === id)?.naam || ''; }
  levend() { return this.st.spelers.filter((p) => p.leeft).map((p) => this.q(p.id)).filter(Boolean); }

  // Wie vandaag bij het vuur staat. Verslapers liggen nog in bed.
  kring() { return this.levend().filter((q) => !this.st.moe?.includes(q.id)); }

  update(st) {
    // Tijdens de terugblik bepaalt de film zelf wie er nog leeft.
    if (this.blik && st.fase.naam === 'einde') { this.st = st; return; }
    this.st = st; if (this.blik) this.blikWeg(); const W = this.w, nieuw = this.faseId !== st.fase.id, eerste = this.faseId === null;
    W.zetSpelers(st.spelers, eerste && st.fase.naam !== 'lobby');
    // wie al weg was voor deze scène, ligt meteen op het kerkhof
    const nuWeg = new Set((st.fase.data.weg || []).map((d) => d.id));
    for (const p of st.spelers) if (!p.leeft && !nuWeg.has(p.id)) W.zetWeg(p.id, true);
    if (st.fase.naam !== 'gekozen') W.zetKetting(st.burgemeester);
    if (!nieuw) return;
    if (st.fase.naam === 'rollen') this.zaad = Math.random();
    this.faseId = st.fase.id; this.schoon(); this.ravenKlaar(st); W.zetSlapers(st.fase.naam === 'ochtend' ? [] : st.moe || []);
    if (eerste) W.zwart(false, 1.5);
    const s = this.scene(), f = this['s_' + st.fase.naam];
    Promise.resolve(f?.call(this, s, st.fase.data)).catch((e) => console.error('scène', st.fase.naam, e));
  }
  gezien() { this.ui.gezien(this.faseId); }
  // Raven zitten overdag op de daken. Na een herstart van de tv staan ze er meteen weer.
  ravenKlaar(st) {
    const W = this.w; if (!['verkiezing', 'gekozen', 'dag', 'stem', 'uitslag'].includes(st.fase.naam) || W.raven.length) return; for (const [id, n] of Object.entries(st.raven || {})) for (let i = 0; i < n; i++) W.zetRaaf(id, i);
  }

  schoon() {
    this.potenWeg?.();
    const W = this.w; W.kijkNaar(null); for (const q of W.poppen.values()) { q.gb = (q.gb || 0) + 1; q.pop.doe(null, W.t); } for (const f of [W.wachter, W.speelman, W.kruiden, W.slotenmaker, W.stroper, W.nar, ...W.figuranten, ...W.wolven]) { f.g.visible = false; f.loopId = (f.loopId || 0) + 1; f.loop = 0; }
    W.wolven.forEach((x) => { x.zetHuil(0); x.zetZit(0); x.g.scale.setScalar(1.1); }); W.extra.intensity = 0; W.beeld.zet(0); W.toren.zetOpen(0); W.drift = 1; W.wind = 1; W.zetLampen(1); W.vuurdoel = 1; W.geestenWeg(); W.zetPodium(false); this.ui.daken?.(null);
    if (W.scherm.dicht > 0) W.zwart(false, 0.5); if (W.scherm.bloed) { const a = W.scherm.bloed; W.tween(1, (k) => (W.scherm.bloed = a * (1 - k))); }
    if (W.tijdNu === 'rood') W.naarTijd('nacht', 1); this.ui.leeg();
  }
  ramen(v) { const m = ['verkiezing', 'gekozen', 'dag', 'stem', 'uitslag'].includes(this.st.fase.naam) ? this.st.moe || [] : []; for (const q of this.w.poppen.values()) if (!q.weg) q.huis.zetLicht(m.includes(q.id) ? 0.05 : v); }
  // Iedereen die leeft staat in de kring bij het vuur.
  async verzamel(s, direct) {
    const l = this.kring(), W = this.w;
    if (direct) { l.forEach((q, i) => { const p = W.kringPlek(i, l.length); q.loopId = (q.loopId || 0) + 1; q.loop = 0; q.buiten = true; q.pop.g.visible = true; q.huis.zetDeur(false); W.zetPop(q, ...p); }); return; }
    await s.klaar(Promise.all(l.map(async (q, i) => { const p = W.kringPlek(i, l.length); if (q.buiten) { await W.loop(q, [[q.pop.g.position.x, q.pop.g.position.z], [p[0], p[1]]], 4.6); return W.draai(q, p[2]); } await W.wacht((i % 5) * 0.35 + Math.random() * 0.4); if (!s.nu()) return; return W.naarBuiten(q, p, 6.2); })));
  }

  // ---------- lobby en rollen ----------
  async s_lobby(s) {
    const W = this.w; W.terugZetten(); W.naarTijd('schemer', 3); this.ramen(1); this.g.muziek('lobby'); W.shot('lobby', this.eersteKeer ? 3 : 0); this.eersteKeer = true;
    const R = [{ p: [-1, 12, 48], l: [-7.5, 6.4, -8], f: 38 }, { p: [-7, 15, 50], l: [-7.5, 5.8, -7], f: 37 }, SHOTS.lobby];
    for (let i = 0; s.nu(); i++) { await s.wacht(1.5); await s.shot(R[i % 3], 26, (k) => 0.5 - Math.cos(k * Math.PI) / 2); }
  }
  // Een warm licht van voren, zodat gezichten in de schemering niet wegvallen tegen het vuur.
  gezichten(kracht = 22) { const e = this.w.extra; e.color.set('#ffc98a'); e.position.set(3, 6, 14); e.intensity = kracht; }
  async s_rollen(s) {
    const W = this.w; this.gezichten(); W.naarTijd('schemer', 2); this.g.muziek('lobby'); this.ui.titel('Kijk wie je bent', 'Je rol staat op je telefoon. Laat hem aan niemand zien.', 0); s.shot('plein', 5);
    this.verzamel(s); await s.wacht(12); await s.shot({ p: [-6, 5.2, 19], l: [0, 2.2, -2], f: 38 }, 16); s.shot({ p: [6, 5.2, 19], l: [0, 2.2, -2], f: 38 }, 30);
  }

  // ---------- uitleg ----------
  // Voor wie het spel voor het eerst speelt: in een klein minuutje een hele nacht en dag.
  async s_uitleg(s) {
    const W = this.w, T = 7.4, t = (a, b) => this.ui.titel(a, b, 0, true), lang = (k) => k; this.g.muziek('lobby'); this.gezichten(); W.naarTijd('schemer', 2); this.verzamel(s, true);
    t('Welkom in Huilenbeek', 'Iedereen krijgt straks een geheime rol op de telefoon. Laat die aan niemand zien.'); W.shot({ p: [-2, 7.5, 30], l: [0, 3, -3], f: 37 }, 0); await s.shot({ p: [0.5, 5.4, 21], l: [0, 2.4, -2], f: 38 }, T, uit);
    // een wolf op de rots
    const w = W.wolven[0], rx = ROTS.x + 0.5, rz = ROTS.z + 2, ry = hoogte(rx, rz) + 0.1, cam = [rx + 6, ry - 1.1, rz + 24], een = this.st.samenstelling.wolven === 1;
    await s.knip({ p: cam, l: [rx, ry + 1.7, rz], f: 22 }, () => { W.extra.intensity = 0; W.allesBinnen(); W.naarTijd('nacht', 0.1); this.ramen(0.85); w.g.visible = true; w.loop = 0; w.g.scale.setScalar(1.25); w.g.position.set(rx, ry - 0.05, rz); w.g.rotation.y = 1.25; });
    this.g.muziek('wolven'); t(een ? 'Eén van jullie is een wolf' : `${['', '', 'Twee', 'Drie', 'Vier'][this.st.samenstelling.wolven] || this.st.samenstelling.wolven} van jullie zijn wolven`, een ? 'Die kiest elke nacht een prooi. De anderen moeten uitzoeken wie de wolf is.' : 'Zij kiezen elke nacht samen een prooi. De anderen moeten uitzoeken wie dat zijn.'); s.shot({ p: cam, l: [rx, ry + 2, rz], f: 17 }, T, lang); await s.wacht(1.4); this.g.speel('huil'); w.zetHuil(1); await s.wacht(3.6); w.zetHuil(0); await s.wacht(T - 5);
    // lichtjes op het plein
    await s.knip({ p: [-3.5, 6.4, 25], l: [0.5, 1.8, 0], f: 37 }, () => { this.schoon2(); W.zetLampen(0.6); W.vuurdoel = 0.55; [[-11, 6.5, 9, 5], [11, 3.4, -9, 7.6], [-8, 9.6, 11, 10.4]].forEach(([x, z, x2, z2], i) => { const f = W.schim(i); f.g.visible = true; f.g.position.set(x, W.grond(x, z), z); f.g.rotation.y = x < 0 ? 1.57 : -1.57; W.loop(f, [[x, z], [0, (z + z2) / 2 + 0.8], [x2, z2]], 1.9); }); });
    this.g.muziek('sluip'); this.g.speel('sluipen'); t('’s Nachts kies jij wat je doet', 'Slapen, je verstoppen of bij iemand gaan kijken. Iedereen kiest tegelijk op de telefoon.'); await s.shot({ p: [2.5, 5.2, 22.5], l: [0, 1.7, 1], f: 37 }, T + 0.6, lang);
    // een spoor is een aanwijzing
    this.schoon2(); W.naarTijd('dageraad', 0.1); await this.poten(s, 'Een spoor of een glimp zegt iets, maar bewijst niets. En wolven liegen.', 'Onthoud goed wat je zag', T - 0.8);
    await s.knip('plein', () => { this.potenWeg?.(); W.naarTijd('dag', 0.1); this.ramen(1); this.verzamel(s, true); }); this.g.muziek('dag'); t('Overdag praten jullie', 'Vertel wat je zag, of houd het voor je. Iets verzinnen mag ook.');
    (async () => { for (let i = 0; i < 6 && s.nu(); i++) { const l = this.kring(), q = l[(i * 3 + 1) % l.length]; W.spreekt(q.id, 1.4); await s.wacht(1.25); } })(); await s.shot({ p: [-6, 5, 19], l: [0, 2.4, -2.5], f: 38 }, T, lang);
    await s.knip({ p: [0.8, 5, 21.5], l: [0, 3, 0], f: 39 }, () => { W.naarTijd('schemer', 0.1); this.gezichten(); W.kijkNaar(null); }); this.g.muziek('stem'); t('Dan stemt het dorp', 'Wie de meeste stemmen krijgt, moet weg. Zijn alle wolven weg, dan wint het dorp. Zijn de wolven in de meerderheid, dan winnen zij.'); s.shot({ p: [0, 5.4, 19], l: [0, 3, 0], f: 38 }, T + 1.4, lang); await this.stemvuur(s, this.kring()); await s.wacht(T - 1.6); this.wv.aan = 0;
    if (this.heeft('nar')) {
      const f = W.nar; await s.knip({ p: [0.8, 3, 14.6], l: [0, 1.75, 5.4], f: 32 }, () => { W.allesBinnen(); f.g.visible = true; f.loop = 0; f.g.position.set(0, W.grond(0, 5.6), 5.6); f.g.rotation.y = 0.1; W.extra.position.set(2.4, 4.6, 11); W.extra.intensity = 18; }); f.doe('juich', W.t); this.g.speel('goed');
      t('Pas op voor de nar', 'De nar wil juist weggestuurd worden. Doet het dorp dat, dan wint de nar.'); s.shot({ p: [0.2, 2.7, 12.6], l: [0, 1.75, 5.4], f: 32 }, T, lang); for (let i = 0; i < 6; i++) { this.confetti(0, W.grond(0, 5.6) + 3.2, 5.2, 12); await s.wacht(T / 6); if (i === 3) f.doe('zwaai', W.t); } f.doe(null, W.t);
    }
    await s.klaar(W.zwart(true, 0.4)); this.ui.leeg(); this.schoon2(); this.gezien();
  }

  // ---------- burgemeester ----------
  // Het dorp staat om het verhoogje. Wie waarop stemt, blijft geheim: de tv laat alleen de plechtigheid zien.
  async s_verkiezing(s, d) {
    const W = this.w; W.naarTijd('schemer', 3); this.ramen(1); this.g.muziek('stem'); W.zetPodium(true); if (!this.kring().every((q) => q.buiten)) this.verzamel(s, !d.eerste); this.g.speel('gong');
    this.ui.titel(d.eerste ? 'Kies een burgemeester' : 'Een nieuwe burgemeester', 'Die ziet na elke stemming één geheim briefje. Kies op je telefoon wie je vertrouwt.', 8);
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = 1.6 + Math.random(); W.fx.rook({ x: Math.sin(a) * r, y: 0.3, z: PODIUM_Z + Math.cos(a) * r, vx: Math.sin(a), vz: Math.cos(a), vy: 0.5, rem: 2, kleur: '#cbb79a', maat: 0.9, maat2: 2.4, leven: 1.3, a: 0.4, vorm: 1, draai: i }); }
    W.extra.color.set('#ffc98a'); W.extra.position.set(2.5, 5.5, PODIUM_Z + 5); W.extra.intensity = 26; W.shot({ p: [4.5, 6.6, 24], l: [0, 2.4, 0], f: 38 }, 0); await s.shot({ p: [1, 5, 18], l: [0, 2, 0.5], f: 41 }, 9);
    for (; s.nu();) { await s.shot({ p: [-5, 4.6, 15.5], l: [0.2, 2, 0.8], f: 42 }, 12); await s.shot({ p: [5.5, 4.6, 16.5], l: [-0.2, 2, 0.6], f: 41 }, 13); }
  }
  // Van iedereen vliegt een lichtje het vuur in. Daarboven draaien ze door elkaar, zodat niemand meer weet welk van wie was.
  async stemvuur(s, l, z = 0) {
    const W = this.w, n = l.length, goud = '#ffd58a'; l.forEach((q, i) => { const p = q.pop.g.position.clone(), t0 = i * 0.1; W.wacht(t0).then(() => { if (!s.nu()) return; this.g.speel('keus'); W.tween(1, (k) => { const h = 2.2 + Math.sin(k * Math.PI) * 2.6 + k * 1.6; for (let j = 0; j < 2; j++) W.fx.licht({ x: lerp(p.x, 0, k) + (Math.random() - 0.5) * 0.12, y: h, z: lerp(p.z, z, k), kleur: k < 0.7 ? q.kleur : goud, maat: 0.75, maat2: 0.1, leven: 0.6, helder: 1.9 }); }); }); });
    await s.wacht(1 + n * 0.1); W.fx.knal(0, 3.9, z, goud, 40, 3.4); this.wervel(s, z, n); await s.wacht(1.5);
  }
  // Een langzaam draaiende krans van gouden lichtjes boven het vuur. `aan` op 0 laat hem doven.
  wervel(s, z, n) {
    const W = this.w, wv = (this.wv = { r: 1.5, y: 4.2, z, x: 0, aan: 1 }), t0 = W.t; let vorig = 0;
    W.tween(40, () => { if (!s.nu() || this.wv !== wv || !wv.aan || W.t - vorig < 0.045) return; vorig = W.t; const t = W.t - t0; for (let i = 0; i < Math.max(8, n); i++) { const a = t * 2.6 + (i * 6.283) / Math.max(8, n), b = Math.sin(t * 1.9 + i * 2.1); W.fx.licht({ x: wv.x + Math.sin(a) * wv.r * (1 + b * 0.09), y: wv.y + b * 0.28, z: wv.z + Math.cos(a) * wv.r * (1 + b * 0.09), kleur: i % 3 ? '#ffb640' : '#ffe09a', maat: 0.34, maat2: 0.05, leven: 0.42, helder: 0.95 }); } }, (x) => x); return wv;
  }
  async s_gekozen(s, d) {
    const W = this.w, q = this.q(d.wie), naam = this.naam(d.wie); if (!q) return this.gezien(); W.naarTijd('schemer', 1); this.ramen(1); W.zetPodium(true); W.zetKetting(null); if (!this.kring().every((x) => x.buiten)) this.verzamel(s, true);
    this.g.muziek('stil'); this.g.speel('trom'); W.extra.color.set('#ffc98a'); W.extra.position.set(2.5, 5.5, PODIUM_Z + 5); W.extra.intensity = 24; s.shot({ p: [0.8, 5, 21.5], l: [0, 3, 0], f: 39 }, 2.4); this.ui.titel('Het dorp heeft gekozen', '', 2.6); await this.stemvuur(s, this.kring());
    // de krans zoekt degene die het is geworden
    const wv = this.wv, P = q.pop.g.position.clone(); W.kijkNaar(d.wie); s.shot({ p: [P.x * 1.1, 3.9, P.z + 9.4], l: [P.x, 2.3, P.z], f: 38 }, 1.9); await s.tween(1.7, (k) => { wv.x = P.x * k; wv.z = lerp(0, P.z, k); wv.y = lerp(4.2, 3.5, k) + Math.sin(k * Math.PI) * 0.9; wv.r = lerp(1.5, 0.85, k); });
    W.gebaar(d.wie, 'schrik'); this.g.speel('goed'); W.fx.knal(P.x, 3.2, P.z, ['#ffd766', q.kleur], 40, 4); if (d.lot) this.ui.titel('Het stond gelijk', 'Het lot wijst de burgemeester aan.', 2.6); await s.wacht(d.lot ? 1.6 : 0.8);
    // naar het verhoogje, met de krans erboven
    W.kijkNaar(null); this.g.speel('stappen'); const kant = P.x < 0 ? -1 : 1, volg = () => { const p = q.pop.g.position; wv.x = p.x; wv.z = p.z; wv.y = p.y + 3.4; }; s.shot({ p: [kant * 3.4, 3.4, 17], l: [0, 2.3, PODIUM_Z - 1], f: 36 }, 2.6); await s.klaar(W.loop(q, [[P.x, P.z], [kant * 4.4, 2.6], [kant * 3, PODIUM_Z + 2.6], [0, PODIUM_Z + 2.9], [0, PODIUM_Z + 1.6], [0, PODIUM_Z]], 6, 1, volg)); await W.draai(q, 0, 0.35);
    // de lichtjes zakken en worden de ketting
    this.g.muziek('dag'); s.shot({ p: [1.4, 2.7, PODIUM_Z + 7.4], l: [0, 2.35, PODIUM_Z], f: 32 }, 2.2); await s.tween(1.7, (k) => { wv.y = lerp(4.1, 1.95, k); wv.r = lerp(0.85, 0.5, k); wv.x = 0; wv.z = PODIUM_Z; }); wv.aan = 0; W.zetKetting(d.wie); W.schud = 0.12; this.g.speel('klok'); W.fx.knal(0, 2.1, PODIUM_Z + 0.4, ['#ffc040', '#ffd766'], 38, 5);
    this.ui.titel(`${naam} is burgemeester`, 'Na elke stemming ziet de burgemeester de stem van één willekeurige speler.', 6); W.gebaar(d.wie, 'juich', 2.6); this.kring().forEach((x, i) => x !== q && W.wacht(0.2 + i * 0.06).then(() => s.nu() && W.gebaar(x.id, 'juich', 4.2)));
    (async () => { for (let i = 0; i < 34 && s.nu(); i++) { for (let j = 0; j < 4; j++) W.fx.licht({ x: (Math.random() - 0.5) * 9, y: 6.5 + Math.random() * 2, z: PODIUM_Z - 3 + Math.random() * 6, vy: -1.5 - Math.random(), vx: (Math.random() - 0.5) * 0.8, wieg: 1, kleur: ['#ffd766', '#ef7fa3', '#7fd0ff', '#8df08a', q.kleur][(i + j) % 5], maat: 0.34, maat2: 0.26, leven: 4, helder: 1 }); await s.wacht(0.12); } })();
    await s.wacht(2.4); W.gebaar(d.wie, 'zwaai', 3); await s.shot({ p: [-1.6, 4.4, 19], l: [0, 2.6, 0.5], f: 38 }, 3.2);
    // terug in de kring terwijl het beeld dichtgaat
    await s.knip('plein', () => { W.zetPodium(false); W.extra.intensity = 0; this.verzamel(s, true); }); await s.wacht(0.3); this.gezien();
  }

  // ---------- nacht ----------
  async s_nacht(s) {
    const W = this.w, r = this.st.ronde; W.ravenWeg(); this.g.muziek('nacht'); s.shot({ p: [0, 8.5, 34], l: [0, 4, -8], f: 38 }, 3.5); W.naarTijd('nacht', 6); this.levend().forEach((q) => { q.huis.breek(false); if (!q.buiten) return; W.wacht(Math.random() * 1.6).then(() => W.naarHuis(q, 6.2)); }); this.g.speel('klok');
    this.tween = W.tween(6, (k) => { W.kerk.klok.rotation.z = Math.sin(k * 26) * 0.5 * (1 - k); });
    await s.wacht(1.6); this.ui.titel(`Nacht ${r}`, r === 1 ? 'Iedereen gaat naar huis. Pak je telefoon.' : 'De deuren gaan op slot. Pak je telefoon.', 5.2);
    await s.wacht(2.6); s.shot('dorp', 5); await s.wacht(4.2); W.allesBinnen(); this.ramen(0.85); await s.wacht(0.8); this.gezien();
  }
  heeft(rol) { return this.st.samenstelling.bijzonder.includes(rol) && !this.st.spelers.some((p) => !p.leeft && p.rol === rol); }
  async s_lied(s) { this.nachtBasis(); await this.f_speelman(s); this.gezien(); await this.rustig(s); }
  // Deel 1: iedereen maakt een plan. Het dorp slaapt nog, dus er is niets te zien dat iets verraadt.
  async s_kies(s) {
    this.nachtBasis(); this.ui.titel('Wat doe jij vannacht?', 'Maak je plan op je telefoon. Zodra iedereen klaar is, begint de nacht.', 6);
    await this.rustig(s, 'Achter elke deur maakt iemand een plan.');
  }
  // Deel 2: de nacht speelt zich af. Ieders eigen beelden staan op de telefoon; de tv toont alleen
  // vaste plekken. Eén gave per nacht, op volgorde van de ronde: zo blijft het kort en verraadt het niets.
  async s_brouw(s, d) {
    this.nachtBasis(); await this.f_schimmen(s, Math.min(15, d.buiten || 0)); this.g.muziek('nacht');
    const G = [['sterrenkijker', 'f_sterren'], ['lantaarnwachter', 'f_wachter'], ['kruidenmenger', 'f_kruiden'], ['stroper', 'f_loer'], ['slotenmaker', 'f_slot'], ['nar', 'f_nar']].filter(([r]) => this.heeft(r));
    if (G.length) await this[G[(this.st.ronde - 1) % G.length][1]](s);
    await this.f_wolven(s); this.gezien(); await this.rustig(s);
  }
  nachtBasis() { const W = this.w; W.allesBinnen(); W.naarTijd('nacht', 0.5); this.ramen(0.85); this.g.muziek('nacht'); }
  // Als er nog iemand kiest: rustige beelden van het slapende dorp.
  async rustig(s, tekst = 'Het dorp slaapt. Nog niet iedereen heeft gekozen.') {
    const W = this.w, B = [[{ p: [-14, 5, 24], l: [-3, 4, -6], f: 36 }, { p: [-6, 7, 28], l: [-2, 5, -8], f: 36 }], [{ p: [3, 26, 40], l: [0, 1, -4], f: 34 }, { p: [-3, 24, 42], l: [0, 2, -5], f: 34 }], [{ p: [-22, 9, 6], l: [-34, 9, -19], f: 40 }, { p: [-19, 10, 7], l: [-33, 10, -19], f: 40 }], [{ p: [12, 3.2, 27], l: [2, 3, 6], f: 38 }, { p: [7, 3.6, 28], l: [0, 3.4, 4], f: 38 }]];
    const eerste = Math.floor(this.lot(9) * 4); await s.knip(B[eerste][0], () => this.schoon2()); this.ui.onder(tekst);
    for (let i = eerste; s.nu(); i++) { await s.shot(B[i % 4][1], 9, (k) => k); await s.knip(B[(i + 1) % 4][0]); }
  }
  schoon2() { const W = this.w; [W.wachter, W.speelman, W.kruiden, W.slotenmaker, W.stroper, W.nar, ...W.figuranten, ...W.wolven].forEach((f) => { f.g.visible = false; f.loopId = (f.loopId || 0) + 1; f.loop = 0; }); W.extra.intensity = 0; W.beeld.zet(0); W.toren.zetOpen(0); if (W.scherm.bloed) W.scherm.bloed = 0; if (W.tijdNu === 'rood') W.naarTijd('nacht', 0.1); W.zetLampen(1); W.vuurdoel = 1; }

  // De doden staan op uit hun graf en zweven het dorp in. Waarheen, laat de tv niet zien.
  async f_geesten(s) {
    const W = this.w, D = this.st.spelers.filter((p) => !p.leeft), y = hoogte(HOF.x, HOF.z), n = D.length, kol = n > 6 ? 5 : 3, om = this.kies([1, -1], 19); this.g.muziek('geesten');
    await s.knip({ p: [HOF.x + 2.5, y + 3.2, HOF.z + 13], l: [HOF.x + 0.8, y + 2, HOF.z - 1], f: 42 }, () => { this.schoon2(); W.zetLampen(0.5); W.vuurdoel = 0.5; D.forEach((p, i) => { const x = HOF.x - (kol > 3 ? 3.6 : 2.6) + (i % kol) * (kol > 3 ? 1.8 : 2.3), z = HOF.z - 1.6 + Math.floor(i / kol) * 2.4; W.wacht(0.25 + i * Math.min(0.35, 2.4 / n)).then(() => { if (!s.nu()) return; const e = this.q(p.id)?.geest; if (e) e.userData.op = true; W.zweef(p.kleur, p.plek, [[x, y - 0.4, z], [x + 0.2, y + 1.3, z + 0.3], [x + 2.4, y + 2.1, z + 1.6], [HOF.x + 8, y + 2.7 + (i % 2), HOF.z + 1.4 - (i % 7) * 0.5], [HOF.x + 17, y + 4, HOF.z - 3]], 5.6, { fase: i * 1.7 }); }); }); });
    W.extra.color.set('#8fb4ff'); W.extra.position.set(HOF.x + 1, y + 3.2, HOF.z + 2); W.extra.intensity = 22; this.ui.onder(n === 1 ? 'Op het kerkhof wordt iemand wakker.' : 'Op het kerkhof worden de doden wakker.'); this.g.speel('spook'); s.shot({ p: [HOF.x + 0.6, y + 2.7, HOF.z + 11.6], l: [HOF.x + 1.8, y + 2.5, HOF.z - 0.5], f: 42 }, 5, (k) => k); await s.wacht(3.9);
    await s.knip({ p: [2.5, 3.4, 20], l: [-0.5, 3.4, 0], f: 42 }, () => { W.extra.intensity = 0; D.forEach((p, i) => { const a = i * 0.9, r = 5.4 + (i % 3) * 1.3, j7 = i % 7, pad = [[-12 * om, 4 + j7 * 0.4, 6 + j7 * 0.6]]; for (let j = 0; j <= 7; j++) { const q = -1.9 + a * 0.35 + j * 0.62; pad.push([Math.sin(q) * r * om, 2.3 + (i % 3) * 0.9 + j * 0.42, Math.cos(q) * r]); } pad.push([(13 - j7 * 3) * om, 9, -11], [(15 - j7 * 5) * om, 14, -22]); W.zweef(p.kleur, p.plek, pad, 6.6 + j7 * 0.35, { fase: i, groot: 1.15 }); }); });
    this.ui.onder(this.kies(['Zij zien alles, maar kunnen niets zeggen.', 'Muren houden hen niet meer tegen.', 'Voor de raven opstijgen, zweven zij uit.'], 23)); this.g.speel('zucht'); s.shot({ p: [-1.5, 3.1, 17.5], l: [0.4, 4, -2], f: 44 }, 5.4, (k) => k); await s.wacht(5.2);
  }
  // Elke raaf is de stem van een geest. Iedereen ziet op welk dak hij gaat zitten.
  async f_raven(s, raven) {
    const W = this.w, L = Object.entries(raven || {}).filter(([id]) => this.q(id)).sort((a, b) => b[1] - a[1]); if (!L.length) return; const tot = L.reduce((a, [, n]) => a + n, 0);
    await s.knip({ p: [-3, 13.5, 40], l: [0, 6.6, -9], f: 36 }, () => { W.extra.intensity = 0; }); this.ui.daken?.(raven); this.g.speel('kraai'); this.ui.titel(tot === 1 ? 'Een raaf strijkt neer' : `${tot} raven strijken neer`, `Op het dak van ${lijst(L.map(([id, n]) => this.naam(id) + (n > 1 ? ` (${n})` : '')))}. Raven tellen niet mee bij de stemming.`, 7);
    s.shot({ p: [2, 11.5, 34], l: [0, 6.2, -9], f: 36 }, 5, (k) => k); let j = 0; for (const [id, n] of L) for (let i = 0; i < n; i++) W.zetRaaf(id, i, [KERK.x + (Math.random() - 0.5) * 5, 21 + Math.random() * 3, KERK.z + 3], 2.5 + j++ * 0.22); await s.wacht(Math.min(4.6, 3.4 + j * 0.2));
    // van dichtbij, bij het huis met de meeste raven
    const q = this.q(L[0][0]), g = q.huis.groep, r = g.rotation.y, F = (dx, y, dz) => { const v = V(dx, y, dz).applyAxisAngle(V(0, 1, 0), r).add(g.position); return [v.x, v.y, v.z]; }, h = q.huis.hoog; await s.knip({ p: F(4.6, h - 0.6, 12.5), l: F(0, h + 0.5, 2), f: 38 }); this.g.speel('kraai'); await s.shot({ p: F(3, h - 0.9, 10.8), l: F(0, h + 0.8, 2), f: 37 }, 2.7, uit); this.ui.daken?.(null);
  }
  // Wie zich versliep blijft in bed. Eerst alle daken met z'jes, dan het huis van één slaper van dichtbij.
  async f_slapers(s) {
    const W = this.w, L = (this.st.moe || []).filter((id) => this.q(id)); if (!L.length) return; const namen = lijst(L.map((id) => this.naam(id)));
    await s.knip({ p: [3, 12.5, 37], l: [0, 6.2, -9], f: 36 }, () => { W.extra.intensity = 0; W.zetSlapers(L); for (const id of L) this.q(id).huis.zetLicht(0.05); }); this.ui.daken?.(Object.fromEntries(L.map((id) => [id, 'slaapt']))); this.g.speel('zucht');
    this.ui.titel(L.length === 1 ? `${namen} heeft zich verslapen` : `${namen} hebben zich verslapen`, `${L.length === 1 ? 'Die was' : 'Zij waren'} twee nachten op pad en ${L.length === 1 ? 'praat en stemt' : 'praten en stemmen'} vandaag niet mee.`, 6.4); await s.shot({ p: [-1.5, 11, 32.5], l: [0, 6, -9], f: 36 }, 3.8, uit);
    const q = this.q(L[0]), g = q.huis.groep, r = g.rotation.y, h = q.huis.hoog, F = (dx, y, dz) => { const v = V(dx, y, dz).applyAxisAngle(V(0, 1, 0), r).add(g.position); return [v.x, v.y, v.z]; };
    await s.knip({ p: F(4.6, h - 1, 14), l: F(0.4, h - 0.6, 2), f: 38 }); this.g.speel('zucht'); await s.shot({ p: F(3, h - 1.4, 12.4), l: F(0.6, h - 0.2, 2), f: 37 }, 2.8, uit); this.ui.daken?.(null); await s.knip('plein');
  }
  trefpunten() {
    const W = this.w, k = W.ketelPlek, P = (x, z, p, p2, l, f, tekst) => { const y = W.grond(x, z), op = (q) => [q[0], y + q[1], q[2]]; return [{ p: op(p), l: op(l), f }, { p: op(p2), l: op([(l[0] + x) / 2, (l[1] + 1.6) / 2 + 0.4, (l[2] + z) / 2]), f: f - 3 }, tekst, [x, z]]; };
    return [
      P(-27.2, -11.5, [-20.5, 2.2, -1.5], [-22, 1.9, -3.6], [-29.5, 5, -14], 50, 'Bij de molen komen twee mensen elkaar tegen.'),
      P(-18.4, 12.6, [-10.5, 2.3, 20.5], [-12.4, 1.9, 18.6], [-19, 2.7, 11.5], 40, 'Bij de oude linde fluisteren twee mensen.'),
      P(k.x + 0.5, k.z + 3.3, [k.x - 3.4, 2.5, k.z + 11.6], [k.x - 2.4, 2, k.z + 10], [k.x + 0.6, 2.7, k.z - 1], 42, 'Bij de kruidenhut schrikken twee mensen van elkaar.'),
    ];
  }

  async f_wachter(s) {
    const W = this.w, f = W.wachter; const a = (g, r = 10.6) => [Math.sin((g * Math.PI) / 180) * r, Math.cos((g * Math.PI) / 180) * r * 0.97];
    await s.knip({ p: [5, 6.5, 27], l: [6, 2, 3], f: 36 }, () => { this.schoon2(); f.g.visible = true; f.g.position.set(PAD_X, 1, 20); });
    this.ui.onder('Een lantaarn gaat rond. Waar het licht brandt, blijft de wolf weg.'); this.g.speel('lantaarn'); W.extra.color.set('#ffb25a');
    const pad = [[PAD_X, 21], [3.0, 14], a(60), a(90), a(125), a(160), a(195), a(230), a(262), a(295), [-1, 13.5]];
    let vorig = 0; const lp = W.loop(f, pad, 4.7, 1, (k, p) => { W.extra.position.set(p.x, p.y + 2.1, p.z); W.extra.intensity = 16; if (W.t - vorig > 0.05) { vorig = W.t; W.fx.licht({ x: p.x + (Math.random() - 0.5) * 0.5, y: p.y + 0.2 + Math.random() * 1.6, z: p.z + (Math.random() - 0.5) * 0.5, vy: 0.35, wieg: 0.5, kleur: '#ffc56a', maat: 0.3, maat2: 0.08, leven: 3.2, helder: 1.7 }); } });
    s.shot({ p: [-3, 7.6, 24], l: [-1, 2.2, -5], f: 36 }, 12, (k) => k); await s.klaar(Promise.race([lp, W.wacht(12)]));
  }
  async f_sterren(s) {
    const W = this.w, T = W.toren, ty = hoogte(TOREN.x, TOREN.z);
    await s.knip({ p: [17, ty + 4.5, -4], l: [TOREN.x - 1, ty + 7.5, TOREN.z], f: 40 }, () => this.schoon2()); this.ui.onder('In de toren schuift de koepel open. De sterren weten iets.'); this.g.speel('sterren');
    s.shot({ p: [20, ty + 7, -3], l: [TOREN.x - 1, ty + 11, TOREN.z], f: 36 }, 4.4); await s.wacht(0.9); T.zetOpen(1); await s.wacht(2.6);
    W.beeld.zet(0.001); s.tween(4, (k) => W.beeld.zet(Math.max(0.001, k)), (x) => x); s.shot({ p: [14, ty + 3, 2], l: [TOREN.x - 2, ty + 20, TOREN.z - 30], f: 46 }, 3.6); await s.wacht(4.2);
    // sterrenstof valt over het hele dorp
    this.ui.onder('Vannacht volgen ze één van de bewoners.'); s.shot({ p: [6, 17, 46], l: [3, 9, -10], f: 40 }, 3.2);
    for (let i = 0; i < 34 && s.nu(); i++) { for (let j = 0; j < 9; j++) W.fx.licht({ x: (Math.random() - 0.5) * 54, y: 17 + Math.random() * 7, z: -24 + Math.random() * 34, vy: -3.6 - Math.random() * 2, wieg: 0.6, kleur: j % 3 ? '#a9c8ff' : '#fff0c8', maat: 0.42, maat2: 0.12, leven: 3.4, helder: 1.8 }); await s.wacht(0.1); }
  }
  async f_kruiden(s) {
    const W = this.w, k = W.ketelPlek, f = W.kruiden, hy = hoogte(HUT.x, HUT.z);
    const van = V(k.x - 3.5, k.y + 2.5, k.z + 8.2);
    await s.knip({ p: [van.x - 4, van.y + 2.5, van.z + 3], l: [k.x + 1.4, k.y + 2.6, k.z - 0.8], f: 38 }, () => { this.schoon2(); f.g.visible = true; const px = k.x - 1.45, pz = k.z + 0.15; f.g.position.set(px, W.grond(px, pz), pz); f.g.rotation.y = Math.atan2(k.x - px, k.z - pz) - 0.1; });
    this.ui.onder('In het bos borrelt een ketel.'); this.g.speel('borrel'); s.shot({ p: [van.x, van.y, van.z], l: [k.x + 0.8, k.y + 2, k.z - 0.6], f: 34 }, 9, uit); W.extra.color.set('#8dff70'); W.extra.position.set(k.x, k.y + 2.6, k.z);
    const t0 = W.t; for (let i = 0; i < 95 && s.nu(); i++) {
      const t = W.t - t0, kl = t < 4 ? '#8dff6a' : t < 6.4 ? '#ff6a78' : '#b26aff'; W.extra.color.set(kl); W.hut.gloed.material.color.set(kl); W.extra.intensity = 11 + Math.random() * 3; const a = i * 0.5;
      if (i === 40) { this.ui.onder('Eén drankje redt. Eén drankje niet.'); W.fx.knal(k.x, k.y + 1.8, k.z, '#ff8a96', 46, 4); this.g.speel('plop'); } if (i === 64) { W.fx.knal(k.x, k.y + 1.8, k.z, '#c48aff', 46, 4); this.g.speel('plop'); }
      W.fx.licht({ x: k.x + (Math.random() - 0.5) * 0.9, y: k.y + 1.6, z: k.z + (Math.random() - 0.5) * 0.9, vy: 0.8 + Math.random(), wieg: 0.5, kleur: kl, maat: 0.2 + Math.random() * 0.25, maat2: 0.05, leven: 1.6, helder: 1.5 });
      W.fx.licht({ x: k.x + Math.sin(a) * 0.45, y: k.y + 1.7, z: k.z + Math.cos(a) * 0.45, vx: Math.cos(a) * 0.7, vz: -Math.sin(a) * 0.7, vy: 1.9, kleur: kl, maat: 1.3, maat2: 3.0, leven: 2.6, a: 0.1, vorm: 1, draai: a, helder: 0.9 });
      f.lijf.rotation.y = Math.sin(t * 2.6) * 0.32; await s.wacht(0.1);
    } W.hut.gloed.material.color.set('#7dff6a'); f.lijf.rotation.y = 0;
  }
  async f_speelman(s) {
    const W = this.w, f = W.speelman, bz = beekZ(PAD_X), y = W.grond(PAD_X, bz);
    await s.knip({ p: [PAD_X - 7.5, 2.9, bz + 6.5], l: [PAD_X - 0.2, y + 1.5, bz - 0.5], f: 34 }, () => { this.schoon2(); f.g.visible = true; f.g.position.set(PAD_X, y, bz); f.g.rotation.y = -0.75; }); this.ui.onder('Op de brug speelt iemand een oud lied.'); this.g.speel('lied'); this.g.muziek('stil');
    s.shot({ p: [PAD_X - 5, 2.7, bz + 7], l: [PAD_X, y + 1.8, bz - 0.5], f: 32 }, 5.5, (k) => k);
    const noot = (n) => { for (let i = 0; i < n; i++) W.fx.licht({ x: PAD_X - 0.3, y: y + 1.6, z: bz + 0.3, vx: (Math.random() - 0.7) * 1.4, vy: 0.9 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 1.1, wieg: 0.8, kleur: ['#ffd27a', '#ff9ac0', '#a8d4ff'][Math.floor(Math.random() * 3)], maat: 0.62, maat2: 0.5, leven: 3.2, vorm: 2, helder: 1.25, draai: (Math.random() - 0.5) * 0.7 }); };
    for (let i = 0; i < 18; i++) { noot(1); await s.wacht(0.3); }
    // twee linten van licht vliegen samen tot een hart boven het dorp
    this.ui.onder('Twee harten slaan ineens gelijk.'); await s.knip({ p: [-1, 12, 46], l: [0, 9.6, -6], f: 38 });
    const hart = (u) => V(16 * Math.pow(Math.sin(u), 3) * 0.36, 13.2 + (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * 0.36, -2);
    await s.tween(5, (k) => { for (const z of [-1, 1]) for (let j = 0; j < 3; j++) { const p = hart(Math.PI + z * Math.PI * klem(k * 1.15)); if (k < 0.87) W.fx.licht({ x: p.x + (Math.random() - 0.5) * 0.35, y: p.y + (Math.random() - 0.5) * 0.35, z: p.z, vy: 0.05, wieg: 0.12, kleur: z < 0 ? '#ff8ab4' : '#ffc36a', maat: 0.75, maat2: 0.3, leven: 5.2 - k * 2.5, helder: 1.5, a: 0.8 }); } }, (x) => x);
    for (let i = 0; i < 90; i++) W.fx.licht({ ...(() => { const p = hart(Math.random() * 6.28); return { x: p.x, y: p.y, z: p.z }; })(), vy: -1.2 - Math.random() * 1.5, wieg: 0.7, kleur: i % 2 ? '#ff8ab4' : '#ffc36a', maat: 0.6, maat2: 0.3, vorm: 3, leven: 3.4, helder: 1.2 }); await s.wacht(2.6);
  }

  // ---------- ochtend ----------
  async s_ochtend(s, d) {
    const W = this.w, l = d.weg; W.allesBinnen(); this.g.muziek('stil'); W.shot({ p: [-4, 10, 46], l: [0, 6.6, -8], f: 36 }, 0); s.shot('dorp', 7); W.naarTijd('dageraad', 6); this.ramen(1); await s.wacht(1.6); this.g.speel('haan'); this.ui.titel('De zon komt op', `Dag ${this.st.ronde}`, 3.6); await s.wacht(d.wolven ? 3.4 : 4.4);
    if (d.wolven) { await this.poten(s, sporen(true)); await s.knip('plein', () => this.potenWeg?.()); }
    if (!l.length) { this.ui.titel('Iedereen is er nog', this.st.rustig ? 'De eerste nacht was veilig. Vanaf nu gaan de wolven op jacht.' : `Vannacht is er niemand gestorven. ${d.wolven === false ? sporen(false) : ''}`, 5); this.g.speel('goed'); if (Object.keys(d.raven || {}).length) { await s.wacht(2.2); await this.f_raven(s, d.raven); await s.knip('plein'); } this.g.muziek('dag'); for (const q of this.levend()) W.fx.knal(q.huis.groep.position.x, 7, q.huis.groep.position.z, ['#ffd27a', q.kleur], 16, 4); s.shot('plein', 6); await this.verzamel(s); this.kring().forEach((q, i) => W.wacht(i * 0.07).then(() => s.nu() && W.gebaar(q.id, 'juich', 2.2))); await s.wacht(2.4); await this.f_slapers(s); return this.gezien(); }
    this.g.muziek('droef');
    // Wie op dezelfde plek door de wolven gevonden is, krijgt samen één scène.
    const plekken = new Map(); for (const x of l) if (x.oorzaak === 'wolf') plekken.set(x.plek, [...(plekken.get(x.plek) || []), x]);
    for (const [plek, wie] of plekken) await this.gevonden(s, plek ?? wie[0].id, wie); for (const x of l) if (x.oorzaak !== 'wolf') await this.verlies(s, x);
    await this.f_raven(s, d.raven);
    const n = l.length, naam = (id) => this.naam(id); await s.knip('plein', () => { W.extra.intensity = 0; }); this.ui.titel(n === 1 ? `${this.naam(l[0].id)} is dood` : `${n} mensen zijn dood`, [...plekken].map(([plek, wie]) => `${lijst(wie.map((x) => naam(x.id)))}: vermoord ${waar(plek ?? wie[0].id, naam, wie.length === 1 ? wie[0].id : null)}`).concat(l.filter((x) => x.oorzaak !== 'wolf').map((x) => `${naam(x.id)}: ${{ gif: 'vergiftigd', pijl: `geraakt door een pijl ${waar(x.plek, naam, x.id)}`, liefde: 'stierf samen met de geliefde' }[x.oorzaak]}`)).join('. ') + '.', 4.6); W.naarTijd('dag', 5); this.verzamel(s); await s.wacht(4.5); await this.f_slapers(s); this.gezien();
  }
  // Van welke kant zie je dit huis vrij? Huizen op de tweede rij staan soms achter een ander.
  vrij(h, F) {
    const L = [...this.w.poppen.values()].filter((q) => q.huis !== h && q.huis.groep.visible).map((q) => q.huis.groep.position), ruim = ([dx, dz]) => { const [ax, , az] = F(dx, 0, dz), [bx, , bz] = F(2.2, 0, 3); return Math.min(...L.map((p) => { const u = klem(((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(ax + (bx - ax) * u - p.x, az + (bz - az) * u - p.z); }), 99); };
    const K = [[5.5, 18.5], [-3.5, 18.5], [1, 18.5], [-8, 16.5], [10, 16.5], [1, 14.5], [-6, 13], [8, 13], [3, 11.5], [-2, 11.5]], goed = K.find((k) => ruim(k) > 5) || K.map((k) => [ruim(k), k]).sort((a, b) => b[0] - a[0])[0][1];
    return goed;
  }
  // De plek waar de wolven toesloegen, met iedereen die er gevonden is.
  async gevonden(s, plek, wie) {
    const W = this.w, toren = plek === 'toren', ty = hoogte(TOREN.x, TOREN.z), h = toren ? null : this.q(plek).huis, g = h?.groep, F = (dx, y, dz) => { if (toren) return [TOREN.x - 3.4 + dx, ty + y, TOREN.z + 6 + dz]; const v = V(dx, y, dz).applyAxisAngle(V(0, 1, 0), g.rotation.y).add(g.position); return [v.x, v.y, v.z]; };
    const [vx, vz] = toren ? [] : this.vrij(h, F), A = toren ? { p: [16, ty + 3.4, -1], l: [TOREN.x + 2.4, ty + 5.4, TOREN.z], f: 42 } : { p: F(vx, 4.8, vz), l: F(2.2, 3.6, 0), f: 36 }, B = toren ? { p: [18.5, ty + 2.6, -3.5], l: [TOREN.x + 2.2, ty + 5, TOREN.z], f: 40 } : { p: F(2 + (vx - 2) * 0.55, 3.5, vz - 3), l: F(2.3, 3.6, 0), f: 35 };
    await s.knip(A, () => { h?.zetLicht(0, true); h?.breek(true); const e = F(-3.4, 3.6, 7.5); W.extra.color.set('#ffb98a'); W.extra.position.set(...e); W.extra.intensity = 17; }); s.shot(B, 7, uit); this.g.speel('kraak'); this.g.speel('kraai');
    for (let i = 0; i < 22; i++) { const [a, b, c] = F((Math.random() - 0.5) * 4.5, 0.4 + Math.random(), 2.6 + Math.random() * 1.4); W.fx.rook({ x: a, y: b, z: c, vy: 0.35, wieg: 0.4, kleur: '#b9b3c9', maat: 1.4, maat2: 3.4, leven: 5, a: 0.13, vorm: 1, draai: i }); }
    if (toren || wie.length > 1 || wie[0].id !== plek) { this.ui.titel(toren ? 'In de sterrentoren' : `In het huis van ${this.naam(plek)}`, wie.length > 1 ? `De wolven vonden hier ${wie.length} mensen.` : 'De wolven zijn hier geweest.', 2.4); await s.wacht(2.4); } else await s.wacht(1.5);
    for (const [i, x] of wie.entries()) { const q = this.q(x.id); this.ui.kaart({ naam: this.naam(x.id), kleur: q.kleur, rol: x.rol, tekst: `Vermoord door de wolven. Gevonden ${waar(plek, (id) => this.naam(id), x.id)}.` }); this.g.speel('weg'); this.ziel(q, F((i % 3 - 1) * 0.9, 3.4, 2.4)); await s.wacht(i ? 3.8 : 5); W.zetWeg(x.id); }
    this.ui.kaart(null); if (h && !wie.some((x) => x.id === plek)) h.zetLicht(1); await s.wacht(0.4);
  }
  // Verse pootafdrukken dwars over het plein: één spoor voor elke wolf die nog leeft, ook als er minder op jacht waren.
  // Het plein is van iedereen, dus je ziet niet waar ze vandaan komen.
  async poten(s, onder, kop = 'Verse pootafdrukken', duur = 3) {
    const W = this.w, n = Math.min(4, this.aantalWolven()), M = 13, groep = new THREE.Group(), geo = new THREE.PlaneGeometry(0.74, 0.74).rotateX(-Math.PI / 2), P = [];
    await s.knip({ p: [3.2, 4.6, 17.5], l: [0, 0.6, 8.4], f: 40 }, () => {
      W.scene.add(groep); for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) {
        const u = j / (M - 1), bocht = (q) => 10.6 - i * 1.25 + Math.sin(q * 4 + i * 1.7) * 0.32, x = lerp(-5.6, 5.8, u), dx = 0.1, a = Math.atan2(-(bocht(u + dx) - bocht(u)), 11.4 * dx) - Math.PI / 2, z = bocht(u) + (j % 2 ? 0.24 : -0.24);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pootbeeld(), color: '#1d1020', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, W.grond(x, z) + 0.09, z); m.rotation.y = a + (j % 2 ? 0.12 : -0.12); groep.add(m); P.push([m.material, 0.1 + j * 0.13 + i * 0.22]);
      }
      this.potenWeg = () => { groep.removeFromParent(); geo.dispose(); P.forEach(([m]) => m.dispose()); this.potenWeg = null; };
    });
    s.shot({ p: [2.4, 4.1, 16.6], l: [0.4, 0.5, 8.6], f: 38 }, 4, uit); this.g.speel('poten'); this.ui.titel(kop, onder, duur); s.tween(2.6, (k) => P.forEach(([m, t]) => (m.opacity = 0.9 * klem((k * 2.6 - t) / 0.18))), (x) => x); await s.wacht(duur + 0.3);
  }
  // Eén huis waar iemand niet meer opendoet.
  async verlies(s, x) {
    const W = this.w, q = this.q(x.id), P = x.oorzaak === 'pijl', h = ((P && this.q(x.plek)) || q).huis, g = h.groep, r = g.rotation.y, F = (dx, y, dz) => { const v = V(dx, y, dz).applyAxisAngle(V(0, 1, 0), r).add(g.position); return [v.x, v.y, v.z]; };
    const [vx, vz] = this.vrij(h, F); await s.knip({ p: F(vx, 4.8, vz), l: F(2.2, 3.6, 0), f: 36 }, () => { h.zetLicht(0, true); W.extra.color.set('#ffb98a'); W.extra.position.set(...F(-3.4, 3.6, 7.5)); W.extra.intensity = 17; }); s.shot({ p: F(2 + (vx - 2) * 0.55, 3.5, vz - 3), l: F(2.3, 3.6, 0), f: 35 }, 7, uit); this.g.speel(P ? 'schot' : x.oorzaak === 'gif' ? 'borrel' : 'zucht'); this.g.speel('kraai');
    if (P) await this.pijl(s, F, h);
    const mist = x.oorzaak === 'gif' ? '#7fd65a' : x.oorzaak === 'liefde' ? '#e88aac' : '#b9b3c9';
    for (let i = 0; i < 22; i++) { const [a, b, c] = F((Math.random() - 0.5) * 4.5, 0.4 + Math.random(), 2.6 + Math.random() * 1.4); W.fx.rook({ x: a, y: b, z: c, vy: 0.35, wieg: 0.4, kleur: mist, maat: 1.4, maat2: 3.4, leven: 5, a: 0.3, vorm: 1, draai: i }); if (x.oorzaak === 'liefde') W.fx.licht({ x: a, y: b + 3, z: c, vy: -0.5, wieg: 0.5, kleur: '#ff7aa5', maat: 0.55, leven: 4, vorm: 3, helder: 1.1 }); }
    await s.wacht(1.5); const oms = { gif: 'Er hangt een groene damp.' + (x.plek ? ` Gevonden ${waar(x.plek, (id) => this.naam(id), x.id)}.` : ''), liefde: 'De geliefden waren samen, en stierven samen.', pijl: `Geraakt door een pijl. Gevonden ${waar(x.plek, (id) => this.naam(id), x.id)}.` }[x.oorzaak];
    this.ui.kaart({ naam: this.naam(x.id), kleur: q.kleur, rol: x.rol, tekst: oms }); this.g.speel('weg'); this.ziel(q, F(0, 3.4, 2.4)); await s.wacht(5.6); this.ui.kaart(null); W.zetWeg(x.id); if (P && h !== q.huis) h.zetLicht(1); await s.wacht(0.4);
  }
  ziel(q, [x, y, z]) { const W = this.w; W.fx.knal(x, y, z, [q.kleur, '#dfe8ff'], 34, 2.2, { zw: -0.9, leven: 3 }); W.tween(3, (k) => { for (let i = 0; i < 2; i++) W.fx.licht({ x: x + Math.sin(k * 14 + i * 3.1) * 0.8, y: y + k * 9, z: z + Math.cos(k * 14 + i * 3.1) * 0.8, kleur: i ? '#dfe8ff' : q.kleur, maat: 0.6, maat2: 0.1, leven: 1.3, helder: 1.5 }); }, (t) => t); }

  // ---------- dag en stemming ----------
  async s_dag(s) {
    const W = this.w; W.naarTijd('dag', 3); this.ramen(1); this.g.muziek('dag'); if (!this.kring().every((q) => q.buiten)) this.verzamel(s, true);
    this.ui.titel(this.st.rustig ? 'Leer elkaar kennen' : 'Wie is de wolf?', this.st.rustig ? 'Vertel wat je vannacht zag. Vandaag wordt er nog niemand weggestuurd.' : 'Vertel elkaar wat je vannacht zag. Klopt ieders verhaal?', 6);
    const R = [['plein', { p: [-9, 6, 22], l: [0, 2.6, -3], f: 36 }], [{ p: [12, 9, 34], l: [1, 4.4, -6], f: 36 }, { p: [4, 11, 40], l: [0, 5, -7], f: 36 }], [{ p: [7.5, 3.4, 13], l: [-1, 2, -3], f: 40 }, { p: [-1, 3.6, 14.5], l: [0, 2, -3], f: 40 }], [{ p: [-20, 12, 34], l: [-2, 4, -5], f: 36 }, { p: [-10, 14, 42], l: [0, 5, -6], f: 36 }]];
    // Kleine gesprekjes in de kring. Een computerspeler met een tekstballon gaat voor.
    (async () => { await s.wacht(3); while (s.nu()) { const l = this.kring(); if (l.length > 1 && !W.kijkt) { const q = l[Math.floor(Math.random() * l.length)], r = l[Math.floor(Math.random() * l.length)]; W.spreekt(q.id, 2.2 + Math.random() * 1.6); if (r !== q) W.wacht(1.2).then(() => s.nu() && W.gebaar(r.id, 'knik', 1)); } await s.wacht(1.4 + Math.random() * 2.4); } })();
    s.shot('plein', 4); await s.wacht(4); for (let i = 0; s.nu(); i++) { await s.shot(R[i % 4][1], 17, (k) => 0.5 - Math.cos(k * Math.PI) / 2); await s.shot(R[(i + 1) % 4][0], 7); }
  }
  async s_stem(s, d) {
    const W = this.w; this.gezichten(); W.naarTijd('schemer', 4); this.g.muziek('stem'); if (!this.kring().every((q) => q.buiten)) this.verzamel(s, true); this.g.speel('gong');
    this.ui.titel(d.uit ? 'Gelijke stand' : 'Tijd om te stemmen', d.uit ? `Kies tussen ${lijst(d.uit.map((x) => this.naam(x)))}.` : 'Wie moet Huilenbeek verlaten? Stem op je telefoon.', 6); if (d.uit) d.uit.forEach((id) => W.fx.knal(this.q(id).pop.g.position.x, 3, this.q(id).pop.g.position.z, this.q(id).kleur, 30, 3));
    s.shot('kring', 4); await s.wacht(4); for (; s.nu();) { await s.shot({ p: [-3, 4.8, 17.5], l: [0, 2.2, -2], f: 38 }, 12); await s.shot(SHOTS.kring, 12); }
  }
  async s_uitslag(s, d) {
    const W = this.w; this.gezichten(); W.naarTijd('schemer', 1); if (!W.poppen.size) return this.gezien(); const terug = [...d.weg.map((x) => x.id)]; // de weggestemde staat nog in de kring
    const l = this.st.spelers.filter((p) => (p.leeft && !this.st.moe?.includes(p.id)) || terug.includes(p.id)).map((p) => this.q(p.id)); if (!l.every((q) => q.buiten)) l.forEach((q, i) => { const p = W.kringPlek(i, l.length); q.buiten = true; q.pop.g.visible = true; W.zetPop(q, ...p); });
    this.g.muziek('stil'); s.shot({ p: [0.5, 5.2, 18.5], l: [0, 2.6, -2.4], f: 38 }, 1.6); this.ui.titel('De lichtjes kiezen', 'Niemand ziet welk lichtje van wie is.', 2.6); this.g.speel('trom'); this.ui.tellers({}); await this.stemvuur(s, l);
    // Uit de krans vliegen gouden lichtjes, alleen het aantal per persoon klopt met de stemming.
    const tel = {}, sm = Object.entries(d.tel).sort((a, b) => a[1] - b[1]).flatMap(([op, n]) => Array(n).fill(op)), stap = klem(6 / (sm.length || 1), 0.3, 0.7);
    for (const op of sm) { const b = this.q(op); if (!b) continue; const e = b.pop.g.position, kl = '#ffd58a', a = Math.random() * 6.28; this.g.speel('keus'); W.kijkNaar(op);
      W.tween(0.8, (k) => { const x = lerp(Math.sin(a) * 1.5, e.x, k), z = lerp(Math.cos(a) * 1.5, e.z, k), y = lerp(4.2, 2.6, k) + Math.sin(k * Math.PI) * 1.3; for (let i = 0; i < 2; i++) W.fx.licht({ x: x + (Math.random() - 0.5) * 0.15, y: y + (Math.random() - 0.5) * 0.15, z, kleur: kl, maat: 0.8, maat2: 0.1, leven: 0.55, helder: 1.9 }); }).then(() => { if (!s.nu()) return; tel[op] = (tel[op] || 0) + 1; this.ui.tellers({ ...tel }); W.fx.knal(e.x, 2.6, e.z, [kl, b.kleur], 14, 2.6); }); await s.wacht(stap); }
    await s.wacht(0.9); this.wv.aan = 0; for (let i = 0; i < 24; i++) W.fx.licht({ x: Math.sin(i) * 1.5, y: 4.2, z: Math.cos(i) * 1.5, vy: 1.6 + Math.random() * 2, wieg: 0.6, kleur: '#ffd58a', maat: 0.5, maat2: 0.05, leven: 1.8, helder: 1.6 }); await s.wacht(0.9);
    if (!d.weg.length) { this.ui.titel(d.herstem ? 'Gelijke stand' : 'Niemand hoeft te gaan', d.herstem ? 'Er komt één nieuwe stemming.' : d.gelijk ? 'Het dorp komt er niet uit.' : d.blijft ? 'De meeste mensen willen niemand wegsturen.' : 'Het dorp laat iedereen blijven.', 3.6); await s.wacht(3.8); this.ui.tellers(null); return this.gezien(); }
    const x = d.weg[0], q = this.q(x.id), P = q.pop.g.position.clone(); W.kijkNaar(x.id); W.gebaar(x.id, 'schrik'); this.ui.titel(`${this.naam(x.id)} moet gaan`, '', 3); this.g.speel('gong'); await s.shot({ p: [P.x * 0.55 + 0.6, 3, P.z + 8.6], l: [P.x, 1.7, P.z], f: 32 }, 1.9); W.gebaar(x.id, 'droef'); await s.wacht(1.2); this.ui.tellers(null);
    // de lange weg over de brug, door de poort
    const bz = beekZ(PAD_X), lp = W.loop(q, [[P.x, P.z], [P.x * 0.6 + (P.x < 0 ? -2.4 : 2.4) * (Math.abs(P.x) < 3 ? 1 : 0), 4.2], [1.2, 10.5], [PAD_X, 16], [PAD_X, bz], [PAD_X + 0.3, 26], [PAD_X + 0.6, POORT_Z + 3]], 5.4); this.g.speel('stappen');
    const T = q.pop.g; let kijk = true, kt = 0; W.tween(14, () => { if (kijk && s.nu()) { const dt = W.t - (kt || W.t); kt = W.t; W.camNu.l.lerp(V(T.position.x, T.position.y + 1.4, T.position.z), 1 - Math.exp(-3.5 * dt)); } }, (k) => k); W.snij(); const c0 = W.camNu.p.clone(), f0 = W.camNu.f; await s.tween(3.2, (k) => { W.camNu.p.lerpVectors(c0, V(-5.5, 4.6, 15.5), k); W.camNu.f = lerp(f0, 40, k); });
    // buiten de poort, met het dorp op de achtergrond
    await s.klaar(W.zwart(true, 0.3)); kijk = false; W.shot({ p: [PAD_X + 3.4, 2.5, POORT_Z + 10.5], l: [PAD_X + 0.6, 2.7, POORT_Z], f: 40 }, 0); W.zwart(false, 0.4); s.shot({ p: [PAD_X + 2.6, 2.2, POORT_Z + 9.2], l: [PAD_X + 0.7, 2.2, POORT_Z + 2], f: 38 }, 6, uit); W.extra.color.set('#ffc08a'); W.extra.position.set(PAD_X + 3.5, 5, POORT_Z + 7); W.extra.intensity = 26; await s.klaar(lp); await s.wacht(0.5); kijk = false;
    W.kijkNaar(null); this.draaiNaar(q, V(PAD_X - 1, 0, POORT_Z - 12)); await s.wacht(0.9); W.gebaar(x.id, 'zwaai'); await s.wacht(1.3); W.gebaar(x.id, 'droef'); this.draaiNaar(q, V(PAD_X + 2.6, 0, POORT_Z + 9.2)); await s.wacht(0.7); const gx = T.position.x, gz = T.position.z, gy = T.position.y;
    if (x.rol === 'wolf') { // vermomming valt af
      this.g.speel('omslag'); W.schud = 0.35; W.fx.knal(gx, gy + 1.2, gz, ['#ff6a4a', '#ffd27a'], 70, 6); for (let i = 0; i < 26; i++) W.fx.rook({ x: gx + (Math.random() - 0.5), y: gy + 0.6 + Math.random(), z: gz + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: 1, rem: 2.4, kleur: '#4a3a55', maat: 1.6, maat2: 3.6, leven: 1.8, a: 0.55, vorm: 1, draai: i }); T.visible = false; const w = W.wolven[0]; w.g.visible = true; w.g.position.copy(T.position); w.g.rotation.y = 0.75; await s.wacht(0.5); w.zetHuil(1); this.g.speel('huil'); this.ui.kaart({ naam: this.naam(x.id), kleur: q.kleur, rol: x.rol, tekst: 'Onder de mantel zat een vacht.' }); await s.wacht(4); w.zetHuil(0); await s.wacht(0.4); W.loop(w, [[gx, gz], [gx - 4, gz + 3], [gx - 16, gz + 12]], 10, 2); await s.wacht(1.6);
    }
    else if (x.rol === 'nar') { // precies wat de nar wilde
      this.g.speel('goed'); this.ui.kaart({ naam: this.naam(x.id), kleur: q.kleur, rol: x.rol, tekst: 'Precies wat de nar wilde. De nar wint, en de wolven zijn er nog.' });
      for (let i = 0; i < 5; i++) { W.gebaar(x.id, 'juich'); if (i % 2) this.g.speel('plop'); this.confetti(gx, gy + 3, gz, 34); await s.wacht(0.95); } W.gebaar(x.id, 'zwaai'); await s.wacht(0.8); W.loop(q, [[gx, gz], [gx - 2, gz + 3], [gx - 9, gz + 9]], 4.4); await s.wacht(1.8);
    }
    else { this.g.speel('weg'); this.ui.kaart({ naam: this.naam(x.id), kleur: q.kleur, rol: x.rol, tekst: x.rol ? 'Geen wolf. Het dorp heeft zich vergist.' : 'De poort valt dicht. Niemand weet wie dit echt was.' }); await s.wacht(2.6); W.loop(q, [[gx, gz], [gx - 2, gz + 3], [gx - 9, gz + 9]], 3); await s.wacht(2.4); }
    this.ui.kaart(null); T.visible = false; q.loopId++; W.zetWeg(x.id); for (const y of d.weg.slice(1)) await this.verlies(s, y); await s.wacht(0.3); this.gezien();
  }
  confetti(x, y, z, n) { const W = this.w; for (let i = 0; i < n; i++) W.fx.licht({ x: x + (Math.random() - 0.5) * 3, y: y + Math.random() * 1.4, z: z + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 2.4, vy: -0.7 - Math.random(), vz: (Math.random() - 0.5) * 1.6, wieg: 1, kleur: ['#b98cf0', '#ffd766', '#ef7fa3', '#6fcf8a'][i % 4], maat: 0.36, maat2: 0.26, leven: 3, helder: 1.05 }); }
  draaiNaar(q, v) { const p = q.pop.g.position; return this.w.draai(q, Math.atan2(v.x - p.x, v.z - p.z)); }

  // ---------- einde ----------
  async s_einde(s, d) {
    // Eerst het feest en de rollen, daarna vanzelf één keer de terugblik.
    if (!this.st.fase.data.gezien && this.st.terugblik?.length) s.wacht(13).then(() => this.ui.blikVraag(true));
    const W = this.w, nar = this.st.spelers.find((p) => p.rol === 'nar')?.id, win = d.winnaars.filter((id) => d.kant === 'dorp' || id !== nar || d.winnaars.length < 2 || d.kant === 'geliefden').map((id) => this.q(id)).filter(Boolean); W.allesBinnen();
    const kring = (l) => l.forEach((q, i) => { q.pop.g.visible = true; q.buiten = true; W.zetPop(q, ...W.kringPlek(i, l.length)); });
    if (d.kant === 'dorp') { W.naarTijd('nacht', 5); this.ramen(1); this.g.muziek('feest'); kring(win); s.shot({ p: [0, 7, 34], l: [0, 8.5, -8], f: 42 }, 5); const K = ['#ff6a5a', '#ffd766', '#7fd0ff', '#b98cf0', '#8df08a', '#ff9ac0']; for (let i = 0; s.nu(); i++) { win.forEach((q, j) => W.gebaar(q.id, (i + j) % 4 ? 'juich' : null)); if (i < 60 || i % 3 === 0) this.vuurpijl((Math.random() - 0.5) * 44, 17 + Math.random() * 8, -14 - Math.random() * 18, K[i % 6]); await s.wacht(0.75 + Math.random() * 0.4); if (i === 8) s.shot({ p: [-4, 11, 46], l: [0, 9.5, -8], f: 40 }, 20); } }
    if (d.kant === 'wolven') { W.naarTijd('rood', 4); s.tween(4, (k) => (W.scherm.bloed = k * 0.8)); this.g.muziek('wolven'); for (const q of W.poppen.values()) q.huis.zetLicht(0); W.zetLampen(0.2); W.vuurdoel = 0.5; W.extra.color.set('#ffb09a'); W.extra.position.set(1, 5, 13); W.extra.intensity = 26; const P = [[-3.4, 3, 0.7], [3.6, 2.6, -0.7], [-5.6, -1.2, 1.2], [5.6, -1.6, -1.2], [-2.7, -4.6, 0.5], [2.9, -4.8, -0.5]], roedel = W.wolven.slice(0, Math.max(1, win.length)); roedel.forEach((w, i) => { const [x, z, a] = P[i]; w.g.visible = true; w.g.position.set(x, W.grond(x, z), z); w.g.rotation.y = a * 0.4; w.zetZit(1); }); s.shot({ p: [0, 2.8, 13.5], l: [0, 3.4, -6], f: 46 }, 6); for (let i = 0; s.nu(); i++) { await s.wacht(1.6); this.g.speel('huil'); for (const j of [i, i + 1]) roedel[j % roedel.length].zetHuil(1); await s.wacht(4); roedel.forEach((w) => w.zetHuil(0)); await s.wacht(4); if (i === 1) s.shot({ p: [-9, 7, 34], l: [0, 6, -8], f: 38 }, 20); } }
    if (d.kant === 'geliefden') { W.naarTijd('schemer', 4); this.ramen(1); this.g.muziek('liefde'); win.forEach((q, i) => { q.pop.g.visible = true; W.zetPop(q, i ? 0.75 : -0.75, 3.6, i ? -0.5 : 0.5); }); s.shot({ p: [0, 3, 14], l: [0, 2.2, 0], f: 34 }, 5); for (let i = 0; s.nu(); i++) { W.fx.licht({ x: (Math.random() - 0.5) * 3, y: 1.8, z: 3.4, vy: 1.2, wieg: 0.8, kleur: i % 2 ? '#ff8ab4' : '#ffc3d4', maat: 0.75, maat2: 0.4, vorm: 3, leven: 3.6, helder: 1.1 }); await s.wacht(0.16); } }
    if (d.kant === 'niemand') { W.naarTijd('nacht', 4); this.g.muziek('droef'); for (const q of W.poppen.values()) q.huis.zetLicht(0); W.vuurdoel = 0.1; s.shot('dorp', 5); }
  }
  vuurpijl(x, y, z, kl) { const W = this.w; this.g.speel('pijl'); W.tween(0.9, (k) => W.fx.licht({ x: x + Math.sin(k * 20) * 0.1, y: 2 + (y - 2) * k, z, kleur: '#ffd9a0', maat: 0.5, maat2: 0.05, leven: 0.5, helder: 1.6 }), uit).then(() => { this.g.speel('knal'); W.fx.knal(x, y, z, [kl, kl, kl, '#ffe0a0'], 150, 12, { leven: 2.2, maat: 0.95, maat2: 0.18, rem: 1.5, zw: 2.4, helder: 1.1 }); for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1); W.wacht(0.25 + Math.random() * 0.5).then(() => W.fx.licht({ x: x + Math.sin(b) * Math.cos(a) * 4.6, y: y + Math.cos(b) * 4.6 - 0.6, z: z + Math.sin(b) * Math.sin(a) * 4.6, vy: -1.2, kleur: '#fff0c8', maat: 0.8, maat2: 0.1, leven: 0.7 + Math.random(), helder: 2 })); } W.fx.licht({ x, y, z, kleur: kl, maat: 13, maat2: 4, leven: 0.4, a: 0.22 }); }); }
}
export { Wereld, ROLES };
Object.assign(Regie.prototype, nachtscenes, terugblik);
