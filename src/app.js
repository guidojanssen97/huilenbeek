import './app.css';
import { el, Telefoon } from './telefoon.js';
import { schoneCode, nieuweCode, Kanaal, Gastheer, BROKERS } from './net.js';

const app = document.getElementById('app'), q = new URLSearchParams(location.search);
const brokers = q.get('broker') ? [q.get('broker')] : BROKERS;

function begin() {
  const i = el('input', { maxlength: 4, placeholder: 'CODE', 'aria-label': 'Code van de tv', autocapitalize: 'characters', autocomplete: 'off' });
  app.replaceChildren(el('div', { class: 'begin' }, el('div', {}, el('h1', {}, 'Nacht over Huilenbeek'), el('p', {}, 'Open deze pagina op de tv of op een laptop aan de tv. Spelers doen mee met hun telefoon.'), el('button', { class: 'knop', onclick: () => tv() }, 'Dit is de tv'), el('p', {}, 'Speel je mee? Typ de code die op de tv staat.'), el('form', { onsubmit: (e) => { e.preventDefault(); const c = schoneCode(i.value); if (c.length === 4) location.hash = c; else i.focus(); } }, i, el('button', { class: 'knop stil' }, 'Doe mee')))));
}
async function tv() {
  history.replaceState(null, '', location.pathname + location.search + '#tv'); const { Tv, Spel, botZet } = await import('./tv.js'); window.__spel = { botZet }; // voor de hulpmiddelen in tools/
  // Verder waar we waren als de tv-pagina opnieuw geladen is.
  let oud = null; try { oud = JSON.parse(localStorage.getItem('hb-spel')); } catch {} if (oud && (Date.now() - oud.t > 3 * 3600e3 || !oud.s?.fase || !('burgemeester' in oud.s))) oud = null;
  const code = oud?.code || nieuweCode(), spel = new Spel({ staat: oud?.s }), basis = location.origin + location.pathname + (q.get('broker') ? location.search : ''), w = el('div', { class: 'groot' }); app.replaceChildren(w);
  const t = new Tv(w, { spel, code, adres: `${basis}#${code}` }), g = new Gastheer(spel, code, { brokers, status: (n) => t.verbinding(n) }); window.hb = { t, g, spel }; await g.start(); navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
}
async function telefoon(code) {
  let k; const t = new Telefoon(app, (b) => k.stuur(b)); k = new Kanaal(code, { brokers, bijBeeld: (b) => t.zet(b), bijStatus: (s) => t.zetStatus(s), bijFout: (f) => t.fout(f) }); window.hbt = { t, k }; await k.start();
  const wakker = () => navigator.wakeLock?.request('screen').catch(() => {}); app.addEventListener('pointerdown', wakker, { once: true }); document.addEventListener('visibilitychange', () => { if (!document.hidden) wakker(); });
}
// Proefspel zonder internet: de tv met links het dorp en rechts jouw telefoon.
export async function proef() {
  const { Tv, Spel } = await import('./tv.js'), spel = new Spel(), a = el('div'), b = el('div', { class: 'rechts' }); app.replaceChildren(el('div', { class: 'proef' }, a, b));
  const t = new Tv(a, { spel, code: '', adres: null }), id = 'ik', toon = () => { const v = spel.voorSpeler(id); v.rest = v.fase.eind ? v.fase.eind - Date.now() : null; tel.zet(v); };
  const tel = new Telefoon(b, (m) => { const r = m.soort === 'meedoen' ? spel.meedoen({ id, naam: m.naam }) : m.soort === 'leider' ? spel.leiderDoet(id, m) : spel.invoer(id, m); if (r?.fout) tel.fout(r.fout); }, { bijNaam: () => { for (let i = 0; i < 9; i++) setTimeout(() => spel.s.fase.naam === 'lobby' && spel.s.spelers.length < 10 && spel.voegBot(), 700 + i * 650); } });
  tel.zetStatus('goed'); spel.op(toon); toon(); window.hb = { t, spel, tel };
}
function kies() { const h = location.hash.slice(1); if (h === 'proef' || q.has('proef') || window.__proef) return proef(); if (h === 'tv') return tv(); const c = schoneCode(h); if (c.length === 4) return telefoon(c); begin(); }
addEventListener('hashchange', () => { if (location.hash !== '#tv') location.reload(); });
if (q.has('leeg')) { try { localStorage.removeItem('hb-spel'); } catch {} } kies();
