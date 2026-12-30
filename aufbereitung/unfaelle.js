// Unfallatlas -> zwei kleine Datendateien fuer den Browser.
// Aufruf: node aufbereitung/unfaelle.js [Rohdatenordner]   (braucht nur Node und das Programm unzip)
//
// Kein Feld der Dateien ist feiner, als die Seite es zeigt:
//   Teil 1, je Unfall: Sechseck, Ortsteil, Tageszeit in Bloecken zu 3 Stunden, Beteiligte, Schwere. Ohne Jahr und ohne Wochentag.
//   Teil 2, je Bezirk: Zaehlwuerfel Bezirk x Jahr x Tageszeit x Beteiligte x Schwere. Ohne Wochentag.
//   Teil 3, je Bezirk: Wochentage als eigene Tabelle Bezirk x Tageszeit x Wochentag. Ohne Jahr, Beteiligte und Schwere,
//   sonst liesse sich bei einzelnen Unfaellen der Wochentag ausrechnen. Nach jeder Aenderung: node aufbereitung/pruefe-wochentag.js
// Schwere kennt nur "leicht verletzt" und "schwer verletzt oder getoetet".
const fs = require('fs'), path = require('path');
const h3 = require('../seite/bibliothek/h3-js-4.5.0.umd.js'), { leseBerlin } = require('./lesen.js');
const wurzel = path.join(__dirname, '..'), roh = process.argv[2] || path.join(wurzel, 'rohdaten');
const FEIN = 10, GROB = 7, MIN = 10; // feinste und groebste Zellstufe; Mindestzahl Unfaelle je ausgelieferter Zelle

// Ortsteile: genaue Zuordnung ueber die Koordinate, immer innerhalb des amtlich genannten Bezirks (UKREIS).
const ortsteile = JSON.parse(fs.readFileSync(path.join(roh, 'geo', 'ortsteile.json'))).features
  .map(f => ({ name: f.properties.nam, bezirk: +f.properties.sch.slice(6, 8), ringe: f.geometry.coordinates.flat() }))
  .sort((a, b) => a.bezirk - b.bezirk || a.name.localeCompare(b.name, 'de'));
const drin = (o, x, y) => { let d = false; for (const r of o.ringe) for (let i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > y) !== (r[k][1] > y) && x < (r[k][0] - r[i][0]) * (y - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const abstand = (o, x, y) => { let m = 9; for (const r of o.ringe) for (const p of r) m = Math.min(m, Math.hypot((p[0] - x) * .608, p[1] - y)); return m; };
let randfaelle = 0;
function ortsteil(bezirk, x, y) {
  const kand = ortsteile.filter(o => o.bezirk === bezirk); let o = kand.find(o => drin(o, x, y));
  if (!o) { randfaelle++; o = kand.map(o => [abstand(o, x, y), o]).sort((a, b) => a[0] - b[0])[0][1]; } // Punkt knapp hinter der Bezirksgrenze
  return ortsteile.indexOf(o);
}

const { alle, jahre } = leseBerlin(roh), rad = alle.filter(u => u.rad);
const wuerfel = new Uint16Array(12 * 8 * 8 * 4 * 2), wochentag = new Uint16Array(12 * 8 * 7), saetze = [];
for (const u of rad) {
  // Jeder Unfall zaehlt genau einmal, in dieser Reihenfolge: mit Pkw, mit anderen Fahrzeugen, mit Fussgaengern, nur Fahrraeder. Wie in kapitel.js.
  const wer = u.pkw ? 0 : u.krad || u.lkw || u.sonst ? 3 : u.fuss ? 2 : 1, block = Math.floor(u.std / 3);
  wuerfel[((((u.bezirk - 1) * 8 + jahre.indexOf(u.jahr)) * 8 + block) * 4 + wer) * 2 + u.schwer]++;
  wochentag[((u.bezirk - 1) * 8 + block) * 7 + u.tag]++;
  saetze.push({ zelle: h3.latLngToCell(u.lat, u.lon, FEIN), ot: ortsteil(u.bezirk, u.lon, u.lat), wert: block | wer << 3 | u.schwer << 5 });
}

// Zellen mit weniger als MIN Unfaellen (alle Jahre) gibt es in der Datei nicht: Ihre Unfaelle stehen in der naechstgroeberen Zelle.
const summe = {};
for (let r = FEIN; r >= GROB; r--) for (const s of saetze) { const z = h3.cellToParent(s.zelle, r); summe[z] = (summe[z] || 0) + 1; }
const stufen = {};
for (const s of saetze) {
  let r = FEIN; while (r >= GROB && summe[h3.cellToParent(s.zelle, r)] < MIN) r--;
  s.zelle = r < GROB ? '' : h3.cellToParent(s.zelle, r);
  stufen[r] = (stufen[r] || 0) + 1;
}
// Sortiert nach Zelle und Merkmalen: Die Reihenfolge verraet nichts ueber die Quelle.
saetze.sort((a, b) => a.zelle < b.zelle ? -1 : a.zelle > b.zelle ? 1 : a.ot - b.ot || a.wert - b.wert);
const zellen = [], anzahl = [];
for (const s of saetze) { if (zellen.at(-1) !== s.zelle) { zellen.push(s.zelle); anzahl.push(0); } anzahl[anzahl.length - 1]++; }

const aus = path.join(wurzel, 'seite', 'daten'), n = saetze.length;
const zweiByte = l => { const b = Buffer.alloc(2 * l.length); l.forEach((x, i) => b.writeUInt16LE(x, 2 * i)); return b; };
const puffer = Buffer.concat([Buffer.from(saetze.map(s => s.wert)), Buffer.from(saetze.map(s => s.ot)), zweiByte(wuerfel), zweiByte(wochentag)]);
fs.writeFileSync(path.join(aus, 'unfaelle.bin'), puffer);
fs.writeFileSync(path.join(aus, 'unfaelle.json'), JSON.stringify({ jahre, unfaelle: n, mindestzahl: MIN, ortsteile: ortsteile.map(o => [o.name, o.bezirk]), zellen, anzahl }));
const jeTeil = ortsteile.map((o, i) => saetze.filter(s => s.ot === i).length);
console.log('Unfaelle', n, 'Zellen', zellen.length, 'Unfaelle je Zellstufe', stufen, 'Randfaelle Ortsteil', randfaelle, 'Ortsteile unter 10:', jeTeil.filter(x => x < 10).length, 'Bytes', puffer.length);
