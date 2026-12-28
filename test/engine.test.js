import test from 'node:test';
import assert from 'node:assert/strict';
import { Spel, botZet } from '../src/engine.js';
import { verhaal, bezig, liep, groepjes } from '../src/verhaal.js';

function rngVan(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function maak(n, rollen, seed = 1) {
  const klok = { t: 1000 };
  const s = new Spel({ rng: rngVan(seed), now: () => klok.t });
  for (let i = 0; i < n; i++) s.meedoen({ id: 'p' + i, naam: 'S' + i });
  s.zetOpties({ uitleg: false }); if (rollen) { s.zetOpties({ rustig: false }); s.start(); s.s.spelers.forEach((p, i) => (p.rol = rollen[i])); s.s.burgemeester = 'p' + (n - 1); }
  return { s, klok };
}
const FILM = ['uitleg', 'nacht', 'gekozen', 'ochtend', 'uitslag'];
// Is de burgemeester dood, dan kiest het dorp eerst een nieuwe. Zonder stemmen beslist het lot.
const film = (s) => { while (FILM.includes(s.s.fase.naam)) s.gezien(s.s.fase.id); };
const naarDag = ({ s, klok }) => { film(s); if (s.s.fase.naam === 'verkiezing') { klok.t += 90000; s.tik(); film(s); } };
// Korte schrijfwijze: { keus: ['p3'] } wordt wat die rol met p3 doet.
const pad = (s, id, m) => { if (!m.keus) return m; const wie = m.keus[0], rol = s.speler(id).rol; return rol === 'wolf' ? { wat: 'jacht', wie } : rol === 'sterrenkijker' ? { wat: 'toren', wie } : rol === 'lantaarnwachter' ? { wat: 'licht', wie } : rol === 'slotenmaker' ? { wat: 'slot', wie } : { wat: 'bezoek', wie }; };
// Goed is meteen raak; pas na twee missers is het echt fout.
const beantwoord = (s, id, goed) => { const f = s.s.fase, q = f.data.quiz[id], n = f.keus[id]?.mis1; for (const a of goed ? [q.goed] : [1, 2].map((i) => (q.goed + i) % 3).filter((i) => i !== n)) assert.ok(s.invoer(id, { fase: f.id, antwoord: a })); };
// Wie nog niets koos, slaapt. Daarna beantwoordt iedereen de vraag; `fout` zijn spelers die het mis hebben.
const antwoord = (s, fout = []) => { const f = s.s.fase; for (const p of s.levend.filter((q) => f.keus[q.id]?.antwoord == null)) { const g = f.data.quiz[p.id].goed; if (!f.keus[p.id]) assert.ok(s.invoer(p.id, { fase: f.id, wat: 'thuis' })); if (s.s.fase === f) beantwoord(s, p.id, !fout.includes(p.id)); } };
const nacht = (g, keuzes) => { // keuzes: {kies:{p0:..}, brouw:{..}}
  const { s, klok } = g;
  if (s.s.fase.naam === 'rollen') { s.nieuweNacht(); }
  if (s.s.fase.naam === 'nacht') s.gezien(s.s.fase.id);
  for (const stap of ['lied', 'kies', 'brouw']) {
    if (s.s.fase.naam !== stap) continue;
    for (const [id, m] of Object.entries(keuzes[stap] || {})) assert.ok(s.invoer(id, { fase: s.s.fase.id, ...(stap === 'kies' ? pad(s, id, m) : m) }), `${stap} ${id}`);
    if (stap === 'kies') antwoord(s, keuzes.fout);
    if (s.s.fase.naam === stap) { klok.t += 90000; s.tik(); }
  }
};
const stem = (g, op) => {
  const { s, klok } = g;
  naarDag(g); if (s.s.fase.naam === 'dag') s.naarStemmen();
  assert.equal(s.s.fase.naam, 'stem');
  for (const [id, k] of Object.entries(op)) assert.ok(s.invoer(id, { fase: s.s.fase.id, ...(k === '-' ? { niemand: true } : { keus: [k] }) }));
  if (s.s.fase.naam === 'stem') { klok.t += 90000; s.tik(); }
};

test('duizend botpotjes lopen allemaal af', () => {
  const winst = {};
  for (let i = 0; i < 1000; i++) {
    const n = 4 + (i % 13), rng = rngVan(i * 7 + 3);
    const { s, klok } = maak(n, null, i);
    if (i % 3 === 0) s.zetOpties({ rollen: ['sterrenkijker', 'kruidenmenger', 'lantaarnwachter', 'stroper', 'speelman', 'slotenmaker', 'nar'] });
    if (i % 5 === 0) s.zetOpties({ uitleg: true });
    assert.ok(s.start().ok);
    let stappen = 0;
    while (s.s.fase.naam !== 'einde') {
      assert.ok(++stappen < 600, `loopt vast in ${s.s.fase.naam}`);
      film(s);
      for (const p of s.s.spelers) { const m = botZet(s, p.id, rng); if (m) assert.ok(s.invoer(p.id, m), `${p.rol} ${JSON.stringify(m)}`); }
      klok.t += 5000; s.tik();
    }
    const k = s.s.winnaar.kant; winst[k] = (winst[k] || 0) + 1;
  }
  console.log(winst);
});

test('lantaarn en redmiddel houden de wolf tegen, gif niet', () => {
  const R = ['wolf', 'lantaarnwachter', 'kruidenmenger', 'dorpeling', 'dorpeling', 'dorpeling'];
  let g = maak(6, R);
  nacht(g, { kies: { p0: { keus: ['p3'] }, p1: { keus: ['p3'] } } });
  assert.deepEqual(g.s.s.fase.data.weg, []);
  film(g.s); stem(g, { p0: '-', p1: '-', p2: '-' }); film(g.s);

  g.s.gezien(g.s.s.fase.id); assert.ok(!g.s.vraag('p1').licht.includes('p3'), 'niet twee keer hetzelfde huis');
  nacht(g, { kies: { p0: { keus: ['p4'] } }, brouw: { p2: { knop: 'red', doel: 'p4' } } });
  assert.deepEqual(g.s.s.fase.data.weg, []);
  film(g.s); stem(g, {}); film(g.s);
  nacht(g, { kies: { p0: { keus: ['p4'] }, p1: { keus: ['p5'] } }, brouw: { p2: { knop: 'gif', doel: 'p5' } } });
  assert.deepEqual(g.s.s.fase.data.weg.map((d) => d.id).sort(), ['p4', 'p5']);
});

test('geliefden sterven ’s nachts samen, en winnen samen als laatste twee', () => {
  const g = maak(5, ['wolf', 'speelman', 'dorpeling', 'dorpeling', 'dorpeling']);
  nacht(g, { lied: { p1: { keus: ['p0', 'p2'] } }, kies: { p0: { keus: ['p1'] } } });
  film(g.s); stem(g, { p0: 'p3', p2: 'p3' }); film(g.s);
  nacht(g, { kies: { p0: { keus: ['p4'] } } }); film(g.s);
  assert.equal(g.s.s.winnaar.kant, 'geliefden');
  const h = maak(6, ['wolf', 'speelman', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']);
  nacht(h, { lied: { p1: { keus: ['p4', 'p2'] } }, kies: { p2: { nest: 'p2' }, p0: { keus: ['p2'] } } });
  assert.deepEqual(h.s.s.fase.data.weg.map((d) => d.oorzaak), ['wolf', 'liefde']);
});

test('gelijke stand geeft een herstemming, daarna niemand', () => {
  const g = maak(6, ['wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']);
  nacht(g, {}); film(g.s);
  stem(g, { p0: 'p2', p2: 'p0' }); film(g.s);
  assert.equal(g.s.s.fase.naam, 'stem');
  assert.deepEqual(g.s.s.fase.data.uit.sort(), ['p0', 'p2']);
  stem(g, { p0: 'p2', p2: 'p0' }); film(g.s);
  assert.equal(g.s.s.ronde, 2);
});

test('niets geheims in het openbare beeld of bij een ander', () => {
  const g = maak(7, ['wolf', 'sterrenkijker', 'kruidenmenger', 'lantaarnwachter', 'speelman', 'dorpeling', 'dorpeling']);
  const { s, klok } = g; s.nieuweNacht(); s.gezien(s.s.fase.id);
  const controle = () => {
    const o = JSON.stringify(s.openbaar());
    for (const x of ['prooi', '"ster"', 'wakker', 'slaapt', '"licht', '"keus"', 'notities', 'quiz', 'goed', 'nest', '"zeg', 'kroniek', '"waar', 'doel', 'jacht', 'gasten', 'pijl', 'jagers']) assert.ok(!o.includes(x), `${x} lekt in ${s.s.fase.naam}`);
    assert.ok(s.openbaar().spelers.every((p) => p.rol === null));
    const v = s.voorSpeler('p5');
    assert.ok(!('roedel' in v.ik) && !('prooi' in v.ik) && !('alles' in v.ik));
  };
  controle();
  s.invoer('p4', { fase: s.s.fase.id, keus: ['p1', 'p2'] }); controle(); klok.t += 90000; s.tik();
  controle(); assert.ok(!('goed' in s.voorSpeler('p5').ik.vraag.quiz), 'antwoord pas na het tikken');
  s.invoer('p0', { fase: s.s.fase.id, wat: 'jacht', wie: 'p5' }); s.invoer('p1', { fase: s.s.fase.id, wat: 'toren', wie: 'p0' }); controle(); antwoord(s);
  assert.equal(s.s.fase.naam, 'brouw'); controle();
  assert.deepEqual(s.voorSpeler('p2').ik.prooi, ['p5']);
  assert.deepEqual((({ wie, deed, plek }) => [wie, deed, plek])(nota(s, 'p1', 'ster')), ['p0', 'huis', 'p5']); assert.ok(!JSON.stringify(s.voorSpeler('p1')).includes('"wolf"'), 'de sterren noemen geen rol');
  // Elke levende speler heeft in elke nachtstap iets te doen.
  for (const p of s.levend) assert.ok(s.vraag(p.id));
});

const soorten = (s, id) => s.speler(id).notities.map((n) => n.k);
const nota = (s, id, k) => s.speler(id).notities.find((n) => n.k === k);
test('alleen met een goed antwoord mag je gaan kijken, een gave werkt altijd', () => {
  const g = maak(6, ['wolf', 'sterrenkijker', 'lantaarnwachter', 'dorpeling', 'dorpeling', 'dorpeling']), { s, klok } = g;
  s.nieuweNacht(); s.gezien(s.s.fase.id); const f = s.s.fase;
  const kies = (id, wat, wie) => s.invoer(id, { fase: f.id, wat, wie });
  assert.ok(!s.invoer('p3', { fase: f.id, antwoord: 0 }), 'eerst kiezen');
  for (const [id, wat, wie] of [['p0', 'jacht', 'p5'], ['p1', 'toren', 'p0'], ['p2', 'licht', 'p2'], ['p3', 'bezoek', 'p4'], ['p4', 'bezoek', 'p3']]) assert.ok(kies(id, wat, wie), id);
  assert.ok(!kies('p3', 'jacht', 'p4') && !kies('p3', 'toren', 'p4'), 'geen gave van een ander');
  for (const id of ['p0', 'p1', 'p2', 'p3']) beantwoord(s, id, false); beantwoord(s, 'p4', true);
  assert.ok(!s.invoer('p3', { fase: f.id, antwoord: f.data.quiz.p3.goed }), 'twee kansen, niet meer');
  assert.equal(f.keus.p3.wat, 'thuis'); assert.ok(!kies('p3', 'bezoek', 'p4') && !kies('p3', 'wakker'), 'na een fout antwoord geen huis in en niet alsnog verstoppen');
  assert.ok(kies('p4', 'thuis') && kies('p4', 'bezoek', 'p3'), 'wisselen mag');
  assert.ok(kies('p5', 'bezoek', 'p1')); assert.ok(!f.klaar.p5); s.gezien(f.id); klok.t += 90000; s.tik();
  assert.equal(s.s.fase.naam, 'brouw'); assert.deepEqual(s.s.fase.data.prooi, ['p5'], 'te laat met antwoorden is thuisblijven');
  assert.ok(nota(s, 'p1', 'toren') && nota(s, 'p2', 'licht') && nota(s, 'p3', 'thuis') && nota(s, 'p4', 'erbij'));
});
test('deel 2 begint zodra iedereen klaar is, en een wolf mag ook op bezoek', () => {
  const g = maak(6, ['wolf', 'wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s } = g; naarKies(g); const f = s.s.fase;
  s.invoer('p0', { fase: f.id, wat: 'jacht', wie: 'p2' }); s.invoer('p1', { fase: f.id, wat: 'bezoek', wie: 'p3' });
  assert.deepEqual(s.voorSpeler('p1').ik.roedelKeus, { p0: 'p2' }); antwoord(s);
  assert.equal(s.s.fase.naam, 'brouw', 'zonder op de klok of de tv te wachten');
  assert.deepEqual(nota(s, 'p1', 'erbij').wie, ['p3']); assert.deepEqual(s.s.fase.data.prooi, ['p2']);
});
test('de wolven grijpen hun doelwit, en de rest vlucht met hooguit een glimp van vier namen', () => {
  const R = ['wolf', 'wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling'];
  const g = maak(9, R), { s } = g;
  nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p2' }, p1: { wat: 'thuis' }, p3: { wat: 'bezoek', wie: 'p2' }, p4: { wat: 'bezoek', wie: 'p2' }, p5: { wat: 'bezoek', wie: 'p1' }, p6: { wat: 'bezoek', wie: 'p0' }, p7: { wat: 'bezoek', wie: 'p3' }, p8: { wat: 'bezoek', wie: 'p3' } } });
  const weg = s.s.fase.data.weg; assert.equal(weg.length, 1); assert.equal(weg[0].plek, 'p2'); assert.equal(weg[0].id, 'p2');
  for (const x of ['p2', 'p3', 'p4']) { assert.equal(!!nota(s, x, 'vlucht'), x !== weg[0].id); }
  for (const x of ['p3', 'p4']) { const w = nota(s, x, 'vlucht').wie; assert.equal(w.length, 4); assert.ok(w.includes('p0') && !w.includes('p2') && !w.includes(x)); }
  assert.deepEqual(nota(s, 'p5', 'erbij').wie, ['p1'], 'de thuisblijver heeft een alibi');
  assert.ok(nota(s, 'p6', 'weg') && nota(s, 'p6', 'leeg'), 'de jager is niet thuis');
  assert.deepEqual(nota(s, 'p7', 'erbij').wie, ['p8']); assert.ok(nota(s, 'p7', 'weg'));
  assert.deepEqual(soorten(s, 'p1'), ['thuis', 'alibi'], 'een wolf slaapt en ziet geen glimp; wie slaapt, merkt geen bezoek');
});
test('de roedel volgt het spoor, en de toren is alleen gevaarlijk voor de sterrenkijker', () => {
  const R = ['wolf', 'sterrenkijker', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling'];
  let g = maak(6, R); nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p2' }, p2: { wat: 'bezoek', wie: 'p3' } } });
  assert.deepEqual(g.s.s.fase.data.weg.map((d) => [d.id, d.plek]), [['p2', 'p3']], 'op bezoek ben je niet veilig'); assert.equal(g.s.s.fase.data.wolven, true); assert.ok(nota(g.s, 'p3', 'vlucht') && !nota(g.s, 'p3', 'kras')); assert.equal(nota(g.s, 'p0', 'jacht').wit, 'p2');
  g = maak(6, R); nacht(g, { kies: { p0: { wat: 'jacht', wie: 'toren' }, p1: { wat: 'toren', wie: 'p0' } } });
  assert.deepEqual(g.s.s.fase.data.weg.map((d) => [d.id, d.plek]), [['p1', 'toren']]);
  g = maak(6, R); nacht(g, { kies: { p0: { wat: 'jacht', wie: 'toren' } } });
  assert.deepEqual(g.s.s.fase.data.weg, []);
  g = maak(6, R); nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p1' }, p1: { wat: 'toren', wie: 'p0' } } });
  assert.deepEqual(g.s.s.fase.data.weg.map((d) => [d.id, d.plek]), [['p1', 'toren']], 'ook naar de toren loopt een spoor');
  g = maak(6, R); nacht(g, { kies: { p1: { wat: 'thuis' } } }); assert.equal(g.s.s.fase.data.wolven, false, 'geen wolf op straat');
});
test('geliefden slapen samen, en de roedel vindt ze ook in het andere huis', () => {
  const g = maak(7, ['wolf', 'speelman', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s } = g;
  nacht(g, { lied: { p1: { keus: ['p2', 'p3'] } }, kies: { p2: { nest: 'p3' }, p0: { wat: 'jacht', wie: 'p2' }, p4: { wat: 'bezoek', wie: 'p3' } } });
  assert.deepEqual(s.s.fase.data.weg.map((d) => [d.id, d.oorzaak]), [['p2', 'wolf'], ['p3', 'liefde']]); assert.deepEqual(nota(s, 'p4', 'erbij').wie.sort(), ['p2', 'p3']);
});
test('door het raam ziet hooguit één thuisblijver een glimp, en daar zit altijd een wolf bij', () => {
  for (const n of [6, 7, 12]) for (let i = 0; i < 40; i++) {
    const g = maak(n, ['wolf', 'wolf', ...Array(n - 2).fill('dorpeling')], i), { s } = g; nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p2' }, p1: { wat: 'jacht', wie: 'p2' }, p3: { wat: 'wakker' } } });
    const R = s.s.spelers.flatMap((p) => p.notities.filter((x) => x.k === 'raam').map((x) => [p.id, x])); assert.equal(R.length, 1);
    const [id, x] = R[0]; assert.ok(!['p0', 'p1', 'p2', 'p3'].includes(id)); assert.equal(x.wie.length, n > 8 ? 4 : 3); assert.ok(!x.wie.includes(id) && !x.wie.includes('p2')); assert.equal(x.wie.filter((y) => y === 'p0' || y === 'p1').length, 1);
    assert.ok(!JSON.stringify(s.openbaar()).includes('raam'));
  }
});
test('wie twee nachten op rij op pad is verslaapt zich, zwijgt en stemt niet, en het dorp weet dat', () => {
  const g = maak(9, ['wolf', 'wolf', ...Array(7).fill('dorpeling')]), { s, klok } = g, uit = { p0: { wat: 'jacht', wie: 'p8' }, p1: { wat: 'thuis' }, p8: { wat: 'wakker' }, p3: { wat: 'bezoek', wie: 'p0' }, p4: { wat: 'bezoek', wie: 'p5' } };
  nacht(g, { kies: uit }); assert.ok(nota(s, 'p3', 'weg').kan.includes('p8') && !('naar' in nota(s, 'p3', 'weg')), 'alleen de kant waar de wolf heen ging'); assert.deepEqual(s.openbaar().moe, []);
  s.nieuweNacht(); nacht(g, { kies: { ...uit, p4: { wat: 'thuis' } } }); assert.deepEqual(s.openbaar().moe.sort(), ['p0', 'p3'], 'ook de wolf op jacht');
  s.naarStemmen(); const id = s.s.fase.id; assert.equal(s.vraag('p3'), null); assert.ok(!s.invoer('p3', { fase: id, keus: ['p5'] })); assert.ok(s.speler('p3').leeft);
  for (const p of s.levend) if (!['p0', 'p3'].includes(p.id)) s.invoer(p.id, { fase: id, niemand: true }); s.tik(); assert.equal(s.s.fase.naam, 'uitslag', 'op slapers wacht niemand');
  s.nieuweNacht(); nacht(g, { kies: { ...uit, p4: { wat: 'bezoek', wie: 'p5' } } }); assert.deepEqual(s.openbaar().moe, [], 'na het verslapen ben je weer uitgerust');
  s.nieuweNacht(); s.gezien(s.s.fase.id); assert.deepEqual(s.openbaar().moe, []); assert.ok(s.voorSpeler('p4').ik.laat && !s.voorSpeler('p5').ik.laat, 'alleen wie het aangaat ziet de waarschuwing');
  assert.ok(!JSON.stringify(s.openbaar()).includes('laat'));
});
test('de laatste wolf verslaapt zich niet van de jacht, en een slapend dorp gaat meteen door', () => {
  let g = maak(6, ['wolf', ...Array(5).fill('dorpeling')]), { s } = g; const j = { p0: { wat: 'jacht', wie: 'p5' }, p5: { wat: 'wakker' } };
  nacht(g, { kies: j }); s.nieuweNacht(); nacht(g, { kies: j }); assert.deepEqual(s.openbaar().moe, []); assert.ok(!s.speler('p0').laat);
  s.s.moe = s.levend.map((p) => p.id); s.gezien(s.s.fase.id); assert.equal(s.s.fase.naam, 'nacht');
});
test('wie zich verstopt, wordt niet gevonden', () => {
  const g = maak(6, ['wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s } = g;
  nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p2' }, p2: { wat: 'wakker' }, p3: { wat: 'bezoek', wie: 'p2' } } });
  assert.deepEqual(s.s.fase.data.weg, []); assert.ok(nota(s, 'p2', 'gezocht')); assert.ok(nota(s, 'p3', 'vlucht'));
});
test('elke vraag heeft precies één goed antwoord dat klopt met wat er gebeurde', () => {
  const soort = new Set();
  for (let i = 0; i < 300; i++) {
    const n = 4 + (i % 13), rng = rngVan(i + 9), { s, klok } = maak(n, null, i); s.start(); let k = 0;
    while (s.s.fase.naam !== 'einde' && ++k < 600) {
      film(s); const f = s.s.fase;
      if (f.naam === 'kies' && !f.gezien) { f.gezien = true; for (const p of s.levend) {
        const q = f.data.quiz[p.id], juist = q.opties[q.goed]; soort.add(q.tekst.split(' ').slice(0, 2).join(' '));
        assert.ok(q.opties.length >= 3 && new Set(q.opties).size === q.opties.length, q.tekst);
        let m = /^Wie overleefde/.exec(q.tekst); if (m) { const d = s.s.kroniek.findLast((x) => x.nacht).nacht.map((x) => s.naam(x.id)); assert.deepEqual(q.opties.filter((o) => (d.length ? d.includes(o) : o === 'Niemand')), [juist]); }
        m = /^Wie stuurde/.exec(q.tekst); if (m) { const w = s.s.kroniek.findLast((x) => x.stem).stem.weg; assert.equal(juist, w ? s.naam(w) : 'Niemand'); }
        m = /^Welke kleur hoort bij (.+)\?/.exec(q.tekst); if (m) assert.equal(q.opties.length, 3);
      } }
      for (const p of s.s.spelers) { const m = botZet(s, p.id, rng); if (m) s.invoer(p.id, m); }
      klok.t += 5000; s.tik();
    }
  }
  assert.ok(soort.size >= 6, [...soort].join(', '));
});

// ---------- geesten ----------
const sterf = (s, ...ids) => ids.forEach((id) => { const p = s.speler(id); p.leeft = false; p.weg = { oorzaak: 'wolf', ronde: 0 }; });
const naarKies = (g) => { g.s.nieuweNacht(); g.s.gezien(g.s.s.fase.id); while (g.s.s.fase.naam !== 'kies') { g.klok.t += 90000; g.s.tik(); } };
test('een geest krijgt dezelfde vraag, bekijkt een huis en herkent de wolven niet', () => {
  const g = maak(8, ['wolf', 'wolf', 'sterrenkijker', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s, klok } = g;
  sterf(s, 'p2', 'p3', 'p4'); naarKies(g); const f = s.s.fase;
  assert.ok(!s.invoer('p2', { fase: f.id, wat: 'toren', wie: 'p0' }), 'de gave is weg');
  assert.ok(!s.invoer('p2', { fase: f.id, wat: 'bezoek', wie: 'p3' }), 'alleen huizen van levenden');
  for (const [id, wat, wie] of [['p2', 'bezoek', 'p5'], ['p3', 'bezoek', 'p5'], ['p4', 'bezoek', 'p0'], ['p6', 'bezoek', 'p5'], ['p0', 'jacht', 'p5']]) assert.ok(s.invoer(id, { fase: f.id, wat, wie }), id);
  beantwoord(s, 'p2', true); beantwoord(s, 'p3', false); beantwoord(s, 'p4', true);
  assert.ok(!s.invoer('p3', { fase: f.id, wat: 'bezoek', wie: 'p5' }), 'fout antwoord'); antwoord(s);
  assert.deepEqual(nota(s, 'p2', 'erbij').wie.sort(), ['p0', 'p5', 'p6'], 'de wolf staat gewoon tussen de rest');
  assert.deepEqual(soorten(s, 'p2'), ['zweef', 'erbij'], 'niets wijst op wolven'); assert.ok(!JSON.stringify(s.voorSpeler('p2')).includes('"wolf":true'));
  for (const x of ['p5']) assert.ok(!JSON.stringify(s.speler(x).notities).includes('"p0"'), 'een slachtoffer weet niet wie de moordenaar is');
  assert.deepEqual(soorten(s, 'p3'), ['hof']); assert.ok(nota(s, 'p4', 'weg'));
  assert.ok(!soorten(s, 'p5').includes('langs') || !nota(s, 'p5', 'langs').wie.includes('p2'), 'levenden zien geen geest');
  const v = s.voorSpeler('p2'); assert.ok(!('alles' in v.ik) && !('roedel' in v.ik));
  assert.ok(v.spelers.filter((p) => p.leeft).every((p) => p.rol === null));
  klok.t += 90000; s.tik(); assert.equal(s.s.fase.data.weg.length, 1, 'een geest sterft niet nog eens');
});
test('raven zijn openbaar zonder afzender en tellen niet mee met de stemming', () => {
  const g = maak(8, ['wolf', 'wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s, klok } = g;
  sterf(s, 'p1', 'p2', 'p3'); naarKies(g); klok.t += 90000; s.tik();
  const id = s.s.fase.id; assert.equal(s.s.fase.naam, 'brouw');
  assert.ok(!s.invoer('p2', { fase: id, keus: ['p3'] }), 'geen raaf naar een dode');
  assert.ok(s.invoer('p1', { fase: id, keus: ['p4'] }), 'ook een dode wolf stuurt een raaf');
  assert.ok(s.invoer('p2', { fase: id, keus: ['p4'] })); assert.ok(s.invoer('p3', { fase: id, niemand: true }));
  assert.equal(s.openbaar().raven, null, 'pas in de ochtend');
  klok.t += 90000; s.tik(); film(s);
  assert.equal(s.s.fase.naam, 'dag'); assert.deepEqual(s.openbaar().raven, { p4: 2 });
  assert.ok(!('van' in s.openbaar().fase.data));
  s.naarStemmen(); assert.equal(s.vraag('p2'), null); assert.ok(!s.invoer('p2', { fase: s.s.fase.id, keus: ['p4'] }));
  stem(g, { p4: 'p0', p5: '-', p6: '-', p7: '-', p0: '-' }); film(s);
  assert.ok(s.speler('p4').leeft, 'twee raven zijn geen stemmen');
});
test('de nacht wacht hooguit even op een geest, en niet op wie weg is', () => {
  for (const [online, wacht] of [[true, 41000], [false, 15000]]) {
    const g = maak(6, ['wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s, klok } = g;
    sterf(s, 'p1'); s.speler('p1').online = online; naarKies(g);
    antwoord(s); s.tik(); if (online) assert.equal(s.s.fase.naam, 'kies');
    klok.t += wacht; s.tik(); assert.equal(s.s.fase.naam, 'brouw');
  }
});

// ---------- wakker blijven, anoniem stemmen en de burgemeester ----------
const R9 = ['wolf', 'wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'kruidenmenger', 'dorpeling', 'dorpeling'];
test('wie wakker blijft, ziet wie er binnenkomt en wordt zelf niet gezien', () => {
  const g = maak(9, R9), { s, klok } = g; naarKies(g); const f = s.s.fase;
  assert.ok(s.invoer('p2', { fase: f.id, wat: 'wakker' }));
  beantwoord(s, 'p2', false); assert.ok(f.klaar.p2, 'verstoppen gaat ook door na een fout antwoord');
  s.invoer('p3', { fase: f.id, wat: 'bezoek', wie: 'p2' }); s.invoer('p4', { fase: f.id, wat: 'bezoek', wie: 'p5' }); for (const id of ['p3', 'p4']) beantwoord(s, id, true);
  assert.ok(!JSON.stringify(s.openbaar()).includes('wakker')); klok.t += 90000; s.tik();
  assert.deepEqual(soorten(s, 'p2'), ['wakker', 'langs']); assert.deepEqual(nota(s, 'p2', 'langs').wie, ['p3']);
  assert.deepEqual(soorten(s, 'p3'), ['bezoek', 'weg', 'leeg'], 'het huis lijkt leeg');
  assert.deepEqual(soorten(s, 'p5'), ['thuis'], 'wie slaapt, merkt niets van bezoek');
});
test('wie zich verstopt, overleeft de aanval en doet zijn rol die nacht niet', () => {
  const g = maak(9, R9), { s, klok } = g; naarKies(g); const f = s.s.fase;
  s.invoer('p2', { fase: f.id, wat: 'wakker' }); s.invoer('p6', { fase: f.id, wat: 'wakker' }); s.invoer('p1', { fase: f.id, wat: 'wakker' }); s.invoer('p0', { fase: f.id, wat: 'jacht', wie: 'p2' }); klok.t += 90000; s.tik();
  assert.equal(s.vraag('p6').soort, 'kies'); assert.ok(!('prooi' in s.voorSpeler('p6').ik)); assert.ok(!nota(s, 'p1', 'jacht'));
  assert.ok(!JSON.stringify(s.speler('p2').notities).includes('p0'), 'hij ziet niet door wie');
  klok.t += 90000; s.tik(); assert.deepEqual(s.s.fase.data.weg, []);
});
const naarStem = (g, wakker = []) => { const { s, klok } = g; naarKies(g); for (const id of wakker) assert.ok(s.invoer(id, { fase: s.s.fase.id, wat: 'wakker' })); klok.t += 90000; s.tik(); klok.t += 90000; s.tik(); naarDag(g); s.naarStemmen(); };
test('stemmen is anoniem en een stem na een doorwaakte nacht telt niet', () => {
  const g = maak(9, R9), { s, klok } = g; naarStem(g, ['p2', 'p3']);
  const id = s.s.fase.id; assert.ok(s.voorSpeler('p2').ik.slaapt); assert.ok(!('slaapt' in s.voorSpeler('p4').ik));
  for (const x of ['p2', 'p3']) assert.ok(s.invoer(x, { fase: id, keus: ['p7'] })); s.invoer('p4', { fase: id, keus: ['p0'] }); s.invoer('p5', { fase: id, niemand: true });
  assert.ok(s.openbaar().klaar.includes('p2'), 'op tv lijkt iedereen te stemmen'); assert.ok(!JSON.stringify(s.voorSpeler('p4')).includes('slaapt'));
  s.invoer('p6', { fase: id, keus: ['p0'] }); klok.t += 90000; s.tik();
  const d = s.openbaar().fase.data; assert.equal(s.s.fase.naam, 'uitslag'); assert.deepEqual(d.tel, { p0: 2 }); assert.deepEqual(d.weg.map((x) => x.id), ['p0']);
  assert.deepEqual(Object.keys(d).sort(), ['blijft', 'tel', 'weg']); assert.ok(!JSON.stringify(s.s.kroniek).includes('stemmen'));
});
test('de burgemeester ziet na elke stemming één briefje, en niet gestemd is altijd wakker gebleven', () => {
  const zag = new Set();
  for (let i = 0; i < 60; i++) {
    const g = maak(9, R9, i), { s, klok } = g; naarStem(g, ['p2']); const id = s.s.fase.id;
    s.invoer('p2', { fase: id, keus: ['p0'] }); s.invoer('p3', { fase: id, keus: ['p1'] }); s.invoer('p4', { fase: id, niemand: true }); s.invoer('p8', { fase: id, niemand: true }); klok.t += 90000; s.tik();
    const b = s.speler('p8').notities.filter((n) => n.k === 'brief'); assert.equal(b.length, 1); zag.add(b[0].wie);
    assert.equal(b[0].op, { p2: null, p3: 'p1', p4: '-' }[b[0].wie]); assert.ok(s.s.spelers.every((p) => p.id === 'p8' || !p.notities.some((n) => n.k === 'brief')));
  }
  assert.deepEqual([...zag].sort(), ['p2', 'p3', 'p4'], 'wie te laat was en de burgemeester zelf doen niet mee');
});
test('het dorp kiest een burgemeester, en een nieuwe als die er niet meer is', () => {
  const g = maak(7), { s, klok } = g; s.zetOpties({ rustig: false }); s.start(); s.s.spelers.forEach((p, i) => (p.rol = i ? 'dorpeling' : 'wolf')); klok.t += 61000; s.tik();
  assert.equal(s.s.fase.naam, 'verkiezing'); const id = s.s.fase.id; assert.ok(!s.invoer('p3', { fase: id, keus: ['p3'] }), 'niet op jezelf');
  for (const x of ['p1', 'p2', 'p4']) assert.ok(s.invoer(x, { fase: id, keus: ['p3'] })); s.invoer('p3', { fase: id, keus: ['p1'] }); klok.t += 90000; s.tik();
  assert.equal(s.s.fase.naam, 'gekozen'); assert.deepEqual(s.openbaar().fase.data, { wie: 'p3', lot: false, na: 'nacht', eerste: true }); assert.equal(s.openbaar().burgemeester, 'p3');
  s.gezien(s.s.fase.id); assert.equal(s.s.fase.naam, 'nacht'); assert.equal(s.s.ronde, 1);
  nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p3' } } }); film(s); assert.equal(s.s.fase.naam, 'verkiezing'); assert.equal(s.openbaar().burgemeester, null);
  assert.equal(s.vraag('p3'), null, 'een geest kiest niet mee'); klok.t += 90000; s.tik(); film(s); assert.equal(s.s.fase.naam, 'dag'); assert.ok(s.burgemeester && s.burgemeester !== 'p3');
});

// ---------- stoppen en opnieuw ----------
test('na afloop zet de spelleider het volgende potje klaar, en de tv kan altijd stoppen of leegmaken', () => {
  const g = maak(6, ['wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s } = g;
  s.eind('dorp', []); assert.notEqual(s.leider, 'p3'); assert.ok(!s.leiderDoet('vreemd', { wat: 'opnieuw' })?.ok);
  assert.equal(s.s.fase.naam, 'einde'); assert.ok(s.leiderDoet('p3', { wat: 'opnieuw' }).fout); assert.equal(s.s.fase.naam, 'einde');
  s.leiderDoet(s.leider, { wat: 'opnieuw' }); assert.equal(s.s.fase.naam, 'lobby'); assert.equal(s.s.spelers.length, 6);
  assert.ok(s.start().ok); assert.ok(s.leiderDoet('p3', { wat: 'stop' }).fout, 'tijdens het spel alleen de spelleider');
  s.naarLobby(); assert.equal(s.s.fase.naam, 'lobby'); assert.ok(s.start().ok);
  s.leegmaken(); assert.equal(s.s.fase.naam, 'lobby'); assert.equal(s.s.spelers.length, 0); assert.ok(s.meedoen({ id: 'p0', naam: 'S0' }).ok);
});

// ---------- slotenmaker en een rustig begin ----------
test('een huis op slot houdt wolven en bezoek buiten, en houdt bewoners binnen', () => {
  const R = ['wolf', 'slotenmaker', 'sterrenkijker', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling'];
  let g = maak(7, R), { s } = g; nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p3' }, p1: { wat: 'slot', wie: 'p3' }, p3: { wat: 'bezoek', wie: 'p4' }, p4: { wat: 'bezoek', wie: 'p3' } } });
  assert.deepEqual(s.s.fase.data.weg, []); assert.equal(nota(s, 'p0', 'jacht').hoe, 'slot');
  assert.deepEqual(soorten(s, 'p3'), ['opslot', 'schild']); assert.deepEqual(soorten(s, 'p4'), ['dicht']); assert.deepEqual(soorten(s, 'p1'), ['slot']);
  film(s); stem(g, {}); film(s); s.gezien(s.s.fase.id); assert.ok(!s.vraag('p1').slot.includes('p3') && s.vraag('p1').slot.includes('p1'), 'niet twee keer hetzelfde huis');
  g = maak(7, R); s = g.s; nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p3' }, p1: { wat: 'slot', wie: 'p0' } } });
  assert.deepEqual(s.s.fase.data.weg, [], 'een opgesloten wolf jaagt niet'); assert.deepEqual(soorten(s, 'p0'), ['opslot']);
  g = maak(7, R); s = g.s; nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p1' }, p1: { wat: 'slot', wie: 'p2' }, p2: { wat: 'toren', wie: 'p0' } } });
  assert.deepEqual(s.s.fase.data.weg.map((d) => d.id), ['p1'], 'de slotenmaker slaapt daarna gewoon thuis'); assert.ok(!nota(s, 'p2', 'ster'));
});
test('een stel begint de nacht in één huis, dus alleen het slot op dat huis houdt hen tegen', () => {
  const R = ['wolf', 'speelman', 'slotenmaker', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling'];
  const doe = (slot) => { const g = maak(7, R); nacht(g, { lied: { p1: { keus: ['p3', 'p4'] } }, kies: { p2: { wat: 'slot', wie: slot }, p3: { nest: 'p3' }, p4: { wat: 'bezoek', wie: 'p5' } } }); return g.s; };
  let s = doe('p3'); for (const x of ['p3', 'p4']) assert.deepEqual(soorten(s, x), ['samen', 'opslot']);
  s = doe('p4'); for (const x of ['p3', 'p4']) assert.deepEqual(nota(s, x, 'erbij').wie, ['p5']);
});
test('een rustig begin: de eerste nacht jaagt niemand en de eerste dag wordt er niet gestemd', () => {
  const g = maak(7, ['wolf', 'kruidenmenger', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s, klok } = g; s.s.opties.rustig = true;
  s.nieuweNacht(); s.gezien(s.s.fase.id); assert.ok(s.openbaar().rustig); assert.ok(!s.invoer('p0', { fase: s.s.fase.id, wat: 'jacht', wie: 'p2' }));
  antwoord(s); assert.deepEqual(s.vraag('p1').knoppen, ['niets']); klok.t += 90000; s.tik(); assert.deepEqual(s.s.fase.data.weg, []); film(s);
  assert.equal(s.s.fase.naam, 'dag'); for (const p of s.levend) s.invoer(p.id, { fase: s.s.fase.id, klaar: true });
  assert.equal(s.s.fase.naam, 'nacht'); assert.equal(s.s.ronde, 2); s.gezien(s.s.fase.id); assert.ok(s.vraag('p0').knoppen.includes('jacht')); assert.ok(!s.openbaar().rustig);
});
test('één wolf tegen één dorpeling is het einde, twee tegen twee nog niet', () => {
  const g = maak(6, ['wolf', 'wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']), { s } = g;
  sterf(s, 'p2', 'p3'); assert.equal(s.checkEinde(), false); sterf(s, 'p1', 'p4'); assert.equal(s.checkEinde(), true); assert.equal(s.s.winnaar.kant, 'wolven');
});

// ---------- geliefden, stroper en sterrenkijker ----------
const LIEF = (rol3 = 'dorpeling') => { const g = maak(8, ['wolf', 'speelman', 'wolf', rol3, 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']); return g; };
const naarPlan = (g, stel) => { const { s, klok } = g; s.nieuweNacht(); s.gezien(s.s.fase.id); assert.ok(s.invoer('p1', { fase: s.s.fase.id, keus: stel })); klok.t += 90000; s.tik(); assert.equal(s.s.fase.naam, 'kies'); return s.s.fase; };
test('een stel heeft samen één plan, en één goed antwoord is genoeg', () => {
  let g = LIEF(), { s } = g, f = naarPlan(g, ['p3', 'p4']);
  assert.ok(!s.vraag('p3').uit.includes('p4'), 'je gaat niet bij elkaar op bezoek'); assert.ok(s.invoer('p3', { fase: f.id, wat: 'bezoek', wie: 'p5' }));
  assert.equal(s.voorSpeler('p4').ik.keus.wat, 'bezoek'); beantwoord(s, 'p3', false); assert.equal(f.keus.p3.wat, 'bezoek', 'de ander kan het nog goed hebben');
  beantwoord(s, 'p4', true); antwoord(s); for (const x of ['p3', 'p4']) assert.deepEqual(nota(s, x, 'erbij').wie, ['p5']);
  g = LIEF(); s = g.s; f = naarPlan(g, ['p3', 'p4']); s.invoer('p3', { fase: f.id, wat: 'bezoek', wie: 'p5' }); beantwoord(s, 'p3', false); beantwoord(s, 'p4', false);
  assert.equal(f.keus.p3.wat, 'thuis'); assert.equal(f.keus.p4.wat, 'thuis'); assert.ok(!s.invoer('p4', { fase: f.id, wat: 'bezoek', wie: 'p6' }));
});
test('samen verstoppen kost beide stemmen, en wie het laatst kiest bepaalt', () => {
  const g = LIEF(), { s } = g, f = naarPlan(g, ['p3', 'p4']); s.invoer('p3', { fase: f.id, wat: 'bezoek', wie: 'p5' }); s.invoer('p4', { fase: f.id, wat: 'wakker' }); s.invoer('p4', { fase: f.id, nest: 'p4' });
  s.invoer('p5', { fase: f.id, wat: 'bezoek', wie: 'p4' }); beantwoord(s, 'p5', true); antwoord(s);
  for (const x of ['p3', 'p4']) { assert.deepEqual(nota(s, x, 'langs').wie, ['p5']); assert.ok(s.isWakker(x)); } assert.ok(nota(s, 'p5', 'leeg'));
});
test('stuurt het dorp een geliefde weg, dan leeft de ander verder', () => {
  const g = LIEF(); nacht(g, { lied: { p1: { keus: ['p3', 'p4'] } } }); stem(g, { p0: 'p3', p2: 'p3', p5: 'p3' });
  assert.deepEqual(g.s.s.fase.data.weg.map((d) => d.id), ['p3']); assert.ok(g.s.speler('p4').leeft); assert.ok(!g.s.isGeliefd('p4'));
});
test('een verliefde wolf neemt de geliefde mee, en die is dan geen prooi', () => {
  const g = LIEF(), { s } = g, f = naarPlan(g, ['p0', 'p4']); assert.ok(!s.vraag('p0').prooi.includes('p4')); assert.ok(!s.vraag('p4').knoppen.includes('jacht'));
  s.invoer('p0', { fase: f.id, wat: 'jacht', wie: 'p5' }); antwoord(s); assert.deepEqual(s.s.fase.data.prooi, ['p5']); assert.deepEqual(soorten(s, 'p4'), ['samen', 'mee']);
  assert.ok(!JSON.stringify(s.speler('p4').notities).includes('p2'), 'de rest van de roedel blijft geheim');
});
const SR = ['wolf', 'wolf', 'stroper', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling'];
test('de stroper ziet één wolf binnenkomen en jaagt met een rake pijl de roedel weg', () => {
  const g = maak(8, SR), { s, klok } = g; naarKies(g); const f = s.s.fase;
  for (const [id, wat, wie] of [['p2', 'wakker'], ['p0', 'jacht', 'p2'], ['p1', 'jacht', 'p2'], ['p3', 'bezoek', 'p2']]) assert.ok(s.invoer(id, { fase: f.id, wat, wie })); antwoord(s);
  const gast = nota(s, 'p2', 'langs').wie, wolf = gast.find((x) => x !== 'p3'); assert.equal(gast.length, 2); assert.ok(['p0', 'p1'].includes(wolf)); assert.ok(!s.isWakker('p2'), 'zijn stem telt gewoon');
  assert.deepEqual(s.vraag('p2').knoppen, ['pijl', 'niets']); assert.ok(!s.invoer('p2', { fase: s.s.fase.id, knop: 'pijl', doel: 'p5' }), 'alleen op wie er binnenkwam');
  assert.ok(s.invoer('p2', { fase: s.s.fase.id, knop: 'pijl', doel: wolf })); klok.t += 90000; s.tik();
  assert.deepEqual(s.s.fase.data.weg.map((d) => [d.id, d.oorzaak, d.plek]), [[wolf, 'pijl', 'p2']]); assert.ok(nota(s, wolf === 'p0' ? 'p1' : 'p0', 'gevlucht'));
  film(s); stem(g, {}); film(s); s.gezien(s.s.fase.id); s.invoer('p2', { fase: s.s.fase.id, wat: 'wakker' }); s.invoer('p3', { fase: s.s.fase.id, wat: 'bezoek', wie: 'p2' }); antwoord(s); klok.t += 90000; s.tik();
  assert.equal(s.vraag('p2').soort, 'kies', 'er is maar één pijl');
});
test('schiet de stroper op de verkeerde, dan gaat de aanval gewoon door', () => {
  const g = maak(8, SR), { s, klok } = g; naarKies(g); const f = s.s.fase; for (const [id, wat, wie] of [['p2', 'wakker'], ['p0', 'jacht', 'p2'], ['p3', 'bezoek', 'p2']]) s.invoer(id, { fase: f.id, wat, wie }); antwoord(s);
  const prooi = s.s.fase.data.prooi[0]; s.invoer('p2', { fase: s.s.fase.id, knop: 'pijl', doel: 'p3' }); klok.t += 90000; s.tik();
  const weg = Object.fromEntries(s.s.fase.data.weg.map((d) => [d.id, d.oorzaak])); assert.deepEqual(weg, prooi === 'p3' ? { p3: 'wolf' } : { p2: 'wolf', p3: 'pijl' });
});
test('de sterren tonen waar iemand was, en verraden niet waarom', () => {
  const R = ['wolf', 'sterrenkijker', 'lantaarnwachter', 'slotenmaker', 'dorpeling', 'dorpeling', 'dorpeling'];
  for (const [wie, wat, op, deed, plek] of [['p0', 'jacht', 'p5', 'huis', 'p5'], ['p2', 'licht', 'p5', 'huis', 'p5'], ['p3', 'slot', 'p5', 'huis', 'p5'], ['p4', 'bezoek', 'p5', 'huis', 'p5'], ['p0', 'wakker', undefined, 'wakker', 'p0'], ['p0', 'thuis', undefined, 'thuis', 'p0']]) {
    const g = maak(7, R), { s } = g; nacht({ ...g, s }, { kies: { p1: { wat: 'toren', wie }, [wie]: { wat, wie: op } } }); const n = nota(s, 'p1', 'ster'); assert.deepEqual([n.deed, n.plek], [deed, plek], `${wat}`);
  }
});

test('de terugblik blijft geheim tot het einde en vertelt dan elke nacht', () => {
  const gezien = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const n = 5 + (seed % 12), rng = rngVan(seed), klok = { t: 0 }, s = new Spel({ rng, now: () => klok.t }), dood = {};
    for (let i = 0; i < n; i++) s.meedoen({ id: 'p' + i, naam: 'S' + i }); s.start();
    for (let k = 0; s.s.fase.naam !== 'einde' && k < 900; k++) {
      const f = s.s.fase; assert.equal(s.openbaar().terugblik, null); assert.equal(s.voorSpeler('p0').films, 0); assert.ok(!('terugblik' in s.voorSpeler('p0')));
      if (f.naam === 'ochtend') dood[s.s.ronde] = f.data.weg.map((d) => d.id);
      if (FILM.includes(f.naam)) { s.gezien(f.id); continue; }
      for (const p of s.s.spelers) { const m = botZet(s, p.id, rng); if (m) s.invoer(p.id, m); }
      if (s.s.fase === f) { klok.t += 45000; s.tik(); }
    }
    const o = s.openbaar(), naam = (id) => s.naam(id);
    assert.deepEqual(o.terugblik.map((r) => r.ronde), Array.from({ length: s.s.ronde }, (_, i) => i + 1));
    for (const r of o.terugblik) {
      const T = verhaal(r, o.spelers), tekst = T.map((b) => b.tekst).join(' '); T.forEach((b) => gezien.add(b.k));
      assert.ok(!/undefined|null|\?/.test(tekst), tekst); assert.deepEqual(r.dood.map((d) => d.id), dood[r.ronde]);
      // Iedere dode krijgt precies één moment in de film.
      assert.deepEqual(T.filter((b) => ['beet', 'schot', 'gif', 'liefde'].includes(b.k)).map((b) => b.wie).sort(), dood[r.ronde].slice().sort(), JSON.stringify([seed, r, T]));
      for (const id of Object.keys(r.wie)) assert.ok(bezig(r, id, naam));
      // Iedereen die op pad ging en niet jaagde, loopt in precies één groepje mee.
      const G = groepjes(r, naam); assert.ok(!/undefined|null|\?/.test(G.map((g) => g.tekst).join(' ')), JSON.stringify(G));
      assert.deepEqual(G.flatMap((g) => g.wie).sort(), Object.keys(r.wie).filter((id) => liep(r.wie[id]) && !r.jagers.includes(id) && !r.mee.includes(id)).sort());
    }
  }
  for (const k of ['lied', 'pad', 'slot', 'licht', 'ster', 'jacht', 'beet', 'mis', 'red', 'schot', 'gif', 'liefde', 'dag']) assert.ok(gezien.has(k), k);
});
test('de spelleider start en stopt de terugblik, alleen na afloop', () => {
  const { s } = maak(5, ['wolf', 'dorpeling', 'dorpeling', 'dorpeling', 'dorpeling']);
  s.zetTerugblik(true); assert.ok(!s.s.fase.data.blik);
  s.s.ronde = 2; s.speelNacht(Object.fromEntries(s.s.spelers.map((p) => [p.id, { wat: 'thuis', wie: null }])));
  s.eind('dorp', []); assert.ok(s.leiderDoet('p1', { wat: 'terugblik', aan: true }).fout);
  s.leiderDoet('p0', { wat: 'terugblik', aan: true }); assert.equal(s.openbaar().fase.data.blik, true); assert.equal(s.openbaar().fase.data.gezien, true);
  s.leiderDoet('p0', { wat: 'terugblik', aan: false }); assert.equal(s.openbaar().fase.data.blik, false);
});

// ---------- sporen, de nar en de uitleg ----------
test('een spoor wijst een kant op en nooit één huis, en wie zich verstopt legt een dwaalspoor', () => {
  for (const n of [4, 5, 6, 9, 16]) for (let i = 0; i < 30; i++) {
    const g = maak(n, ['wolf', 'sterrenkijker', ...Array(n - 2).fill('dorpeling')], i), { s } = g;
    nacht(g, { kies: { p2: { wat: 'bezoek', wie: 'p3' }, p3: { wat: 'bezoek', wie: 'p0' } } }); const w = nota(s, 'p2', 'weg');
    assert.ok(w.kan.includes('p0') && w.kan.length >= 2 && !w.kan.includes('p3')); assert.ok(w.kan.length < n, 'er valt ook iets af');
    const h = maak(n, ['wolf', 'sterrenkijker', ...Array(n - 2).fill('dorpeling')], i); nacht(h, { kies: { p1: { wat: 'bezoek', wie: 'p3' }, p2: { wat: 'bezoek', wie: 'p3' }, p3: { wat: 'wakker' } } });
    const a = nota(h.s, 'p1', 'weg'), b = nota(h.s, 'p2', 'weg'); assert.deepEqual(a.kan, b.kan, 'iedereen ziet hetzelfde dwaalspoor'); assert.deepEqual(Object.keys(a).sort(), Object.keys(w).sort(), 'niet van een echt spoor te onderscheiden');
  }
});
test('de nar in een wolvenvel kan in een glimp zitten, en wint door weggestuurd te worden', () => {
  const zag = { nar: 0, wolf: 0 };
  for (let i = 0; i < 60; i++) { const g = maak(8, ['wolf', 'nar', ...Array(6).fill('dorpeling')], i); nacht(g, { kies: { p0: { wat: 'jacht', wie: 'p2' }, p1: { wat: 'vel' } } }); const x = g.s.s.spelers.flatMap((p) => p.notities).find((q) => q.k === 'raam'); assert.ok(x.wie.includes('p0') !== x.wie.includes('p1')); zag[x.wie.includes('p1') ? 'nar' : 'wolf']++; assert.ok(!JSON.stringify(g.s.openbaar()).includes('vel')); }
  assert.ok(zag.nar > 15 && zag.wolf > 15, JSON.stringify(zag));
  const g = maak(7, ['wolf', 'nar', ...Array(5).fill('dorpeling')]), { s } = g; nacht(g, {}); film(s); stem(g, { p0: 'p1', p2: 'p1', p3: 'p1' }); assert.equal(s.s.narWint, 'p1'); assert.equal(s.openbaar().fase.data.weg[0].rol, 'nar'); film(s);
  assert.equal(s.s.ronde, 2, 'het spel gaat door'); s.eind('wolven', ['p0']); assert.deepEqual(s.s.winnaar.winnaars, ['p0', 'p1']);
  const h = maak(7, ['wolf', 'nar', ...Array(5).fill('dorpeling')]); h.s.speler('p0').leeft = false; h.s.checkEinde(); assert.ok(!h.s.s.winnaar.winnaars.includes('p1'), 'de nar hoort niet bij het dorp');
});
test('de uitleg speelt vooraf, is over te slaan en gaat daarna vanzelf uit', () => {
  const g = maak(6), { s } = g; s.zetOpties({ uitleg: true }); s.start(); assert.equal(s.s.fase.naam, 'uitleg'); assert.equal(s.vraag('p1'), null); assert.ok(!s.leiderDoet('p1', { wat: 'verder' }) || s.s.fase.naam === 'uitleg');
  s.leiderDoet(s.leider, { wat: 'verder' }); assert.equal(s.s.fase.naam, 'rollen'); s.naarLobby(); s.start(); assert.equal(s.s.fase.naam, 'rollen');
});
