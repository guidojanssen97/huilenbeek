// Spelregels, zonder scherm of netwerk. De hele toestand is gewone JSON, zodat
// de tv na een herstart verder kan waar hij was.
import { SPECIALS, KLEUREN, MIN_SPELERS, MAX_SPELERS, wolvenVoor, standaardRollen } from './roles.js';
import { verdenk } from './notities.js';
import { maakVraag } from './vragen.js';
import { PLEKKEN, TOREN, kanten } from './ligging.js';

const SEC = 1000;
export const STANDAARD = {
  rollen: null, // null = automatisch op basis van het aantal spelers
  wolven: null,
  praattijd: 180, stemtijd: 45, nachttijd: 80,
  toonRol: true, voorlezen: false,
  uitleg: true, // vooraf een korte uitleg op tv; na het eerste potje gaat die vanzelf uit
  rustig: true, // de eerste nacht sterft er niemand en de eerste dag wordt er niet gestemd
};
// Een nachtstap gaat pas door als het filmpje op tv uit is, zodat tempo niets
// verraadt. Zonder tv-seintje wachten we minstens zo lang.
const MIN_STAP = 50 * SEC;
// Zo lang wacht de nacht hooguit op een geest. Wie dood is, mag best even weglopen.
const GEEST_STAP = 40 * SEC;
const SCHOON = () => ({ vermoedens: [], weg: null, notities: [], gehad: [], zeg: [] });

// Wie twee nachten achter elkaar op pad is, verslaapt zich. Het dorp hoort 's ochtends wie dat zijn.
// Zij praten en stemmen die dag niet mee en beginnen daarna weer uitgerust. De rustige nacht telt niet.
const DAGDEEL = ['ochtend', 'verkiezing', 'gekozen', 'dag', 'stem', 'uitslag'];
export class Spel {
  constructor({ rng = Math.random, now = Date.now, staat = null } = {}) {
    this.rng = rng;
    this.now = now;
    this.luisteraars = new Set();
    this.s = staat || {
      v: 0, spelers: [], opties: { ...STANDAARD }, ronde: 0,
      fase: { id: 1, naam: 'lobby', data: {} },
      geliefden: null, nest: null, laatsteLicht: null, laatsteSlot: null, drank: { red: true, gif: true }, pijl: true, kroniek: [], waar: {}, jacht: [], gezegd: [],
      wakker: [], burgemeester: null, log: [], winnaar: null,
    };
  }

  op(fn) { this.luisteraars.add(fn); return () => this.luisteraars.delete(fn); }
  meld() { this.s.v++; for (const f of this.luisteraars) f(this.s); }

  // ---------- hulpjes ----------
  speler(id) { return this.s.spelers.find((p) => p.id === id); }
  get levend() { return this.s.spelers.filter((p) => p.leeft); }
  get leider() { return (this.s.spelers.find((p) => !p.bot && p.online !== false) || this.s.spelers.find((p) => !p.bot) || this.s.spelers[0])?.id; }
  get geesten() { return this.s.spelers.filter((p) => !p.leeft); }
  // Wie vannacht wakker bleef, is de dag erna te moe om te stemmen. Dit hoort niemand.
  // De stroper is het gewend: die ligt elke nacht op de loer en stemt overdag gewoon mee.
  // Wie zich na een nacht op pad versliep. Anders dan verstoppen is dat overdag voor iedereen zichtbaar.
  isMoe(id) { return !!this.s.moe?.includes(id) && DAGDEEL.includes(this.s.fase.naam); }
  eenling(p) { return p.rol === 'wolf' && this.levend.filter((q) => q.rol === 'wolf').length === 1; }
  // Wie vandaag niet kan stemmen: wie zich verstopte, en wie zich versliep.
  telt(id) { return !this.isWakker(id) && !this.s.moe?.includes(id); }
  isWakker(id) { return this.s.wakker.includes(id) && this.speler(id)?.rol !== 'stroper'; }
  // Een rustig begin: eerst elkaar leren kennen, daarna pas jagen, vergiftigen en wegsturen.
  get rustig() { return this.s.opties.rustig !== false && this.s.ronde === 1; }
  // De burgemeester, zolang die leeft.
  get burgemeester() { return this.speler(this.s.burgemeester)?.leeft ? this.s.burgemeester : null; }
  metRol(rol) { return this.s.spelers.filter((p) => p.rol === rol); }
  inSpel(rol) { return this.metRol(rol).length > 0; }
  naam(id) { return this.speler(id)?.naam ?? '?'; }
  schud(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  ga(naam, data = {}, duur = null) {
    const t = this.now();
    this.s.fase = { id: this.s.fase.id + 1, naam, data, begin: t, eind: duur ? t + duur * SEC : null, keus: {}, klaar: {} };
    this.meld();
  }

  // ---------- lobby ----------
  meedoen({ id, naam, bot = false }) {
    const s = this.s;
    let p = this.speler(id);
    naam = String(naam || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (p) {
      p.online = true;
      if (naam && s.fase.naam === 'lobby') p.naam = this.uniek(naam, id);
      this.meld();
      return { ok: true };
    }
    if (s.fase.naam !== 'lobby') return { fout: 'Het spel is al begonnen. Je kunt bij het volgende potje meedoen.' };
    if (s.spelers.length >= MAX_SPELERS) return { fout: 'Het dorp zit vol (16 spelers).' };
    if (!naam) return { fout: 'Vul een naam in.' };
    const bezet = new Set(s.spelers.map((q) => q.plek));
    let plek = 0; while (bezet.has(plek)) plek++;
    s.spelers.push({ id, naam: this.uniek(naam, id), bot, plek, kleur: KLEUREN[plek], leeft: true, online: true, rol: null, ...SCHOON() });
    this.meld();
    return { ok: true };
  }
  uniek(naam, id) {
    const anders = new Set(this.s.spelers.filter((p) => p.id !== id).map((p) => p.naam.toLowerCase()));
    if (!anders.has(naam.toLowerCase())) return naam;
    for (let i = 2; ; i++) if (!anders.has(`${naam} ${i}`.toLowerCase())) return `${naam} ${i}`;
  }
  vertrek(id) {
    if (this.s.fase.naam !== 'lobby') return;
    this.s.spelers = this.s.spelers.filter((p) => p.id !== id);
    this.meld();
  }
  zetOnline(id, aan) {
    const p = this.speler(id);
    if (p && p.online !== aan) { p.online = aan; this.meld(); }
  }
  zetOpties(o) {
    if (this.s.fase.naam !== 'lobby') return;
    const q = this.s.opties;
    if ('rollen' in o) q.rollen = o.rollen ? SPECIALS.filter((r) => o.rollen.includes(r)) : null;
    if ('wolven' in o) q.wolven = o.wolven ? Math.max(1, Math.min(6, o.wolven | 0)) : null;
    if ([60, 120, 180, 300, 420].includes(o.praattijd)) q.praattijd = o.praattijd;
    if (typeof o.toonRol === 'boolean') q.toonRol = o.toonRol;
    if (typeof o.voorlezen === 'boolean') q.voorlezen = o.voorlezen;
    if (typeof o.rustig === 'boolean') q.rustig = o.rustig;
    if (typeof o.uitleg === 'boolean') q.uitleg = o.uitleg;
    this.meld();
  }
  // Welke rollen er straks in de beker gaan. Dit is openbaar.
  samenstelling() {
    const n = this.s.spelers.length, o = this.s.opties;
    const wolven = Math.max(1, Math.min(o.wolven ?? wolvenVoor(n), Math.max(1, Math.floor((n - 1) / 2))));
    const bijzonder = (o.rollen ?? standaardRollen(n)).slice(0, Math.max(0, n - wolven));
    return { wolven, bijzonder, dorpelingen: Math.max(0, n - wolven - bijzonder.length) };
  }
  start() {
    const s = this.s;
    if (s.fase.naam !== 'lobby') return { fout: 'Het spel loopt al.' };
    if (s.spelers.length < MIN_SPELERS) return { fout: `Je hebt minstens ${MIN_SPELERS} spelers nodig.` };
    const { wolven, bijzonder, dorpelingen } = this.samenstelling();
    const beker = this.schud([...Array(wolven).fill('wolf'), ...bijzonder, ...Array(dorpelingen).fill('dorpeling')]);
    s.spelers.forEach((p, i) => Object.assign(p, { rol: beker[i], leeft: true, ...SCHOON() }));
    Object.assign(s, { ronde: 0, geliefden: null, nest: null, laatsteLicht: null, laatsteSlot: null, drank: { red: true, gif: true }, pijl: true, kroniek: [], waar: {}, jacht: [], gezegd: [], wakker: [], moe: [], burgemeester: null, log: [], terugblik: [], winnaar: null, narWint: null });
    if (s.opties.uitleg) this.ga('uitleg', {}, 90); else this.naarRollen();
    return { ok: true };
  }
  naarRollen() { this.s.opties.uitleg = false; this.ga('rollen', {}, 60); }
  naarLobby() {
    const s = this.s;
    s.spelers = s.spelers.filter((p) => p.bot || p.online !== false);
    s.spelers.forEach((p) => Object.assign(p, { rol: null, leeft: true, ...SCHOON() }));
    Object.assign(s, { ronde: 0, geliefden: null, nest: null, kroniek: [], waar: {}, jacht: [], gezegd: [], wakker: [], moe: [], burgemeester: null, log: [], terugblik: [], winnaar: null, narWint: null });
    this.ga('lobby');
  }
  // Alles afsluiten: iedereen gaat weg en het dorp begint leeg. De code blijft gelijk, dus telefoons kunnen meteen weer meedoen.
  leegmaken() { this.s.spelers = []; this.naarLobby(); }

  // ---------- wat een speler nu mag kiezen ----------
  // Iedereen krijgt in elke nachtstap een vraag van dezelfde vorm. Zo verraadt
  // tikken op je telefoon niets, en hoeft niemand zijn ogen dicht te doen.
  vraag(id) {
    const p = this.speler(id), f = this.s.fase;
    if (!p) return null;
    const allen = this.levend.map((q) => q.id);
    const zonderMij = allen.filter((q) => q !== id);
    if (!p.leeft) return this.geestVraag(p, allen);
    if (this.isMoe(id)) return null;
    switch (f.naam) {
      case 'rollen': return { soort: 'klaar' };
      case 'verkiezing': { const op = zonderMij.filter((q) => !this.isMoe(q)); return { soort: 'kies', aantal: 1, uit: op.length ? op : zonderMij, rol: null }; }
      case 'lied':
        return { soort: 'kies', aantal: 2, uit: p.rol === 'speelman' ? allen : allen, rol: p.rol === 'speelman' ? 'speelman' : null };
      case 'kies':
        return this.padVraag(p, allen, zonderMij);
      case 'brouw':
        if (p.rol === 'kruidenmenger' && !this.isWakker(id)) {
          const d = this.s.drank, k = ['niets'];
          if (d.red && f.data.prooi.length) k.unshift('red');
          if (d.gif && !this.rustig) k.splice(k.length - 1, 0, 'gif');
          return { soort: 'brouw', knoppen: k, uit: zonderMij, red: f.data.prooi, rol: p.rol };
        }
        // De stroper ligt op de loer en zag iemand binnenkomen. Eén keer per spel mag de pijl los.
        if (p.rol === 'stroper' && f.data.gasten?.length) return { soort: 'brouw', knoppen: ['pijl', 'niets'], pijl: f.data.gasten, grom: f.data.grom, rol: p.rol };
        return { soort: 'kies', aantal: 1, uit: zonderMij, rol: null };
      case 'dag': return { soort: 'klaar' };
      case 'stem': return { soort: 'kies', aantal: 1, uit: (f.data.uit || allen).filter((q) => q !== id), niemand: true, blanco: !!f.data.uit, rol: null };
    }
    return null;
  }

  // Wie dood is, speelt als geest verder: 's nachts dezelfde vraag en hetzelfde
  // bezoek als een dorpeling, en daarna een raaf naar wie je verdenkt.
  geestVraag(p, allen) {
    const f = this.s.fase;
    if (f.naam === 'kies') return this.padVraag(p, allen, allen);
    if (f.naam === 'brouw') return { soort: 'kies', aantal: 1, uit: allen, niemand: true, geest: true, rol: null };
    return null;
  }
  // Deel 1 van de nacht. Iedereen kiest tegelijk en voor zichzelf wat hij gaat doen, en
  // krijgt daarna een vraag. Alleen met een goed antwoord kom je bij iemand binnen;
  // de rest gaat altijd door. Tot het einde van dit deel mag je nog wisselen.
  padVraag(p, allen, zonderMij) {
    const f = this.s.fase, k = f.keus[p.id] || {}, q = f.data.quiz[p.id], af = k.antwoord != null, lief = this.isGeliefd(p.id) ? this.geliefdeVan(p.id) : null;
    // Een stel gaat samen op pad: één goed antwoord van de twee is genoeg.
    const fout = af && !k.raak && (!lief || (f.keus[lief]?.antwoord != null && !f.keus[lief].raak));
    const v = { soort: 'pad', quiz: { tekst: q.tekst, opties: q.opties, mis: k.mis1 ?? null }, uit: zonderMij.filter((x) => x !== lief), rol: null, knoppen: ['thuis'] };
    if (af) Object.assign(v.quiz, { goed: q.goed, raak: !!k.raak });
    if (p.leeft && (!fout || k.wat === 'wakker')) v.knoppen.push('wakker');
    if (!fout) v.knoppen.push('bezoek');
    if (!p.leeft) return v;
    if (p.rol === 'wolf' && !this.rustig) { v.knoppen.push('jacht'); v.prooi = [...allen.filter((x) => this.speler(x).rol !== 'wolf' && x !== lief), ...(this.kanToren() ? ['toren'] : [])]; }
    if (p.rol === 'sterrenkijker') { v.knoppen.push('toren'); v.ster = zonderMij; }
    if (p.rol === 'lantaarnwachter') { v.knoppen.push('licht'); v.licht = allen.filter((x) => x !== this.s.laatsteLicht); }
    if (p.rol === 'nar' && !this.rustig) v.knoppen.push('vel');
    if (p.rol === 'slotenmaker') { v.knoppen.push('slot'); v.slot = allen.filter((x) => x !== this.s.laatsteSlot); }
    if (['wolf', 'sterrenkijker', 'lantaarnwachter', 'slotenmaker', 'nar'].includes(p.rol)) v.rol = p.rol;
    if (lief) v.nest = this.s.geliefden;
    return v;
  }
  // Heeft het zin om naar de toren te sluipen? Dit weet iedereen van de tv.
  kanToren() { return this.metRol('sterrenkijker').some((p) => p.leeft || !this.s.opties.toonRol); }
  // Naar welke kant liep het spoor vanaf huis `h`? Wie zich verstopte, legde een dwaalspoor. Een
  // bezoeker ziet dus nooit zeker waar iemand is. Geeft { kant, kan } met alle plekken aan die kant.
  richting(h, naar = null) {
    const K = kanten(PLEKKEN[this.speler(h).plek], [...this.levend.filter((p) => p.id !== h).map((p) => ({ id: p.id, ...PLEKKEN[p.plek] })), ...(this.kanToren() ? [{ id: 'toren', ...TOREN }] : [])]);
    if (!K) return {};
    const D = (this.s.dwaal ||= {}), kant = naar ? (K.links.includes(naar) ? 'links' : 'rechts') : (D[h] ||= this.rng() < 0.5 ? 'links' : 'rechts');
    return { kant, kan: K[kant] };
  }
  // Heeft deze speler een geliefde die ook nog leeft? Dan zijn ze 's nachts altijd samen.
  isGeliefd(id) { const g = this.s.geliefden; return !!g?.includes(id) && g.every((x) => this.speler(x)?.leeft); }
  geliefdeVan(id) { return this.s.geliefden?.find((x) => x !== id); }
  // Vanuit welk huis begint iemand de nacht? Een stel kiest elke nacht samen één van hun twee huizen.
  basis(id) { return this.isGeliefd(id) ? this.s.nest : id; }
  invoerPad(id, m, v) {
    const f = this.s.fase, k = { ...(f.keus[id] || {}) };
    if (m.nest) { if (!v.nest?.includes(m.nest)) return false; this.s.nest = m.nest; return true; }
    if (m.wat) {
      const uit = { bezoek: v.uit, toren: v.ster, licht: v.licht, slot: v.slot, jacht: v.prooi }[m.wat];
      if (!v.knoppen.includes(m.wat) || (uit && !uit.includes(m.wie))) return false;
      k.wat = m.wat; k.wie = uit ? m.wie : null; delete k.mis;
      // Een stel heeft samen één plan. Wie het laatst kiest, bepaalt het, en de ander ziet dat meteen.
      if (v.nest) { const lief = this.geliefdeVan(id); k.door = id; f.keus[lief] = { ...(f.keus[lief] || {}), wat: k.wat, wie: k.wie, door: id }; }
    } else {
      // Eerst kiezen, dan pas de vraag. Je hebt twee kansen.
      if (!k.wat || k.antwoord != null || m.antwoord === k.mis1 || !Number.isInteger(m.antwoord) || !v.quiz.opties[m.antwoord]) return false;
      if (k.mis1 == null && m.antwoord !== f.data.quiz[id].goed) { f.keus[id] = { ...k, mis1: m.antwoord }; return true; }
      k.antwoord = m.antwoord; k.raak = m.antwoord === f.data.quiz[id].goed;
      const lief = v.nest && this.geliefdeVan(id), l = lief && f.keus[lief], samen = !lief || (l?.antwoord != null && !l.raak);
      if (!k.raak && k.wat === 'bezoek' && samen) { Object.assign(k, { wat: 'thuis', wie: null, mis: true }); if (lief) Object.assign(l, { wat: 'thuis', wie: null, mis: true }); }
    }
    f.keus[id] = k; f.klaar[id] = k.antwoord != null;
    return true;
  }

  // ---------- invoer ----------
  invoer(id, m) {
    const f = this.s.fase, v = this.vraag(id);
    if (!v || m.fase !== f.id) return false;
    if (v.soort === 'klaar') f.klaar[id] = m.klaar !== false;
    else if (v.soort === 'pad') { if (!this.invoerPad(id, m, v)) return false; }
    else if (v.soort === 'kies') {
      if (m.wis) { delete f.keus[id]; delete f.klaar[id]; this.meld(); return true; }
      if (m.niemand && v.niemand) f.keus[id] = ['-'];
      else {
        const k = [...new Set(m.keus || [])];
        if (k.length !== v.aantal || !k.every((x) => v.uit.includes(x))) return false;
        f.keus[id] = k;
      }
      f.klaar[id] = true;
    } else if (v.soort === 'brouw') {
      if (!v.knoppen.includes(m.knop)) return false;
      const uit = { gif: v.uit, red: v.red, pijl: v.pijl }[m.knop];
      if (uit && !uit.includes(m.doel)) return false;
      f.keus[id] = uit ? [m.knop, m.doel] : [m.knop];
      f.klaar[id] = true;
    }
    this.meld();
    this.tik();
    return true;
  }

  // Knoppen van de spelleider.
  leiderDoet(id, m) {
    if (id !== this.leider) return { fout: 'Alleen de spelleider kan dat.' };
    const f = this.s.fase;
    if (m.wat === 'start') return this.start();
    if (m.wat === 'opties') return this.zetOpties(m.opties || {});
    if (m.wat === 'weg') return this.vertrek(m.wie);
    if (m.wat === 'bot') return this.voegBot();
    if (m.wat === 'stemmen' && f.naam === 'dag') return this.naarStemmen();
    if (m.wat === 'langer' && f.naam === 'dag') { f.eind = Math.max(f.eind, this.now()) + 60 * SEC; return this.meld(); }
    if (m.wat === 'verder' && f.eind && ['uitleg', 'rollen', 'verkiezing', 'stem'].includes(f.naam)) { f.eind = this.now(); return this.tik(); }
    if (m.wat === 'terugblik') return this.zetTerugblik(!!m.aan);
    if (m.wat === 'opnieuw' && f.naam === 'einde') return this.naarLobby();
    if (m.wat === 'stop' && f.naam !== 'lobby') return this.naarLobby();
  }
  voegBot() {
    const namen = ['Griet', 'Joris', 'Aagje', 'Bram', 'Fenna', 'Kobus', 'Lijsbet', 'Teun', 'Mina', 'Wolfert', 'Neel', 'Dirk', 'Saar', 'Huib', 'Roos', 'Gijs'];
    const vrij = namen.filter((n) => !this.s.spelers.some((p) => p.naam === n));
    return this.meedoen({ id: 'bot-' + Math.floor(this.rng() * 1e9).toString(36), naam: vrij[0], bot: true });
  }

  // ---------- klok ----------
  // Wordt een paar keer per seconde aangeroepen.
  tik() {
    const f = this.s.fase, t = this.now();
    const iedereen = this.levend.every((p) => this.isMoe(p.id) || f.klaar?.[p.id] || (p.online === false && !p.bot));
    const op = f.eind != null && t >= f.eind, geest = t >= f.begin + GEEST_STAP || this.geesten.every((p) => f.klaar?.[p.id] || (p.online === false && !p.bot));
    switch (f.naam) {
      case 'uitleg': if (op) this.naarRollen(); break;
      case 'rollen': if (iedereen || op) this.kiesBurgemeester('nacht'); break;
      case 'verkiezing': if (iedereen || op) this.eindeVerkiezing(); break;
      case 'lied': if (op || (iedereen && (f.film || t >= f.begin + MIN_STAP))) this.eindeLied(); break;
      case 'kies': if (op || (iedereen && geest)) this.eindeKies(); break; // de tv toont dan alleen het slapende dorp
      case 'brouw': if (op || (iedereen && geest && (f.film || t >= f.begin + MIN_STAP))) this.eindeBrouw(); break;
      case 'dag': if (iedereen || op) this.naarStemmen(); break;
      case 'stem': if (iedereen || op) this.eindeStem(); break;
    }
  }
  // De tv meldt dat een filmpje klaar is. `id` voorkomt dubbel doorgaan.
  gezien(id) {
    const f = this.s.fase;
    if (f.id !== id) return;
    if (['lied', 'brouw'].includes(f.naam)) { f.film = true; return this.tik(); }
    if (f.naam === 'uitleg') return this.naarRollen();
    if (f.naam === 'nacht') return this.ronde1OfKies();
    if (f.naam === 'gekozen') return f.data.na === 'nacht' ? this.nieuweNacht() : this.ga('dag', {}, this.s.opties.praattijd);
    if (f.naam === 'ochtend' || f.naam === 'uitslag') return this.naVertrek();
  }

  // ---------- burgemeester ----------
  // Aan het begin van het spel, en 's ochtends opnieuw als de burgemeester er niet meer is.
  kiesBurgemeester(na) { this.ga('verkiezing', { na, eerste: !this.s.burgemeester }, this.s.opties.stemtijd); }
  eindeVerkiezing() {
    const s = this.s, f = s.fase, tel = {};
    for (const [van, [op]] of Object.entries(f.keus)) if (this.telt(van)) tel[op] = (tel[op] || 0) + 1;
    const max = Math.max(0, ...Object.values(tel)), top = max ? Object.keys(tel).filter((k) => tel[k] === max) : this.levend.map((p) => p.id).filter((id) => !this.isMoe(id));
    if (!top.length) top.push(...this.levend.map((p) => p.id));
    const wie = top[Math.floor(this.rng() * top.length)];
    s.burgemeester = wie; this.boek().burg = wie;
    this.noteer('dorp', `Het dorp koos ${this.naam(wie)} als burgemeester.`);
    this.ga('gekozen', { wie, lot: top.length > 1, na: f.data.na, eerste: f.data.eerste });
  }
  // Na elke stemming ziet de burgemeester het briefje van één willekeurige ander. Wie te laat
  // was, telt niet mee: 'niet gestemd' betekent zo altijd dat iemand zich verstopte. Een burgemeester die zich versliep, mist het briefje.
  briefje(konden, keus) {
    const b = this.burgemeester; if (!b || this.isMoe(b)) return;
    const kan = konden.filter((id) => id !== b && !this.isMoe(id) && (this.isWakker(id) || keus[id]));
    if (!kan.length) return;
    const wie = kan[Math.floor(this.rng() * kan.length)];
    this.speler(b).notities.push({ k: 'brief', ronde: this.s.ronde, wie, op: this.isWakker(wie) ? null : keus[wie][0] });
  }

  // ---------- nacht ----------
  nieuweNacht() { this.s.ronde++; this.ga('nacht', {}); }
  ronde1OfKies() {
    if (this.s.ronde === 1 && this.inSpel('speelman')) this.ga('lied', {}, this.s.opties.nachttijd);
    else this.naarKies();
  }
  eindeLied() {
    const f = this.s.fase, sm = this.metRol('speelman')[0];
    const k = f.keus[sm.id];
    if (k) {
      this.s.geliefden = k;
      this.noteer('speelman', `${sm.naam} liet ${this.naam(k[0])} en ${this.naam(k[1])} verliefd worden.`);
    }
    this.naarKies();
  }
  naarKies() {
    const s = this.s, quiz = {};
    for (const p of s.spelers) { const v = (quiz[p.id] = maakVraag(this, p.id)); (p.gehad ||= []).push(v.sleutel); }
    if (s.geliefden && !s.geliefden.includes(s.nest)) s.nest = s.geliefden[0];
    this.ga('kies', { quiz }, s.opties.nachttijd);
  }
  // Einde van deel 1: ieders plan ligt vast. Wie niets koos, slaapt. Wie op pad wilde maar
  // de vraag niet op tijd beantwoordde, blijft ook thuis.
  eindeKies() {
    const f = this.s.fase, plan = {};
    for (const p of this.s.spelers) {
      const { wat = 'thuis', wie = null } = f.keus[p.id] || {}, raak = f.keus[p.id]?.raak || (this.isGeliefd(p.id) && f.keus[this.geliefdeVan(p.id)]?.raak);
      plan[p.id] = wat === 'bezoek' && !raak ? { wat: 'thuis', wie: null } : { wat, wie };
    }
    this.speelNacht(plan);
  }
  // Deel 2 van de nacht: alle plannen samen bepalen wat er gebeurt. Staat los van het
  // kiezen; hier komt alleen `plan` binnen: { [id]: { wat, wie } }. Een stel heeft altijd hetzelfde plan.
  speelNacht(plan) {
    const s = this.s, l = this.levend, B = (p) => this.basis(p.id), sm = l.find((p) => p.rol === 'slotenmaker'), slot = sm && plan[sm.id].wat === 'slot' ? plan[sm.id].wie : null, stuk = {};
    // Eén huis kan op slot zitten. Wie eruit wilde, blijft binnen. Wie erin wilde, gaat terug naar huis.
    s.laatsteSlot = slot;
    if (slot) {
      this.noteer('slotenmaker', `${sm.naam} deed ${slot === sm.id ? 'het eigen huis' : 'het huis van ' + this.naam(slot)} op slot.`);
      for (const p of l) {
        const { wat: w, wie } = plan[p.id];
        if (B(p) === slot && ['bezoek', 'toren', 'licht', 'jacht', 'vel'].includes(w)) stuk[p.id] = 'opslot';
        else if (B(p) !== slot && ['bezoek', 'licht'].includes(w) && wie === slot) stuk[p.id] = 'dicht';
      }
    }
    const K = (p) => (stuk[p.id] ? { wat: 'thuis', wie: null } : plan[p.id]);
    // De roedel gaat samen naar één plek. Wie iets anders doet, heeft een alibi.
    s.wakker = l.filter((p) => K(p).wat === 'wakker').map((p) => p.id);
    for (const id of s.wakker) this.noteer('wakker', `${this.naam(id)} bleef de hele nacht wakker.`);
    // Is een wolf verliefd, dan gaat de geliefde mee en wacht die buiten in het donker.
    const jagers = l.filter((p) => p.rol === 'wolf' && K(p).wat === 'jacht'), mee = l.filter((p) => p.rol !== 'wolf' && K(p).wat === 'jacht').map((p) => p.id), tel = {};
    for (const w of jagers) tel[K(w).wie] = (tel[K(w).wie] || 0) + 1;
    const max = Math.max(0, ...Object.values(tel)), top = Object.keys(tel).filter((k) => tel[k] === max);
    const wit = jagers.length ? top[Math.floor(this.rng() * top.length)] : null; // op wie de roedel jaagt, of 'toren'

    // Waar is iedereen? Een huis heet naar wie er woont.
    const waar = (s.waar = {}), wat = {}; s.dwaal = {};
    for (const p of l) {
      const k = K(p), w = (wat[p.id] = k.wat);
      waar[p.id] = w === 'jacht' ? null : w === 'toren' ? 'toren' : w === 'bezoek' || w === 'licht' ? k.wie : B(p);
    }
    // De roedel jaagt op een mens, niet op een huis. Is die van huis, dan volgt de roedel het verse spoor.
    const spoor = !!wit && wit !== 'toren' && waar[wit] !== wit && slot !== wit, doel = spoor ? waar[wit] : wit;
    for (const p of l) if (wat[p.id] === 'jacht') waar[p.id] = doel;
    s.velNar = l.find((p) => p.rol === 'nar' && wat[p.id] === 'vel')?.id || null;
    if (s.velNar) this.noteer('nar', `${this.naam(s.velNar)} sloop rond in een wolvenvel.`);
    const lw = l.find((p) => p.rol === 'lantaarnwachter'), licht = lw && wat[lw.id] === 'licht' ? waar[lw.id] : null;
    s.laatsteLicht = licht;
    if (licht) this.noteer('lantaarnwachter', `${lw.naam} bewaakte ${licht === lw.id ? 'het eigen huis' : 'het huis van ' + this.naam(licht)}.`);
    const daar = l.filter((p) => doel && waar[p.id] === doel && p.rol !== 'wolf' && !mee.includes(p.id)).map((p) => p.id), open = licht !== doel && slot !== doel;
    // Alleen het doelwit loopt gevaar; de rest ontkomt in het donker. Wie zich goed verstopt, wordt niet
    // gevonden. Alleen de stroper zit zo dicht bij de deur dat de roedel die wel vindt.
    const gemist = open && s.wakker.includes(wit) && this.speler(wit).rol !== 'stroper';
    const raak = wit === 'toren' ? daar[Math.floor(this.rng() * daar.length)] : gemist ? null : daar.find((id) => id === wit), prooi = open && raak ? [raak] : [], vlucht = open ? daar.filter((id) => !prooi.includes(id) && !(gemist && s.wakker.includes(id))) : [];
    if (wit) (s.jacht ||= []).push({ ronde: s.ronde, wit, doel, spoor, gemist, raak: prooi[0] || null, dicht: slot === doel || licht === doel });
    if (doel) this.noteer('wolf', `De roedel ${spoor ? `joeg op ${this.naam(wit)} en volgde het spoor` : 'sloop'} naar ${doel === 'toren' ? 'de sterrentoren' : 'het huis van ' + this.naam(doel)}${prooi.length ? '' : slot === doel ? ', maar de deur zat op slot' : licht === doel ? ', maar daar brandde een lantaarn' : gemist ? `, maar ${this.naam(wit)} zat te goed verstopt` : ', maar daar was niemand'}.`);

    // De sterren tonen waar iemand vannacht was, niet waarom. Een wolf op jacht lijkt dus precies op
    // iemand die op bezoek ging, een huis bewaakte of een deur op slot deed.
    const st = l.find((p) => p.rol === 'sterrenkijker');
    let ster = null;
    if (st && wat[st.id] === 'toren') {
      const wie = K(st).wie, w = wat[wie], plek = stuk[wie] === 'dicht' ? plan[wie].wie : w === 'slot' ? slot : waar[wie];
      // Alleen de jacht vermommen de sterren: die ziet eruit als een gewoon bezoek. Een gave zie je wel.
      const gave = w === 'licht' || w === 'slot' ? w : null;
      ster = { van: st.id, wie, ...(gave ? { gave } : {}), deed: plek === 'toren' ? 'toren' : plek !== this.basis(wie) ? 'huis' : w === 'wakker' ? 'wakker' : 'thuis', plek };
      this.noteer('sterrenkijker', `${st.naam} zag ${this.naam(wie)}: ${ster.deed === 'huis' ? 'in het huis van ' + this.naam(plek) : { toren: 'in de sterrentoren', wakker: 'verstopt', thuis: 'in bed' }[ster.deed]}.`);
    }
    // De stroper ziet iedereen binnenkomen, ook de eerste wolf van de roedel, zonder te weten wie dat is.
    const sr = l.find((p) => p.rol === 'stroper' && wat[p.id] === 'wakker'), voorop = sr && open && doel === waar[sr.id] ? jagers[Math.floor(this.rng() * jagers.length)].id : null;
    const gasten = sr && s.pijl && !this.rustig ? l.filter((p) => waar[p.id] === waar[sr.id] && !s.wakker.includes(p.id) && !mee.includes(p.id) && (!jagers.includes(p) || p.id === voorop)).map((p) => p.id) : [];
    this.onthoud({ plan, stuk, jagers, mee, wit, doel, spoor, gemist, raak: prooi[0] || null, licht, slot, vlucht });
    this.schrijfNotities({ plan, wat, stuk, doel, prooi, licht, slot, vlucht, ster, voorop, mee, wit, gemist, jagers: jagers.map((p) => p.id) });
    // Wie nu voor de tweede nacht op rij buiten was, verslaapt zich. Dat geldt ook voor wolven
    // op jacht, behalve voor de laatste wolf: die zou anders om de nacht door de mand vallen.
    s.moe = [];
    if (!this.rustig) for (const p of l) { const weg = waar[p.id] !== B(p); if (wat[p.id] === 'jacht' && this.eenling(p)) continue; if (weg && p.laat) { s.moe.push(p.id); p.laat = false; } else p.laat = weg; }
    // Hoeveel mensen er echt de straat op gingen. Alleen dit aantal gaat naar de tv; wie jaagt, telt niet mee.
    const buiten = l.filter((p) => stuk[p.id] === 'dicht' || (wat[p.id] === 'slot' ? slot !== B(p) : wat[p.id] !== 'jacht' && waar[p.id] !== B(p))).length;
    this.ga('brouw', { prooi, doel, licht, buiten, gasten, grom: !!voorop, jagers: jagers.map((p) => p.id) }, s.opties.nachttijd);
  }

  // Voor de terugblik na afloop: wie ging waarheen, en wat deden de wolven? Blijft geheim tot het einde.
  onthoud({ plan, stuk, jagers, mee, raak, ...rest }) {
    const s = this.s, l = this.levend, T = (s.terugblik = (s.terugblik || []).filter((x) => x.ronde !== s.ronde));
    T.push({
      ronde: s.ronde, rustig: this.rustig, ...rest, raak, jagers: jagers.map((p) => p.id), mee, lief: s.ronde === 1 ? s.geliefden : null,
      wie: Object.fromEntries(l.map((p) => [p.id, { huis: this.basis(p.id), wat: plan[p.id].wat, op: plan[p.id].wie ?? null, stuk: stuk[p.id] || null }])),
      geesten: Object.fromEntries(this.geesten.filter((p) => plan[p.id]?.wat === 'bezoek').map((p) => [p.id, plan[p.id].wie])),
    });
  }

  // Wie zag wie? Wie op pad is, ziet bij naam wie er in een huis zijn, zonder rol. Wie thuis
  // slaapt, merkt niets. Wie wakker blijft, ziet iedereen binnenkomen maar wordt zelf niet gezien.
  // Een slachtoffer merkt nog niets: dat hoort het hele dorp pas in de ochtend.
  schrijfNotities({ plan, wat, stuk, doel, prooi, licht, slot, vlucht, ster, voorop, mee, wit, gemist, jagers }) {
    const s = this.s, l = this.levend, waar = s.waar;
    for (const p of l) {
      const id = p.id, w = wat[id], h = waar[id], lief = this.isGeliefd(id) ? this.geliefdeVan(id) : null, schrijf = (k, o = {}) => p.notities.push({ k, ronde: s.ronde, ...o });
      if (lief) schrijf('samen', { wie: lief, plek: this.basis(id) });
      if (mee.includes(id)) { schrijf('mee', { wie: lief, plek: doel }); continue; }
      if (w === 'jacht') { schrijf('jacht', { plek: doel, hoe: prooi.length ? 'raak' : slot === doel ? 'slot' : licht === doel ? 'licht' : 'leeg', raak: prooi, ...(wit !== doel ? { wit } : {}) }); continue; }
      const bij = l.filter((q) => q.id !== id && waar[q.id] === h && q.id !== lief && (!jagers.includes(q.id) || (q.id === voorop && w === 'wakker')) && !mee.includes(q.id) && !s.wakker.includes(q.id)).map((q) => q.id);
      if (w === 'toren') { schrijf('toren'); if (ster) schrijf('ster', { wie: ster.wie, deed: ster.deed, plek: ster.plek, ...(ster.gave ? { gave: ster.gave } : {}) }); continue; }
      if (w === 'slot') schrijf('slot', { wie: slot, zelf: slot === id, ...(slot === this.basis(id) ? { binnen: true } : {}) });
      else if (stuk[id]) schrijf(stuk[id], { wie: slot });
      else if (w === 'thuis' || w === 'vel') {
        if (w === 'vel') schrijf('vel'); else         schrijf('thuis', { ...(h !== id ? { nest: true, wie: h } : {}), ...(vlucht.includes(id) ? { schrok: true } : {}) });
        if (p.rol === 'wolf' && doel) schrijf('alibi');
      } else if (w === 'wakker') {
        schrijf('wakker', { ...(h !== id ? { nest: true, wie: h } : {}), ...(p.rol === 'stroper' ? { loer: true } : {}) }); schrijf(bij.length ? 'langs' : 'stil', bij.length ? { wie: this.schud(bij), plek: h } : {});
        if (voorop && p.rol === 'stroper') schrijf('grom', { wie: bij, plek: h });
        if (slot === h) schrijf('sleutel');
        if (gemist && doel === h) schrijf('gezocht');
      } else {
        schrijf(w, w === 'licht' ? { wie: h, zelf: h === id } : { wie: h });
        if (h !== id && h !== lief && !bij.includes(h)) schrijf('weg', { wie: h, ...this.richting(h, waar[h] !== h ? waar[h] : null) });
        if (bij.length) schrijf('erbij', { wie: this.schud(bij), plek: h }); else schrijf('leeg', lief ? { samen: true } : {});
      }
      if (vlucht.includes(id)) schrijf('vlucht', { plek: h, ...this.glimp(id, jagers, prooi, lief) });
      if (doel === h && (slot === h || licht === h)) schrijf('schild', slot === h ? { plek: h, slot: true } : { plek: h });
      if (wit === id && h !== id && slot !== id) schrijf('kras');
    }
    // Wie thuis slaapt, kan wakker worden van de roedel op straat. Hooguit één iemand per nacht kijkt net op tijd door het raam.
    if (jagers.length) {
      const slapers = l.filter((p) => p.rol !== 'wolf' && ((wat[p.id] === 'thuis' && !stuk[p.id]) || wat[p.id] === 'toren' || (p.rol === 'stroper' && wat[p.id] === 'wakker')) && waar[p.id] !== doel && !prooi.includes(p.id)), kijker = this.schud(slapers)[0];
      if (kijker) { const g = this.glimp(kijker.id, jagers, prooi, this.isGeliefd(kijker.id) ? this.geliefdeVan(kijker.id) : null); if (g.wie) { const t = kijker.notities.find((n) => n.k === 'thuis' && n.ronde === s.ronde); if (t) t.schrok = true; kijker.notities.push({ k: 'raam', ronde: s.ronde, ...g }); } }
    }
    for (const p of this.geesten) this.geestNotities(p, plan[p.id]);
    for (const p of l) this.bedenkPraat(p, jagers.includes(p.id) || mee.includes(p.id), prooi.length ? doel : null);
  }
  // Wie vlucht, ving in het donker een glimp op: drie namen (vier vanaf negen spelers), en een daarvan is echt een wolf.
  // Sluipt de nar in een wolvenvel rond, dan kan het ook de nar zijn.
  glimp(id, jagers, prooi, lief) {
    const nar = this.s.velNar, n = nar && nar !== id && nar !== lief && !prooi.includes(nar), kan = this.schud(jagers.filter((x) => x !== lief)), w = n && (!kan.length || this.rng() < 0.5) ? nar : kan[0], a = this.schud(this.levend.filter((q) => q.id !== id && q.id !== lief && !prooi.includes(q.id) && !jagers.includes(q.id) && q.id !== nar && this.s.waar[q.id] !== this.s.waar[id]).map((q) => q.id)).slice(0, this.s.spelers.length > 8 ? 3 : 2);
    return w && a.length ? { wie: this.schud([w, ...a]) } : {};
  }
  // Een geest ziet iedereen die in een huis is, bij naam en zonder rol. Zijn de wolven
  // daar, dan staan ze gewoon tussen de rest: niets wijst aan wie de wolven zijn.
  // Ook een geest ziet niet wie zich verstopt heeft.
  geestNotities(p, k) {
    const s = this.s, schrijf = (k, o = {}) => p.notities.push({ k, ronde: s.ronde, ...o });
    if (k.wat !== 'bezoek') return schrijf('hof');
    const h = k.wie, bij = this.levend.filter((q) => s.waar[q.id] === h && !s.wakker.includes(q.id)).map((q) => q.id);
    schrijf('zweef', { wie: h });
    if (!bij.includes(h)) schrijf('weg', { wie: h, ...this.richting(h, s.waar[h] !== h ? s.waar[h] : null) });
    if (bij.length) schrijf('erbij', { wie: this.schud(bij), plek: h }); else schrijf('leeg');
  }
  // Wat een computerspeler hierover bij het vuur zou zeggen. Wolven liegen.
  bedenkPraat(p, jaagt, raak) {
    const s = this.s, wolf = p.rol === 'wolf' || jaagt, maat = (x) => this.speler(x)?.rol === 'wolf';
    let z = p.notities.filter((n) => n.ronde === s.ronde && ['erbij', 'weg', 'langs', 'stil', 'thuis', 'schild', 'kras', 'opslot', 'dicht', 'vlucht', 'gezocht', 'raam'].includes(n.k));
    // De nar wil verdacht lijken en geeft toe dat er iets niet klopt.
    if (p.rol === 'nar' && !wolf && this.rng() < 0.5) z = [];
    if (wolf) {
      z = z.filter((n) => !(n.k === 'weg' && maat(n.wie)));
      if (jaagt) {
        const niet = this.schud(this.levend.filter((q) => q.id !== p.id && !maat(q.id)).map((q) => q.id));
        // Een dwaalspoor ziet er net zo uit als een echt spoor, dus 'ik zat verstopt' is een prima smoes.
        const r = this.rng(); z = [r < 0.6 || !niet.length ? { k: 'thuis', ronde: s.ronde } : r < 0.88 ? { k: 'stil', ronde: s.ronde } : { k: 'weg', ronde: s.ronde, wie: niet[0], ...this.richting(niet[0], niet[1]) }];
        if (z[0].k === 'thuis' && niet.length > 1 && this.rng() < 0.15) z.unshift({ k: 'raam', ronde: s.ronde, wie: niet.slice(0, 2) });
      }
    }
    // De sterrenkijker praat alleen als het ergens over gaat, want de wolven luisteren mee.
    const g = p.rol === 'sterrenkijker' && p.notities.find((n) => n.k === 'ster' && n.ronde === s.ronde);
    if (g && !g.gave && raak && (g.plek === raak) === (g.deed === 'huis')) z.unshift(g);
    // Wie zich gisteren versliep, heeft nog iets te vertellen. Een wolf zwijgt daar liever over.
    p.zeg = [...z, ...(!wolf && (s.kroniek || []).find((k) => k.ronde === s.ronde - 1)?.moe?.includes(p.id) ? (p.zeg || []).slice(0, 2) : [])];
  }
  // Een computerspeler zegt iets bij het vuur. Iedereen mag dit horen.
  zegIets(id) {
    const p = this.speler(id), f = this.s.fase;
    if (f.naam !== 'dag' || !p?.leeft || this.isMoe(id) || !p.zeg?.length) return false;
    const n = p.zeg.shift();
    (this.s.gezegd ||= []).push({ van: id, n });
    f.data.praat = { van: id, n, nr: (f.data.praat?.nr || 0) + 1 };
    this.meld();
    return true;
  }
  eindeBrouw() {
    const s = this.s, f = s.fase, prooi = f.data.prooi;
    const km = this.levend.find((p) => p.rol === 'kruidenmenger');
    const slaapt = km && this.isWakker(km.id), k = km && !slaapt && f.keus[km.id];
    for (const p of this.levend) if ((p !== km || slaapt) && f.keus[p.id] && this.speler(f.keus[p.id][0])) p.vermoedens.push(f.keus[p.id][0]);
    // Elke geest stuurt hooguit één raaf. Het dorp ziet op welk dak hij zit, niet van wie hij komt.
    const raven = {};
    for (const p of this.geesten) { const op = f.keus[p.id]?.[0]; if (op && op !== '-') { raven[op] = (raven[op] || 0) + 1; p.vermoedens.push(op); } }
    let red = null, gif = null;
    if (k?.[0] === 'red') { red = k[1]; s.drank.red = false; this.speler(red).notities.push({ k: 'eigenfles', ronde: s.ronde }); this.noteer('kruidenmenger', `${km.naam} redde ${this.naam(red)}.`); }
    if (k?.[0] === 'gif') { gif = k[1]; s.drank.gif = false; this.noteer('kruidenmenger', `${km.naam} vergiftigde ${this.naam(gif)}.`); }
    // De stroper schoot. Was het een wolf die op jacht was, dan slaat de rest van de roedel op de vlucht.
    const sr = this.levend.find((p) => p.rol === 'stroper'), pijl = sr && f.data.gasten?.length && f.keus[sr.id]?.[0] === 'pijl' ? f.keus[sr.id][1] : null, raakt = !!pijl && f.data.jagers.includes(pijl);
    if (pijl) {
      s.pijl = false; this.noteer('stroper', `${sr.naam} schoot op ${this.naam(pijl)}${raakt ? ' en joeg zo de roedel weg' : ''}.`);
      sr.notities.push({ k: 'schot', ronde: s.ronde, wie: pijl });
      if (raakt) for (const id of f.data.jagers) if (id !== pijl) this.speler(id).notities.push({ k: 'gevlucht', ronde: s.ronde, wie: pijl });
    }
    const weg = prooi.filter((id) => id !== red && !raakt).map((id) => ({ id, oorzaak: 'wolf' }));
    if (pijl && !weg.some((d) => d.id === pijl)) weg.push({ id: pijl, oorzaak: 'pijl' });
    if (gif && !weg.some((d) => d.id === gif)) weg.push({ id: gif, oorzaak: 'gif' });
    // Iedereen hoort wie er dood is en waar diegene gevonden is.
    const uit = this.laatGaan(weg).map((d) => ({ ...d, plek: s.waar[d.id] }));
    const film = s.terugblik?.find((x) => x.ronde === s.ronde);
    if (film) Object.assign(film, { red, gif, pijl, raakt, moe: (s.moe || []).filter((id) => this.speler(id).leeft), dood: uit.map(({ id, oorzaak }) => ({ id, oorzaak })) });
    this.boek().nacht = uit.map(({ id, oorzaak, plek }) => ({ id, oorzaak, plek }));
    // De pootafdrukken: iedereen hoort of er wolven op jacht waren, niet hoeveel. Anders weet het dorp
    // precies hoeveel wolven een alibi hebben.
    const wolven = this.rustig ? null : (this.boek().wolven = f.data.jagers.length > 0);
    if (Object.keys(raven).length) { this.boek().raven = raven; this.noteer('geesten', `Raven op het dak van ${Object.entries(raven).map(([x, n]) => this.naam(x) + (n > 1 ? ` (${n})` : '')).join(', ')}.`); }
    s.moe = s.moe.filter((id) => this.speler(id).leeft);
    if (s.moe.length) this.boek().moe = s.moe.slice();
    this.ga('ochtend', { weg: uit, raven, wolven });
  }
  // De openbare geschiedenis van deze ronde, voor de vragen van volgende nachten.
  boek() {
    const K = (this.s.kroniek ||= []); let k = K.find((x) => x.ronde === this.s.ronde);
    if (!k) K.push((k = { ronde: this.s.ronde }));
    return k;
  }

  noteer(rol, tekst) { this.s.log.push({ ronde: this.s.ronde, rol, tekst }); }

  // Haalt spelers uit het spel. 's Nachts is een stel altijd samen, dus dan sterven ze ook samen. Wie
  // overdag wordt weggestuurd, laat de geliefde achter. Geeft de volledige lijst terug.
  laatGaan(lijst) {
    const uit = [];
    const weg = (id, oorzaak) => {
      const p = this.speler(id);
      if (!p || !p.leeft) return;
      p.leeft = false; p.weg = { oorzaak, ronde: this.s.ronde };
      uit.push({ id, oorzaak, rol: this.s.opties.toonRol ? p.rol : null });
      const g = this.s.geliefden;
      if (oorzaak !== 'stem' && g?.includes(id)) weg(g.find((x) => x !== id), 'liefde');
    };
    lijst.forEach((d) => weg(d.id, d.oorzaak));
    return uit;
  }

  naVertrek() {
    const f = this.s.fase;
    if (this.checkEinde()) return;
    if (f.naam === 'uitslag') {
      if (f.data.herstem) return this.ga('stem', { uit: f.data.herstem }, this.s.opties.stemtijd);
      return this.nieuweNacht();
    }
    // Sliep het hele dorp een gat in de dag, dan is het meteen weer avond.
    if (this.levend.every((p) => this.isMoe(p.id))) return this.nieuweNacht();
    if (!this.burgemeester) return this.kiesBurgemeester('dag');
    this.ga('dag', {}, this.s.opties.praattijd);
  }

  // ---------- dag ----------
  naarStemmen() {
    if (this.rustig) return this.nieuweNacht();
    this.ga('stem', {}, this.s.opties.stemtijd);
  }
  eindeStem() {
    const f = this.s.fase, tel = {};
    const levend = this.levend.map((p) => p.id), konden = f.data.uit || levend;
    // Stemmen is anoniem: vanaf hier bestaan alleen nog aantallen. Een stem van wie wakker bleef telt
    // niet mee, en in een herstemming is '-' blanco.
    for (const [van, [op]] of Object.entries(f.keus)) if (this.telt(van) && !(f.data.uit && op === '-')) tel[op] = (tel[op] || 0) + 1;
    const max = Math.max(0, ...Object.values(tel));
    const top = Object.keys(tel).filter((k) => tel[k] === max);
    const { '-': niemand = 0, ...open } = tel, data = { tel: open, weg: [] };
    if (top.length === 1 && top[0] !== '-') {
      const p = this.speler(top[0]);
      data.weg = this.laatGaan([{ id: p.id, oorzaak: 'stem' }]);
      this.noteer('dorp', `Het dorp stuurde ${p.naam} weg.`);
      // De nar krijgt zijn zin. Het spel gaat door, want het dorp heeft de wolven nog niet.
      if (p.rol === 'nar') { this.s.narWint = p.id; this.noteer('nar', `${p.naam} was de nar en wilde precies dat.`); }
    } else if (top.length > 1 && !f.data.uit) {
      const k = top.filter((x) => x !== '-');
      if (k.length > 1) data.herstem = k;
      data.gelijk = true;
    } else data.gelijk = top.length > 1;
    data.blijft = top[0] === '-' && niemand > 0;
    if (!data.herstem) this.briefje(levend, f.keus);
    this.boek().stem = { tel: open, konden, weg: data.weg[0]?.id || null, gingen: data.weg.map((d) => d.id) };
    this.ga('uitslag', data);
  }

  // ---------- einde ----------
  checkEinde() {
    const l = this.levend, wolven = l.filter((p) => p.rol === 'wolf').length, g = this.s.geliefden;
    if (!l.length) return this.eind('niemand', []), true;
    if (g && l.length === 2 && l.every((p) => g.includes(p.id)) && wolven === 1) return this.eind('geliefden', g), true;
    if (!wolven) return this.eind('dorp', this.s.spelers.filter((p) => !['wolf', 'nar'].includes(p.rol)).map((p) => p.id)), true;
    // De wolven winnen pas in de meerderheid, of als er nog één tegen één over is.
    if (wolven * 2 > l.length || l.length === 2) return this.eind('wolven', this.metRol('wolf').map((p) => p.id)), true;
    return false;
  }
  eind(kant, winnaars) {
    if (this.s.narWint && !winnaars.includes(this.s.narWint)) winnaars = [...winnaars, this.s.narWint];
    this.s.winnaar = { kant, winnaars };
    // Beste speurneus: wie zonder gave het vaakst een wolf verdacht.
    let best = null;
    for (const p of this.s.spelers.filter((q) => q.rol !== 'wolf')) {
      const raak = (p.vermoedens || []).filter((x) => this.speler(x)?.rol === 'wolf').length;
      if (raak && (!best || raak > best.raak)) best = { id: p.id, raak };
    }
    this.ga('einde', { kant, winnaars, speurneus: best });
  }

  // Na afloop speelt de tv alle nachten nog eens af, van bovenaf gezien.
  zetTerugblik(aan) {
    const f = this.s.fase;
    if (f.naam !== 'einde' || !!f.data.blik === !!aan || (aan && !this.s.terugblik?.length)) return;
    f.data.blik = !!aan; if (aan) f.data.gezien = true;
    this.meld();
  }

  // ---------- wat elk scherm mag weten ----------
  // De tv krijgt nooit geheimen uit deze functie; de telefoon alleen de eigen.
  openbaar() {
    const s = this.s, f = s.fase, einde = f.naam === 'einde', nacht = ['lied', 'kies', 'brouw'].includes(f.naam);
    const data = nacht ? (f.naam === 'brouw' ? { buiten: f.data.buiten } : {}) : { ...f.data };
    return {
      ronde: s.ronde, rustig: this.rustig, burgemeester: this.burgemeester, raven: ['ochtend', 'verkiezing', 'gekozen', 'dag', 'stem', 'uitslag'].includes(f.naam) ? (s.kroniek || []).find((k) => k.ronde === s.ronde)?.raven || null : null, leider: this.leider, opties: s.opties, samenstelling: f.naam === 'lobby' ? this.samenstelling() : this.telling(),
      fase: { id: f.id, naam: f.naam, data, eind: f.eind, begin: f.begin },
      moe: DAGDEEL.includes(f.naam) ? (s.moe || []).filter((id) => this.speler(id)?.leeft) : [],
      klaar: Object.keys(f.klaar || {}).filter((k) => f.klaar[k]),
      spelers: s.spelers.map((p) => ({
        id: p.id, naam: p.naam, kleur: p.kleur, plek: p.plek, leeft: p.leeft, online: p.online !== false, bot: p.bot,
        rol: einde || (!p.leeft && s.opties.toonRol) ? p.rol : null, oorzaak: p.weg?.oorzaak,
      })),
      winnaar: s.winnaar, log: einde ? s.log : null,
      terugblik: einde ? (s.terugblik || []).map((x) => ({ ...x, stem: (s.kroniek || []).find((k) => k.ronde === x.ronde)?.stem?.gingen || null })) : null,
    };
  }
  telling() {
    const w = this.metRol('wolf').length, b = SPECIALS.filter((r) => this.inSpel(r));
    return { wolven: w, bijzonder: b, dorpelingen: this.metRol('dorpeling').length };
  }
  voorSpeler(id) {
    const p = this.speler(id), s = this.s, f = s.fase;
    const { terugblik, ...o } = this.openbaar(); // die film is alleen voor de tv
    o.films = terugblik?.length || 0;
    if (!p) return { ...o, ik: null };
    const ik = { id, rol: p.rol, leeft: p.leeft, vraag: this.vraag(id), keus: f.keus?.[id] || null, klaar: !!f.klaar?.[id] };
    if (p.leeft && !this.telt(id) && ['verkiezing', 'stem'].includes(f.naam) && !this.isMoe(id)) ik.slaapt = true;
    if (p.rol === 'wolf') {
      ik.roedel = this.metRol('wolf').map((q) => q.id);
      if (f.naam === 'kies' && p.leeft) ik.roedelKeus = Object.fromEntries(this.levend.filter((q) => q.rol === 'wolf' && f.keus[q.id]?.wat === 'jacht').map((q) => [q.id, f.keus[q.id].wie]));
    }
    // Geliefden horen het pas als het lied voorbij is.
    if (s.geliefden?.includes(id)) ik.geliefde = s.geliefden.find((x) => x !== id);
    if (p.rol === 'speelman' && s.geliefden) ik.koppel = s.geliefden;
    if (p.rol === 'kruidenmenger') { ik.drank = s.drank; if (f.naam === 'brouw' && p.leeft && !this.isWakker(id)) Object.assign(ik, { prooi: f.data.prooi, doel: f.data.prooi.length ? f.data.doel : null }); }
    if (p.rol === 'stroper') ik.pijl = s.pijl;
    if (p.leeft && f.naam === 'kies' && !this.rustig) { if (p.laat) ik.laat = true; if (this.eenling(p)) ik.eenling = true; }
    if (p.rol === 'lantaarnwachter') ik.laatsteLicht = s.laatsteLicht;
    if (p.rol === 'slotenmaker') ik.laatsteSlot = s.laatsteSlot;
    if (this.isGeliefd(id)) ik.nest = s.nest;
    ik.notities = p.notities || [];
    return { ...o, ik };
  }
}

// Een wolf jaagt het liefst op wie veel weet en door niemand wordt verdacht.
function botDoel(spel, id, kan, rng) {
  const V = verdenk(spel, id), r = spel.s.ronde - 1, luid = new Set((spel.s.gezegd || []).filter((z) => z.n.ronde === r && ['ster', 'vlucht', 'langs'].includes(z.n.k)).map((z) => z.van));
  return kan.map((x) => ({ x, p: rng() * 3 - V[x] * 0.4 + (luid.has(x) ? 0.8 : 0) })).sort((a, b) => b.p - a.p)[0].x;
}
// ---------- computerspelers, voor de demo en om te testen ----------
export function botZet(spel, id, rng = Math.random) {
  const v = spel.vraag(id), f = spel.s.fase;
  if (!v || f.klaar[id]) return null;
  const kies = (a) => a[Math.floor(rng() * a.length)];
  if (v.soort === 'klaar') return { fase: f.id, klaar: true };
  if (v.soort === 'pad') {
    const m = { fase: f.id }, p = spel.speler(id), k = f.keus[id];
    // Een computerspeler weet het antwoord ongeveer zo vaak als een oplettend mens.
    // In een stel mag de ander het plan nog overnemen, bijvoorbeeld om een gave te gebruiken.
    const om = v.nest && v.rol && k?.wat && k.door !== id && k.antwoord == null && rng() < 0.5;
    if (k?.wat && !om) return { ...m, antwoord: rng() < 0.75 ? f.data.quiz[id].goed : kies(v.quiz.opties.map((_, i) => i).filter((i) => i !== v.quiz.mis)) };
    if (!p.leeft) return { ...m, wat: 'bezoek', wie: kies(v.uit) };
    if (rng() < (p.rol === 'wolf' ? 0.06 : p.rol === 'stroper' ? (spel.s.pijl ? 0.9 : 0.5) : p.rol === 'dorpeling' ? 0.16 : 0.05)) return { ...m, wat: 'wakker' };
    if (p.rol === 'nar') { const r = rng(); if (v.knoppen.includes('vel') && r < 0.6) return { ...m, wat: 'vel' }; return r < 0.85 ? { ...m, wat: 'bezoek', wie: kies(v.uit) } : { ...m, wat: 'thuis' }; }
    if (v.prooi) {
      const maat = Object.entries(f.keus).find(([w, x]) => x.wat === 'jacht' && spel.speler(w).rol === 'wolf');
      if (maat && rng() < 0.4) return { ...m, wat: 'thuis' };
      // Een uitgeruste wolf neemt de jacht over, anders verslaapt de hele roedel zich.
      if (p.laat && rng() < (spel.levend.some((q) => q.rol === 'wolf' && q !== p && !q.laat) ? 0.9 : 0)) return { ...m, wat: 'thuis' };
      return { ...m, wat: 'jacht', wie: maat && v.prooi.includes(maat[1].wie) ? maat[1].wie : v.prooi.includes('toren') && rng() < 0.12 ? 'toren' : botDoel(spel, id, v.prooi.filter((x) => x !== 'toren'), rng) };
    }
    m.wat = v.rol && rng() < (p.laat ? 0.4 : 0.85) ? v.knoppen.at(-1) : rng() < (p.laat ? 0.25 : 0.7) ? 'bezoek' : 'thuis';
    if (m.wat === 'licht') m.wie = kies(v.licht);
    if (m.wat === 'slot') m.wie = kies(v.slot);
    if (m.wat === 'toren') { const V = verdenk(spel, id); m.wie = v.ster.map((x) => ({ x, p: V[x] + rng() * 2 })).sort((a, b) => b.p - a.p)[0].x; }
    if (m.wat === 'bezoek') m.wie = kies(v.uit);
    return m;
  }
  if (v.geest) {
    // Een dode wolf stuurt zijn raaf naar een onschuldige.
    const p = spel.speler(id), V = verdenk(spel, id), kan = v.uit.filter((x) => p.rol !== 'wolf' || spel.speler(x).rol !== 'wolf');
    return { fase: f.id, keus: [(kan.length ? kan : v.uit).map((x) => ({ x, p: V[x] + rng() * 0.6 })).sort((a, b) => b.p - a.p)[0].x] };
  }
  if (v.soort === 'kies') {
    if (f.naam === 'stem') {
      // Stem op wie het meest verdacht is; wolven sparen elkaar.
      const p = spel.speler(id), V = verdenk(spel, id), wolf = p.rol === 'wolf';
      const kan = v.uit.filter((x) => !(wolf && spel.speler(x).rol === 'wolf') && x !== spel.s.geliefden?.find((g) => spel.isGeliefd(id) && g !== id));
      if (kan.length) {
        const druk = (x) => Object.values(f.keus).filter((k) => k[0] === x).length;
        const punt = kan.map((x) => ({ x, p: V[x] + druk(x) * 0.35 + rng() * 0.6 })).sort((a, b) => b.p - a.p);
        return { fase: f.id, keus: [punt[0].x] };
      }
    }
    const uit = v.uit.slice(), k = [];
    while (k.length < v.aantal && uit.length) k.push(uit.splice(Math.floor(rng() * uit.length), 1)[0]);
    return { fase: f.id, keus: k };
  }
  if (v.soort === 'brouw') {
    if (v.pijl) {
      // Gromde er iets, dan zit er een wolf tussen. Anders alleen schieten op wie al erg verdacht is.
      const V = verdenk(spel, id), top = v.pijl.map((x) => ({ x, p: V[x] + rng() * 0.6 })).sort((a, b) => b.p - a.p)[0];
      return (v.grom || top.p > 2) && rng() < 0.9 ? { fase: f.id, knop: 'pijl', doel: top.x } : { fase: f.id, knop: 'niets' };
    }
    if (v.knoppen.includes('red') && rng() < 0.6) return { fase: f.id, knop: 'red', doel: kies(v.red) };
    // Gif gaat naar wie het meest verdacht is, en pas als die er echt uitspringt.
    if (v.knoppen.includes('gif')) { const V = verdenk(spel, id), top = v.uit.map((x) => ({ x, p: V[x] })).sort((a, b) => b.p - a.p)[0]; if (top.p > 1.2 || rng() < 0.12) return { fase: f.id, knop: 'gif', doel: top.x }; }
    return { fase: f.id, knop: 'niets' };
  }
  return null;
}
