// Nachtscènes waarvan de aantallen kloppen met het potje: wandelaars, wolven en de slotenmaker.
// Ze worden aan de Regie toegevoegd. Alles speelt op vaste plekken met naamloze figuren.
import { hoogte, beekZ, PAD_X, ROTS } from './wereld.js';
import { lerp, klem } from './util.js';

const R = () => Math.random() - 0.5;
// Omtrek van een sleutel: oog, steel en baard.
const SLEUTEL = [];
for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283; SLEUTEL.push([-4.6 + Math.cos(a) * 1.9, Math.sin(a) * 1.9], [-4.6 + Math.cos(a) * 1.35, Math.sin(a) * 1.35]); }
for (let i = 0; i < 40; i++) SLEUTEL.push([-2.7 + i * 0.2, 0.16], [-2.7 + i * 0.2, -0.16]);
for (const [x, h] of [[3.4, 1.7], [4.9, 1.35]]) for (let i = 1; i < 9; i++) SLEUTEL.push([x, (-h * i) / 8], [x + 0.35, (-h * i) / 8]);
for (const p of SLEUTEL) { p[0] *= 1.75; p[1] *= 1.75; }

// Omtrek van een gespannen boog, en van de pijl die erop ligt. De punt wijst naar rechts.
const BOOG = [], PIJL = [];
for (let i = 0; i <= 46; i++) { const a = (i / 46 - 0.5) * 2.5; BOOG.push([-3.4 + Math.cos(a) * 6.2, Math.sin(a) * 6.6]); }
for (let i = 0; i <= 18; i++) for (const k of [-1, 1]) BOOG.push([-1.45 - (1 - i / 18) * 2.9, k * (i / 18) * 6.25]);
for (let i = 0; i <= 44; i++) PIJL.push([-4.4 + i * 0.22, 0]);
for (let i = 1; i < 6; i++) for (const k of [-1, 1]) PIJL.push([5.4 - i * 0.24, k * i * 0.17], [-4.4 - i * 0.16, k * i * 0.17], [-3.9 - i * 0.16, k * i * 0.17]);

export const nachtscenes = {
  // Afwisseling: elk potje begint ergens anders en elke nacht schuift een plek op, dus nooit twee
  // nachten achter elkaar hetzelfde beeld.
  kies(l, soort) { return l[(Math.floor(this.zaad * 997 * soort) + this.st.ronde) % l.length]; },
  lot(i) { const x = Math.sin((this.zaad + this.st.ronde * 1.7 + i) * 127.1) * 43758.5453; return x - Math.floor(x); },
  // Hoeveel wolven er nog leven. Blijven rollen geheim, dan is dat het aantal van het begin: zo verraadt de tv niets.
  aantalWolven() {
    const dood = this.st.spelers.filter((p) => !p.leeft && p.rol === 'wolf').length;
    return Math.max(1, Math.min(this.w.wolven.length, this.st.samenstelling.wolven - dood));
  },

  // Precies zoveel lichtjes als er mensen op pad zijn. Wie het zijn, is niet te zien.
  async f_schimmen(s, n) {
    const W = this.w;
    const gaan = (i, pad, snel) => {
      const f = W.schim(i), [x, z] = pad[0];
      f.g.visible = true; f.g.position.set(x, W.grond(x, z), z); f.g.rotation.y = Math.atan2(pad[1][0] - x, pad[1][1] - z);
      return W.loop(f, pad, snel);
    };
    const licht = (i, kracht = 8) => {
      const f = W.schim(i), id = this.n; W.extra.color.set('#ffb25a');
      W.tween(7, () => { if (id !== this.n || !f.g.visible) return; const p = f.g.position, a = f.g.rotation.y; W.extra.position.set(p.x + Math.sin(a) * 0.9, p.y + 1.5, p.z + Math.cos(a) * 0.9); W.extra.intensity = kracht; }, (x) => x);
    };
    this.g.muziek('sluip');
    if (!n) await this.leegstraat(s);
    else {
      const [a, b] = this.kies([
        [{ p: [-3.5, 6.4, 25], l: [0.5, 1.8, 0], f: 37 }, { p: [2.5, 5.2, 22.5], l: [0, 1.7, 1], f: 37 }],
        [{ p: [9, 4.6, 21], l: [-1, 1.8, 0.5], f: 40 }, { p: [4, 4, 20], l: [-1.4, 1.7, 1], f: 38 }],
        [{ p: [-10, 8, 21], l: [0, 1.2, 0], f: 39 }, { p: [-6.5, 6.4, 20.5], l: [0.4, 1.4, 0.6], f: 37 }],
      ], 3);
      await s.knip(a, () => {
        this.schoon2(); W.zetLampen(0.6); W.vuurdoel = 0.55;
        // Ieder een eigen baan over het plein, om en om van links en van rechts.
        for (let i = 0; i < n; i++) {
          const kant = i % 2 ? -1 : 1, u = n === 1 ? 0.75 : ((i * 7 + 3) % n) / (n - 1), z = n === 2 ? [7.5, 3.6][i] : lerp(-6, 10.5, Math.min(1, u)), schuin = (this.lot(20 + i) - 0.5) * 5, X = 12.5 - Math.abs(z) * 0.18, begin = lerp(0.95, 0.05, ((i * 5 + 1) % n) / n);
          gaan(i, W.omVuur([[-kant * X * begin, z - schuin * 0.5], [0, z], [kant * X, z + schuin * 0.5]]), 2.1 + this.lot(60 + i) * 0.9);
        }
      });
      licht(n > 1 ? 1 : 0, 11);
      this.ui.onder(n === 1 ? 'Eén iemand gaat stilletjes de straat op.' : this.kies(['Overal gaan stille lichtjes de straat op.', `${n} lichtjes glippen naar buiten.`, 'Deuren gaan open. Niemand zegt iets.'], 5));
      this.g.speel('deur'); this.g.speel('sluipen'); await s.shot(b, 6, (k) => k);
    }
    if (this.st.spelers.some((p) => !p.leeft)) return this.f_geesten(s);
    if (!n) return;
    // Een ontmoeting kan alleen als er minstens twee mensen buiten zijn. Anders kijkt er iemand achterom.
    if (n > 1 && (this.st.ronde + Math.floor(this.zaad * 3)) % 3) {
      const [cam, naar, tekst, [x, z]] = this.kies(this.trefpunten(), 7);
      await s.knip(cam, () => { this.schoon2(); gaan(0, [[x - 6, z], [x - 3.4, z + 0.3], [x - 0.95, z]], 2.3); gaan(1, [[x + 6.4, z], [x + 3.5, z - 0.3], [x + 0.95, z]], 2.3); });
      licht(0); this.ui.onder(tekst); s.shot(naar, 6, (k) => k); await s.wacht(2.9); this.g.speel('zucht'); await s.wacht(2.8);
    } else {
      const bz = beekZ(PAD_X), y = W.grond(PAD_X, bz);
      await s.knip({ p: [PAD_X - 1.6, y + 1.5, bz + 7.4], l: [PAD_X + 0.1, y + 1.35, bz - 0.5], f: 32 }, () => { this.schoon2(); W.zetLampen(0.25); W.lampen = 0.25; W.vuurdoel = 0.5; gaan(0, [[PAD_X + 0.1, bz + 2.6], [PAD_X, bz + 0.6], [PAD_X, bz - 1.6]], 1.7); });
      licht(0, 3); this.ui.onder('Heeft iemand jou gezien?'); s.shot({ p: [PAD_X - 1.2, y + 1.6, bz + 5.2], l: [PAD_X, y + 1.35, bz - 1.4], f: 30 }, 4.6, (k) => k);
      await s.wacht(2.4); this.g.speel('uil'); W.draai(W.schim(0), -0.12, 0.7); await s.wacht(2.4);
    }
    W.extra.intensity = 0;
  },

  // Niemand op pad: alleen wind, dwarrelend blad en een leeg plein.
  async leegstraat(s) {
    const W = this.w;
    await s.knip({ p: [6.4, 3.4, 18.6], l: [-1.5, 2.4, 0], f: 40 }, () => { this.schoon2(); W.zetLampen(0.45); W.vuurdoel = 0.35; W.wind = 2.2; });
    this.ui.onder(this.kies(['Vannacht durft niemand naar buiten.', 'De straten blijven leeg.', 'Alleen de wind loopt over het plein.'], 5)); this.g.speel('uil');
    const cam = s.shot({ p: [3.4, 2.5, 16.4], l: [-1, 2.6, -1], f: 38 }, 6, (k) => k);
    for (let i = 0; i < 40 && s.nu(); i++) {
      const blad = i % 3 === 0;
      W.fx.rook({ x: -11 + Math.random() * 4, y: 0.4 + Math.random() * 1.6, z: Math.random() * 13 - 2, vx: 5 + Math.random() * 3, vy: 0.2, wieg: 0.6, kleur: blad ? '#a8643a' : '#8f86ab', maat: blad ? 0.18 : 1.6, maat2: blad ? 0.18 : 3.4, leven: 3, a: blad ? 0.9 : 0.08, vorm: blad ? 0 : 1, draai: i });
      await s.wacht(0.13);
    }
    await cam; W.wind = 1;
  },

  // De wolven wonen gewoon in het dorp. Ze komen van buiten beeld, van twee kanten tegelijk, zodat niemand
  // ziet uit welk huis. Op een vaste plek valt de mantel af, precies zo vaak als er nog wolven zijn.
  async f_wolven(s) {
    const W = this.w, n = this.aantalWolven(), wl = W.wolven.slice(0, n), een = n === 1, k = W.ketelPlek;
    const P = this.kies([
      { c: [0.6, 8.4], p: [4.6, 2.0, 17.2], l: [0.4, 1.9, 7], f: 40, tekst: 'Op het plein' },
      { c: [-18.2, 13], p: [-10.2, 2.2, 21], l: [-18.6, 2.6, 12], f: 42, tekst: 'Onder de oude linde' },
      { c: [k.x + 0.5, k.z + 3.8], p: [k.x - 3.4, 2.5, k.z + 12.4], l: [k.x + 0.6, 2.7, k.z - 1], f: 42, tekst: 'Aan de rand van het bos' },
      { c: [-26.4, -10.4], p: [-19.8, 2.2, -0.8], l: [-27.6, 3.4, -13], f: 46, tekst: 'Bij de molen' },
    ], 11);
    // `op(a, b)`: a naar rechts en b naar achteren, gezien vanuit de camera
    const dx = P.l[0] - P.p[0], dz = P.l[2] - P.p[2], L = Math.hypot(dx, dz), D = [dx / L, dz / L], op = (a, b) => [P.c[0] - D[1] * a + D[0] * b, P.c[1] + D[0] * a + D[1] * b];
    const y = W.grond(...P.c), hoog = ([a, b, c]) => [a, y + b, c], naar = Math.atan2(-D[0], -D[1]), plek = wl.map((_, i) => op((i - (n - 1) / 2) * (n > 3 ? 1.45 : 1.9), (i % 2) * 1.1)), M = wl.map((_, i) => W.mantel(i));
    await s.knip({ p: hoog(P.p), l: hoog(P.l), f: P.f }, () => {
      this.schoon2(); W.naarTijd('rood', 5); W.zetLampen(0.15); W.vuurdoel = 0.3;
      M.forEach((f, i) => { const kant = i % 2 ? 1 : -1, a = op(kant * (8.5 + i * 0.8), 1.5 - i * 0.4); f.g.visible = true; f.g.scale.setScalar(1.05); f.g.position.set(a[0], W.grond(...a), a[1]); W.loop(f, [a, op(kant * 4.4, 0.4), plek[i]], 3.7).then(() => s.nu() && W.draai(f, naar, 0.35)); });
    });
    this.g.muziek('wolven'); this.g.speel('sluipen'); this.ui.onder(`${P.tekst} ${een ? 'wacht iemand op de maan.' : 'komen ze bij elkaar.'}`); s.tween(5, (k) => (W.scherm.bloed = k * 0.7));
    const e = op(-2.4, -3.4); W.extra.color.set('#ff9a78'); W.extra.position.set(e[0], y + 2.7, e[1]); W.extra.intensity = 24;
    const k0 = een ? 0.42 : n > 3 ? 0.12 : 0.28; s.shot({ p: hoog([lerp(P.p[0], P.c[0], k0), Math.max(1.5, lerp(P.p[1], 1.7, k0) - 0.3), lerp(P.p[2], P.c[1], k0)]), l: hoog([P.c[0], 1.75, P.c[1]]), f: P.f - 4 }, 5.2);
    await s.wacht(3);
    // De mantels trillen, ogen lichten op, en dan vallen ze.
    this.g.speel('gedaante'); this.g.speel('grom'); this.ui.onder(een ? 'Dan valt de mantel.' : 'Dan vallen de mantels.');
    s.tween(1 + n * 0.32, (k) => M.forEach((f, i) => {
      if (!f.g.visible) return; f.g.rotation.z = Math.sin(W.t * 34 + i) * 0.035 * k; const [x, z] = plek[i], h = W.grond(x, z) + 1.72;
      for (const q of [-0.12, 0.12]) W.fx.licht({ x: x + Math.cos(naar) * q + Math.sin(naar) * 0.38, y: h, z: z - Math.sin(naar) * q + Math.cos(naar) * 0.38, kleur: '#ffb02e', maat: 0.2 * k, maat2: 0.1, leven: 0.1, helder: 2 });
    }), (k) => k);
    wl.forEach((w, i) => W.wacht(1 + i * 0.32).then(() => {
      if (!s.nu()) return; const [x, z] = plek[i], h = W.grond(x, z); M[i].g.visible = false; W.schud = 0.22; W.fx.knal(x, h + 1.1, z, ['#ff6a4a', '#ffd27a'], 34, 4.5);
      for (let j = 0; j < 16; j++) W.fx.rook({ x: x + R(), y: h + 0.4 + Math.random() * 1.2, z: z + R(), vx: R() * 3.4, vz: R() * 3.4, vy: 0.8, rem: 2.4, kleur: '#4a3a55', maat: 1.3, maat2: 3, leven: 1.4, a: 0.5, vorm: 1, draai: j });
      w.g.visible = true; w.loop = 0; w.g.position.set(x, h, z); w.g.rotation.y = naar + (i - (n - 1) / 2) * 0.22; W.tween(0.7, (k) => w.g.scale.setScalar(lerp(0.55, 1.12, k)));
    }));
    await s.wacht(2.5 + n * 0.32); M.forEach((f) => (f.g.rotation.z = 0));
    // Laag langs de camera over het plein, van links of van rechts.
    const z = this.kies([1, -1], 13); this.ui.onder(een ? 'De wolf is wakker.' : 'De wolven zijn wakker.');
    await s.knip({ p: [-2.2 * z, 2.0, 13.4], l: [3 * z, 1.5, 8.6], f: 46 }, () => { W.extra.intensity = 0; wl.forEach((w, i) => { const d = [0, 0.9, -0.9, 0.3, 1.3, -0.5][i]; w.g.scale.setScalar(1.12); W.loop(w, [[(14 + i * 1.7) * z, 6 + d * 0.6], [(7 + d) * z, 9.4 + d * 0.5], [(0.6 + d) * z, 8.4 + d * 0.4], [(-7.5 + d) * z, 4.4 + i * 0.4], [-9.5 * z, -5]], 9.8, 2); }); });
    this.g.speel('poten'); s.shot({ p: [-3.6 * z, 1.8, 13], l: [-0.6 * z, 1.6, 8.2], f: 48 }, 2.4); await s.wacht(2.2 + n * 0.14);
    // Huilen op de rots, met de hele roedel voor de maan.
    const rx = ROTS.x + 0.5, rz = ROTS.z + 2, ry = hoogte(rx, rz) + 0.1, A = 24, wijd = een ? 0 : 5, plaats = [[0, 0, 1.25], [-2.3, 1.1, 1.0], [2.2, 1.0, 1.0], [-3.9, 2.4, 0.9], [3.7, 2.2, 0.92], [0.4, 2.6, 0.86]], cam = [rx + 0.25 * A, ry + 2.3 - 0.142 * A, rz + A];
    await s.knip({ p: cam, l: [rx, ry + 1.7, rz], f: 21 + wijd }, () => wl.forEach((w, i) => { const [a, b, g] = plaats[i], x = rx + a, q = rz + b; w.loopId = (w.loopId || 0) + 1; w.loop = 0; w.g.visible = true; w.g.scale.setScalar(g); w.g.position.set(x, hoogte(x, q) + 0.05, q); w.g.rotation.y = 1.25 - Math.sign(a) * 0.5; if (i % 2) w.zetZit(1); }));
    this.ui.onder(this.st.rustig ? 'Vannacht kijken ze alleen nog rond.' : this.kies(['Huilenbeek houdt de adem in.', 'Hier slaapt niemand nog echt.', 'Morgen is het dorp misschien kleiner.'], 17));
    s.shot({ p: cam, l: [rx, ry + 2, rz], f: 16.5 + wijd }, 6.5, (k) => k); await s.wacht(1); this.g.speel('huil'); wl.forEach((w, i) => W.wacht(i * 0.45).then(() => s.nu() && w.zetHuil(1)));
    await s.wacht(3.9); wl.forEach((w) => w.zetHuil(0)); await s.wacht(1.2); this.g.muziek('nacht');
  },

  // De slotenmaker loopt met rammelende sleutels over straat. Boven het dorp draait een sleutel van licht om.
  // Welke deur er dichtgaat, blijft geheim.
  async f_slot(s) {
    const W = this.w, f = W.slotenmaker;
    await s.knip({ p: [-1.6, 2.1, 18.6], l: [2.4, 1.6, 11], f: 36 }, () => { this.schoon2(); W.zetLampen(0.7); W.vuurdoel = 0.6; f.g.visible = true; W.loop(f, [[9.5, 9.5], [4.4, 12.2], [1.2, 13.4], [-7, 12]], 2.1); });
    this.ui.onder('Rammelende sleutels gaan door de straat.'); this.g.speel('stappen'); W.extra.color.set('#ffcf8a');
    s.tween(5, () => { if (!f.g.visible) return; const p = f.g.position; W.extra.position.set(p.x - 0.6, p.y + 2.2, p.z + 1.6); W.extra.intensity = 6; }, (k) => k);
    s.shot({ p: [-3, 1.9, 18.2], l: [0.6, 1.5, 12.4], f: 33 }, 4.8, (k) => k); await s.wacht(4.6);
    await s.knip({ p: [-1, 12, 46], l: [0, 10.6, -6], f: 38 }, () => { W.extra.intensity = 0; f.g.visible = false; }); this.ui.onder('Eén deur gaat vannacht niet meer open.');
    let vorig = 0, klik = false, dicht = false;
    await s.tween(5.6, (k) => {
      if (W.t - vorig < 0.05) return; vorig = W.t; const zicht = klem(k * 3.2), d = klem((k - 0.52) / 0.14), hoek = (d * d * (3 - 2 * d) * Math.PI) / 2;
      if (d > 0 && !klik) { klik = true; this.g.speel('slot'); }
      for (let i = 0; i < SLEUTEL.length * zicht; i++) { const [x, y] = SLEUTEL[i]; W.fx.licht({ x: x + R() * 0.12, y: 17.5 + y * Math.cos(hoek), z: -2 + y * Math.sin(hoek), kleur: i % 4 ? '#ffc862' : '#fff0c0', maat: 0.62, maat2: 0.3, leven: 0.28, helder: k > 0.62 ? 1.7 : 1.25, a: 0.8 * klem((1 - k) * 8) }); }
      if (d < 1 || dicht) return; dicht = true; this.ramen(0.35);
      for (let i = 0; i < 110; i++) W.fx.licht({ x: SLEUTEL[i][0], y: 17.5, z: -2, vy: -1.4 - Math.random() * 2, vx: R() * 2, wieg: 0.7, kleur: '#ffc862', maat: 0.5, maat2: 0.1, leven: 2.6, helder: 1.6 });
    }, (k) => k); this.ramen(0.85);
  },

  // De stroper ligt op de loer bij de hooibergen. Boven het dorp spant zich een boog van licht.
  // In welk huis hij woont, blijft geheim.
  async f_loer(s) {
    const W = this.w, f = W.stroper, x = 16.5, z = 13.9, y = W.grond(x, z), e = W.extra;
    await s.knip({ p: [x - 3.4, y + 1.7, z + 6.4], l: [x + 0.7, y + 1.2, z], f: 34 }, () => { this.schoon2(); W.zetLampen(0.6); W.vuurdoel = 0.6; f.g.visible = true; f.g.position.set(x, y, z); f.g.rotation.y = -0.75; });
    this.ui.onder('Iemand ligt op de loer en houdt de adem in.'); this.g.speel('uil'); e.color.set('#a9c4ff'); e.position.set(x - 2.2, y + 2.8, z + 2.4); e.intensity = 9;
    s.tween(4.8, (k) => { if (!f.g.visible) return; const t = k * 4.8; f.g.rotation.y = -0.75 + Math.sin(t * 0.9) * 0.35; f.g.position.y = y - 0.16 * klem(t - 1.4) + Math.sin(t * 2.4) * 0.012; }, (k) => k);
    s.shot({ p: [x - 2.6, y + 1.4, z + 4.8], l: [x + 0.4, y + 1.15, z], f: 32 }, 4.8, (k) => k); await s.wacht(4.6);
    await s.knip({ p: [-1, 12, 46], l: [0, 11.6, -6], f: 40 }, () => { e.intensity = 0; f.g.visible = false; }); this.ui.onder('Wie vannacht de verkeerde deur kiest, loopt gevaar.');
    let vorig = 0, los = false;
    await s.tween(5.4, (k) => {
      if (W.t - vorig < 0.05) return; vorig = W.t; const zicht = klem(k * 3.4), weg = klem((k - 0.58) / 0.3), span = klem((k - 0.3) / 0.2) * (weg ? 0 : 1), a = klem((1 - k) * 7);
      if (weg && !los) { los = true; this.g.speel('schot'); W.schud = 0.12; }
      BOOG.forEach(([px, py], i) => { if (i < BOOG.length * zicht) W.fx.licht({ x: px - (i > 46 ? span * 1.1 * (1 - Math.abs(py) / 6.3) : 0) + R() * 0.1, y: 16.5 + py, z: -2, kleur: i > 46 ? '#cfe0ff' : '#9fd07a', maat: 0.58, maat2: 0.28, leven: 0.28, helder: 1.2, a: 0.8 * a }); });
      if (weg < 1) PIJL.forEach(([px, py], i) => { if (i < PIJL.length * zicht) W.fx.licht({ x: px - span * 1.1 + weg * weg * 46, y: 16.5 + py + weg * 4 - weg * weg * 9, z: -2, kleur: '#ffdf9a', maat: 0.6, maat2: 0.2, leven: weg ? 0.5 : 0.28, helder: 1.6, a: 0.85 }); });
    }, (k) => k);
  },
  // Een wolf sluipt voorbij en huilt. Dan valt het vel af, en staat daar de nar. Wie de nar is, blijft geheim.
  async f_nar(s) {
    const W = this.w, w = W.wolven[0], f = W.nar, e = W.extra, X = -1.2, Z = 9.2, y = W.grond(X, Z);
    await s.knip({ p: [3.4, 2.1, 17.6], l: [-2.2, 1.6, 9], f: 38 }, () => { this.schoon2(); W.zetLampen(0.45); W.vuurdoel = 0.4; w.g.visible = true; w.g.scale.setScalar(1.05); W.loop(w, [[-11, 6.4], [-6, 8.4], [X, Z]], 2.9, 1); });
    this.ui.onder('Daar sluipt een wolf door de straat.'); this.g.speel('sluipen'); e.color.set('#a9b8ff'); e.position.set(1, y + 3.4, Z + 4); e.intensity = 12; s.shot({ p: [2, 1.9, 16.2], l: [-1.4, 1.5, 9], f: 35 }, 4.6, (k) => k); await s.wacht(4);
    W.draai(w, 0.55, 0.4); w.zetHuil(1); this.g.speel('huil'); await s.wacht(2.6); w.zetHuil(0); await s.wacht(0.5);
    this.g.speel('plop'); w.g.visible = false; f.g.visible = true; f.loop = 0; f.g.position.set(X, y, Z); f.g.rotation.y = 0.4; W.schud = 0.12; W.fx.knal(X, y + 1.2, Z, ['#b98cf0', '#ffd766', '#ef7fa3', '#6fcf8a'], 60, 5); e.color.set('#ffd9a8'); e.intensity = 17;
    for (let i = 0; i < 14; i++) W.fx.rook({ x: X + R(), y: y + 0.4 + Math.random(), z: Z + R(), vx: R() * 3, vz: R() * 3, vy: 0.6, rem: 2.4, kleur: '#8d8fa6', maat: 1.1, maat2: 2.6, leven: 1.2, a: 0.45, vorm: 1, draai: i });
    this.ui.onder('Of toch niet?'); this.g.speel('goed'); f.doe('juich', W.t); s.shot({ p: [0.6, 2.2, 14.8], l: [X, 1.6, Z], f: 31 }, 3.6, (k) => k); await s.wacht(2.6); f.doe('zwaai', W.t); await s.wacht(1.6); f.doe(null, W.t); e.intensity = 0;
  },
  // Een pijl vliegt door de deuropening van een huis naar buiten en blijft in de grond staan.
  async pijl(s, F, h) {
    const W = this.w; W.schud = 0.15; const [ax, ay, az] = F(1.4, 2.2, 3), [bx, by, bz] = F(-2.2, 0.35, 8.5);
    await s.tween(0.3, (k) => W.fx.licht({ x: lerp(ax, bx, k), y: lerp(ay, by, k), z: lerp(az, bz, k), kleur: '#ffdf9a', maat: 0.7, maat2: 0.1, leven: 0.5, helder: 1.8 }), (k) => k);
    W.fx.knal(bx, by, bz, ['#ffdf9a', '#c9a06a'], 18, 2.4);
  },
};
