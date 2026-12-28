import { chromium } from 'playwright'; import esbuild from 'esbuild'; import fs from 'fs'; import http from 'http';
fs.mkdirSync('.shots', { recursive: true }); fs.mkdirSync('img', { recursive: true }); await esbuild.build({ entryPoints: ['tools/kijk.js'], bundle: true, outfile: '.shots/portret.js', format: 'esm', logLevel: 'error' });
const srv = http.createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end(fs.readFileSync('tools/kijk.html', 'utf8').replace('kijk.js', 'portret.js')); } const f = '.' + q.url; if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const doe = async (W, H, fn) => { const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log(e.stack)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.klaar'); await p.evaluate('spelers(16)'); await fn(p); await p.close(); };
const op = (n, u) => fs.writeFileSync(`img/${n}.webp`, Buffer.from(u.split(',')[1], 'base64')), wat = process.argv[2] || 'alles';
const R = ['wolf', 'dorpeling', 'sterrenkijker', 'kruidenmenger', 'lantaarnwachter', 'stroper', 'slotenmaker', 'speelman', 'nar'];
await Promise.all([
  /alles|rol/.test(wat) && doe(600, 720, async (p) => { for (const r of process.argv[3] ? [process.argv[3]] : R) op('rol-' + r, await p.evaluate((r) => portret(r), r)); }),
  /alles|pop/.test(wat) && doe(220, 220, async (p) => { for (let i = 0; i < 16; i++) op('pop-' + i, await p.evaluate((i) => kopje(i), i)); }),
  /alles|dorp/.test(wat) && doe(1600, 900, async (p) => op('dorp', await p.evaluate(async () => { w.shot('dorp', 0); await speel(5); return document.getElementById('c').toDataURL('image/webp', 0.82); }))),
  // achtergronden voor de telefoon: hetzelfde dorp, staand, op vier momenten van de dag
  /alles|tel/.test(wat) && doe(600, 1200, async (p) => { for (const t of ['nacht', 'schemer', 'dageraad', 'dag']) op('tel-' + t, await p.evaluate(async (t) => { w.drift = 0; w.naarTijd(t, 0.02); w.wind = 1; w.shot({ p: [-2.5, 8.2, 41], l: [-3.2, 12.4, -8], f: 24 }, 0); await speel(5); w.nab.uniforms.vig.value = 0.5; w.teken(); return document.getElementById('c').toDataURL('image/webp', 0.8); }, t)); }),
]); await b.close(); srv.close();
