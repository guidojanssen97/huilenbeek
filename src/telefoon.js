// Het scherm op de telefoon. Tijdens de nacht ziet het er voor iedereen hetzelfde
// uit; wat geheim is, staat achter "houd vast om te lezen".
import { ROLES, SPECIALS } from './roles.js';
import { zin, waar } from './notities.js';
import { Nachtfilm, warm } from './nachtfilm.js';

export function el(tag, o = {}, ...k) {
  const e = document.createElement(tag);
  for (const [n, v] of Object.entries(o)) { if (v == null || v === false) continue; if (n === 'class') e.className = v; else if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n === 'k') e.style.setProperty('--k', v); else e.setAttribute(n, v === true ? '' : v); }
  e.append(...k.flat(2).filter((x) => x != null && x !== false)); return e;
}
export const pop = (p) => el('img', { src: `img/pop-${p.plek}.webp`, alt: '', k: p.kleur, draggable: 'false' });
const lijst = (n) => (n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]);
const raven = (n) => (n ? `${n} ${n === 1 ? 'raaf' : 'raven'}` : '');
const tijd = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class Telefoon {
  constructor(wortel, stuur, { bijNaam } = {}) { this.w = wortel; this.stuur = stuur; this.bijNaam = bijNaam; this.keus = []; this.st = null; this.status = 'verbinden'; this.gezienRol = false; this.teken(); this.tel = setInterval(() => this.klok(), 250); }
  zet(b) {
    const oud = this.st; this.eind = b.rest != null ? Date.now() + b.rest : null; this.st = b;
    if (!oud || oud.fase.id !== b.fase.id) { this.keus = Array.isArray(b.ik?.keus) ? b.ik.keus : []; this.knop = null; this.wat = null; this.anders = false; this.wijzig = false; if (b.fase.naam === 'rollen') this.gezienRol = false; this.lees = false; if (oud && ['kies', 'lied', 'brouw', 'stem', 'verkiezing'].includes(b.fase.naam)) navigator.vibrate?.(60); scrollTo?.(0, 0); }
    // Het dorp voor de nachtfilm staat al klaar voordat het nacht wordt.
    if (b.ik) warm(b.spelers.map(({ id, plek, kleur }) => ({ id, plek, kleur })));
    // Niet hertekenen terwijl iemand zijn kaart vasthoudt.
    const s = JSON.stringify([b.fase, b.films, b.spelers, b.klaar, b.ik, b.opties, b.leider, b.samenstelling, b.burgemeester]); if (s === this.vorig) return; this.vorig = s; if (this.vast) { this.straks = true; return; } this.teken();
  }
  zetStatus(s) { if (s !== this.status) { this.status = s; if (!this.vast) this.teken(); } }
  fout(t) { this.w.querySelector('.melding')?.remove(); const m = el('div', { class: 'melding', role: 'alert' }, t); this.w.append(m); setTimeout(() => m.remove(), 4200); }
  p(id) { return this.st.spelers.find((q) => q.id === id); }
  klok() { const t = this.w.querySelector('[data-tijd]'); if (t && this.eind) t.textContent = tijd(this.eind - Date.now()); }

  teken() {
    const b = this.st, actief = document.activeElement?.matches?.('input') && this.w.contains(document.activeElement); if (actief && b && !b.ik) return;
    const balk = this.status === 'goed' ? null : el('div', { class: 'balk', role: 'status' }, { verbinden: 'Verbinden met het dorp…', 'geen-tv': 'De tv reageert niet. Staat het dorp nog aan?', weg: 'Geen verbinding. We proberen het opnieuw.' }[this.status]);
    const y = this.w.querySelector('.blad')?.scrollTop, moment = b?.moe?.includes(b.ik?.id) && b.fase.naam !== 'ochtend' && b.fase.naam !== 'uitslag' ? 'nacht' : { nacht: 'nacht', lied: 'nacht', kies: 'nacht', brouw: 'nacht', einde: 'nacht', ochtend: 'dageraad', dag: 'dag' }[b?.ik && b.fase.naam] || 'schemer', k = el('div', { class: `tel om-${moment}` }, balk);
    if (!b) k.append(el('main', {}, el('div', { class: 'midden' }, el('h2', {}, 'Huilenbeek'), el('p', {}, 'Even zoeken naar de tv.'))));
    else if (!b.ik) k.append(this.naamScherm(b)); else { k.append(this.kop(b)); k.append((b.moe?.includes(b.ik.id) && ['verkiezing', 'gekozen', 'dag', 'stem'].includes(b.fase.naam) && this.verslapen(b, b.ik)) || this['f_' + b.fase.naam]?.(b, b.ik) || this.kijk('Kijk naar de tv')); }
    // Op rustige schermen is het dorp helderder te zien dan achter een lijst of een keuze.
    if (k.querySelector('main>.midden')) k.classList.add('rust'); this.w.replaceChildren(k); if (this.regelsOpen && b?.ik) { this.regels(); if (y) this.w.querySelector('.regels').scrollTop = y; } if (this.menuOpen && b?.ik) { const m = this.menu(b); this.w.append(m); if (y) m.scrollTop = y; } this.klok();
  }
  naamScherm(b) {
    if (b.fase.naam !== 'lobby') return el('main', {}, el('div', { class: 'midden' }, el('h2', {}, 'Het spel is al bezig'), el('p', {}, 'Bij het volgende potje kun je meedoen. Laat deze pagina open.')));
    let oud = ''; try { oud = localStorage.getItem('hb-naam') || ''; } catch {}
    const i = el('input', { class: 'naam', maxlength: 14, placeholder: 'Je naam', value: oud, autocomplete: 'given-name', 'aria-label': 'Je naam' });
    const doe = () => { const n = i.value.trim(); if (!n) return i.focus(); try { localStorage.setItem('hb-naam', n); } catch {} i.blur(); this.bijNaam?.(n); this.stuur({ soort: 'meedoen', naam: n }); };
    i.addEventListener('keydown', (e) => e.key === 'Enter' && doe());
    return el('main', {}, el('div', { class: 'midden' }, el('h2', {}, 'Welkom in Huilenbeek'), el('p', {}, 'Onder welke naam kom je hier wonen?'), i, el('button', { type: 'button', class: 'knop', style: 'width:100%', onclick: doe }, 'Ga het dorp in')));
  }
  kop(b) {
    const p = this.p(b.ik.id); if (!p) return el('div');
    return el('div', { class: 'kop', k: p.kleur }, pop(p), el('b', {}, p.naam, b.burgemeester === p.id ? el('small', {}, 'Burgemeester') : null), b.ik.rol && b.fase.naam !== 'rollen' && b.fase.naam !== 'einde' ? this.vasthoud('button', {}, 'Mijn rol', (aan) => { this.w.querySelector('.rolblad')?.remove(); if (aan) this.w.append(el('div', { class: 'blad rolblad', style: 'place-content:center' }, this.rolkaart(b, true))); }) : null, b.leider === b.ik.id && b.fase.naam !== 'lobby' ? el('button', { onclick: () => { this.menuOpen = true; this.teken(); } }, 'Menu') : null);
  }
  // Knop die alleen iets toont zolang je hem ingedrukt houdt.
  vasthoud(tag, o, inhoud, bij) {
    const uit = () => { if (!this.vast) return; this.vast = false; bij(false); removeEventListener('pointerup', uit); removeEventListener('pointercancel', uit); removeEventListener('blur', uit); if (this.straks) { this.straks = false; this.teken(); } };
    return el(tag, { type: 'button', ...o, onpointerdown: (e) => { e.preventDefault(); this.vast = true; bij(true, e.currentTarget); addEventListener('pointerup', uit); addEventListener('pointercancel', uit); addEventListener('blur', uit); }, onkeydown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !this.vast) { e.preventDefault(); this.vast = true; bij(true, e.currentTarget); } }, onkeyup: () => uit(), oncontextmenu: (e) => e.preventDefault() }, inhoud);
  }
  rolkaart(b, open) {
    const R = ROLES[b.ik.rol], extra = this.weet(b);
    const inh = el('div', {}, el('div', { class: 'rug' }, el('div', { class: 'maan' }), 'Houd vast om te kijken'), el('div', { class: 'voor' }, el('img', { src: `img/rol-${b.ik.rol}.webp`, alt: '', draggable: 'false' }), el('h2', {}, R.naam), el('p', {}, R.uitleg), ...extra.map((x) => el('p', {}, el('b', {}, x)))));
    if (open) return el('div', { class: 'rolkaart open' }, inh); let kaart;
    kaart = this.vasthoud('button', { class: 'rolkaart', 'aria-label': 'Houd vast om je rol te zien' }, inh, (aan) => { kaart.classList.toggle('open', aan); if (aan && !this.gezienRol) { this.gezienRol = true; const kn = this.w.querySelector('[data-klaar]'); if (kn) kn.disabled = false; } }); return kaart;
  }
  weet(b) {
    const i = b.ik, n = (id) => this.p(id)?.naam, u = [];
    if (i.roedel) { const a = i.roedel.filter((x) => x !== i.id); u.push(a.length ? `Je roedel: ${lijst(a.map(n))}` : 'Je bent de enige wolf.'); }
    if (i.geliefde) u.push(`Je bent verliefd op ${n(i.geliefde)}.`); if (i.koppel) u.push(`Verliefd: ${lijst(i.koppel.map(n))}.`);
    if (i.pijl != null) u.push(i.pijl ? 'Je pijl ligt nog klaar.' : 'Je pijl is op.');
    if (i.drank) u.push(`Redmiddel ${i.drank.red ? 'nog vol' : 'op'}, gif ${i.drank.gif ? 'nog vol' : 'op'}.`); return u;
  }
  kijk(t, s) { return el('main', {}, el('div', { class: 'midden' }, el('h2', {}, t), s && el('p', {}, s))); }

  // ---------- fases ----------
  f_lobby(b, ik) {
    const leider = b.leider === ik.id, n = b.spelers.length, S = b.samenstelling, m = el('main', {}, el('div', {}, el('h2', {}, 'Je woont in het dorp'), el('p', { style: 'margin-top:8px' }, leider ? 'Jij bent de spelleider. Start zodra iedereen er is.' : `${this.p(b.leider)?.naam || 'De spelleider'} start het spel.`)));
    m.append(el('ul', { class: 'lijst' }, b.spelers.map((p) => el('li', { k: p.kleur }, pop(p), el('span', {}, p.naam), el('small', {}, p.id === b.leider ? 'spelleider' : p.bot ? 'computer' : p.online ? '' : 'even weg'), leider && p.id !== ik.id ? el('button', { onclick: () => this.stuur({ soort: 'leider', wat: 'weg', wie: p.id }), 'aria-label': `${p.naam} verwijderen` }, 'Weg') : null))));
    if (leider) {
      const O = b.opties, zet = (opties) => this.stuur({ soort: 'leider', wat: 'opties', opties }), P = [60, 120, 180, 300, 420], pi = P.indexOf(O.praattijd), stap = (min, t, plus) => el('div', { class: 'stap' }, el('button', { onclick: min, 'aria-label': 'Minder' }, '−'), el('b', {}, t), el('button', { onclick: plus, 'aria-label': 'Meer' }, '+'));
      const rol = (aan, t, s, f) => el('button', { class: 'optie', role: 'switch', 'aria-checked': String(aan), onclick: f }, el('span', {}, t, s && el('small', {}, s)), el('i', { class: 'schuif' }));
      m.append(this.regelKnop(), el('button', { class: 'knop stil', onclick: () => this.stuur({ soort: 'leider', wat: 'bot' }), disabled: n >= 16 }, 'Computerspeler erbij'), el('div', {}, el('h3', { style: 'font-size:30px;margin-bottom:10px' }, 'Spelregels'),
        el('div', { class: 'optie' }, el('span', {}, 'Weerwolven'), stap(() => zet({ wolven: Math.max(1, S.wolven - 1) }), S.wolven, () => zet({ wolven: S.wolven + 1 }))),
        SPECIALS.map((r) => rol(S.bijzonder.includes(r), ROLES[r].naam, ROLES[r].kort, () => { const nu = O.rollen ?? S.bijzonder; zet({ rollen: nu.includes(r) ? nu.filter((x) => x !== r) : [...nu, r] }); })),
        el('div', { class: 'optie' }, el('span', {}, 'Praattijd'), stap(() => zet({ praattijd: P[Math.max(0, pi - 1)] }), `${O.praattijd / 60} min`, () => zet({ praattijd: P[Math.min(4, pi + 1)] }))),
        rol(!!O.uitleg, 'Korte uitleg op de tv', 'Handig als iemand voor het eerst speelt. Duurt een kleine minuut.', () => zet({ uitleg: !O.uitleg })), rol(O.rustig !== false, 'Rustig begin', 'De eerste nacht sterft er niemand en de eerste dag wordt er niet gestemd.', () => zet({ rustig: O.rustig === false })), rol(O.toonRol, 'Rol tonen als iemand weg is', 'Uit maakt het spel moeilijker.', () => zet({ toonRol: !O.toonRol })), rol(O.voorlezen, 'Tv leest voor', 'Met de stem van de browser op de tv.', () => zet({ voorlezen: !O.voorlezen }))));
      m.append(el('div', { class: 'voet' }, el('button', { class: 'knop', disabled: n < 4, onclick: () => this.stuur({ soort: 'leider', wat: 'start' }) }, n < 4 ? `Nog ${4 - n} ${4 - n === 1 ? 'speler' : 'spelers'} nodig` : `Start met ${n} spelers`)));
    } else m.append(this.regelKnop());
    return m;
  }
  // ---------- uitleg voor wie het nog niet kent ----------
  regelKnop() { return el('button', { type: 'button', class: 'knop stil', onclick: () => { this.regelsOpen = true; this.regels(); } }, 'Zo werkt het spel'); }
  regels() {
    const st = (t, ...p) => el('div', { class: 'nacht' }, el('h3', {}, t), p.map((x) => el('p', {}, x))), dicht = () => { this.regelsOpen = false; v.remove(); };
    const v = el('div', { class: 'blad regels', role: 'dialog', 'aria-label': 'Zo werkt het spel' }, el('h2', {}, 'Zo werkt het spel'),
      st('Wie ben jij?', 'Je krijgt een geheime rol. De meesten horen bij het dorp, een paar zijn weerwolf. De wolven weten van elkaar wie ze zijn.'),
      st('De nacht', 'Iedereen kiest tegelijk op de telefoon: slapen, je verstoppen of bij iemand gaan kijken. Daarna zie je een filmpje van wat jij hebt gezien. De wolven kiezen samen een prooi.', 'Ga je twee nachten achter elkaar op pad, dan verslaap je je. Die dag praat en stem je niet mee.'),
      st('De dag', 'De tv laat zien wie er dood is. Praat met elkaar en zoek uit wiens verhaal niet klopt. Liegen mag, je telefoon laten zien niet.'),
      st('De stemming', 'Iedereen stemt in het geheim. Wie de meeste stemmen krijgt, moet weg.'),
      st('Winnen', 'Het dorp wint als alle wolven weg zijn. De wolven winnen als ze met meer zijn dan de rest. De nar wint als het dorp de nar wegstuurt.'),
      st('Ben je dood?', 'Dan speel je verder als geest. Je kijkt ’s nachts rond en stuurt een raaf naar wie jij verdenkt. Overdag zeg je niets.'),
      el('button', { type: 'button', class: 'knop', onclick: dicht }, 'Begrepen'));
    this.w.append(v);
  }
  f_uitleg(b, ik) { return el('main', {}, el('div', { class: 'midden' }, el('h2', {}, 'Eerst een korte uitleg'), el('p', {}, 'Kijk naar de tv. Daarna krijg je hier je geheime rol.')), b.leider === ik.id ? el('div', { class: 'voet' }, el('button', { class: 'knop stil', onclick: () => this.stuur({ soort: 'leider', wat: 'verder' }) }, 'Uitleg overslaan')) : null); }
  f_rollen(b, ik) {
    return el('main', {}, el('h2', { style: 'text-align:center' }, 'Dit ben jij'), this.rolkaart(b), el('div', { class: 'voet' }, el('button', { class: 'knop', 'data-klaar': true, disabled: ik.klaar || !this.gezienRol, onclick: () => this.stuur({ soort: 'invoer', fase: b.fase.id, klaar: true }) }, ik.klaar ? 'Wachten op de rest' : 'Ik weet wie ik ben')));
  }
  // Wie dood is, speelt 's nachts verder. Rollen van levenden blijven ook voor een geest geheim.
  dood(b, ik) {
    const dag = ['ochtend', 'verkiezing', 'gekozen', 'dag', 'stem', 'uitslag'].includes(b.fase.naam), m = el('main', {}, el('div', {}, el('h2', {}, 'Je bent een geest'), el('p', { style: 'margin-top:8px' }, dag ? 'De levenden horen jou niet, dus praat niet mee over wie verdacht is. Vannacht ga je weer op pad en stuur je een raaf.' : 'Houd je telefoon bij de hand. Zo ga je het dorp in.')), this.boekje(b, ik));
    m.append(el('ul', { class: 'lijst' }, [...b.spelers].sort((x, y) => y.leeft - x.leeft).map((p) => el('li', { k: p.kleur, style: p.leeft ? null : 'opacity:.55' }, pop(p), el('span', {}, p.naam), el('small', {}, p.leeft ? [p.id === b.burgemeester && 'burgemeester', raven(b.raven?.[p.id])].filter(Boolean).join(', ') : ROLES[p.rol]?.naam || 'dood')))));
    return m;
  }
  raster(b, v, { stand = {}, kies }) {
    const uit = v.uit.map((id) => this.p(id)); return el('div', { class: 'raster' + (uit.length > 9 ? ' vier' : '') }, uit.map((p) => el('button', { type: 'button', class: this.keus.includes(p.id) ? 'gekozen' : null, 'aria-pressed': String(this.keus.includes(p.id)), k: p.kleur, onclick: () => kies(p.id) }, pop(p), el('span', {}, p.naam), stand[p.id] ? el('small', {}, stand[p.id]) : null)));
  }
  kiesScherm(b, ik, titel, uitleg, o = {}) {
    const v = ik.vraag, klaar = ik.klaar && !this.wijzig, n = v.aantal;
    const kies = (id) => { if (klaar) { this.wijzig = true; this.keus = []; } this.keus = this.keus.includes(id) ? this.keus.filter((x) => x !== id) : [...this.keus, id].slice(-n); this.teken(); };
    const vol = this.keus.length === n && this.keus[0] !== '-';
    return el('main', {}, el('div', {}, el('h2', {}, titel), el('p', { class: 'uitleg', style: 'margin-top:8px' }, uitleg)), b.fase.naam === 'stem' ? this.boekje(b, ik) : null, this.raster(b, v, { ...o, kies }),
      el('div', { class: 'voet' }, v.niemand ? el('button', { class: 'knop stil', disabled: klaar && this.keus[0] === '-', onclick: () => { this.keus = ['-']; this.wijzig = false; this.stuur({ soort: 'invoer', fase: b.fase.id, niemand: true }); } }, klaar && this.keus[0] === '-' ? (v.blanco ? 'Je stemt blanco' : 'Je stemt op niemand') : v.blanco ? 'Blanco stemmen' : 'Niemand wegsturen') : null,
        el('button', { class: 'knop', disabled: klaar || !vol, onclick: () => { this.wijzig = false; this.stuur({ soort: 'invoer', fase: b.fase.id, keus: this.keus }); } }, klaar ? 'Gekozen. Tik op een ander om te wisselen' : vol ? `Kies ${lijst(this.keus.map((x) => this.p(x).naam))}` : n === 2 ? 'Kies twee mensen' : 'Kies iemand')));
  }
  // Het dorp kiest iemand die na elke stemming één briefje mag zien. Ook dit is geheim.
  f_verkiezing(b, ik) { return ik.leeft ? this.kiesScherm(b, ik, b.fase.data.eerste ? 'Kies een burgemeester' : 'Kies een nieuwe burgemeester', ik.slaapt ? 'Jij slaapt vandaag, dus jouw stem telt niet. Tik toch iemand aan, dan valt het niet op.' : 'Wie vertrouw jij? De burgemeester ziet na elke stemming wat één willekeurige speler stemde.') : this.dood(b, ik); }
  f_gekozen(b, ik) { const ben = b.fase.data.wie === ik.id; return ik.leeft ? this.kijk('Het dorp heeft gekozen', ben ? 'Kijk naar de tv. Na elke stemming krijg jij één geheim briefje op je telefoon.' : 'Kijk naar de tv.') : this.dood(b, ik); }
  f_nacht(b, ik) { return ik.leeft ? this.kijk('De nacht valt', 'Houd je telefoon bij de hand.') : this.dood(b, ik); }
  f_lied(b, ik) { return !ik.leeft ? this.dood(b, ik) : this.kiesScherm(b, ik, 'Kies er twee', ik.rol === 'speelman' ? 'Wie worden er vannacht verliefd? Je mag jezelf kiezen.' : 'Welke twee zouden een mooi stel zijn? Dit is alleen voor jou.'); }
  // Deel 1 van de nacht: iedereen kiest zelf wat hij doet, en krijgt daarna een vraag. De
  // stappen zijn voor elke rol gelijk, zodat een buur niets aan je telefoon ziet.
  f_kies(b, ik) {
    const geest = !ik.leeft, v = ik.vraag, k = ik.keus || {}, Q = v.quiz, af = Q.goed != null, naam = (id) => (id === ik.id ? 'jezelf' : id === 'toren' ? 'de sterrentoren' : this.p(id)?.naam), stuur = (o) => this.stuur({ soort: 'invoer', fase: b.fase.id, ...o });
    const huis = (id) => (id === 'toren' ? 'de sterrentoren' : id === ik.id ? 'je eigen huis' : `het huis van ${naam(id)}`), kop = (t, u) => el('div', {}, el('h2', {}, t), u && el('p', { class: 'uitleg', style: 'margin-top:8px;min-height:0' }, u));
    const plan = { thuis: geest ? 'Op het kerkhof blijven' : 'Slapen', vel: 'Rondsluipen in een wolvenvel', wakker: ik.rol === 'stroper' ? 'Op de loer liggen' : 'Verstopt thuis kijken', bezoek: `Naar ${huis(k.wie)}`, toren: `De sterren volgen ${naam(k.wie)}`, licht: `Waken bij ${huis(k.wie)}`, slot: `${huis(k.wie)[0].toUpperCase() + huis(k.wie).slice(1)} op slot`, jacht: k.wie === 'toren' ? 'Op jacht in de sterrentoren' : `Op jacht naar ${naam(k.wie)}` }[k.wat];
    const strook = () => v.knoppen.length < 2 ? el('p', { class: 'strook' }, el('span', {}, jouw, el('b', {}, plan))) : el('button', { type: 'button', class: 'strook', onclick: () => { this.anders = true; this.wat = null; this.teken(); } }, el('span', {}, jouw, el('b', {}, plan)), el('em', {}, 'Wijzig'));
    const lief = v.nest && naam(ik.geliefde), jouw = lief ? 'Jullie plan: ' : 'Jouw plan: ', nest = lief && el('div', { class: 'nest' }, el('p', {}, `Jij en ${lief} zijn vannacht samen. In wiens huis?`), el('div', {}, v.nest.slice().sort((x) => (x === ik.id ? -1 : 1)).map((x) => el('button', { type: 'button', class: ik.nest === x ? 'gekozen' : null, 'aria-pressed': String(ik.nest === x), onclick: () => stuur({ nest: x }) }, x === ik.id ? 'Bij mij' : `Bij ${naam(x)}`))));
    // Een stel heeft samen één plan. Koos de ander als laatste, dan staat dat erbij.
    const samen = lief && el('p', { class: 'staat', style: 'margin:0' }, k.door === ik.id ? `${lief} ziet dit plan ook en gaat met je mee.` : `${lief} koos dit voor jullie samen. Je mag het wijzigen.`);
    if (k.wat && !this.anders) {
      if (!af) return el('main', {}, kop('Wat weet je nog?', Q.mis != null ? 'Niet goed. Je mag nog één keer.' : k.wat === 'bezoek' ? 'Met een goed antwoord kom je binnen. Je hebt twee kansen.' : 'Iedereen krijgt een vraag. Jouw plan gaat door, ook als je het mis hebt.'), strook(), samen, el('p', { class: 'quiz' }, Q.tekst), el('div', { class: 'keuzes' }, Q.opties.map((t, i) => el('button', { type: 'button', class: i === Q.mis ? 'mis' : null, disabled: i === Q.mis, onclick: () => stuur({ antwoord: i }) }, t))));
      const roedel = Object.entries(ik.roedelKeus || {}).filter(([w]) => w !== ik.id).map(([w, op]) => el('p', {}, `${naam(w)} jaagt ${op === 'toren' ? 'in de sterrentoren' : `op ${naam(op)}`}.`));
      return el('main', {}, kop('Je plan ligt klaar', `${Q.raak ? 'Goed!' : 'Helaas.'} Het was ‘${Q.opties[Q.goed]}’.${k.mis && k.wat === 'thuis' ? ` Je mag vannacht geen huis in, dus je blijft ${geest ? 'op het kerkhof' : 'thuis'}.` : lief && k.wat === 'bezoek' && !Q.raak ? ` Heeft ${lief} het goed, dan komen jullie toch binnen.` : ''}`), strook(), samen, roedel, nest, el('p', { class: 'staat' }, `${b.klaar.filter((x) => this.p(x)?.leeft).length} van ${b.spelers.filter((p) => p.leeft).length} zijn klaar. Zodra iedereen zover is, zie je hoe jouw nacht verliep.`));
    }
    const nu = this.wat ?? k.wat, wie = nu === k.wat ? k.wie : null, wolf = !!v.prooi, stand = {};
    if (wolf) for (const [w, op] of Object.entries(ik.roedelKeus || {})) if (w !== ik.id) stand[op] = stand[op] ? `${stand[op]}, ${naam(w)}` : naam(w);
    const moe = b.rustig || geest ? '' : ik.laat ? ' Je verslaapt je dan.' : '';
    const T = {
      thuis: geest ? ['Blijf op het kerkhof', 'Je ziet vannacht niets.'] : [v.nest ? 'Blijf slapen, samen' : 'Blijf slapen', wolf ? 'Je rust uit en hebt een alibi. Gaat er niemand op jacht, dan gebeurt er niets.' : b.rustig ? 'Je merkt niets van wat er gebeurt.' : 'Je rust uit en verslaapt je niet. Soms zie je door het raam een glimp van een wolf.'],
      wakker: ik.rol === 'stroper' ? ['Ga op de loer liggen', 'Je ziet wie er binnenkomt. Hoor je gegrom, dan is er een wolf bij.' + (b.rustig ? '' : ik.pijl ? ' Daarna mag je op één van hen schieten.' : ' Je pijl is op.')] : [lief ? 'Verstop jullie samen' : 'Verstop je in je eigen huis', 'Je ziet wie er binnenkomt en de wolven vinden je niet. Je laat een dwaalspoor achter.' + (b.rustig ? '' : lief ? ' Jullie stemmen tellen morgen niet.' : ' Je stem telt morgen niet.')],
      bezoek: geest ? ['Zweef een huis in', 'Je ziet wie er vannacht zijn. Niemand ziet jou.'] : [lief ? 'Ga samen naar het huis van een ander' : 'Ga naar het huis van een ander', 'Je ziet wie er zijn. ' + (wolf ? 'Je gaat dan niet mee op jacht.' : 'Is de bewoner er niet, dan zie je naar welke kant een spoor liep.') + moe],
      vel: ['Trek een wolvenvel aan', 'Je sluipt om je huis en gaat dan slapen. Ziet iemand een glimp van een wolf, dan kun jij dat zijn geweest.'],
      toren: ['Ga naar de sterrentoren', 'Je volgt één speler en ziet waar die vannacht was. Komen de wolven ook, dan kun je sterven.' + moe],
      licht: ['Bewaak een huis', 'Iedereen die daar is, is veilig.' + (b.rustig ? '' : ik.laat ? ' Bij een ander verslaap je je.' : '') + (ik.laatsteLicht && this.p(ik.laatsteLicht)?.leeft ? ` Niet weer bij ${naam(ik.laatsteLicht)}.` : '')],
      slot: ['Doe een huis op slot', 'Niemand kan erin of eruit, ook de wolven niet.' + (ik.laatsteSlot && this.p(ik.laatsteSlot)?.leeft ? ` Niet weer bij ${naam(ik.laatsteSlot)}.` : '')],
      jacht: ['Ga op jacht', 'Kies samen één prooi. Is die op pad, dan volgen jullie het spoor.' + (ik.eenling ? ' Jij bent de laatste wolf en verslaapt je hier niet van.' : moe)],
    };
    const kies = (o) => { this.anders = false; this.wat = null; stuur(o); this.teken(); }, lijstVan = { bezoek: v.uit, toren: v.ster, licht: v.licht, slot: v.slot, jacht: v.prooi }[nu];
    const m = el('main', {}, kop('Wat doe je vannacht?', b.rustig ? 'De eerste nacht is veilig: er sterft niemand. Houd je scherm voor jezelf.' : lief ? `${lief} en jij doen vannacht hetzelfde. Wie het laatst kiest, bepaalt het plan.` : 'Houd je scherm voor jezelf.' + (ik.laat || ik.eenling ? '' : ' Ga je twee nachten achter elkaar op pad, dan verslaap je je.')), ik.laat ? el('p', { class: 'moe' }, el('b', {}, 'Je was vorige nacht al op pad. '), 'Ga je weer, dan verslaap je je. Iedereen hoort dat, en jij mag morgen niet meepraten of stemmen.') : null, nest, el('div', { class: 'keuzes' }, v.knoppen.map((x) => el('button', { type: 'button', class: nu === x ? 'gekozen' : null, 'aria-pressed': String(nu === x), onclick: () => { if (x === 'thuis' || x === 'wakker' || x === 'vel') return kies({ wat: x }); this.wat = x; this.teken(); this.w.querySelector('.wie')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, T[x][0], el('small', {}, T[x][1])))));
    if (lijstVan) {
      this.keus = wie ? [wie] : [];
      m.append(el('div', { class: 'wie' }, el('p', {}, { bezoek: 'Bij wie ga je kijken?', toren: 'Wie volg je vannacht?', licht: 'Welk huis bewaak je?', slot: 'Welk huis doe je op slot?', jacht: 'Op wie jaagt de roedel?' }[nu]), this.raster(b, { uit: lijstVan.filter((x) => x !== 'toren') }, { stand: nu === 'jacht' ? stand : {}, kies: (id) => kies({ wat: nu, wie: id }) }),
        lijstVan.includes('toren') ? el('div', { class: 'keuzes' }, el('button', { type: 'button', class: wie === 'toren' ? 'gekozen' : null, onclick: () => kies({ wat: nu, wie: 'toren' }) }, 'Naar de sterrentoren', el('small', {}, (stand.toren ? `Gekozen door ${stand.toren}. ` : '') + 'Is de sterrenkijker daar, dan sterft die.'))) : null));
    }
    if (this.anders) m.append(el('button', { type: 'button', class: 'knop stil', onclick: () => { this.anders = false; this.wat = null; this.teken(); } }, 'Houd mijn plan'));
    return m;
  }
  // Notities van één nacht, of van alle nachten met de nieuwste bovenaan.
  notities(b, ik, ronde) {
    const naam = (id) => (id === ik.id ? 'jou' : this.p(id)?.naam || '?'), N = ik.notities || [], r = ronde ? [ronde] : [...new Set(N.map((n) => n.ronde))].sort((x, y) => y - x);
    return r.map((x) => el('div', { class: 'nacht' }, ronde ? null : el('h3', {}, `Nacht ${x}`), N.filter((n) => n.ronde === x).map((n) => el('p', { class: ['erbij', 'langs', 'weg', 'brief', 'ster', 'raam', 'grom'].includes(n.k) ? 'sterk' : null }, zin(n, naam)))));
  }
  boekje(b, ik) {
    if (!ik.notities?.length) return null;
    return this.vasthoud('button', { class: 'geheim laag' }, el('b', {}, 'Houd vast voor je notities'), (aan) => { this.w.querySelector('.boek')?.remove(); if (aan) this.w.append(el('div', { class: 'blad boek' }, el('h2', {}, 'Wat jij zag'), this.notities(b, ik))); });
  }
  f_brouw(b, ik) {
    const v = ik.vraag, naam = (id) => (id === ik.id ? 'jou' : this.p(id)?.naam), eerst = [];
    if (ik.rol === 'kruidenmenger' && ik.leeft && ik.prooi) eerst.push(ik.prooi.length ? `De wolven grepen ${lijst(ik.prooi.map(naam))}, ${waar(ik.doel, (x) => (x === ik.id ? 'jou' : naam(x)), ik.prooi.length === 1 ? ik.prooi[0] : null)}.` : 'Vannacht viel er niemand ten prooi.');
    if (ik.geliefde && b.ronde === 1) eerst.push(`Je bent verliefd op ${naam(ik.geliefde)}. Vanaf nu zijn jullie elke nacht samen.`);
    // Voor iedereen even lang, even licht en zonder geluid. Wie loslaat, kijkt straks verder waar hij was.
    if (this.filmFase !== b.fase.id) { this.filmFase = b.fase.id; this.gezienFilm = null; this.film = new Nachtfilm({ spelers: b.spelers.map(({ id, plek, kleur }) => ({ id, plek, kleur })), roedel: (ik.roedel || []).filter((id) => this.p(id)?.leeft).length || 1, notities: (ik.notities || []).filter((n) => n.ronde === b.ronde), eerst, geest: !ik.leeft, ik: this.p(ik.id), speler: (id) => this.p(id), zin: (n) => zin(n, (id) => (id === ik.id ? 'jou' : this.p(id)?.naam || '?')) }); }
    const film = this.film, vak = this.vasthoud('button', { class: 'geheim' }, el('b', {}, film.klaar ? 'Houd vast om nog eens te kijken' : film.t ? 'Houd vast om verder te kijken' : 'Houd vast: wat zag je vannacht?'), (aan) => { this.w.querySelector('.film')?.remove(); if (aan) this.w.append(film.begin()); else { film.stop(); if ((film.klaar || film.alles) && !this.gezienFilm) { this.gezienFilm = b.fase.id; return this.teken(); } vak.querySelector('b').textContent = film.klaar ? 'Houd vast om nog eens te kijken' : 'Houd vast om verder te kijken'; } });
    // Eerst de beelden, daarna pas de keuze. Ook dat gaat voor iedereen gelijk.
    if (!this.gezienFilm) { vak.classList.add('groot'); vak.prepend(el('i', { class: 'nachtmaan' })); return el('main', {}, el('div', {}, el('h2', {}, 'Zo verliep jouw nacht'), el('p', { class: 'uitleg', style: 'margin-top:8px;min-height:0' }, 'Iedereen is klaar. Houd vast en kijk wat je hebt gezien. Laat niemand meekijken.')), vak); }
    const m = el('main', {}, el('h2', {}, 'Midden in de nacht'), vak);
    if (v.soort === 'brouw') {
      const P = ik.prooi || [], lijstVan = { red: v.red, gif: v.uit, pijl: v.pijl };
      if (v.pijl) m.append(el('p', { class: 'uitleg', style: 'min-height:0' }, el('b', {}, `${lijst(v.pijl.map(naam))} ${v.pijl.length > 1 ? 'kwamen' : 'kwam'} binnen. `), v.grom ? 'Je hoorde gegrom: er is een wolf bij. Je hebt één pijl. Raak je de wolf, dan vlucht de rest van de roedel.' : 'Je hoorde geen gegrom. Je hebt maar één pijl, en wie je raakt, sterft.'));
      const T = { pijl: v.pijl?.length > 1 ? 'Schiet op één van hen' : `Schiet op ${naam(v.pijl?.[0])}`, red: P.length > 1 ? 'Red één van hen' : `Red ${P[0] === ik.id ? 'jezelf' : naam(P[0])}`, gif: 'Geef iemand gif', niets: v.pijl ? 'Spaar je pijl' : 'Doe vannacht niets' }, nu = this.knop ?? ik.keus?.[0], kies = (k) => { this.knop = k; const een = k !== 'gif' && lijstVan[k]?.length === 1; if (een) this.stuur({ soort: 'invoer', fase: b.fase.id, knop: k, doel: lijstVan[k][0] }); else if (k !== 'niets') this.keus = []; else this.stuur({ soort: 'invoer', fase: b.fase.id, knop: k }); this.teken(); };
      m.append(el('div', { class: 'keuzes' }, v.knoppen.map((k) => el('button', { type: 'button', class: nu === k ? 'gekozen' : null, 'aria-pressed': String(nu === k), onclick: () => kies(k) }, T[k]))));
      if (nu === 'gif' || lijstVan[nu]?.length > 1) { if (!this.keus.length && ik.keus?.[0] === nu) this.keus = [ik.keus[1]]; m.append(this.raster(b, { uit: lijstVan[nu] }, { kies: (id) => { this.keus = [id]; this.stuur({ soort: 'invoer', fase: b.fase.id, knop: nu, doel: id }); this.teken(); } })); }
    } else if (v.geest) {
      this.keus = ik.keus || []; const geen = this.keus[0] === '-';
      m.append(el('p', { class: 'uitleg', style: 'min-height:0' }, el('b', {}, 'Wie is volgens jou een wolf? '), 'Morgenochtend zit jouw raaf daar op het dak. Niemand weet dat hij van jou komt.'), this.raster(b, v, { kies: (id) => { this.stuur({ soort: 'invoer', fase: b.fase.id, keus: [id] }); this.teken(); } }), el('button', { type: 'button', class: 'knop stil', disabled: geen, onclick: () => this.stuur({ soort: 'invoer', fase: b.fase.id, niemand: true }) }, geen ? 'Je stuurt geen raaf' : 'Stuur geen raaf'));
    } else {
      this.keus = ik.keus || [];
      m.append(el('p', { class: 'uitleg', style: 'min-height:0' }, 'Wie verdenk je nu het meest? Alleen jij ziet dit. Aan het eind wint de beste speurneus een vermelding.'), this.raster(b, v, { kies: (id) => { this.stuur({ soort: 'invoer', fase: b.fase.id, keus: [id] }); this.teken(); } }));
    }
    m.append(el('p', { class: 'staat' }, ik.klaar ? 'Je keuze staat vast zodra de zon opkomt.' : 'Lees, en kies daarna.')); return m;
  }
  f_ochtend(b, ik) { return ik.leeft ? this.kijk('De zon komt op', 'Kijk naar de tv. Vertel straks wat je zag, of juist niet.') : this.dood(b, ik); }
  f_dag(b, ik) {
    if (!ik.leeft) return this.dood(b, ik); const l = b.spelers.filter((p) => p.leeft && !b.moe?.includes(p.id)).length, kl = b.klaar.length, leider = b.leider === ik.id;
    return el('main', {}, el('div', { class: 'midden' }, el('p', {}, 'Nog te praten'), el('div', { class: 'tijd', 'data-tijd': true }, ''), el('p', {}, `${kl} van de ${l} ${b.rustig ? 'zijn klaar voor de nacht' : 'willen stemmen'}`), leider ? el('button', { class: 'knop stil', onclick: () => this.stuur({ soort: 'leider', wat: 'langer' }) }, 'Een minuut langer') : null), this.ravenRegel(b), this.boekje(b, ik), el('div', { class: 'voet' }, el('button', { class: 'knop', onclick: () => this.stuur({ soort: 'invoer', fase: b.fase.id, klaar: !ik.klaar }) }, ik.klaar ? 'Toch nog even praten' : b.rustig ? 'Klaar voor de nacht' : 'Ik ben klaar om te stemmen'), leider ? el('button', { class: 'knop stil', onclick: () => this.stuur({ soort: 'leider', wat: 'stemmen' }) }, b.rustig ? 'Nu naar de nacht, voor iedereen' : 'Nu stemmen, voor iedereen') : null));
  }
  ravenRegel(b) { const l = Object.entries(b.raven || {}); return l.length ? el('p', { class: 'staat' }, `Op het dak: ${lijst(l.map(([id, n]) => `${raven(n)} bij ${this.p(id)?.naam}`))}.`) : null; }
  f_stem(b, ik) { return ik.leeft ? this.kiesScherm(b, ik, 'Wie moet weg?', ik.slaapt ? 'Jij slaapt vandaag, dus jouw stem telt niet. Tik toch iemand aan, dan valt het niet op.' : b.fase.data.uit ? 'Het stond gelijk. Kies nu tussen deze mensen.' : 'Stemmen is anoniem. Alleen de burgemeester ziet straks de stem van één willekeurige speler.', { stand: Object.fromEntries(Object.entries(b.raven || {}).map(([id, n]) => [id, raven(n)])) }) : this.dood(b, ik); }
  f_uitslag(b, ik) { return !ik.leeft && !b.fase.data.weg?.some((x) => x.id === ik.id) ? this.dood(b, ik) : this.briefje(b, ik) || this.kijk('De stemmen vliegen', 'Kijk naar de tv.'); }
  // Twee nachten op pad geweest: vandaag zwijgen en niet stemmen. De spelleider houdt wel zijn knoppen.
  verslapen(b, ik) {
    const leider = b.leider === ik.id && b.fase.naam === 'dag', stuur = (wat) => () => this.stuur({ soort: 'leider', wat });
    return el('main', {}, el('div', { class: 'midden slaap' }, el('div', { class: 'zzz', 'aria-hidden': 'true' }, el('i', {}, 'z'), el('i', {}, 'z'), el('i', {}, 'z')), el('h2', {}, 'Je hebt je verslapen'), el('p', {}, 'Je was twee nachten achter elkaar op pad en slaapt de hele dag. Zeg niets over het spel en stem niet mee.'), el('p', {}, 'Weet je iets belangrijks? Dat mag je pas morgen vertellen.')), this.boekje(b, ik), leider ? el('div', { class: 'voet' }, el('button', { class: 'knop stil', onclick: stuur('langer') }, 'Een minuut langer'), el('button', { class: 'knop stil', onclick: stuur('stemmen') }, 'Nu stemmen, voor iedereen')) : null);
  }
  // Alleen de burgemeester krijgt dit te zien, en alleen zolang die vasthoudt.
  briefje(b, ik) {
    const n = b.burgemeester === ik.id && [...(ik.notities || [])].reverse().find((x) => x.k === 'brief' && x.ronde === b.ronde); if (!n || b.fase.data.herstem) return null; const p = this.p(n.wie), op = n.op && n.op !== '-' ? this.p(n.op) : null;
    return el('main', {}, el('div', {}, el('h2', {}, 'Eén briefje voor jou'), el('p', { class: 'uitleg', style: 'margin-top:8px' }, 'Alleen jij ziet dit. Wat je ermee doet, bepaal je zelf.')), this.vasthoud('button', { class: 'geheim' }, el('b', {}, 'Houd vast om het briefje te lezen'), (aan) => { this.w.querySelector('.boek')?.remove(); if (aan) this.w.append(el('div', { class: 'blad boek' }, el('h2', {}, 'Het stembriefje'), el('div', { class: 'stembrief' }, el('span', { k: p.kleur }, pop(p), el('b', {}, p.naam)), el('em', {}, n.op === null ? 'heeft niet gestemd' : op ? 'stemde op' : 'stemde op niemand'), op ? el('span', { k: op.kleur }, pop(op), el('b', {}, op.id === ik.id ? 'jou' : op.naam)) : null), n.op === null ? el('p', {}, `${p.naam} is dus de hele nacht wakker gebleven.`) : null)); }), el('p', { class: 'staat' }, 'Je vindt het later terug bij je notities.'));
  }
  f_einde(b, ik) {
    const won = b.fase.data.winnaars.includes(ik.id), t = { dorp: 'Het dorp is veilig', wolven: 'De wolven winnen', geliefden: 'De liefde wint', niemand: 'Niemand bleef over' }[b.fase.data.kant];
    return el('main', {}, el('div', {}, el('h2', {}, won ? 'Je hebt gewonnen!' : 'Je hebt verloren'), el('p', { style: 'margin-top:8px' }, t + '.')), el('ul', { class: 'lijst' }, b.spelers.map((p) => el('li', { k: p.kleur }, pop(p), el('span', {}, p.naam), el('small', {}, ROLES[p.rol]?.naam || '')))), b.leider === ik.id ? el('div', { class: 'voet' }, b.films ? el('button', { class: 'knop stil', onclick: () => this.stuur({ soort: 'leider', wat: 'terugblik', aan: !b.fase.data.blik }) }, b.fase.data.blik ? 'Terugblik overslaan' : 'Terugblik op de tv') : null, el('button', { class: 'knop', onclick: () => this.stuur({ soort: 'leider', wat: 'opnieuw' }) }, 'Nog een potje')) : el('p', { class: 'staat' }, `${this.p(b.leider)?.naam || 'De spelleider'} zet het volgende potje klaar.`));
  }
  menu(b) {
    const dicht = () => { this.menuOpen = false; this.zeker = false; this.teken(); }, f = b.fase.naam;
    return el('div', { class: 'blad' }, el('h2', {}, 'Menu'), ['rollen', 'verkiezing', 'stem'].includes(f) ? el('button', { class: 'knop stil', onclick: () => { this.stuur({ soort: 'leider', wat: 'verder' }); dicht(); } }, 'Niet langer wachten') : null, el('button', { class: 'knop stil', onclick: () => { if (!this.zeker) { this.zeker = true; return this.teken(); } this.stuur({ soort: 'leider', wat: 'stop' }); dicht(); } }, this.zeker ? 'Zeker weten? Tik nog een keer' : 'Stop dit potje'), el('button', { class: 'knop', onclick: dicht }, 'Terug naar het spel'));
  }
}
