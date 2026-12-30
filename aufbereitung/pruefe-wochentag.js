// Rechnet aus den ausgelieferten Dateien rueckwaerts: Ergibt sich bei irgendeinem Unfall der Wochentag? Es darf keiner sein.
// Aufruf: node aufbereitung/pruefe-wochentag.js [Datenordner]   Braucht keine Rohdaten. Endet mit Fehler, wenn etwas ausrechenbar ist.
//
// Weg: Die Wochentagstabelle teilt mit der Einzelliste und mit dem Zaehlwuerfel bestimmte Merkmale. Ein Unfall kann auf jeden Wochentag
// gefallen sein, der bei seinen geteilten Merkmalen vorkommt. Kommt nur einer vor, ist der Wochentag ausgerechnet.
const fs = require('fs'), path = require('path');

// saetze: [{k: geteilte Merkmale, n: Anzahl Unfaelle}], tage: Map von k auf 7 Anzahlen
function rechneZurueck(saetze, tage) {
  const e = { unfaelle: 0, ausrechenbar: 0, ohneTag: 0, wenigsteTage: 7, groessterAnteil: 0 };
  for (const { k, n } of saetze) {
    const t = tage.get(k) || [], moeglich = t.filter(x => x > 0).length; e.unfaelle += n;
    if (!moeglich) e.ohneTag += n; else if (moeglich === 1) e.ausrechenbar += n;
    e.wenigsteTage = Math.min(e.wenigsteTage, moeglich); e.groessterAnteil = Math.max(e.groessterAnteil, Math.max(...t) / t.reduce((a, b) => a + b, 0));
  }
  return e;
}
module.exports = { rechneZurueck };
if (require.main !== module) return;

const ordner = process.argv[2] || path.join(__dirname, '..', 'seite', 'daten'), meta = JSON.parse(fs.readFileSync(path.join(ordner, 'unfaelle.json'))), roh = fs.readFileSync(path.join(ordner, 'unfaelle.bin')), n = meta.unfaelle;
const W = 12 * 8 * 8 * 4 * 2, T = 12 * 8 * 7, fehler = [];
if (roh.length !== 2 * n + 2 * W + 2 * T) { console.error('Unbekannter Aufbau von unfaelle.bin:', roh.length, 'Bytes'); process.exit(1); }
const zahl = i => roh.readUInt16LE(2 * n + 2 * i), tage = new Map(), wuerfel = [], liste = [];
let i = 0;
for (let b = 1; b <= 12; b++) for (let j = 0; j < 8; j++) for (let z = 0; z < 8; z++) for (let r = 0; r < 8; r++) wuerfel.push({ k: b + '/' + z, n: zahl(i++) });
for (let b = 1; b <= 12; b++) for (let z = 0; z < 8; z++) tage.set(b + '/' + z, Array.from({ length: 7 }, () => zahl(i++)));
for (let u = 0; u < n; u++) liste.push({ k: meta.ortsteile[roh[n + u]][1] + '/' + (roh[u] & 7), n: 1 });

// Geteilt sind nur Bezirk und Tageszeit. Das stimmt nur, wenn alle drei Teile dieselben Unfaelle enthalten.
const jeGruppe = l => { const m = {}; for (const { k, n } of l) if (n) m[k] = (m[k] || 0) + n; return JSON.stringify(Object.entries(m).sort()); };
const ausTagen = [...tage].map(([k, t]) => ({ k, n: t.reduce((a, b) => a + b, 0) }));
if (jeGruppe(liste) !== jeGruppe(wuerfel) || jeGruppe(liste) !== jeGruppe(ausTagen)) fehler.push('Die drei Teile von unfaelle.bin passen nicht zusammen.');
for (const [name, l] of [['Einzelliste', liste], ['Zaehlwuerfel', wuerfel.filter(w => w.n)]]) {
  const e = rechneZurueck(l, tage); console.log(`${name}: ${e.unfaelle} Unfaelle, Wochentag ausrechenbar bei ${e.ausrechenbar}. Mindestens ${e.wenigsteTage} moegliche Wochentage je Unfall, hoechster Anteil eines Tages ${Math.round(100 * e.groessterAnteil)} Prozent.`);
  if (e.ausrechenbar || e.ohneTag) fehler.push(name);
}
// In den uebrigen Dateien darf kein Wochentag und kein Datum stehen. Gesucht sind ganze Woerter: Die Sonntagstraße ist nur ein Name.
const wort = /(?<![\p{L}\d])(wochentage?|tage?|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|datum|date|weekday|\d{4}-\d\d-\d\d|\d\d?\.\d\d?\.\d{4})(?![\p{L}\d])/iu;
for (const d of fs.readdirSync(ordner).filter(d => d !== 'unfaelle.bin')) { const t = wort.exec(fs.readFileSync(path.join(ordner, d), 'utf8')); if (t) fehler.push(`${d} nennt „${t[0]}“`); }
console.log(fehler.length ? 'FEHLER: ' + fehler.join('; ') : 'In Ordnung: bei keinem Unfall ergibt sich der Wochentag.'); process.exit(fehler.length ? 1 : 0);
