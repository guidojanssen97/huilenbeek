// Zoekt naar keuzes die er niet toe doen: meet met computerspelers wat elke nachtactie oplevert,
// hoe vaak de wolven hun doelwit pakken, hoe goed er gestemd wordt en wat elke rol aan het dorp toevoegt.
//   node tools/keuzes.mjs [potjes] [spelers,met,komma] [praat 0-1]     node tools/keuzes.mjs rollen [potjes] [spelers]
import { Spel, botZet } from '../src/engine.js';
import { verdenk } from '../src/notities.js';
import { standaardRollen } from '../src/roles.js';
const rngVan = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function meet(n, N, praat = 0.7, opties) {
  const T = {}, tel = (k, v = 1) => (T[k] = (T[k] || 0) + v), W = {};
  for (let i = 0; i < N; i++) {
    const rng = rngVan(i * 31 + n), klok = { t: 0 }, s = new Spel({ rng, now: () => klok.t }); for (let j = 0; j < n; j++) s.meedoen({ id: 'p' + j, naam: 'S' + j }); if (opties) s.zetOpties(opties); s.start(); let plan = {};
    for (let z = 0; s.s.fase.naam !== 'einde' && z < 1200; z++) {
      const f = s.s.fase;
      if (f.naam === 'ochtend' && !s.rustig) { tel('nacht'); if (!f.data.weg.length) tel('nacht zonder dode'); for (const d of f.data.weg) tel('dood ' + d.oorzaak); for (const [id, wat] of Object.entries(plan)) if (s.speler(id).rol !== 'wolf') { tel('doet ' + wat); if (f.data.weg.some((d) => d.id === id)) tel('sterft ' + wat); } }
      if (f.naam === 'uitslag' && !f.data.herstem) { tel('stemming'); const w = f.data.weg[0]; if (!w) tel('stemming zonder gevolg'); else { tel('weggestuurd'); const l = [...s.levend, s.speler(w.id)], wolf = l.filter((p) => p.rol === 'wolf').length; tel('kans', wolf / l.length); if (s.speler(w.id).rol === 'wolf') tel('raak'); } }
      // Hoe vaak weet een onschuldige die alles goed onthoudt en combineert, voor de stemming (bijna) zeker wie een wolf is?
      if (f.naam === 'stem' && !f.data.uit && !f.gemeten) { f.gemeten = true; for (const p of s.levend) if (p.rol !== 'wolf') { tel('denkers'); const k = Math.max(...Object.values(verdenk(s, p.id, true))); if (k > 0.9) tel('zeker'); if (k > 0.65) tel('sterk'); } }
      if (['nacht', 'gekozen', 'ochtend', 'uitslag'].includes(f.naam)) { s.gezien(f.id); continue; }
      if (f.naam === 'dag') for (const p of s.levend) { let k = 0; while (p.zeg?.length && rng() < praat && k++ < 6) s.zegIets(p.id); }
      if (f.naam === 'kies') plan = Object.fromEntries(s.levend.map((p) => [p.id, f.keus[p.id]?.wat || 'thuis']));
      for (const p of s.s.spelers) { const m = botZet(s, p.id, rng); if (m) { if (f.naam === 'kies') plan = Object.fromEntries(s.levend.map((q) => [q.id, f.keus[q.id]?.wat || 'thuis'])); s.invoer(p.id, m); if (f.naam === 'kies' && s.s.fase === f) for (const q of s.levend) plan[q.id] = f.keus[q.id]?.wat || 'thuis'; } }
      if (s.s.fase === f) { klok.t += 45000; s.tik(); }
    }
    if (s.s.narWint) tel('narwint');
    if (s.s.fase.naam !== 'einde') throw new Error('loopt vast');
    const k = s.s.winnaar.kant; W[k] = (W[k] || 0) + 1; tel('nachten', s.s.ronde); if (s.s.ronde <= 3) tel('kort');
    for (const j of s.s.jacht || []) { tel('jacht'); tel(j.raak && j.raak === j.wit ? 'doelwit' : j.raak ? (j.wit === 'toren' ? 'toren raak' : 'ander') : j.gemist ? 'verstopt' : j.dicht ? 'dicht' : 'leeg'); }
  }
  return { T, W, N };
}
const pct = (a, b) => `${Math.round(((a || 0) / (b || 1)) * 100)}%`;
if (process.argv[1]?.endsWith('keuzes.mjs')) {
  if (process.argv[2] === 'rollen') {
    const N = +(process.argv[3] || 1000); for (const n of (process.argv[4] || '7,10').split(',').map(Number)) { const R = standaardRollen(n), basis = meet(n, N, 0.7, { rollen: R }); console.log(`\n${n} spelers, dorp wint ${pct(basis.W.dorp, N)}`); for (const r of R) { const zonder = meet(n, N, 0.7, { rollen: R.filter((x) => x !== r) }); console.log(`  zonder ${r.padEnd(16)} ${pct(zonder.W.dorp, N)}`); } }
  } else {
    const N = +(process.argv[2] || 1000), praat = +(process.argv[4] ?? 0.7);
    for (const n of (process.argv[3] || '5,7,9,12').split(',').map(Number)) { const { T, W } = meet(n, N, praat);
      console.log(`\n${n} spelers: ${Object.entries(W).sort().map(([k, v]) => `${k} ${pct(v, N)}`).join('  ')}   ${(T.nachten / N).toFixed(1)} nachten, ${pct(T.kort, N)} klaar binnen 3`);
      console.log(`  jacht: doelwit ${pct(T.doelwit, T.jacht)}  toren ${pct(T['toren raak'], T.jacht)}  ander ${pct(T.ander, T.jacht)}  verstopt ${pct(T.verstopt, T.jacht)}  slot of lantaarn ${pct(T.dicht, T.jacht)}  leeg ${pct(T.leeg, T.jacht)}   nacht zonder dode ${pct(T['nacht zonder dode'], T.nacht)}`);
      console.log(`  stemmen: raak ${pct(T.raak, T.weggestuurd)} (blind gokken ${pct(T.kans, T.weggestuurd)})  weet het zeker ${pct(T.zeker, T.denkers)}  sterk vermoeden ${pct(T.sterk, T.denkers)}  zonder gevolg ${pct(T['stemming zonder gevolg'], T.stemming)}`);
      console.log('  sterfkans per keuze: ' + Object.keys(T).filter((k) => k.startsWith('doet ')).map((k) => k.slice(5)).map((k) => `${k} ${pct(T['sterft ' + k], T['doet ' + k])} (${pct(T['doet ' + k], Object.keys(T).filter((q) => q.startsWith('doet ')).reduce((a, q) => a + T[q], 0))} van de keuzes)`).join('  ')); }
  }
}
