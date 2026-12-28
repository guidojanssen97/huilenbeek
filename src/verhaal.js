// De terugblik in woorden: wat gebeurde er in een nacht, in welke volgorde? Zonder scherm.
const lijst = (n) => (n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1]);
const OP_PAD = ['bezoek', 'licht', 'slot', 'toren'];
const EEN = { wolf: 'een weerwolf', dorpeling: 'een dorpeling' };

// Is iemand de straat op gegaan? Wie opgesloten zat, kwam de deur niet uit.
export const liep = (w) => OP_PAD.includes(w.wat) && w.stuk !== 'opslot' && !(w.wat !== 'toren' && w.op === w.huis);

// Het korte zinnetje onder iemands naam op de kaart.
export function bezig(r, id, naam) {
  const w = r.wie[id]; if (!w) return '';
  if (r.jagers.includes(id)) return 'op jacht';
  if (r.mee.includes(id)) return 'gaat mee op jacht';
  if (w.stuk === 'opslot') return 'zit opgesloten';
  if (w.stuk === 'dicht') return `dichte deur bij ${naam(w.op)}`;
  const eigen = w.op === w.huis;
  switch (w.wat) {
    case 'bezoek': return `naar ${naam(w.op)}`;
    case 'licht': return eigen ? 'waakt thuis' : `waakt bij ${naam(w.op)}`;
    case 'slot': return eigen ? 'doet de deur op slot' : `slot bij ${naam(w.op)}`;
    case 'toren': return 'in de sterrentoren';
    case 'wakker': return 'verstopt';
    case 'vel': return 'sluipt rond in een wolvenvel';
    default: return 'slaapt';
  }
}

// Alle momenten van een nacht op volgorde. `spelers` heeft na afloop ieders rol.
export function verhaal(r, spelers) {
  const p = (id) => spelers.find((q) => q.id === id), naam = (id) => p(id)?.naam || '?', met = (rol) => naam(spelers.find((q) => q.rol === rol)?.id);
  const uit = [], zeg = (k, tekst, o = {}) => uit.push({ k, tekst, ...o }), ids = Object.keys(r.wie), op = ids.filter((id) => liep(r.wie[id]));
  if (r.lief) zeg('lied', `${met('speelman')} speelde een lied. ${naam(r.lief[0])} en ${naam(r.lief[1])} werden verliefd.`, { wie: r.lief });
  zeg('pad', !op.length ? 'Alle dorpelingen bleven thuis.' : op.length <= 3 ? `${lijst(op.map(naam))} ${op.length === 1 ? 'ging' : 'gingen'} op pad.` : `${op.length} mensen gingen op pad.`);
  // Een geliefde gaat mee en heeft dus hetzelfde plan. Alleen wie de gave heeft, komt in de zin.
  const doet = (rol, wat) => ids.find((id) => p(id)?.rol === rol && r.wie[id].wat === wat && !r.wie[id].stuk), lw = r.licht && doet('lantaarnwachter', 'licht'), sm = r.slot && spelers.find((q) => q.rol === 'slotenmaker')?.id, st = doet('sterrenkijker', 'toren');
  if (sm) zeg('slot', `${naam(sm)} deed ${r.slot === sm ? 'het eigen huis' : `het huis van ${naam(r.slot)}`} op slot.`, { van: sm, plek: r.slot });
  if (lw) zeg('licht', `${naam(lw)} hield met de lantaarn de wacht ${r.licht === lw ? 'in het eigen huis' : `bij ${naam(r.licht)}`}.`, { van: lw, plek: r.licht });
  if (st) zeg('ster', `${naam(st)} volgde ${naam(r.wie[st].op)} vanuit de sterrentoren.`, { van: st, wie: r.wie[st].op });

  const n = r.jagers.length, ze = n === 1 ? 'De wolf' : 'De wolven', wolven = ids.some((id) => p(id)?.rol === 'wolf');
  if (r.wit) {
    const hij = naam(r.wit), eigen = r.wit === 'toren';
    zeg('jacht', eigen ? `${ze} ${n === 1 ? 'sloop' : 'slopen'} naar de sterrentoren.` : `${ze} ${n === 1 ? 'ging' : 'gingen'} op jacht naar ${hij}.`, { wit: r.wit, plek: r.doel, spoor: r.spoor ? `${hij} was niet thuis. ${ze} ${n === 1 ? 'volgde' : 'volgden'} het spoor naar ${r.doel === 'toren' ? 'de sterrentoren' : r.doel === r.wit ? 'de voordeur' : `het huis van ${naam(r.doel)}`}.` : null });
    if (r.raakt) zeg('schot', `${met('stroper')} schoot ${naam(r.pijl)} neer.${n > 1 ? ' De rest van de roedel vluchtte.' : ''}`, { van: spelers.find((q) => q.rol === 'stroper')?.id, wie: r.pijl });
    else if (r.raak && r.red === r.raak) zeg('red', `${naam(r.raak)} werd gebeten, maar ${met('kruidenmenger') === naam(r.raak) ? 'dronk net op tijd het redmiddel' : `${met('kruidenmenger')} bracht net op tijd het redmiddel`}.`, { wie: r.raak });
    else if (r.raak) zeg('beet', `${naam(r.raak)} werd gedood door ${n === 1 ? 'de wolf' : 'de wolven'}.`, { wie: r.raak });
    else zeg('mis', r.slot === r.doel ? 'Maar daar zat de deur op slot.' : r.licht === r.doel ? `Maar daar brandde de lantaarn. ${ze} ${n === 1 ? 'droop' : 'dropen'} af.` : r.gemist ? `Maar ${hij} zat goed verstopt.` : 'Maar daar was niemand.', { plek: r.doel });
  } else if (wolven) zeg('stil', r.rustig ? 'In de eerste nacht gingen de wolven nog niet op jacht.' : 'De wolven gingen niet op jacht.');
  const nar = doet('nar', 'vel');
  if (nar) zeg('extra', `${naam(nar)} sloop als nar in een wolvenvel om het huis.`, { wie: nar });
  // Soms treft het noodlot iemand twee keer. Sterven kan maar één keer.
  const dood = new Set(uit.filter((b) => b.k === 'beet' || b.k === 'schot').map((b) => b.wie));
  if (r.pijl && !r.raakt) zeg(dood.has(r.pijl) ? 'extra' : 'schot', dood.has(r.pijl) ? `${met('stroper')} raakte ${naam(r.pijl)} ook nog met een pijl.` : `${met('stroper')} schoot ${naam(r.pijl)} neer.`, { van: spelers.find((q) => q.rol === 'stroper')?.id, wie: r.pijl });
  if (r.pijl) dood.add(r.pijl);
  if (r.gif) zeg(dood.has(r.gif) ? 'extra' : 'gif', `${met('kruidenmenger')} vergiftigde ${naam(r.gif)}${dood.has(r.gif) ? ' ook nog' : ''}.`, { wie: r.gif });
  for (const d of r.dood || []) if (d.oorzaak === 'liefde') zeg('liefde', `${naam(d.id)} stierf samen met de geliefde.`, { wie: d.id });
  if (!r.rustig && r.dood && !r.dood.length) zeg('rust', 'Die nacht stierf er niemand.');
  if (r.stem) { const w = r.stem[0]; zeg('dag', (w ? `Overdag stuurde het dorp ${naam(w)} weg: ${EEN[p(w).rol] || 'de ' + p(w).rol}.` : 'Overdag stuurde het dorp niemand weg.') + (w && p(w).rol === 'nar' ? ' Precies wat de nar wilde.' : '') + (r.moe?.length ? ` ${lijst(r.moe.map(naam))} ${r.moe.length === 1 ? 'had' : 'hadden'} zich verslapen en kon${r.moe.length === 1 ? '' : 'den'} niet stemmen.` : ''), { wie: w || null }); }
  return uit;
}

// Wie bij wie langsging, in groepjes, zodat je ze een voor een kunt volgen. Wie zelf op pad gaat,
// vertrekt als het kan voordat er bezoek komt: dan staat dat bezoek ook echt voor een leeg huis.
export function groepjes(r, naam) {
  const per = new Map(), jaagt = (id) => r.jagers.includes(id) || r.mee.includes(id);
  for (const id of Object.keys(r.wie)) { const w = r.wie[id]; if (jaagt(id) || !liep(w)) continue; const doel = w.wat === 'toren' ? 'toren' : w.op, gave = !w.stuk && ['slot', 'licht'].includes(w.wat) ? w.wat : null, k = `${doel} ${gave}`; if (!per.has(k)) per.set(k, { doel, gave, wie: [] }); per.get(k).wie.push(id); }
  const wacht = [...per.values()].sort((a, b) => (b.gave === 'slot') - (a.gave === 'slot')), uit = [];
  while (wacht.length) { const i = wacht.findIndex((g) => !wacht.some((h) => h !== g && (h.wie.includes(g.doel) || (h.gave === 'slot' && h.doel === g.doel)))); uit.push(...wacht.splice(Math.max(0, i), 1)); }
  for (const g of uit) {
    if (g.gave) { const een = g.wie.length === 1; g.tekst = lijst(g.wie.map(naam)) + (g.gave === 'slot' ? ` ${een ? 'deed' : 'deden'} het huis van ${naam(g.doel)} op slot.` : ` ${een ? 'hield' : 'hielden'} met de lantaarn de wacht bij ${naam(g.doel)}.`); continue; }
    const w = r.wie[g.doel], hij = naam(g.doel), open = g.wie.some((id) => r.wie[id].wat === 'bezoek' && r.wie[id].stuk !== 'dicht'), dicht = g.wie.some((id) => r.wie[id].stuk === 'dicht');
    const weg = w && (jaagt(g.doel) || w.huis !== g.doel || (liep(w) && w.stuk !== 'dicht' && w.wat !== 'slot'));
    g.tekst = `${lijst(g.wie.map(naam))} ${g.wie.length === 1 ? 'ging' : 'gingen'} naar ${g.doel === 'toren' ? 'de sterrentoren' : `het huis van ${hij}`}.` + (dicht ? ' De deur zat op slot.' : !open || !w ? '' : weg ? ` ${hij} was niet thuis.` : w.wat === 'wakker' ? ` ${hij} zat verstopt.` : ` ${hij} was thuis.`);
  }
  return uit;
}
export const opsomming = lijst;
