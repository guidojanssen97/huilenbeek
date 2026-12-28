// Wat je 's nachts zag, als zin. Een notitie is gewone JSON: { k: soort, ronde, wie?, plek?, ... }.
// Een plek is het id van een bewoner (diens huis) of 'toren'.
const rij = (n, w = 'en') => (n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ` ${w} ` + n[n.length - 1]);
const Kap = (t) => t[0].toUpperCase() + t.slice(1);

// "bij Bram", "thuis" of "in de sterrentoren", gezien vanuit het slachtoffer zelf.
export const waar = (plek, naam, zelf) => (plek === 'toren' ? 'in de sterrentoren' : plek === zelf ? 'in het eigen huis' : `in het huis van ${naam(plek)}`);

// Wat de sterren over iemand vertellen: de plek, nooit de reden.
const ster = (n, naam) => ({ thuis: n.plek === n.wie ? 'die sliep thuis' : `die sliep in het huis van ${naam(n.plek)}`, wakker: n.plek === n.wie ? 'die zat verstopt in het eigen huis' : `die zat verstopt in het huis van ${naam(n.plek)}`, huis: `die ging naar het huis van ${naam(n.plek)}`, toren: 'die ging naar de sterrentoren' })[n.deed];

// Een glimp: een van deze mensen is echt een wolf.
const of = (n, naam) => rij(n.wie.map(naam), 'of');

// Alle plekken aan de kant waar een spoor heen liep.
const kant = (n, naam) => rij(n.kan.map((x) => (x === 'toren' ? 'de sterrentoren' : naam(x))), 'of');

// Een notitie als zin, voor op de telefoon van wie hem bezit.
export function zin(n, naam) {
  const w = Array.isArray(n.wie) ? rij(n.wie.map(naam)) : n.wie ? naam(n.wie) : '', mv = Array.isArray(n.wie) && n.wie.length > 1;
  switch (n.k) {
    case 'zweef': return `Je zweefde door de muur van het huis van ${w}.`;
    case 'hof': return 'Je bleef op het kerkhof.';
    case 'samen': return `Jij en ${w} waren de hele nacht samen.`;
    case 'mee': return `${Kap(w)} ging op jacht. Jij wachtte buiten in het donker.`;
    case 'ster': return `De sterren volgden ${w}: ${ster(n, naam)}${{ licht: ', met een brandende lantaarn', slot: ', met een grote sleutel' }[n.gave] || ''}.`;
    case 'schot': return `Je schoot je enige pijl op ${w}.`;
    case 'gevlucht': return `Er kwam een pijl uit het donker. ${Kap(w)} werd geraakt en de roedel vluchtte.`;
    case 'thuis': return `Je sliep ${n.nest ? `in het huis van ${w}` : 'thuis'}${n.schrok ? ', tot je wakker schrok.' : ' en merkte niets.'}`;
    case 'raam': return `Je werd wakker van gehuil en keek door het raam. Er sloop een wolf voorbij. Het leek op ${of(n, naam)}.`;
    case 'grom': return 'Je hoorde gegrom. Er kwam een wolf binnen.';
    case 'gezocht': return 'Iets sloop snuivend door je huis. Je hield je adem in en werd niet gevonden.';
    case 'wakker': { const h = n.nest ? `het huis van ${w}` : 'je eigen huis'; return n.loer ? `Je lag de hele nacht op de loer in ${h}.` : `Je verstopte je in ${h} en bleef de hele nacht wakker. Overdag slaap je, dus je stem telt dan niet.`; }
    case 'brief': return `Stembriefje van dag ${n.ronde}: ${w} ${n.op === null ? 'heeft niet gestemd. Diegene had zich die nacht dus verstopt.' : n.op === '-' ? 'stemde op niemand.' : `stemde op ${naam(n.op)}.`}`;
    case 'bezoek': return `Je ging kijken in het huis van ${w}.`;
    case 'licht': return n.zelf ? 'Je bewaakte je eigen huis.' : `Je bewaakte het huis van ${w}.`;
    case 'slot': return n.zelf ? 'Je deed je eigen deur op slot.' : `Je deed het huis van ${w} op slot. Niemand kon erin of eruit.`;
    case 'opslot': return 'Je wilde weg, maar je deur zat op slot. Je bleef de hele nacht thuis.';
    case 'dicht': return `Je wilde naar het huis van ${w}, maar de deur zat op slot. Je ging terug naar huis.`;
    case 'sleutel': return 'Je hoorde een sleutel draaien. Je deur zat de hele nacht op slot.';
    case 'toren': return 'Je was in de sterrentoren.';
    case 'weg': return `${Kap(w)} was nergens te zien. ` + (n.kant ? `Een spoor liep de deur uit en ging naar ${n.kant}: ${kant(n, naam)}.` : 'Het spoor liep dood op het plein.');
    case 'vel': return 'Je sloop in een wolvenvel om je huis. Hopelijk heeft iemand je gezien.';
    case 'erbij': return `Je zag daar ${w}.`;
    case 'leeg': return n.samen ? 'Je zag daar verder niemand.' : 'Je zag helemaal niemand.';
    case 'langs': return `${Kap(w)} ${mv ? 'kwamen' : 'kwam'} binnen.`;
    case 'stil': return 'Er kwam niemand langs.';
    case 'schild': return n.slot ? 'Er krabde iets aan de deur, maar die zat op slot.' : 'Er krabde iets aan de deur, maar de lantaarn hield het buiten.';
    case 'vlucht': return 'Ineens waren de wolven binnen! In het donker kon je vluchten. ' + (n.wie ? `Eén wolf leek op ${of(n, naam)}.` : 'Je zag niet wie het waren.');
    case 'kras': return 'Er staan diepe krassen op je voordeur. De wolven waren naar jou op zoek.';
    case 'eigenfles': return 'Je werd wakker met een bittere smaak in je mond. Iemand heeft je gered.';
    case 'jacht': return (n.wit ? `${Kap(naam(n.wit))} was niet thuis. Jullie volgden het spoor naar ${n.plek === 'toren' ? 'de sterrentoren' : `het huis van ${naam(n.plek)}`}` : n.plek === 'toren' ? 'Jullie slopen naar de sterrentoren' : `Jullie slopen naar het huis van ${naam(n.plek)}`) + { raak: `. Jullie vonden ${rij(n.raak.map(naam))}.`, leeg: ', maar jullie vonden daar niemand.', slot: ', maar de deur zat op slot.', licht: ', maar er brandde een lantaarn.' }[n.hoe];
    case 'alibi': return 'De roedel ging zonder jou op jacht.';
  }
  return '';
}
// Dezelfde notitie als iets wat iemand hardop zegt bij het vuur.
export function hardop(n, naam) {
  const w = Array.isArray(n.wie) ? rij(n.wie.map(naam)) : n.wie ? naam(n.wie) : '', mv = Array.isArray(n.wie) && n.wie.length > 1;
  switch (n.k) {
    case 'weg': return `Ik was bij ${w}. Die was er niet! ${n.kant ? `Het spoor liep naar ${n.kant}, de kant van ${kant(n, naam)}.` : 'Het spoor liep dood.'}`;
    case 'erbij': return `Bij ${naam(n.plek)} zag ik ${n.wie.includes(n.plek) && !mv ? 'alleen ' : ''}${w}.`;
    case 'langs': return `Ik bleef wakker. ${w} ${mv ? 'kwamen' : 'kwam'} bij mij binnen.`;
    case 'stil': return 'Ik bleef wakker. Er kwam niemand binnen.';
    case 'thuis': return 'Ik sliep. Ik heb niets gemerkt.';
    case 'raam': return `Ik keek door het raam en zag een wolf! Het leek op ${of(n, naam)}.`;
    case 'gezocht': return 'De wolven zochten vannacht naar mij! Ik zat goed verstopt.';
    case 'opslot': return 'Ik wilde weg, maar mijn deur zat op slot!';
    case 'dicht': return `Ik wilde naar ${w}, maar daar zat de deur op slot.`;
    case 'schild': return n.slot ? 'Er krabde iets aan mijn deur, maar die zat op slot.' : 'Er krabde iets aan de deur, maar er brandde een lantaarn.';
    case 'vlucht': return `De wolven vielen binnen ${waar(n.plek, naam)} toen ik daar was. Ik kon vluchten!${n.wie ? ` Eén leek op ${of(n, naam)}.` : ''}`;
    case 'kras': return 'Er staan krassen op mijn deur. Ik was gelukkig weg.';
    case 'ster': return `De sterren volgden ${w}: ${ster(n, naam)}.`;
  }
  return '';
}

// Hoe verdacht is iedereen, gezien door `id`? Alleen voor computerspelers en om de kansen te testen.
// Loopt elke mogelijke roedel langs en weegt hoe goed die past bij de eigen notities, bij wat anderen
// hardop zeiden en bij wat het hele dorp weet. In een roedel waar de spreker zelf in zit, telt diens woord niet.
// Het antwoord is 0 als er niets bekend is, hoger voor verdacht en lager voor onschuldig.
export function verdenk(spel, id, kansen = false) {
  const s = spel.s, ik = spel.speler(id), open = s.opties.toonRol, W = spel.telling().wolven;
  const vast = open ? s.spelers.filter((p) => !p.leeft && p.rol === 'wolf').map((p) => p.id) : [], kan = s.spelers.filter((p) => p.id !== id && (p.leeft || !open)).map((p) => p.id);
  const rest = Math.max(1, W - vast.length), S = Object.fromEntries(kan.map((x) => [x, 0]));
  // Eigen notities en andermans woorden, per nacht.
  const eigen = (ik.notities || []).filter((n) => n.k !== 'brief' || n.op === null).map((n) => ({ van: id, n })), Z = [...eigen, ...(s.gezegd || []).filter((z) => z.van !== id)], R = [];
  for (const k of s.kroniek || []) if (k.nacht) R.push({ r: k.ronde, moe: [...(k.moe || []), ...((s.kroniek.find((x) => x.ronde === k.ronde + 1) || {}).moe || [])], wist: k.moe || [], H: +(k.wolven || 0), vaag: k.wolven === true, plek: k.nacht.find((d) => d.oorzaak === 'wolf')?.plek, Z: Z.filter((z) => z.n.ronde === k.ronde) });
  const geest = new Set((ik.notities || []).filter((n) => n.k === 'zweef').map((n) => n.ronde)), leefde = (x, r) => { const p = spel.speler(x); return p.leeft || p.weg.ronde >= r; };
  // Zolang de nar in het dorp is, kan een glimp ook de nar in een wolvenvel zijn. Wie dat is, weet niemand.
  const nar = spel.inSpel('nar') && (!open || spel.metRol('nar')[0].leeft) ? kan : [];
  const boven = (n, k) => { let u = 1; for (let i = 0; i < k; i++) u = (u * (n - i)) / (i + 1); return n < k ? 0 : u; };
  const past = (c) => {
    let w = 1; const in_ = (x) => c.includes(x);
    for (const { r, H, vaag, plek, moe, wist, Z } of R) {
      const elders = new Set(), weg = new Set(), thuis = new Set(), buiten = new Set(), zei = new Set(), stil = new Set();
      for (const { van, n } of Z) {
        if (['thuis', 'stil', 'langs', 'gezocht'].includes(n.k) && !n.nest) zei.add(van); else if (['erbij', 'weg', 'dicht', 'vlucht', 'leeg'].includes(n.k)) buiten.add(van);
        if (n.k === 'stil' || n.k === 'langs' || n.k === 'gezocht') stil.add(van);
        if (van !== id && in_(van)) { if (['vlucht', 'kras', 'gezocht', 'schild'].includes(n.k)) w *= 0.4; continue; }
        const daar = plek && n.plek === plek, L = Array.isArray(n.wie) ? n.wie : [n.wie];
        if (n.k === 'erbij' || n.k === 'langs') {
          // Een geest en de stroper zien ook wolven die aanvallen. Voor een gewone gast blijven die onzichtbaar.
          if (daar && ((van === id && geest.has(r)) || (n.k === 'langs' && spel.speler(van).rol === 'stroper'))) w *= L.some(in_) ? 1 : 0.3; else L.forEach((x) => elders.add(x));
        } else if (n.k === 'weg') { weg.add(n.wie); if (n.kan && plek) { if (n.kan.includes(plek)) w *= in_(n.wie) ? 1 : 0.6; else elders.add(n.wie); } }
        else if (n.k === 'dicht' || n.k === 'brief') elders.add(n.wie);
        else if (n.k === 'slot' && !n.zelf) { if (H) elders.add(n.wie); else w *= in_(n.wie) ? 1 : 0.6; }
        else if (n.k === 'ster') { if (n.gave) w *= in_(n.wie) ? 0.01 : 1; else if (n.deed === 'toren') w *= in_(n.wie) ? 1 : 0.1; else if (n.deed !== 'huis') elders.add(n.wie); else { weg.add(n.wie); if (daar) w *= in_(n.wie) ? 1 : 0.35; else if (plek) elders.add(n.wie); } }
        else if (['vlucht', 'raam', 'grom'].includes(n.k) && n.wie) w *= L.some(in_) ? 1 : n.k !== 'grom' && L.some((x) => nar.includes(x)) ? 0.45 : 0.02;
        else if (n.k === 'mee') w *= in_(n.wie) ? 1 : 0;
        if (['thuis', 'stil', 'langs', 'gezocht'].includes(n.k) && !n.nest) thuis.add(van);
      }
      const roedel = c.filter((x) => leefde(x, r)), over = roedel.filter((x) => !elders.has(x)); if (vaag) w *= over.length ? 0.6 ** (roedel.length - over.length) : 0.01; else if (H) w *= boven(over.length, H) / Math.max(1, boven(roedel.length, H)) || 0.01;
      // Zegt een onschuldige dat hij thuis was terwijl het huis leeg was? Dat klopt bijna nooit.
      // Wie vertelt waar hij dan wel was, staat sterker.
      // Wie zich versliep, was buiten. Beweert die later thuis te zijn geweest, dan klopt dat niet.
      for (const x of moe) if (!in_(x) && thuis.has(x)) w *= 0.05;
      for (const x of wist) w *= in_(x) ? (roedel.length === 1 ? 0.3 : 1) : 0.7;
      // Niet thuis: die was op pad, of zat verstopt en legde een dwaalspoor. Alleen wie zegt dat hij sliep, liegt.
      for (const x of weg) w *= in_(x) ? (zei.has(x) ? 0.6 : buiten.has(x) ? 0.35 : 0.5) : stil.has(x) ? 0.7 : thuis.has(x) ? 0.04 : buiten.has(x) ? 0.9 : 0.4;
    }
    return w;
  };
  let tot = 0;
  const loop = (i, c) => { if (c.length === rest) { const w = past([...vast, ...c]); tot += w; for (const x of c) S[x] += w; return; } for (let j = i; j <= kan.length - (rest - c.length); j++) loop(j + 1, [...c, kan[j]]); };
  loop(0, []);
  if (kansen) return Object.fromEntries(kan.map((x) => [x, tot ? S[x] / tot : 0]));
  // Een raaf is een aanwijzing, maar dode wolven sturen er ook.
  const V = {}, doden = s.spelers.filter((p) => !p.leeft), eerlijk = doden.length ? doden.filter((p) => p.rol !== 'wolf').length / doden.length : 0, basis = rest / Math.max(rest + 0.5, kan.length), log = (q) => Math.log(q / (1 - q));
  for (const x of kan) V[x] = tot ? 1.6 * (log(Math.min(0.985, Math.max(0.015, S[x] / tot))) - log(Math.min(0.98, basis))) : 0;
  for (const k of s.kroniek || []) for (const [x, n] of Object.entries(k.raven || {})) if (x in V) V[x] += 0.45 * n * (open ? eerlijk : 0.6);
  return Object.fromEntries(spel.levend.filter((p) => p.id !== id).map((p) => [p.id, V[p.id] ?? 0]));
}
