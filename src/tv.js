// Het tv-scherm: het dorp, de teksten eroverheen en de spelleiding.
import qrcode from 'qrcode-generator';
import { Wereld, THREE } from './world/wereld.js';
import { Regie } from './world/regie.js';
import { Geluid } from './geluid.js';
import { Spel, botZet } from './engine.js';
import { ROLES } from './roles.js';
import { hardop } from './notities.js';
import { el } from './telefoon.js';
import { Blikscherm } from './blikscherm.js';

const KANT = { dorp: 'Het dorp is veilig', wolven: 'De wolven winnen', geliefden: 'De liefde wint', niemand: 'Huilenbeek is leeg' };
// Filmpjes lopen iets sneller dan ze geschreven zijn, met alles erin mee.
const VLOT = 1.13, FILMS = ['nacht', 'lied', 'kies', 'brouw', 'ochtend', 'uitslag', 'gekozen'];
const V = new THREE.Vector3();

export class Tv {
  constructor(wortel, { spel, code, adres, botTempo = 1, zonderKnop = false } = {}) {
    this.spel = spel; this.code = code; this.botTempo = botTempo; const w = (this.wortel = wortel); w.classList.add('tv');
    const cv = el('canvas'); this.laag = el('div', { class: 'laag' }); w.append(cv, this.laag);
    const mk = (c, ...k) => { const e = el('div', { class: c }, ...k); this.laag.append(e); return e; };
    this.labels = mk('labels'); this.ballon = mk('ballon'); this.titelEl = mk('titel', el('b'), el('span')); this.onderEl = mk('onder'); this.klokEl = mk('klok', el('b'), el('span')); this.kaartEl = mk('kaart'); this.lobbyEl = mk('lobby'); this.eindEl = mk('eind'); this.verbEl = mk('verbinding'); this.blik = new Blikscherm(this);
    this.geluid = new Geluid(); this.wereld = new Wereld(cv, { kwaliteit: this.keuzeKwaliteit() }); this.regie = new Regie(this.wereld, this, this.geluid);
    this.knopGeluid = el('button', { onclick: () => { this.geluid.zetAan(!this.geluid.aan); this.knopGeluid.textContent = this.geluid.aan ? 'Geluid uit' : 'Geluid aan'; } }, 'Geluid uit');
    this.knopStop = el('button', { class: 'stop', onclick: () => this.vraagStop() }, 'Stoppen');
    w.append(el('div', { class: 'tvknoppen' }, this.knopGeluid, el('button', { onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()?.catch(() => {})) }, 'Volledig scherm'), this.knopStop));
    w.addEventListener('pointermove', () => { w.classList.add('muis'); clearTimeout(this.mt); this.mt = setTimeout(() => w.classList.remove('muis'), 2500); });
    if (adres) { const q = qrcode(0, 'M'); q.addData(adres); q.make(); this.qr = q.createSvgTag({ cellSize: 4, margin: 10, scalable: true }).replace(/fill="white"/, 'fill="#f8ebcb"').replace(/fill="black"/, 'fill="#0b1233"'); this.adres = adres.replace(/^https?:\/\//, '').replace(/#.*/, '').replace(/\/$/, ''); }
    new ResizeObserver(() => this.maat()).observe(w); this.maat(); this.t = performance.now(); this.lage = 0; this.beelden = 0;
    if (!zonderKnop) { const g = el('div', { class: 'gordijn' }, el('div', {}, el('h1', {}, 'Nacht over Huilenbeek'), el('button', { class: 'knop', onclick: () => { this.geluid.start(); g.classList.add('weg'); setTimeout(() => g.remove(), 1100); if (this.wortel.classList.contains('groot')) document.documentElement.requestFullscreen?.()?.catch(() => {}); } }, 'Open het dorp'), el('p', {}, 'Zet het geluid van de tv aan.'))); w.append(g); }
    spel.op(() => this.vernieuw()); this.vernieuw();
    this.lus = () => { requestAnimationFrame(this.lus); this.beeld(); }; if (!window.__stap) requestAnimationFrame(this.lus);
    setInterval(() => { spel.tik(); this.bots(); }, 250);
  }
  keuzeKwaliteit() { const q = new URLSearchParams(location.search).get('beeld'); if (q) return { laag: 0, midden: 1, hoog: 2 }[q] ?? 2; try { const v = localStorage.getItem('hb-beeld'); if (v != null) return +v; } catch {} return 2; }
  maat() { const r = this.wortel.getBoundingClientRect(); if (r.width > 10) this.wereld.maat(Math.round(r.width), Math.round(r.height)); }

  beeld(vast) {
    const nu = performance.now(), dt = vast ?? Math.min(window.__maxdt || 0.06, ((nu - this.t) / 1000) * (window.__snel || 1)), echt = nu - this.t; this.t = nu; this.tempo = (this.tempo || 1) + ((this.blik.aan ? 1 : FILMS.includes(this.st.fase.naam) ? VLOT : 1) - (this.tempo || 1)) * Math.min(1, dt * 2); this.wereld.stap(this.blik.aan && this.blik.stil ? 0 : dt * this.tempo); if (!window.__blind) this.wereld.teken(); this.zetLabels(); this.zetBallon(); this.zetKlok(); this.blik.beeld();
    // Trage tv of laptop: automatisch een stapje minder mooi.
    if (!vast && !document.hidden) { this.beelden++; if (echt > 40) this.lage++; if (this.beelden === 150) { if (this.lage > 75 && this.wereld.kw > 0) { this.wereld.zetKwaliteit(this.wereld.kw - 1); try { localStorage.setItem('hb-beeld', this.wereld.kw); } catch {} } this.beelden = this.lage = 0; } }
  }
  vernieuw() {
    const st = (this.st = this.spel.openbaar()), f = st.fase; if (this.aantal != null && st.spelers.length > this.aantal && f.naam === 'lobby') this.geluid.speel('erbij'); this.aantal = st.spelers.length; this.regie.update(st); this.lobby(st); this.eind(st); this.blik.zet(st);
    this.knopStop.textContent = f.naam === 'lobby' ? 'Dorp leegmaken' : 'Stoppen'; this.knopStop.hidden = f.naam === 'einde' || (f.naam === 'lobby' && !st.spelers.length); if (this.stopEl && (f.naam === 'einde' || f.naam === 'lobby') && f.id !== this.sf) this.stopEl.remove(); this.sf = f.id;
    this.titelEl.classList.toggle('uitleg', f.naam === 'uitleg'); this.klokEl.classList.toggle('aan', ['verkiezing', 'dag', 'stem'].includes(f.naam)); const l = st.spelers.filter((p) => p.leeft).length; this.klokEl.children[1].textContent = f.naam === 'dag' ? `${st.klaar.length} van ${l} ${st.rustig ? 'zijn klaar voor de nacht' : 'willen stemmen'}` : ['stem', 'verkiezing'].includes(f.naam) ? `${st.klaar.length} van ${l} hebben gestemd` : '';
    try { if (!this.code) return; localStorage.setItem('hb-spel', JSON.stringify({ code: this.code, t: Date.now(), s: this.spel.s })); } catch {}
  }

  // ---------- stoppen en opnieuw beginnen ----------
  // Ook zonder telefoon van de spelleider moet je hier altijd uit kunnen komen.
  knoppenOpnieuw() {
    return [el('button', { class: 'knop', onclick: () => { this.stopEl?.remove(); this.spel.naarLobby(); } }, 'Nieuw potje, zelfde spelers'), el('button', { class: 'knop stil', onclick: () => { this.stopEl?.remove(); this.spel.leegmaken(); } }, 'Afsluiten en dorp leegmaken')];
  }
  vraagStop() {
    this.stopEl?.remove(); const lobby = this.st.fase.naam === 'lobby', dicht = () => this.stopEl.remove(), [weer, leeg] = this.knoppenOpnieuw();
    this.stopEl = el('div', { class: 'stopvraag', role: 'dialog', 'aria-modal': 'true', onclick: (e) => e.target === this.stopEl && dicht(), onkeydown: (e) => e.key === 'Escape' && dicht() }, el('div', {}, el('h2', {}, lobby ? 'Het dorp leegmaken?' : 'Dit potje stoppen?'), el('p', {}, lobby ? 'Alle spelers gaan weg. Daarna kan iedereen opnieuw meedoen.' : 'Het potje is dan voor iedereen voorbij.'), lobby ? null : weer, leeg, el('button', { class: 'knop stil', onclick: dicht }, lobby ? 'Terug' : 'Verder spelen')));
    this.wortel.append(this.stopEl); this.stopEl.querySelector('.knop:last-child').focus();
  }

  // ---------- door de regie gebruikt ----------
  gezien(id) { this.spel.gezien(id); }
  leeg() { clearTimeout(this.tt); this.titelEl.classList.remove('aan'); this.onderEl.classList.remove('aan'); this.kaart(null); this.tel = null; }
  titel(a, b = '', duur = 4, laag = false) { this.titelEl.classList.toggle('laagte', laag); this.titelEl.children[0].textContent = a; this.titelEl.children[1].textContent = b; this.titelEl.classList.add('aan'); clearTimeout(this.tt); if (duur) this.tt = setTimeout(() => this.titelEl.classList.remove('aan'), duur * 1000); this.zeg(`${a}. ${b}`); }
  onder(t) { this.onderEl.textContent = t; this.onderEl.classList.add('aan'); this.zeg(t); }
  zeg(t) { if (!this.st?.opties.voorlezen || !window.speechSynthesis || !this.geluid.aan) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'nl-NL'; u.rate = 0.92; u.pitch = 0.85; const s = speechSynthesis.getVoices().find((v) => v.lang.startsWith('nl')); if (s) u.voice = s; u.onstart = () => this.geluid.demp(true); u.onend = u.onerror = () => { if (this.spr === u) this.geluid.demp(false); }; this.spr = u; speechSynthesis.cancel(); speechSynthesis.speak(u); }
  kaart(k) {
    if (!k) return this.kaartEl.classList.remove('aan'); const R = ROLES[k.rol], b = el('div', { class: 'beeld' + (R ? '' : ' leeg') }, R ? null : '?'); if (R) b.style.backgroundImage = `url(${window.__img?.[`img/rol-${k.rol}.webp`] || `img/rol-${k.rol}.webp`})`; b.style.setProperty('--rk', k.kleur);
    this.kaartEl.replaceChildren(b, el('h2', {}, k.naam), el('h3', {}, R ? R.naam : 'Rol blijft geheim'), el('p', {}, k.tekst)); this.kaartEl.classList.add('aan'); this.titelEl.classList.remove('aan'); this.zeg(`${k.naam}. ${R ? R.naam : ''}. ${k.tekst}`);
  }
  // De terugblik na afloop: aan of uit vragen, en melden welke nacht er speelt.
  blikVraag(aan) { this.spel.zetTerugblik(aan); }
  blikKlaar() { this.spel.zetTerugblik(false); }
  blikNacht(ronde, nr, dag) { this.blik.nacht(ronde, nr, dag); }
  tellers(t) { this.tel = t; }
  // Tijdens het neerstrijken van de raven hangen de namen boven de huizen in plaats van de poppen.
  daken(r) { this.dak = r; }

  // ---------- lagen ----------
  lobby(st) {
    const aan = st.fase.naam === 'lobby'; this.lobbyEl.classList.toggle('aan', aan); if (!aan) return; const n = st.spelers.length, S = st.samenstelling, k = JSON.stringify([n, S, st.leider]); if (k === this.lk) return; this.lk = k;
    const rol = [`${S.wolven} ${S.wolven === 1 ? 'weerwolf' : 'weerwolven'}`, ...S.bijzonder.map((r) => 'een ' + ROLES[r].naam.toLowerCase()), S.dorpelingen ? `${S.dorpelingen} ${S.dorpelingen === 1 ? 'dorpeling' : 'dorpelingen'}` : null].filter(Boolean), qr = el('div', { class: 'qr' }); if (this.qr) { const d = el('div'); d.innerHTML = this.qr; qr.append(d.firstChild, el('div', {}, el('div', { class: 'code' }, this.code), el('div', { class: 'url' }, 'Scan, of typ deze code op ' + this.adres))); }
    this.lobbyEl.replaceChildren(el('div', { class: 'links' }, el('h1', {}, el('small', {}, 'Nacht over'), 'Huilenbeek'), this.qr ? qr : null, el('div', { class: 'wie' }, n === 0 ? 'Het dorp is nog leeg. Wie komt er wonen?' : n < 4 ? el('span', {}, el('b', {}, `${n} ${n === 1 ? 'bewoner' : 'bewoners'}`), `, er ${4 - n === 1 ? 'moet er nog 1' : `moeten er nog ${4 - n}`} bij.`) : el('span', {}, el('b', {}, `${n} bewoners`), `, met onder hen ${rol.slice(0, -1).join(', ')} en ${rol[rol.length - 1]}.`))));
  }
  eind(st) {
    const aan = st.fase.naam === 'einde'; if (aan === this.ea) return; this.ea = aan; clearInterval(this.li); this.eindEl.classList.remove('aan'); if (!aan) return; const d = st.fase.data, log = el('div', { class: 'log' });
    this.eindEl.replaceChildren(el('h1', {}, KANT[d.kant]), el('div', {}, log, el('div', { class: 'rij', style: `--n:${st.spelers.length}` }, st.spelers.map((p) => el('div', { class: d.winnaars.includes(p.id) ? null : 'uit', k: p.kleur }, el('div', { class: 'pf' }, el('img', { src: `img/rol-${p.rol}.webp`, alt: '' })), el('b', {}, p.naam), el('span', {}, ROLES[p.rol].naam)))), el('div', { class: 'weer' }, st.terugblik?.length ? el('button', { class: 'knop stil', onclick: () => this.blikVraag(true) }, 'Terugblik op de nachten') : null, this.knoppenOpnieuw())));
    this.zeg(KANT[d.kant]); setTimeout(() => this.ea && this.eindEl.classList.add('aan'), 1800); const r = st.log.map((l) => `Dag en nacht ${l.ronde}: ${l.tekst}`); if (d.speurneus) r.push(`Beste speurneus: ${st.spelers.find((p) => p.id === d.speurneus.id).naam} verdacht ${d.speurneus.raak} keer een echte wolf.`); let i = 0; const toon = () => { log.textContent = r[i++ % r.length] || ''; }; toon(); this.li = setInterval(toon, 4200);
  }
  zetLabels() {
    const st = this.st, W = this.wereld, f = st.fase.naam, wijze = f === 'lobby' || this.dak ? 'huis' : ['uitleg', 'rollen', 'verkiezing', 'gekozen', 'dag', 'stem', 'uitslag', 'ochtend'].includes(f) ? 'pop' : null, gebruikt = new Set(), vast = [], dichtbij = (d) => Math.max(0.8, Math.min(1.4, 25 / d));
    for (const p of st.spelers) {
      const q = W.poppen.get(p.id); let v = null; if (!q || !wijze || (this.dak && !this.dak[p.id]) || (f === 'uitslag' && W.cam.position.z > 33)) continue; if (wijze === 'huis' && q.huis.groei > 0.6) v = V.copy(q.huis.groep.position).setY(q.huis.groep.position.y + q.huis.hoog + (this.dak ? 2.3 : 0.9)); if (wijze === 'pop' && !q.pop.g.visible && f !== 'ochtend' && st.moe?.includes(p.id)) v = V.copy(q.huis.groep.position).setY(q.huis.groep.position.y + q.huis.hoog + 0.5); if (wijze === 'pop' && q.pop.g.visible) v = V.copy(q.pop.g.position).setY(q.pop.g.position.y + 2.95); if (!v) continue;
      const s = W.naarScherm(v); if (s.z > 1 || s.x < (f === 'lobby' ? W.w * 0.35 : -50) || s.x > W.w + 50) continue; gebruikt.add(p.id); let e = this.lm?.get(p.id); if (!e) { (this.lm ||= new Map()).set(p.id, (e = el('div', { class: 'label', k: p.kleur }, el('i'), el('span'), el('em')))); this.labels.append(e); }
      if (e.children[1].textContent !== p.naam) e.children[1].textContent = p.naam; const n = (this.dak || this.tel)?.[p.id]; const nt = n ? String(n) : ''; if (e.children[2].textContent !== nt) e.children[2].textContent = nt; e.children[2].style.display = n ? '' : 'none'; e.classList.toggle('burg', !this.dak && st.burgemeester === p.id && (f !== 'gekozen' || q.pop.keten.visible)); e.classList.toggle('klaar', ['rollen', 'verkiezing', 'dag', 'stem'].includes(f) && st.klaar.includes(p.id));
      const sc = dichtbij(s.d), br = (e.b && e.bn === e.textContent ? e.b : ((e.bn = e.textContent), (e.b = e.offsetWidth))) * sc + 6, ho = e.offsetHeight * sc + 4; let hy = s.y;
      for (let r = 0; r < 4; r++) { const bots = vast.find((o) => Math.abs(o.x - s.x) < (o.b + br) / 2 && Math.abs(o.y - hy) < ho); if (!bots) break; hy = bots.y - ho; } vast.push({ x: s.x, y: hy, b: br }); e.hy = e.hy == null || Math.abs(e.hy - hy) > 200 ? hy : e.hy + (hy - e.hy) * 0.2; s.y = e.hy;
      e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%) scale(${dichtbij(s.d).toFixed(3)})`; e.style.zIndex = Math.round(1000 - s.d * 5); e.style.opacity = W.scherm.dicht > 0.3 || (this.kaartEl.classList.contains('aan') && s.x > W.w * 0.6) ? 0 : 1;
    }
    this.lm?.forEach((e, id) => { if (!gebruikt.has(id)) { e.style.opacity = 0; if (!st.spelers.some((p) => p.id === id)) { e.remove(); this.lm.delete(id); } } });
  }
  zetKlok() { const e = this.st.fase.eind; if (!e) return; const s = Math.max(0, Math.ceil((e - this.spel.now()) / 1000)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (t !== this.kt) { this.kt = t; this.klokEl.children[0].textContent = t; const h = s <= 10; this.klokEl.classList.toggle('haast', h); if (h && s > 0 && this.klokEl.classList.contains('aan')) this.geluid.speel('tik'); } }
  verbinding(n) { this.verbEl.textContent = n ? '' : 'Geen verbinding met internet. Telefoons kunnen nu niet meedoen.'; }
  // Computerspelers vertellen om de beurt wat ze zagen. Pas daarna willen ze stemmen.
  botsPraten() {
    const s = this.spel, f = s.s.fase, nr = f.data.praat?.nr || 0; if (nr >= 9) return false; const l = s.levend.filter((p) => p.bot && p.zeg?.length); if (!l.length) return false;
    if (this.pf !== f.id) { this.pf = f.id; this.pt = Date.now() + 5000 * this.botTempo; } if (Date.now() < this.pt) return true;
    this.pt = Date.now() + 5200 * this.botTempo; const vers = l.filter((p) => p.id !== f.data.praat?.van), k = vers.length ? vers : l; s.zegIets(k[Math.floor(Math.random() * k.length)].id); return true;
  }
  zetBallon() {
    const st = this.st, d = st.fase.naam === 'dag' && st.fase.data.praat, k = d && st.fase.id + '-' + d.nr, W = this.wereld; if (k !== this.bk) { this.bk = k; this.bn = performance.now(); if (d) { const naam = (id) => st.spelers.find((p) => p.id === id)?.naam; this.ballon.replaceChildren(el('em', {}, naam(d.van)), hardop(d.n, naam)); this.geluid.speel('keus'); W.spreekt(d.van, 4.6); } }
    const q = d ? W.poppen.get(d.van) : null, v = q?.pop.g.visible && V.copy(q.pop.g.position).setY(q.pop.g.position.y + 2.95), s = v && W.naarScherm(v), aan = !!s && s.z < 1 && s.x > -20 && s.x < W.w + 20 && performance.now() - this.bn < 5000; this.ballon.classList.toggle('aan', aan); if (!aan) return;
    const b = this.ballon.offsetWidth / 2, x = Math.max(b + 12, Math.min(W.w - b - 12, s.x)), e = this.lm?.get(d.van), y = Math.max(this.ballon.offsetHeight + 20, (e?.hy ?? s.y) - (e?.offsetHeight || 20) * 1.4 - 10); this.ballon.style.setProperty('--px', `${Math.max(-b + 24, Math.min(b - 24, s.x - x)).toFixed(0)}px`); this.ballon.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  bots() { const s = this.spel, f = s.s.fase; if (f.naam === 'dag' && this.botsPraten()) return; for (const p of s.s.spelers) { if (!p.bot || f.klaar?.[p.id]) continue; const w = (f.naam === 'dag' ? 9 + Math.random() * 25 : 2 + Math.random() * 7) * this.botTempo; this.bt ||= {}; const k = p.id + f.id; this.bt[k] ??= Date.now() + w * 1000; if (Date.now() < this.bt[k]) continue; const z = botZet(s, p.id); if (z) { s.invoer(p.id, z); return; } } }
}
export { Spel, botZet };
