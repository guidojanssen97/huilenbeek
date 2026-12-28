// Speelt in een tel een potje met computerspelers en maakt foto's van de terugblik.
//   node tools/blikkijk.mjs [spelers] [seed] [nacht] [aantal beelden] [seconden ertussen]
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const [n = 9, seed = 5, nacht = 2, aantal = 12, tussen = 1.6] = process.argv.slice(2).map(Number); fs.mkdirSync('.shots', { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = 'docs' + q.url.split('?')[0].replace(/\/$/, '/index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || ''); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGINA', e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && !/WebSocket|MIME|404/.test(m.text()) && console.log(m.text().slice(0, 500)));
await p.addInitScript('window.__stap=1;window.__geenverb=1'); await p.goto(`http://localhost:${srv.address().port}/?beeld=midden&broker=ws://localhost:1#tv`); await p.waitForFunction('window.hb');
const zie = await p.evaluate(async ([n, seed, nacht]) => {
  document.querySelector('.gordijn').remove(); hb.t.verbEl.hidden = true; hb.t.verbEl.style.display = 'none'; hb.t.bots = () => {}; const s = hb.spel, stil = s.luisteraars; let z = seed, t = 0; s.luisteraars = new Set(); s.now = () => t;
  const rng = (s.rng = () => { z = (z + 0x6d2b79f5) | 0; let q = Math.imul(z ^ (z >>> 15), 1 | z); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }), { botZet } = window.__spel;
  for (let i = 0; i < n; i++) s.voegBot(); s.start();
  for (let i = 0; s.s.fase.naam !== 'einde' && i < 900; i++) { const f = s.s.fase; if (['nacht', 'gekozen', 'ochtend', 'uitslag'].includes(f.naam)) { s.gezien(f.id); continue; } for (const q of s.s.spelers) { const m = botZet(s, q.id, rng); if (m) s.invoer(q.id, m); } if (s.s.fase === f) { t += 45000; s.tik(); } }
  s.luisteraars = stil; s.meld(); s.zetTerugblik(true); if (nacht > 1) hb.t.regie.blikStart(nacht - 1); return `${s.s.terugblik.length} nachten, ${s.s.winnaar.kant}`;
}, [n, seed, nacht]); console.log(zie);
for (let i = 0; i < aantal; i++) {
  await p.evaluate(async (s) => { window.__blind = 1; for (let i = 0; i < s / 0.05; i++) { hb.t.beeld(0.05); await new Promise((r) => setTimeout(r, 0)); } window.__blind = 0; hb.t.beeld(0.01); }, tussen);
  await p.waitForTimeout(+(process.env.WACHT || 350)); await p.screenshot({ path: `.shots/blik-${process.env.NAAM || nacht}-${String(i).padStart(aantal > 99 ? 3 : 2, '0')}.jpg`, type: 'jpeg', quality: 86 }); console.log(((i + 1) * tussen).toFixed(1), await p.evaluate('document.querySelector(".blik .kop").textContent+" | "+document.querySelector(".onder").textContent'));
}
await b.close(); srv.close();
