// De tekst over de terugblik heen: welke nacht het is, namen bij de poppetjes en de knoppen.
import { el } from './telefoon.js';

export class Blikscherm {
  constructor(tv) {
    this.tv = tv; this.aan = false; this.lm = new Map();
    this.kop = el('b'); this.dagdeel = el('span'); this.rij = el('div', { class: 'nachten' }); this.namen = el('div', { class: 'namen' });
    this.el = el('div', { class: 'blik' }, this.namen, el('div', { class: 'kop' }, this.kop, this.dagdeel), this.rij); tv.laag.insertBefore(this.el, tv.onderEl);
  }
  zet(st) {
    const aan = st.fase.naam === 'einde' && !!st.fase.data.blik; if (aan === this.aan) return; this.aan = aan; const { regie, eindEl } = this.tv;
    this.el.classList.toggle('aan', aan); eindEl.classList.toggle('blikt', aan); this.tv.wortel.classList.toggle('blikt', aan);
    if (aan) {
      this.rij.replaceChildren(...st.terugblik.map((r, i) => el('button', { onclick: () => { this.pauze(false); regie.blikStart(i); }, 'aria-label': `Bekijk nacht ${r.ronde}` }, String(r.ronde))), (this.stop = el('button', { class: 'over', onclick: () => this.pauze(!this.stil) }, 'Pauze')), el('button', { class: 'over', onclick: () => this.tv.blikVraag(false) }, 'Overslaan')); this.pauze(false);
      regie.blikStart(0);
    } else { this.lm.forEach((e) => e.remove()); this.lm.clear(); if (st.fase.naam === 'einde') { regie.blikWeg(); regie.s_einde(regie.scene(), st.fase.data).catch((e) => console.error('einde', e)); } }
  }
  // Even stilzetten, om een nacht rustig te bekijken en erover te praten.
  pauze(aan) { this.stil = aan; if (this.stop) this.stop.textContent = aan ? 'Verder' : 'Pauze'; }
  nacht(ronde, nr, dag) { this.kop.textContent = `${dag ? 'Dag' : 'Nacht'} ${ronde}`; this.dagdeel.textContent = dag ? 'De stemming' : ''; [...this.rij.children].forEach((b, i) => b.classList.toggle('nu', i === nr)); this.el.classList.toggle('dag', !!dag); }

  // Namen volgen de poppetjes. Staan er veel bij elkaar, dan schuiven ze boven elkaar.
  beeld() {
    if (!this.aan) return; const W = this.tv.wereld, richt = this.tv.regie.blik?.richt, zien = new Set(), L = [];
    for (const l of this.tv.regie.blikLabels()) {
      const v = l.pos?.(); if (!v) continue; const s = W.naarScherm(v); if (s.z > 1) continue; zien.add(l.id);
      let e = this.lm.get(l.id); if (!e) { e = el('div', { class: 'bl' }, el('b'), el('span')); this.namen.append(e); this.lm.set(l.id, e); }
      const k = [l.naam || l.merk, l.tekst, l.soort, l.binnen, richt?.has(l.id)].join('|'); if (e.k !== k) { e.k = k; e.className = `bl ${l.soort || ''}${l.merk ? ' merk' : ''}${l.binnen ? ' binnen' : ''}${richt?.has(l.id) ? ' nu' : ''}`; e.style.setProperty('--k', l.kleur || '#f8ebcb'); e.children[0].textContent = l.naam || l.merk; e.children[1].textContent = l.tekst || ''; e.b = e.offsetWidth; e.h = e.offsetHeight; }
      L.push({ e, nu: !!richt?.has(l.id), x: s.x, y: s.y, vast: !!l.binnen, wolf: l.soort === 'wolf' && !l.binnen });
    }
    // Eerst om wie het nu gaat, dan wie thuis is: die namen liggen stil. Elke naam zoekt een vrije plek rond het poppetje,
    // en blijft daar zolang het kan, zodat er niets heen en weer springt.
    L.sort((a, b) => b.nu - a.nu || b.vast - a.vast || b.y - a.y); const klaar = [], rand = 6, u = W.h / 100, K = this.rij, bezet = [{ l: K.offsetLeft - 6, r: W.w, t: 0, b: K.offsetTop + K.offsetHeight + 4 }, { l: 0, r: W.w * 0.2, t: 0, b: W.h * 0.13 }];
    const vak = (x, y, e) => ({ l: x - e.b / 2 - 2, r: x + e.b / 2 + 2, t: y - e.h - 2, b: y + 2 }), over = (v) => [...klaar, ...bezet].reduce((s, q) => s + Math.max(0, Math.min(v.r, q.r) - Math.max(v.l, q.l)) * Math.max(0, Math.min(v.b, q.b) - Math.max(v.t, q.t)), 0);
    // Over een poppetje heen liever niet, en al helemaal niet over een wolf.
    for (const o of L) if (!o.vast) bezet.push({ l: o.x - u * (o.wolf ? 3.4 : 1.8), r: o.x + u * (o.wolf ? 3.4 : 1.8), t: o.y + 3, b: o.y + u * (o.wolf ? 8 : 5.5) });
    for (const { e, x, y, nu } of L) {
      const zij = e.b / 2 + u * 2.4, P = [[0, 0], [zij, u * 5.5], [-zij, u * 5.5], [0, e.h + u * 9.5], [zij, 0], [-zij, 0], [0, -e.h - 5], [zij, e.h + u * 7], [-zij, e.h + u * 7], [0, -e.h * 2 - 10]];
      const op = ([dx, dy]) => [Math.max(e.b / 2 + rand, Math.min(W.w - e.b / 2 - rand, x + dx)), Math.max(e.h + rand, Math.min(W.h * 0.89, y + dy))]; let best = null;
      for (const i of [e.i ?? 0, ...P.keys()]) { const q = op(P[i]), o = over(vak(...q, e)); if (!best || o < best.o - 1) best = { o, q, i }; if (o < 1) break; }
      // Is de plek recht boven het hoofd weer vrij, dan mag de naam na een tel terug.
      if (best.i && over(vak(...op(P[0]), e)) < 1) { if ((e.vrij = (e.vrij || 0) + 1) > 30) best = { q: op(P[0]), i: 0 }; } else e.vrij = 0;
      e.i = best.i; const [dx, dy] = [best.q[0] - x, best.q[1] - y]; klaar.push(vak(...best.q, e)); const n = e.dx == null; e.dx = n ? dx : e.dx + (dx - e.dx) * 0.16; e.dy = n ? dy : e.dy + (dy - e.dy) * 0.16;
      e.style.transform = `translate(${(x + e.dx).toFixed(1)}px,${(y + e.dy).toFixed(1)}px) translate(-50%,-100%)`; e.style.opacity = W.scherm.dicht > 0.3 ? 0 : nu || !richt?.size ? 1 : 0.55; e.style.zIndex = nu ? 1 : 0;
    }
    this.lm.forEach((e, id) => { if (!zien.has(id)) { e.remove(); this.lm.delete(id); } });
  }
}
