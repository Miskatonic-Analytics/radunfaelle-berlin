// Auswahl <-> Adresse. Alles steht hinter dem #, geht also nie an einen Server.
import { slug, zuGrad, zuMeter, kleinerOrt } from './daten.js';
import { WEG } from './inhalt.js';
export const STADT = { typ: 'stadt' };
export const leer = () => ({ a: { ort: STADT, jahre: [] }, b: null, aktiv: 'a', tage: [], zeit: [], wer: [], schwere: [], karte: null });

const listeAus = (z, max) => { // 7,8,9,17 -> 7-9.17
  const s = [...z].sort((a, b) => a - b), t = [];
  for (let i = 0; i < s.length; i++) { let k = i; while (s[k + 1] === s[k] + 1) k++; t.push(k > i ? `${s[i]}-${s[k]}` : `${s[i]}`); i = k; }
  return t.join('.');
};
const listeEin = (t, min, max) => {
  const r = new Set();
  for (const teil of (t || '').split('.')) { const m = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(teil); if (!m) continue; for (let i = Math.max(min, +m[1]); i <= Math.min(max, +(m[2] ?? m[1])); i++) r.add(i); }
  return r.size === max - min + 1 ? [] : [...r].sort((a, b) => a - b);
};
const ortAus = (o, d) => o.typ === 'bezirk' ? 'bezirk-' + d.bezirke.find(b => b.nr === o.nr).slug : o.typ === 'ortsteil' ? 'ortsteil-' + d.ortsteile[o.nr].slug
  : o.typ === 'zellen' ? 'sechseck-' + o.ids.map(i => i.replace(/f+$/, '')).join('.') + (o.kreuzung != null ? '-k' + o.kreuzung : '') : 'berlin';
function ortEin(t, d) {
  let m;
  if ((m = /^bezirk-(.+)$/.exec(t))) { const b = d.bezirke.find(b => b.slug === m[1]); if (b) return { typ: 'bezirk', nr: b.nr }; }
  if ((m = /^ortsteil-(.+)$/.exec(t))) { const o = d.ortsteile.find(o => o.slug === m[1]); if (o) return { typ: 'ortsteil', nr: o.nr }; }
  if ((m = /^sechseck-([0-9a-f.]+)(?:-k(\d+))?$/.exec(t))) {
    const ids = m[1].split('.').slice(0, 200).map(i => i.padEnd(15, 'f'));
    for (const res of [7, 8, 9, 10]) { const g = ids.filter(i => d.stufen[res].nr.has(i)); if (g.length) return { typ: 'zellen', res, ids: [...new Set(g)], ...(m[2] ? { kreuzung: +m[2] } : {}) }; }
  }
  return STADT;
}

export function zuAdresse(z, d) {
  const p = [];
  const seite = (k, s) => { p.push(`${k}=${ortAus(s.ort, d)}`); if (s.jahre.length) p.push(`${k}jahre=${listeAus(s.jahre)}`); };
  seite('a', z.a); if (z.b) { seite('b', z.b); if (z.aktiv === 'b') p.push('aktiv=b'); }
  for (const k of ['tage', 'zeit', 'wer', 'schwere']) if (z[k].length) p.push(`${k}=${listeAus(z[k])}`);
  if (z.karte) { const [lat, lon] = zuGrad(z.karte.x, z.karte.y); p.push(`karte=${lat.toFixed(4)},${lon.toFixed(4)},${(z.karte.bw / 1000).toFixed(2)},${(z.karte.bh / 1000).toFixed(2)}`); }
  return '#' + p.join('&');
}
export function ausAdresse(hash, d) {
  if (!/^#a=/.test(hash)) return null;
  const q = new URLSearchParams(hash.slice(1)), z = leer(), j0 = d.jahre[0], j1 = d.jahre.at(-1);
  z.a = { ort: ortEin(q.get('a'), d), jahre: listeEin(q.get('ajahre'), j0, j1) };
  if (q.has('b')) { z.b = { ort: ortEin(q.get('b'), d), jahre: listeEin(q.get('bjahre'), j0, j1) }; if (q.get('aktiv') === 'b') z.aktiv = 'b'; }
  z.tage = listeEin(q.get('tage'), 0, 6); z.zeit = listeEin(q.get('zeit'), 0, 7); z.wer = listeEin(q.get('wer'), 0, 3); z.schwere = listeEin(q.get('schwere'), 0, 1);
  const k = (q.get('karte') || '').split(',').map(Number);
  if (k.length === 4 && k.every(Number.isFinite) && k[2] > 0.1 && k[3] > 0.1 && k[2] < 300 && k[3] < 300 && Math.abs(k[0] - 52.5) < 1 && Math.abs(k[1] - 13.4) < 1) { const [x, y] = zuMeter(k[0], k[1]); z.karte = { x, y, bw: k[2] * 1000, bh: k[3] * 1000 }; }
  z.meldung = ordne(z); return z; // alte Links: was es nicht mehr gibt, faellt weg, der Rest bleibt
}
// Regeln: Einzelne Jahre gibt es nur fuer Bezirke und ganz Berlin. Den Wochentag gibt es dort nur mit der Uhrzeit, nie mit Jahr, Beteiligten oder Schwere.
// ordne raeumt auf und gibt den Satz zurueck, der es erklaert. Leer, wenn nichts weg ist.
export const nurGesamt = z => kleinerOrt(z.a.ort) || (!!z.b && kleinerOrt(z.b.ort));
export const tageMoeglich = z => !nurGesamt(z) && !z.a.jahre.length && !z.b?.jahre.length && !z.wer.length && !z.schwere.length;
export function ordne(z) {
  const klein = nurGesamt(z), jahre = klein && (z.a.jahre.length || z.b?.jahre.length), tage = z.tage.length && !tageMoeglich(z);
  if (tage) z.tage = []; if (jahre) { z.a.jahre = []; if (z.b) z.b.jahre = []; } return jahre && tage ? WEG.beide : jahre ? WEG.jahre : tage ? WEG.tage : '';
}

// Namen fuer Menschen
const jahreText = (j, d) => { if (!j.length) return `${d.jahre[0]} bis ${d.jahre.at(-1)}`; const t = listeAus(j).split('.').map(x => { const [a, b] = x.split('-'); return !b ? a : +b === +a + 1 ? `${a}, ${b}` : `${a} bis ${b}`; }); return t.join(', '); };
export { jahreText, listeAus };
export function ortText(o, d, orte) {
  if (o.typ === 'bezirk') return 'Bezirk ' + d.bezirke.find(b => b.nr === o.nr).name;
  if (o.typ === 'ortsteil') return d.ortsteile[o.nr].name;
  if (o.typ !== 'zellen') return 'ganz Berlin';
  if (o.kreuzung != null && orte?.kreuzungen[o.kreuzung]) return (o.res < 10 ? 'Umgebung von ' : '') + kreuzungText(orte, o.kreuzung);
  const st = d.stufen[o.res], drin = new Set(o.ids.map(i => st.nr.get(i))), z = new Map();
  for (let i = 0; i < d.n; i++) if (drin.has(st.zu[d.zelle[i]])) z.set(d.teil[i], (z.get(d.teil[i]) || 0) + 1);
  const teil = [...z].sort((a, b) => b[1] - a[1])[0]?.[0];
  return `${o.ids.length === 1 ? 'Sechseck' : o.ids.length + ' Sechsecke'} in ${teil == null ? 'Berlin' : d.ortsteile[teil].name}`;
}
export const kreuzungText = (orte, k) => { const [i, j] = orte.kreuzungen[k]; return `${orte.strassen[i][0]} / ${orte.strassen[j][0]}`; };
export const zeitText = s => listeAus(s).split('.').map(x => { const [a, b] = x.split('-'); return `${a * 3} bis ${(+(b ?? a) + 1) * 3} Uhr`; }).join(', ');
export const tageText = (t, kurz) => t.length === 5 && t[4] === 4 ? 'Montag bis Freitag' : t.length === 2 && t[0] === 5 ? 'Wochenende' : t.map(i => kurz[i]).join(', ');
