// Laedt die Unfalldaten und zaehlt. Jede Zahl im Erkunden kommt aus zaehle().
import { SCHWELLEN } from './inhalt.js';
const h3 = window.h3;

export const KX = 111320 * Math.cos(52.52 * Math.PI / 180), KY = 111320;
export const zuMeter = (lat, lon) => [(lon - 13) * KX, (lat - 52.3) * KY];
export const zuGrad = (x, y) => [y / KY + 52.3, x / KX + 13];

export const nf = new Intl.NumberFormat('de-DE');
export const zahl = n => (n < SCHWELLEN.zeigen ? `unter ${SCHWELLEN.zeigen}` : nf.format(n));
// Prozente nur, wenn beide Zahlen gross genug sind. Sonst leer.
export const prozent = (t, g) => (Math.min(t, g) < SCHWELLEN.grob ? '' : nf.format(Math.round(100 * t / g)) + ' %');
export const kleineZahl = (...l) => l.some(n => n >= SCHWELLEN.zeigen && n < SCHWELLEN.grob); // braucht den Hinweis KLEINE_ZAHL
export const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const hole = async (n, art) => { const r = await fetch('daten/' + n); if (!r.ok) throw Error(n + ' ' + r.status); return r[art](); };
const WUERFEL = 12 * 8 * 8 * 4 * 2; // Bezirk x Jahr x Tageszeit x Beteiligte x Schwere
export async function ladeDaten() {
  const [meta, puffer, grund, kapitel] = await Promise.all([hole('unfaelle.json', 'json'), hole('unfaelle.bin', 'arrayBuffer'), hole('grundkarte.json', 'json'), hole('kapitel.json', 'json')]);
  const n = meta.unfaelle, wert = new Uint8Array(puffer, 0, n);
  const d = { n, jahre: meta.jahre, zellen: meta.zellen, grund, kapitel, block: new Uint8Array(n), wer: new Uint8Array(n), schwer: new Uint8Array(n),
    teil: new Uint8Array(puffer, n, n), wuerfel: new Uint16Array(puffer, 2 * n, WUERFEL), wochentag: new Uint16Array(puffer, 2 * (n + WUERFEL), 12 * 8 * 7), bezirk: new Uint8Array(n), zelle: new Uint16Array(n) };
  for (let i = 0; i < n; i++) { const w = wert[i]; d.block[i] = w & 7; d.wer[i] = w >> 3 & 3; d.schwer[i] = w >> 5 & 1; d.bezirk[i] = meta.ortsteile[d.teil[i]][1]; }
  let k = 0; meta.anzahl.forEach((a, z) => { d.zelle.fill(z, k, k += a); });

  d.ortsteile = meta.ortsteile.map(([name, bezirk], nr) => ({ typ: 'ortsteil', nr, name, bezirk, slug: slug(name) }));
  d.bezirke = grund.bezirke.map(b => ({ typ: 'bezirk', nr: b.nr, name: b.name, slug: slug(b.name) }));

  // Fuer jede Stufe: welche Zelle gehoert zu welchem gezeigten Sechseck?
  d.stufen = {};
  for (const res of [7, 8, 9, 10]) {
    const nr = new Map(), zu = new Int32Array(meta.zellen.length).fill(-1);
    meta.zellen.forEach((z, i) => {
      if (!z || h3.getResolution(z) < res) return;
      const e = h3.cellToParent(z, res); if (!nr.has(e)) nr.set(e, nr.size); zu[i] = nr.get(e);
    });
    const ids = [...nr.keys()];
    d.stufen[res] = { res, ids, nr, zu, mitte: ids.map(id => zuMeter(...h3.cellToLatLng(id))), rand: ids.map(randVon) };
  }
  return d;
}
export const randVon = id => h3.cellToBoundary(id).map(p => zuMeter(...p));

// ort: {typ:'stadt'} | {typ:'bezirk',nr} | {typ:'ortsteil',nr} | {typ:'zellen',res,ids:[...],kreuzung?}
export const kleinerOrt = o => o.typ === 'ortsteil' || o.typ === 'zellen'; // hier gibt es nur alle Jahre zusammen
const speicher = new Map();
function ortMaske(d, ort) { // 1 = liegt ausserhalb
  const s = JSON.stringify([ort.typ, ort.nr, ort.res, ort.ids]); if (speicher.has(s)) return speicher.get(s);
  const m = new Uint8Array(d.n);
  if (ort.typ === 'bezirk') for (let i = 0; i < d.n; i++) m[i] = d.bezirk[i] !== ort.nr ? 1 : 0;
  else if (ort.typ === 'ortsteil') for (let i = 0; i < d.n; i++) m[i] = d.teil[i] !== ort.nr ? 1 : 0;
  else if (ort.typ === 'zellen') {
    const st = d.stufen[ort.res], drin = new Set(ort.ids.map(id => st.nr.get(id)));
    for (let i = 0; i < d.n; i++) m[i] = drin.has(st.zu[d.zelle[i]]) ? 0 : 1;
  }
  if (speicher.size > 40) speicher.clear();
  speicher.set(s, m); return m;
}

const ORT = 1, JAHR = 2, ZEIT = 8, WER = 16, SCHWERE = 32;
// Verknuepfte Zaehlung: jedes Diagramm beachtet alle Filter ausser seinem eigenen.
// f: {ort, jahre:[Jahr...], tage:[0-6], zeit:[0-7], wer:[0-3], schwere:[0,1]}, leere Liste = alles.
// Stadt und Bezirke kommen aus dem Zaehlwuerfel. Kleinere Orte kennen kein Jahr: jahr ist dort null.
// Den Wochentag gibt es nur mit Bezirk und Tageszeit. Ist einer gewaehlt, sind Jahr, Beteiligte und Schwere unbekannt, also null.
export const mitWochentag = f => !kleinerOrt(f.ort) && !f.jahre.length && !f.wer.length && !f.schwere.length;
export function zaehle(d, f) {
  const u = n => new Uint32Array(n), klein = kleinerOrt(f.ort), tagErlaubt = mitWochentag(f);
  if (f.tage.length) { if (!tagErlaubt) throw Error('Wochentag nur mit Bezirk und Uhrzeit'); return zaehleTage(d, f, { n: 0, schwer: null, zeit: u(8), wer: null, werSchwer: null, schwere: null, jahr: null, jahrSchwer: null, tag: u(7), bezirk: u(13), bezirkSchwer: null, zelle: null, zelleSchwer: null }); }
  const e = { n: 0, schwer: 0, zeit: u(8), wer: u(4), werSchwer: u(4), schwere: u(2), jahr: klein ? null : u(8), jahrSchwer: klein ? null : u(8), tag: tagErlaubt ? u(7) : null, bezirk: u(13), bezirkSchwer: u(13), zelle: null, zelleSchwer: null };
  const tafel = (liste, n, bit) => Uint8Array.from({ length: n }, (_, i) => (liste.length && !liste.includes(i) ? bit : 0));
  const tj = tafel(f.jahre.map(j => j - d.jahre[0]), 8, JAHR), tz = tafel(f.zeit, 8, ZEIT), tw = tafel(f.wer, 4, WER), tq = tafel(f.schwere, 2, SCHWERE);
  const zaehl = (m, z, w, q, n) => {
    if (!m) { e.n += n; e.schwer += q * n; }
    if (!(m & ~ZEIT)) e.zeit[z] += n;
    if (!(m & ~WER)) { e.wer[w] += n; e.werSchwer[w] += q * n; }
    if (!(m & ~SCHWERE)) e.schwere[q] += n;
  };
  if (!klein) {
    let k = 0;
    for (let b = 1; b <= 12; b++) { const mb = f.ort.typ === 'bezirk' && f.ort.nr !== b ? ORT : 0;
      for (let j = 0; j < 8; j++) for (let z = 0; z < 8; z++) for (let w = 0; w < 4; w++) for (let q = 0; q < 2; q++) {
        const n = d.wuerfel[k++]; if (!n) continue; const m = mb | tj[j] | tz[z] | tw[w] | tq[q]; zaehl(m, z, w, q, n);
        if (!(m & ~ORT)) { e.bezirk[b] += n; e.bezirkSchwer[b] += q * n; }
        if (!(m & ~JAHR)) { e.jahr[j] += n; e.jahrSchwer[j] += q * n; }
      } }
    if (tagErlaubt) e.tag = zaehleTage(d, f, { n: 0, zeit: u(8), tag: e.tag, bezirk: u(13) }).tag;
  }
  if (!f.jahre.length) { // Sechsecke gibt es nur fuer alle Jahre und Wochentage zusammen
    e.zelle = u(d.zellen.length); e.zelleSchwer = u(d.zellen.length); const aus = klein ? ortMaske(d, f.ort) : null;
    for (let i = 0; i < d.n; i++) {
      const z = d.block[i], w = d.wer[i], q = d.schwer[i], m = tz[z] | tw[w] | tq[q];
      if (!m) { e.zelle[d.zelle[i]]++; e.zelleSchwer[d.zelle[i]] += q; }
      if (klein) zaehl(m | aus[i], z, w, q, 1);
    }
  }
  return e;
}
function zaehleTage(d, f, e) {
  let k = 0;
  for (let b = 1; b <= 12; b++) for (let z = 0; z < 8; z++) for (let t = 0; t < 7; t++) {
    const n = d.wochentag[k++], ort = f.ort.typ === 'stadt' || f.ort.nr === b, zeit = !f.zeit.length || f.zeit.includes(z), tag = !f.tage.length || f.tage.includes(t);
    if (zeit && tag) e.bezirk[b] += n; if (!ort) continue;
    if (zeit && tag) e.n += n; if (tag) e.zeit[z] += n; if (zeit) e.tag[t] += n;
  }
  return e;
}
// Wie viele Unfaelle der Auswahl fehlen auf der Karte, weil ihr Sechseck in dieser Stufe zu kleine Zahlen hat? orte: die gewaehlten Gebiete, jeder Unfall zaehlt einmal
export function ohneSechseck(d, f, orte, res) {
  const zu = d.stufen[res].zu, masken = orte.map(o => ortMaske(d, o)), ja = (l, x) => !l.length || l.includes(x); let n = 0;
  for (let i = 0; i < d.n; i++) if (zu[d.zelle[i]] < 0 && masken.some(m => !m[i]) && ja(f.zeit, d.block[i]) && ja(f.wer, d.wer[i]) && ja(f.schwere, d.schwer[i])) n++;
  return n;
}
export function jeSechseck(d, e, res) {
  const st = d.stufen[res], n = new Uint32Array(st.ids.length), s = new Uint32Array(st.ids.length);
  for (let z = 0; z < e.zelle.length; z++) { const k = st.zu[z]; if (k >= 0) { n[k] += e.zelle[z]; s[k] += e.zelleSchwer[z]; } }
  return { n, s };
}
